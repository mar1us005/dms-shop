'use strict';
const fs=require('node:fs');
const path=require('node:path');
const zlib=require('node:zlib');
const {DatabaseSync}=require('node:sqlite');
const {hash}=require('./project-transfer.cjs');
const directory=path.resolve(process.argv[2]);
if(path.dirname(directory)!==path.join(__dirname,'generated'))throw Error('Generated directory required.');
const manifest=JSON.parse(fs.readFileSync(path.join(directory,'manifest.json'),'utf8'));
const db=new DatabaseSync(':memory:');
try{
  for(const file of fs.readdirSync(directory).filter(f=>/^\d+-.*\.sql$/.test(f)).sort()){
    const sql=fs.readFileSync(path.join(directory,file),'utf8');
    // Generated INSERTs are one per line; protect D1's statement limit.
    for(const line of sql.split('\n'))if(Buffer.byteLength(line)>99000)throw Error('Statement exceeds D1 limit.');
    db.exec(sql);
  }
  const rows=db.prepare('SELECT payload FROM cf_project_chunks WHERE transfer_id=? ORDER BY position').all(manifest.id);
  const packed=Buffer.concat(rows.map(r=>Buffer.from(r.payload)));
  if(rows.length!==manifest.chunks||hash(packed)!==manifest.sha256)throw Error('SQL round-trip mismatch.');
  const restored=JSON.parse(zlib.gunzipSync(packed));
  if(restored.files.length!==manifest.files.length)throw Error('File count mismatch.');
  for(const file of restored.files){
    const bytes=Buffer.from(file.base64,'base64');
    if(bytes.length!==file.bytes||hash(bytes)!==file.sha256)throw Error('File checksum mismatch.');
  }
  console.log(JSON.stringify({localRoundTrip:true,files:restored.files.length,chunks:rows.length,bytes:packed.length}));
}finally{db.close();}
