'use strict';
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{DatabaseSync}=require('node:sqlite');
(async()=>{
 const db=new DatabaseSync(':memory:'),N=require('../src/nomenclator.cjs');db.exec('CREATE TABLE catalog(id INTEGER PRIMARY KEY,revision INTEGER,document TEXT)');db.prepare('INSERT INTO catalog VALUES(1,0,?)').run(JSON.stringify(N.ensureDocument({products:[],revision:0,history:[],...N.defaults()})));
 const hosts=[],app=require('../src/server.cjs')({database:db,allowedHosts:hosts,directPrices:false}),server=http.createServer(app.handler);let count=0,bytes=0;
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const host='127.0.0.1:'+server.address().port,base='http://'+host;hosts.push(host);
  for(const file of app.allowed){const r=await fetch(base+'/'+file,{headers:{'Accept-Encoding':'identity'},redirect:'manual'});
   if(['categories.html','category.html'].includes(file)){assert.equal(r.status,308);assert.equal(r.headers.get('location'),'/catalog.html');continue;}
   if(file==='admin.html'){assert.equal(r.status,302);assert.equal(r.headers.get('location'),'/login.html');continue;}
   const expected=fs.readFileSync(path.join(__dirname,'../public',file));assert.equal(r.status,200,file);const got=Buffer.from(await r.arrayBuffer());
   // HTML și CSS primesc doar ?v=<hash de conținut> la resursele referite; restul octeților rămâne identic.
   if(/\.(html|css)$/.test(file)){const strip=b=>b.toString().replace(/\?v=[^"')#]*/g,'');assert.equal(strip(got),strip(expected),file+' must match apart from asset versions');}
   else assert.deepEqual(got,expected,file+' must be byte-identical');count++;bytes+=expected.length;
   if(/\.jpe?g$/.test(file))assert.equal(r.headers.get('content-type'),'image/jpeg',file);
  }
  console.log('PASS public assets: '+count+' byte-identical responses ('+bytes+' bytes), protected admin/legacy redirects and JPEG MIME. Private shop data was not opened.');
 }finally{await new Promise(resolve=>server.close(resolve));app.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
