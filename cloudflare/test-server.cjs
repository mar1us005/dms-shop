// Reverse-proxy the established original regression suites into real workerd.
// Each suite uses its own synthetic Durable Object; no real account is used.
const fs=require('node:fs'),crypto=require('node:crypto'),http=require('node:http'),path=require('node:path');
const create=require('../src/server.cjs');
const origin=process.env.DMS_CLOUD_TEST_URL,key=fs.readFileSync(path.join(__dirname,'generated/migration-key'),'utf8').trim();
const name='qa-'+crypto.randomUUID(),base=origin+'/__test/'+name;
fs.appendFileSync(path.join(__dirname,'generated/qa-objects.ndjson'),JSON.stringify({origin,name})+'\n');
const app=create();let ready=false;
const quote=x=>'"'+x.replaceAll('"','""')+'"';
async function send(value){const r=await fetch(base+'/__migration',{method:'POST',headers:{Authorization:'Bearer '+key},body:JSON.stringify(value)});if(!r.ok)throw Error('Fixture import '+r.status+' '+(await r.text()).slice(0,500));}
async function importFixture(){
 const tables=app.db.prepare("SELECT name,sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all();
 const manifest={id:crypto.randomUUID(),testFixture:true,tables:[],extraSchema:app.db.prepare("SELECT sql FROM sqlite_master WHERE type IN ('index','trigger') AND sql IS NOT NULL").all().map(x=>x.sql)};
 const batches=[];let batch=0;
 for(const t of tables){const columns=app.db.prepare('PRAGMA table_info('+quote(t.name)+')').all().map(c=>c.name),rows=app.db.prepare('SELECT '+columns.map(quote).join(',')+' FROM '+quote(t.name)+' ORDER BY rowid').all().map(r=>columns.map(c=>ArrayBuffer.isView(r[c])?{blob:Buffer.from(r[c]).toString('base64')}:r[c]));const sha=crypto.createHash('sha256');for(const row of rows)sha.update(JSON.stringify(row)+'\n');manifest.tables.push({...t,columns,rows:rows.length,sha256:sha.digest('hex')});if(rows.length)batches.push({action:'rows',id:manifest.id,batch:batch++,table:t.name,rows});}
 await send({action:'schema',manifest});for(const b of batches)await send(b);await send({action:'finish',id:manifest.id});ready=true;app.close();
}
http.createServer(async(req,res)=>{
 try{
  if(!ready){
   const {Outgoing}=await import('./src/http-bridge.mjs'),out=new Outgoing(false);
   await app.handler(req,out);if(req.url==='/api/auth/setup'&&out.statusCode===201)await importFixture();
   res.writeHead(out.statusCode,Object.fromEntries(out.headers));res.end(Buffer.concat(out.chunks));return;
  }
  const chunks=[];for await(const b of req)chunks.push(b);
  const headers={...req.headers,authorization:'Bearer '+key};delete headers.host;delete headers['content-length'];
  if(headers.origin===`http://127.0.0.1:${app.port}`)headers.origin=origin;
  const r=await fetch(base+req.url,{method:req.method,headers,redirect:'manual',body:['GET','HEAD'].includes(req.method)?undefined:Buffer.concat(chunks)});
  const responseHeaders=Object.fromEntries(r.headers);delete responseHeaders['content-encoding'];delete responseHeaders['content-length'];
  // Secure is correct online; the local test proxy uses ordinary HTTP cookies.
  if(responseHeaders['set-cookie'])responseHeaders['set-cookie']=responseHeaders['set-cookie'].replace(/; Secure/g,'');
  res.writeHead(r.status,responseHeaders);res.end(Buffer.from(await r.arrayBuffer()));
 }catch(e){console.error(e.message);res.writeHead(500,{'Content-Type':'application/json'});res.end(JSON.stringify({error:e.message}));}
}).listen(app.port,app.host,()=>console.log('Cloud fixture proxy ready'));
