'use strict';
// Private migration package, NOT a static website upload or an activated backend.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const { DatabaseSync, backup } = require('node:sqlite');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const quote = s => "'" + String(s).replaceAll("'", "''") + "'";
const identifier = s => '"' + s.replaceAll('"', '""') + '"';
const CHUNK = 32000;

function collectFiles(base, relative, files = []) {
  const full = path.join(base, relative);
  const stat = fs.lstatSync(full);
  if (stat.isSymbolicLink()) throw Error('Symbolic links are not permitted in transfer packages.');
  if (stat.isDirectory()) {
    for (const name of fs.readdirSync(full).sort()) collectFiles(base, path.join(relative, name), files);
  } else {
    const name = relative.replaceAll('\\', '/');
    if (/(^|\/)(\.env(?:\..*)?|\.dev\.vars(?:\..*)?|node_modules|\.wrangler)(\/|$)/i.test(name)) throw Error('Private runtime configuration is not transferable.');
    const bytes = fs.readFileSync(full);
    files.push({ name, bytes: bytes.length, sha256: hash(bytes), base64: bytes.toString('base64') });
  }
  return files;
}

async function prepare() {
  const id = crypto.randomUUID();
  const directory = path.join(__dirname, 'generated', 'transfer-' + id);
  fs.mkdirSync(directory, { recursive: true });
  const copy = path.join(directory, 'application.sqlite');
  const source = new DatabaseSync(path.join(root, 'data', 'demotrade.sqlite'), { readOnly: true });
  try { await backup(source, copy); } finally { source.close(); }
  // Only the generated copy is modified. Never carry authenticated sessions,
  // password-reset links or local SMTP secrets into a different environment.
  const db = new DatabaseSync(copy);
  const removed = [];
  let tables;
  try {
    db.exec('BEGIN');
    tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all();
    for (const { name } of tables) {
      if (/(^|_)(sessions|tokens|limits)$/.test(name)) {
        db.exec('DELETE FROM ' + identifier(name));
        removed.push(name);
      }
    }
    if (tables.some(t => t.name === 'mail_settings')) db.exec("UPDATE mail_settings SET pass=''");
    db.exec('COMMIT; VACUUM');
    if (db.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') throw Error('Snapshot integrity check failed.');
    tables = tables.map(({ name }) => ({ name, rows: db.prepare('SELECT COUNT(*) AS n FROM ' + identifier(name)).get().n }));
  } finally { db.close(); }
  const files = [];
  for (const name of ['src', 'public', 'package.json']) collectFiles(root, name, files);
  const database = fs.readFileSync(copy);
  files.push({ name: 'data/demotrade.sqlite', bytes: database.length, sha256: hash(database), base64: database.toString('base64') });
  const created = new Date().toISOString();
  const compressed = zlib.gzipSync(Buffer.from(JSON.stringify({ format: 1, created, files })), { level: 6 });
  if (compressed.length > 200 * 1024 * 1024) throw Error('Transfer exceeds the conservative free-storage budget.');
  fs.writeFileSync(path.join(directory, 'project.json.gz'), compressed);
  const manifest = { id, created, format: 1, bytes: compressed.length, sha256: hash(compressed), chunks: Math.ceil(compressed.length / CHUNK), files: files.map(({ base64, ...meta }) => meta), tables, removedSessionTables: removed, smtpPasswordCopied: false, runtimeActivated: false };
  const schema = `CREATE TABLE IF NOT EXISTS cf_project_transfers(id TEXT PRIMARY KEY,created TEXT NOT NULL,manifest TEXT NOT NULL,verified INTEGER NOT NULL DEFAULT 0);\nCREATE TABLE IF NOT EXISTS cf_project_chunks(transfer_id TEXT NOT NULL,position INTEGER NOT NULL,payload BLOB NOT NULL,PRIMARY KEY(transfer_id,position));\n`;
  fs.writeFileSync(path.join(directory, '000-schema.sql'), schema + `INSERT INTO cf_project_transfers(id,created,manifest) VALUES(${quote(id)},${quote(created)},${quote(JSON.stringify(manifest))});\n`);
  let part = [], number = 1;
  for (let at = 0; at < compressed.length; at += CHUNK) {
    part.push(`INSERT INTO cf_project_chunks VALUES(${quote(id)},${at / CHUNK},X'${compressed.subarray(at, at + CHUNK).toString('hex')}');`);
    if (part.length === 24 || at + CHUNK >= compressed.length) {
      fs.writeFileSync(path.join(directory, String(number++).padStart(3, '0') + '-chunks.sql'), part.join('\n'));
      part = [];
    }
  }
  fs.writeFileSync(path.join(directory, 'manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(JSON.stringify({ directory, files: files.length, tables: tables.length, bytes: manifest.bytes, chunks: manifest.chunks, runtimeActivated: false }));
}

function cli(args) {
  const result = spawnSync(process.execPath, [path.join(__dirname, 'node_modules/wrangler/bin/wrangler.js'), ...args], { cwd: __dirname, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
  // Do not echo stdout/stderr, which may contain private query data.
  if (result.status !== 0) throw Error('Cloudflare command failed; no private response printed. Exit ' + result.status);
  return result.stdout;
}
function query(sql) {
  return JSON.parse(cli(['d1','execute','dms-test-db','--remote','--config','generated/publish-preview.json','--command',sql,'--json']))[0].results;
}
function transfer(directory) {
  directory = path.resolve(directory);
  if (path.dirname(directory) !== path.join(__dirname, 'generated') || !/^transfer-[a-f0-9-]+$/.test(path.basename(directory))) throw Error('Use a generated transfer directory.');
  const manifest = JSON.parse(fs.readFileSync(path.join(directory, 'manifest.json'), 'utf8'));
  const bytes = fs.readFileSync(path.join(directory, 'project.json.gz'));
  if (hash(bytes) !== manifest.sha256) throw Error('Package checksum mismatch.');
  const config = JSON.parse(fs.readFileSync(path.join(__dirname, 'generated/publish-preview.json'), 'utf8'));
  if (config.account_id !== '00000000000000000000000000000000' || config.d1_databases[0].database_id !== '00000000-0000-0000-0000-000000000000') throw Error('Unexpected destination.');
  // Each immutable part is recorded only after success. On ambiguous outcomes,
  // fail rather than overwriting an existing remote part automatically.
  const progressFile = path.join(directory, 'uploaded.json');
  const uploaded = fs.existsSync(progressFile) ? JSON.parse(fs.readFileSync(progressFile, 'utf8')) : [];
  for (const file of fs.readdirSync(directory).filter(f => /^\d+-.*\.sql$/.test(f)).sort()) {
    if (uploaded.includes(file)) continue;
    cli(['d1','execute','dms-test-db','--remote','--config','generated/publish-preview.json','--file',path.join(directory,file),'--yes']);
    uploaded.push(file);
    fs.writeFileSync(progressFile, JSON.stringify(uploaded));
    console.log('Uploaded part ' + uploaded.length);
  }
  const digest = crypto.createHash('sha256');
  let total = 0;
  for (let position = 0; position < manifest.chunks; position += 24) {
    const rows = query(`SELECT position,hex(payload) AS value FROM cf_project_chunks WHERE transfer_id=${quote(manifest.id)} AND position>=${position} AND position<${position + 24} ORDER BY position`);
    if (rows.length !== Math.min(24, manifest.chunks-position)) throw Error('Missing remote chunks.');
    for (let i=0; i<rows.length; i++) {
      if (rows[i].position !== position+i) throw Error('Invalid chunk order.');
      const payload = Buffer.from(rows[i].value, 'hex'); digest.update(payload); total += payload.length;
    }
    console.log('Verified chunks ' + Math.min(position+24, manifest.chunks) + '/' + manifest.chunks);
  }
  if (total !== manifest.bytes || digest.digest('hex') !== manifest.sha256) throw Error('Remote checksum mismatch.');
  query(`UPDATE cf_project_transfers SET verified=1 WHERE id=${quote(manifest.id)}`);
  fs.writeFileSync(path.join(directory, 'verified.json'), JSON.stringify({ id:manifest.id, sha256:manifest.sha256, verifiedAt:new Date().toISOString(), runtimeActivated:false },null,2));
  console.log(JSON.stringify({ verified: true, id: manifest.id, bytes: total, files: manifest.files.length, runtimeActivated:false }));
}
module.exports = { collectFiles, hash, CHUNK };
if (require.main === module) {
  const mode = process.argv[2];
  Promise.resolve().then(() => mode === 'prepare' ? prepare() : mode === 'upload' && process.argv[3] ? transfer(process.argv[3]) : Promise.reject(Error('Usage: project-transfer.cjs prepare | upload <generated directory>'))).catch(error => { console.error(error.message); process.exitCode = 1; });
}
