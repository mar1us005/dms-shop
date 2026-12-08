'use strict';
// Read-only inspection. Never exports row contents, identities, passwords or costs.
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const quote = value => '"' + value.replaceAll('"', '""') + '"';
const db = new DatabaseSync(path.join(root, 'data/demotrade.sqlite'), { readOnly: true });
try {
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
  const oversized = [];
  for (const { name } of tables) {
    const columns = db.prepare('PRAGMA table_info(' + quote(name) + ')').all();
    const size = columns.map(c => 'COALESCE(length(CAST(' + quote(c.name) + ' AS BLOB)),0)').join('+');
    const result = db.prepare('SELECT COUNT(*) AS rows, MAX(' + size + ') AS largestRow FROM ' + quote(name)).get();
    if (result.largestRow > 2000000) oversized.push({ table: name, largestRowBytes: result.largestRow });
  }
  const modules = fs.readdirSync(path.join(root, 'src')).filter(file => file.endsWith('.cjs'));
  const syncDatabaseModules = modules.filter(file => /db\.prepare\(/.test(fs.readFileSync(path.join(root, 'src', file), 'utf8')));
  const transactionModules = modules.filter(file => /BEGIN IMMEDIATE/.test(fs.readFileSync(path.join(root, 'src', file), 'utf8')));
  console.log(JSON.stringify({
    databaseBytes: Number(db.prepare('PRAGMA page_count').get().page_count) * Number(db.prepare('PRAGMA page_size').get().page_size),
    tableCount: tables.length,
    d1RowLimitBytes: 2000000,
    oversized,
    syncDatabaseModules,
    transactionModules,
    deployReady: false,
    blockers: ['Synchronous SQLite calls require async D1 repositories.', 'Transactions must retain atomic stock/order behavior using D1 batches and guarded SQL.', 'Authentication CPU cost and HTTPS cookies/origin checks require validation.', 'Local disk uploads, backup and mail flows require cloud replacements.'],
  }, null, 2));
} finally { db.close(); }
