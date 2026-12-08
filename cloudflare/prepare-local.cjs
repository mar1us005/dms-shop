'use strict';
const fs=require('node:fs'),path=require('node:path');
const current=JSON.parse(fs.readFileSync(path.join(__dirname,'generated/current.json')));
const directory=path.resolve(current.directory);
if(!directory.startsWith(path.join(__dirname,'generated')+path.sep))throw Error('Invalid generated directory');
const docs=JSON.parse(fs.readFileSync(path.join(directory,'documents.json')));
const literal=value=>"'"+value.replaceAll("'","''")+"'";
const sql=[fs.readFileSync(path.join(__dirname,'migrations/0001_public_preview.sql'),'utf8'),'DELETE FROM preview_documents;'];
for(const doc of docs){
 if(Buffer.byteLength(doc.body)>=1900000)throw Error('Document exceeds D1 row limit');
 sql.push(`INSERT INTO preview_documents(path,content_type,body) VALUES(${literal(doc.path)},${literal(doc.content_type)},'');`);
 // Code point chunks avoid breaking surrogate pairs; conservative SQL size cap.
 const chars=Array.from(doc.body);
 for(let i=0;i<chars.length;i+=12000)sql.push(`UPDATE preview_documents SET body=body||${literal(chars.slice(i,i+12000).join(''))} WHERE path=${literal(doc.path)};`);
}
if(sql.some(s=>Buffer.byteLength(s)>100000))throw Error('SQL exceeds D1 statement limit');
fs.writeFileSync(path.join(__dirname,'generated/local-seed.sql'),sql.join('\n'));
const config={name:'dms-local-preview',main:path.join(__dirname,'src/worker.mjs'),compatibility_date:'2026-10-02',workers_dev:false,vars:{PREVIEW_MODE:'1'},assets:{directory:path.join(directory,'assets'),binding:'ASSETS',run_worker_first:true,html_handling:'none'},d1_databases:[{binding:'DB',database_name:'dms-test-db',database_id:'00000000-0000-0000-0000-000000000000'}]};
fs.writeFileSync(path.join(__dirname,'generated/local-preview.json'),JSON.stringify(config,null,2));
console.log('Local-only preview configuration and public seed prepared. No cloud resources changed.');
