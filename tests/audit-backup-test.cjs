const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const snapshot=require('../scripts/database-snapshot.cjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dms-audit-backup-'));
let db;
try{
 const source=path.join(dir,'source.sqlite'),backup=path.join(dir,'backup.sqlite'),restored=path.join(dir,'restored.sqlite');
 db=new DatabaseSync(source);db.exec('PRAGMA journal_mode=WAL;CREATE TABLE catalog(id INTEGER PRIMARY KEY,document TEXT)');
 const event={time:'2026-09-28',operator:'test',title:'Test audit',changes:[]};
 db.prepare('INSERT INTO catalog VALUES(1,?)').run(JSON.stringify({history:[event]}));
 require('../src/audit-history.cjs')(db);
 db.prepare('UPDATE catalog SET document=?').run(JSON.stringify({history:[]}));
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM audit_history').get().n,1);
 assert.throws(()=>db.exec('DELETE FROM audit_history'));
 assert.throws(()=>db.exec("UPDATE audit_history SET event='{}'"));
 snapshot(source,backup);snapshot(backup,restored);
 assert.throws(()=>snapshot(source,backup));
 const copy=new DatabaseSync(restored,{readOnly:true});
 assert.equal(copy.prepare('SELECT COUNT(*) AS n FROM audit_history').get().n,1);
 assert.equal(copy.prepare('PRAGMA integrity_check').get().integrity_check,'ok');copy.close();
 console.log('PASS audit + backup: archive survives clear, mutation denied, live WAL backup, restore to new file, overwrite denied.');
}finally{db?.close();fs.rmSync(dir,{recursive:true,force:true});}
