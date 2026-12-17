"""Use SQLite locally and PostgreSQL for durable hosted account data."""
import os
import sqlite3
from pathlib import Path
from contextlib import closing

def local(path):
    db = sqlite3.connect(path, timeout=8)
    db.execute("PRAGMA foreign_keys=ON")
    db.row_factory = sqlite3.Row
    return db

class Postgres:
    def __init__(self, url):
        import psycopg
        from psycopg.rows import dict_row
        self.db = psycopg.connect(url, autocommit=True, row_factory=dict_row,
                                  sslmode="verify-full", sslrootcert="system", connect_timeout=10,
                                  prepare_threshold=None)

    def execute(self, sql, params=()):
        return self.db.execute(sql.replace("?", "%s"), params)

    def __enter__(self):
        self.tx = self.db.transaction()
        self.tx.__enter__()
        return self

    def __exit__(self, *args):
        return self.tx.__exit__(*args)

    def close(self):
        self.db.close()

def connect(config):
    return Postgres(config["ACCOUNT_URL"]) if config.get("ACCOUNT_URL") else local(config["DATABASE"])

def serialize(db, key):
    if isinstance(db, Postgres):
        db.execute("SELECT pg_advisory_xact_lock(hashtext(?))", (key,))
    else:
        db.execute("BEGIN IMMEDIATE")

def setup_db(app):
    url = os.getenv("DATABASE_URL", "").strip()
    if os.getenv("RENDER") == "true" and not url:
        raise RuntimeError("Set a persistent PostgreSQL DATABASE_URL before starting on Render.")
    app.config["ACCOUNT_URL"] = url
    with closing(local(app.config["DATABASE"])) as db:
        version = db.execute("PRAGMA user_version").fetchone()[0]
        for number in range(version + 1, 6):
            migration = Path(__file__).with_name(f"{number:03}.sql").read_text(encoding="utf8")
            db.executescript("BEGIN IMMEDIATE;\n" + migration + "\nCOMMIT;")
    if url:
        try:
            with closing(connect(app.config)) as db, db:
                serialize(db, "career-schema")
                for sql in (
                    "CREATE TABLE IF NOT EXISTS users(id BIGSERIAL PRIMARY KEY,email TEXT UNIQUE NOT NULL,password TEXT NOT NULL,state TEXT NOT NULL,version TEXT NOT NULL,verified INTEGER NOT NULL DEFAULT 0)",
                    "CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid BIGINT REFERENCES users(id) ON DELETE CASCADE,expires BIGINT)",
                    "CREATE TABLE IF NOT EXISTS limits(k TEXT,expires BIGINT)",
                    "CREATE INDEX IF NOT EXISTS rate_key ON limits(k)",
                    "CREATE TABLE IF NOT EXISTS challenges(email TEXT,purpose TEXT,proof TEXT NOT NULL,browser TEXT NOT NULL,created BIGINT,attempts INTEGER,pending TEXT,PRIMARY KEY(email,purpose))",
                    "CREATE TABLE IF NOT EXISTS quiz_attempts(uid BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,nonce TEXT,expires BIGINT,payload TEXT)",
                    "CREATE TABLE IF NOT EXISTS skill_checks(uid BIGINT REFERENCES users(id) ON DELETE CASCADE,skill TEXT,result TEXT,PRIMARY KEY(uid,skill))"
                ):
                    db.execute(sql)
        except Exception:
            raise RuntimeError("Cannot initialize secure account storage. Check DATABASE_URL and TLS.") from None
