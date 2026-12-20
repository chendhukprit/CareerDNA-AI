"""Use SQLite locally and PostgreSQL for durable hosted account data."""
import os
import sqlite3
import logging
import re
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
                                  sslmode="verify-full", sslrootcert=os.getenv("PGSSLROOTCERT") or "system",
                                  connect_timeout=10,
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

def failure_kind(error):
    # libpq's full error may contain credentials. Return a fixed label only.
    message = str(error).lower()
    for pattern, label in (
        (r"password authentication failed|invalid password|authentication failed", "authentication"),
        (r"weak sslmode|sslmode.*sslrootcert", "TLS option conflict"),
        (r"root certificate.*(?:does not exist|not found|could not load|could not read)|could not load system root certificate", "CA bundle unavailable"),
        (r"hostname mismatch|host name.*(?:does not match|doesn't match)|certificate.*does not match.*host", "certificate hostname mismatch"),
        (r"certificate verify failed|unable to get local issuer|unable to verify the first certificate|self.signed certificate|unknown ca", "CA trust failure"),
        (r"could not translate host name|name or service not known|nodename nor servname", "DNS"),
        (r"timeout|timed out|connection refused|network is unreachable", "network"),
        (r"permission denied|insufficient privilege", "database permission"),
        (r"certificate|sslrootcert|tls|ssl|channel binding", "TLS verification"),
    ):
        if re.search(pattern, message):
            return label
    return "other"

def schema_url(url):
    """Use Neon's direct endpoint for DDL while requests keep the pooler."""
    from psycopg.conninfo import conninfo_to_dict, make_conninfo
    params = conninfo_to_dict(url)
    host = params.get("host", "")
    match = re.fullmatch(r"(ep-[a-z0-9-]+)-pooler\.([a-z0-9.-]+\.neon\.tech)", host)
    if match:
        params["host"] = match.group(1) + "." + match.group(2)
        return make_conninfo(**params)
    return url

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
        phase = "connection"
        try:
            with closing(Postgres(schema_url(url))) as db, db:
                phase = "schema lock"
                serialize(db, "career-schema")
                for table, sql in (
                    ("users", "CREATE TABLE IF NOT EXISTS users(id BIGSERIAL PRIMARY KEY,email TEXT UNIQUE NOT NULL,password TEXT NOT NULL,state TEXT NOT NULL,version TEXT NOT NULL,verified INTEGER NOT NULL DEFAULT 0)"),
                    ("sessions", "CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid BIGINT REFERENCES users(id) ON DELETE CASCADE,expires BIGINT)"),
                    ("limits", "CREATE TABLE IF NOT EXISTS limits(k TEXT,expires BIGINT)"),
                    ("rate index", "CREATE INDEX IF NOT EXISTS rate_key ON limits(k)"),
                    ("challenges", "CREATE TABLE IF NOT EXISTS challenges(email TEXT,purpose TEXT,proof TEXT NOT NULL,browser TEXT NOT NULL,created BIGINT,attempts INTEGER,pending TEXT,PRIMARY KEY(email,purpose))"),
                    ("quiz attempts", "CREATE TABLE IF NOT EXISTS quiz_attempts(uid BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,nonce TEXT,expires BIGINT,payload TEXT)"),
                    ("skill checks", "CREATE TABLE IF NOT EXISTS skill_checks(uid BIGINT REFERENCES users(id) ON DELETE CASCADE,skill TEXT,result TEXT,PRIMARY KEY(uid,skill))")
                ):
                    phase = table
                    db.execute(sql)
        except Exception as error:
            # Database errors can include the connection string. Log only safe fields.
            category = type(error).__name__
            sqlstate = getattr(error, "sqlstate", None)
            kind = failure_kind(error)
            logging.error("Account storage startup failed in %s (%s, %s, SQLSTATE %s)",
                          phase, category, kind, sqlstate or "none")
            raise RuntimeError(
                f"Cannot initialize account storage during {phase} ({category}, {kind}, SQLSTATE {sqlstate or 'none'})."
            ) from None
