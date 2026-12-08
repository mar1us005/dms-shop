// A separate append-only archive; clearing the operational history cannot erase it.
module.exports = function installAuditHistory(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS audit_history (
      id INTEGER PRIMARY KEY,
      archived_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      event TEXT NOT NULL UNIQUE
    );
    INSERT OR IGNORE INTO audit_history(event)
      SELECT value FROM catalog, json_each(catalog.document,'$.history');
    CREATE TRIGGER IF NOT EXISTS catalog_history_archive AFTER UPDATE OF document ON catalog
    BEGIN
      INSERT OR IGNORE INTO audit_history(event) SELECT value FROM json_each(OLD.document,'$.history');
      INSERT OR IGNORE INTO audit_history(event) SELECT value FROM json_each(NEW.document,'$.history');
    END;
    CREATE TRIGGER IF NOT EXISTS audit_history_no_delete BEFORE DELETE ON audit_history
    BEGIN SELECT RAISE(ABORT,'Arhiva de audit nu poate fi ștearsă.'); END;
    CREATE TRIGGER IF NOT EXISTS audit_history_no_update BEFORE UPDATE ON audit_history
    BEGIN SELECT RAISE(ABORT,'Arhiva de audit nu poate fi modificată.'); END;
  `);
};
