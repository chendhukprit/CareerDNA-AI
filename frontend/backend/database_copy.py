"""Create a verified SQLite backup or restore into a new file."""
import argparse
from contextlib import closing
import os
from pathlib import Path
import sqlite3
import tempfile
import time


def verify(db):
    version = db.execute("PRAGMA user_version").fetchone()[0]
    if version in (4,5):
        db.execute("SELECT uid, skill, result FROM skill_checks LIMIT 0")
        db.execute("SELECT uid, nonce, expires, payload FROM quiz_attempts LIMIT 0")
    elif version != 3:
        raise ValueError("Expected CareerDNA database schema version 3, 4 or 5")
    for table, columns in (
        ("users", "id,email,password,state,version"),
        ("sessions", "token,uid,expires"),
        ("password_resets", "token,uid,expires"),
        ("limits", "k,expires"),
        ("feed_cache", "name,attempted,updated,failed,payload"),
    ):
        db.execute(f"SELECT {columns} FROM {table} LIMIT 0")
    if db.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
        raise ValueError("Integrity check failed")
    if db.execute("PRAGMA foreign_key_check").fetchone():
        raise ValueError("Foreign key check failed")


def copy_database(source, destination, *, restore=False):
    source = Path(source).resolve(strict=True)
    destination = Path(destination).absolute()
    if destination.suffix != ".sqlite":
        raise ValueError("Choose a new .sqlite file")
    for suffix in ("", "-wal", "-shm", "-journal"):
        if os.path.lexists(str(destination) + suffix):
            raise FileExistsError("Destination or SQLite sidecar already exists")

    deadline = time.monotonic() + 120

    def check_timeout(status, remaining, total):
        if time.monotonic() > deadline:
            raise TimeoutError("Snapshot timed out")

    with tempfile.TemporaryDirectory(dir=destination.parent) as folder:
        staged = Path(folder) / "copy.sqlite"
        staged.touch(mode=0o600)
        with closing(sqlite3.connect(staged)) as target:
            with closing(sqlite3.connect(source.as_uri() + "?mode=ro", uri=True)) as db:
                db.backup(target, pages=256, progress=check_timeout)
            target.execute("PRAGMA journal_mode=DELETE").fetchone()
            verify(target)
            if restore:
                with target:
                    target.execute("DELETE FROM sessions")
                    target.execute("DELETE FROM password_resets")
                    if target.execute("PRAGMA user_version").fetchone()[0] == 5:
                        target.execute("DELETE FROM challenges")
                    if target.execute("PRAGMA user_version").fetchone()[0] >= 4:
                        target.execute("DELETE FROM quiz_attempts")
                verify(target)
        # Publish only after verification, with atomic no-overwrite semantics.
        os.link(staged, destination)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("operation", choices=("backup", "restore"))
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    try:
        copy_database(args.source, args.destination, restore=args.operation == "restore")
    except (OSError, sqlite3.Error, ValueError) as error:
        parser.exit(1, f"Copy failed: {error}\n")
    print(f"Verified {args.operation} complete")
