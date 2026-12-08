CREATE TABLE IF NOT EXISTS cf_content_versions (
  id INTEGER PRIMARY KEY,
  created TEXT NOT NULL,
  actor TEXT NOT NULL,
  revision INTEGER NOT NULL UNIQUE,
  document TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS cf_auth_limits_expiry ON cf_auth_limits(until_time);
