'use strict';
// Explicitly selected administrator hashes and permissions only. No sessions/customer data.
const fs=require('node:fs'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const db=new DatabaseSync(path.join(__dirname,'../data/demotrade.sqlite'),{readOnly:true});
const literal=value=>"'"+String(value).replaceAll("'","''")+"'";
try{
 db.exec('BEGIN');
 const users=db.prepare('SELECT id,username,salt,password_hash,role,active FROM admin_users ORDER BY id').all();
 const permissions=db.prepare('SELECT user_id,revision,document FROM operator_permissions').all();
 const sql=[fs.readFileSync(path.join(__dirname,'migrations/0002_admin_auth.sql'),'utf8')];
 if(!users.some(u=>u.active&&u.role==='admin'))throw Error('No active administrator');
 for(const user of users){
  if(!Number.isSafeInteger(user.id)||!['admin','user'].includes(user.role)||! /^[a-f0-9]{32}$/.test(user.salt)||! /^[a-f0-9]{128}$/.test(user.password_hash))throw Error('Unsupported administrator record');
  sql.push(`INSERT INTO cf_admin_users(id,username,salt,password_hash,role,active) VALUES(${user.id},${literal(user.username)},${literal(user.salt)},${literal(user.password_hash)},${literal(user.role)},${user.active?1:0});`);
 }
 for(const permission of permissions){
  if(!users.some(u=>u.id===permission.user_id))continue;
  const scopes=JSON.parse(permission.document);
  if(!Array.isArray(scopes)||scopes.some(s=>!['catalog','prices','orders','inventory','bundles','contact','design','technical'].includes(s)))throw Error('Unsupported permissions');
  if(!Number.isSafeInteger(permission.revision))throw Error('Invalid permission revision');
  sql.push(`INSERT INTO cf_operator_permissions VALUES(${permission.user_id},${permission.revision},${literal(JSON.stringify(scopes))});`);
 }
 const output=path.join(__dirname,'generated/admin-import.sql');
 fs.writeFileSync(output,sql.join('\n'),{mode:0o600});
 db.exec('COMMIT');
 console.log(JSON.stringify({administrators:users.length,permissionRecords:permissions.length,sessionsExported:0,passwordsInCleartext:0,remoteWrites:0}));
}finally{db.close();}
