from contextlib import closing
from pathlib import Path
import sqlite3
from unittest.mock import patch

from database_copy import copy_database
from testbase import DatabaseTest


class CopyTest(DatabaseTest):
    def setUp(self):
        super().setUp()
        from app import app
        self.app = app
        self.source = Path(app.config["DATABASE"])
        self.backup = self.source.with_name("backup.sqlite")
        self.restored = self.source.with_name("restored.sqlite")

    def test_live_snapshot_and_recovery(self):
        client = self.app.test_client()
        headers = {"X-Career": "1"}
        account = dict(email="student@example.test", password="temporary password", name="Student")
        original = client.post("/api/register", json=account, headers=headers)
        self.assertEqual(original.status_code, 200)
        with closing(sqlite3.connect(self.source)) as db:
            db.execute("PRAGMA journal_mode=WAL")
            db.execute("INSERT INTO password_resets VALUES ('test',1,4000000000)")
            db.commit()
            db.execute("UPDATE users SET state='{}'")
            copy_database(self.source, self.backup)
            db.rollback()
        copy_database(self.backup, self.restored, restore=True)
        for path, count in ((self.source, 1), (self.backup, 1), (self.restored, 0)):
            with closing(sqlite3.connect(path)) as db:
                for table in ("sessions", "password_resets"):
                    self.assertEqual(db.execute(f"SELECT count(*) FROM {table}").fetchone(), (count,))
        with patch.dict(self.app.config, DATABASE=str(self.restored)):
            self.assertEqual(client.get("/api/me").status_code, 401)
            login = client.post("/api/login", json=account, headers=headers)
            self.assertEqual(login.status_code, 200)
            self.assertEqual(login.json["state"], original.json["state"])

    def test_refuses_existing_destination(self):
        self.backup.write_bytes(b"keep")
        with self.assertRaises(FileExistsError):
            copy_database(self.source, self.backup, restore=True)
        self.assertEqual(self.backup.read_bytes(), b"keep")
        with self.assertRaises(FileExistsError):
            copy_database(self.source, self.source)

    def test_invalid_sources_never_published(self):
        with self.assertRaises(FileNotFoundError):
            copy_database(self.restored, self.backup)
        self.assertFalse(self.restored.exists())
        with closing(sqlite3.connect(self.source)) as db:
            db.execute("INSERT INTO sessions VALUES ('orphan',42,1)")
            db.commit()
        with self.assertRaisesRegex(ValueError, "Foreign key"):
            copy_database(self.source, self.backup)
        self.assertFalse(self.backup.exists())
