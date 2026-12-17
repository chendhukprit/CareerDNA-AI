CREATE TABLE IF NOT EXISTS feed_cache (
    name TEXT PRIMARY KEY,
    attempted INTEGER NOT NULL,
    updated INTEGER,
    failed INTEGER NOT NULL DEFAULT 0,
    payload TEXT NOT NULL DEFAULT '[]'
);
PRAGMA user_version=3;