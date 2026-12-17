ALTER TABLE users ADD COLUMN verified INTEGER NOT NULL DEFAULT 0;
DELETE FROM password_resets;
CREATE TABLE challenges (
 email TEXT NOT NULL, purpose TEXT NOT NULL, proof TEXT NOT NULL, browser TEXT NOT NULL,
 created BIGINT NOT NULL, attempts INTEGER NOT NULL, pending TEXT NOT NULL,
 PRIMARY KEY(email,purpose)
);
CREATE INDEX rate_key ON limits(k);
PRAGMA user_version=5;
