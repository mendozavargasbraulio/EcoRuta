CREATE TABLE IF NOT EXISTS route_clicks (
  id TEXT PRIMARY KEY NOT NULL,
  center_id TEXT,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS surveys (
  id TEXT PRIMARY KEY NOT NULL,
  before_known INTEGER NOT NULL CHECK (before_known IN (0, 1)),
  aware INTEGER NOT NULL CHECK (aware IN (0, 1)),
  after_known INTEGER NOT NULL CHECK (after_known IN (0, 1)),
  ease_rating INTEGER CHECK (ease_rating IS NULL OR ease_rating BETWEEN 1 AND 5),
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS accounts (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'admin'))
);

CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash TEXT PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS confirmations (
  account_id INTEGER NOT NULL REFERENCES accounts(id),
  center_id TEXT NOT NULL,
  category TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (account_id, center_id, category)
);
