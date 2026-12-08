-- Provision accounts through a controlled migration, never a public setup route.
CREATE TABLE IF NOT EXISTS cf_admin_users (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL COLLATE NOCASE UNIQUE,
  salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('admin','user')),
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1))
);
CREATE TABLE IF NOT EXISTS cf_admin_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES cf_admin_users(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS cf_admin_sessions_expiry ON cf_admin_sessions(expires);
CREATE TABLE IF NOT EXISTS cf_auth_limits (
  key TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL,
  until_time INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS cf_operator_permissions (
  user_id INTEGER PRIMARY KEY REFERENCES cf_admin_users(id) ON DELETE CASCADE,
  revision INTEGER NOT NULL,
  document TEXT NOT NULL
);
