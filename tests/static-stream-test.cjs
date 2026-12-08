'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http'),zlib=require('node:zlib');
const {sendFile}=require('../src/http-cache.cjs');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dms-stream-')),file=path.join(dir,'asset.bin'),binary=Buffer.alloc(1024*1024,123);fs.writeFileSync(file,binary);
 const text=path.join(dir,'asset.css');fs.writeFileSync(text,'body{color:red}\n'.repeat(200));
 const server=http.createServer((req,res)=>sendFile(req,res,{file:req.url==='/text'?text:file,type:req.url==='/text'?'text/css':'image/jpeg',etag:'asset-v1',size:binary.length}));
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port;
  const r=await fetch(base+'/binary');assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/jpeg');assert.equal(r.headers.get('content-length'),String(binary.length));assert.deepEqual(Buffer.from(await r.arrayBuffer()),binary);
  // A missing body source proves that HEAD/304 do not allocate or read it.
  fs.renameSync(file,file+'.held');
  const head=await fetch(base+'/binary',{method:'HEAD'});assert.equal(head.status,200);assert.equal((await head.arrayBuffer()).byteLength,0);assert.equal(head.headers.get('content-length'),String(binary.length));
  for(const tag of ['"asset-v1"','W/"asset-v1"','*'])assert.equal((await fetch(base+'/binary',{headers:{'If-None-Match':tag}})).status,304);
  const raw=await new Promise((resolve,reject)=>http.get(base+'/text',{headers:{'Accept-Encoding':'gzip'}},res=>{const chunks=[];res.on('data',b=>chunks.push(b));res.on('end',()=>resolve({headers:res.headers,body:Buffer.concat(chunks)}));}).on('error',reject));assert.equal(raw.headers['content-encoding'],'gzip');assert.deepEqual(zlib.gunzipSync(raw.body),fs.readFileSync(text));
  console.log('PASS static streaming: byte parity, MIME, lazy HEAD/304 and text gzip compatibility.');
 }finally{await new Promise(resolve=>server.close(resolve));assert.ok(dir.startsWith(path.resolve(os.tmpdir())+path.sep+'dms-stream-'));fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
