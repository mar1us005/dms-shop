// Restores into a NEW file only: never overwrites the live database.
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');
function snapshot(source, target) {
  source = path.resolve(source); target = path.resolve(target);
  if (!fs.existsSync(source)) throw new Error('Baza sursă nu există.');
  if (source === target || fs.existsSync(target)) throw new Error('Destinația trebuie să fie un fișier nou.');
  const db = new DatabaseSync(source, { readOnly: true });
  try {
    if (db.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') throw new Error('Integritatea sursei nu este validă.');
    if (!db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='catalog'").get()) throw new Error('Nu este o bază DMS.');
    db.prepare('VACUUM INTO ?').run(target);
  } finally { db.close(); }
  const copy = new DatabaseSync(target, { readOnly: true });
  try {
    if (copy.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') throw new Error('Verificarea copiei a eșuat.');
  } finally { copy.close(); }
  return target;
}
module.exports = snapshot;
if (require.main === module) {
  const [mode, source, target] = process.argv.slice(2);
  if (!['backup','restore'].includes(mode) || !source || !target) {
    console.error('Utilizare: node scripts/database-snapshot.cjs backup|restore SURSA DESTINATIE_NOUA');
    process.exitCode = 1;
  } else {
    try { console.log('Copie verificată: ' + snapshot(source,target)); }
    catch (error) { console.error(error.message); process.exitCode = 1; }
  }
}
