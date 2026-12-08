-- Public read model only; no credentials, costs, orders or customer data.
CREATE TABLE IF NOT EXISTS preview_documents (
  path TEXT PRIMARY KEY,
  content_type TEXT NOT NULL,
  body TEXT NOT NULL CHECK(length(CAST(body AS BLOB)) < 1900000)
);
