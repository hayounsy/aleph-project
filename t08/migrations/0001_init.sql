-- T08: Only fictitious records; no passwords, token plaintext or personal data.
CREATE TABLE IF NOT EXISTS accounts (
 id TEXT PRIMARY KEY,
 handle TEXT UNIQUE NOT NULL,
 created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS invites (
 token_hash TEXT PRIMARY KEY,
 account_id TEXT NOT NULL REFERENCES accounts(id),
 used_at INTEGER,
 expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS credentials (
 id TEXT PRIMARY KEY,
 account_id TEXT NOT NULL REFERENCES accounts(id),
 public_key TEXT NOT NULL,
 counter INTEGER NOT NULL DEFAULT 0,
 transports TEXT NOT NULL DEFAULT '[]',
 device_type TEXT NOT NULL DEFAULT 'unknown',
 backed_up INTEGER NOT NULL DEFAULT 0,
 name TEXT NOT NULL,
 storage_label TEXT NOT NULL,
 created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS credentials_owner ON credentials(account_id);
CREATE TABLE IF NOT EXISTS challenges (
 id TEXT PRIMARY KEY,
 challenge TEXT UNIQUE NOT NULL,
 purpose TEXT NOT NULL CHECK (purpose IN ('register','login')),
 account_id TEXT,
 invite_hash TEXT,
 session_hash TEXT,
 created_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL,
 consumed_at INTEGER
);
CREATE INDEX IF NOT EXISTS challenges_expiry ON challenges(expires_at);
CREATE TABLE IF NOT EXISTS sessions (
 token_hash TEXT PRIMARY KEY,
 account_id TEXT NOT NULL REFERENCES accounts(id),
 created_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL,
 revoked_at INTEGER
);
CREATE INDEX IF NOT EXISTS sessions_owner ON sessions(account_id);
CREATE TABLE IF NOT EXISTS private_notes (
 id TEXT PRIMARY KEY,
 account_id TEXT NOT NULL REFERENCES accounts(id),
 title TEXT NOT NULL,
 body TEXT NOT NULL,
 created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS private_notes_owner ON private_notes(account_id);
CREATE TABLE IF NOT EXISTS audit_events (
 id TEXT PRIMARY KEY,
 action TEXT NOT NULL,
 status INTEGER NOT NULL,
 account_id TEXT,
 reason TEXT NOT NULL,
 created_at INTEGER NOT NULL
);
