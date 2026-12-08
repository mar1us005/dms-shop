'use strict';
// Performanță: JSON comprimat, resurse versionate după conținut (immutable doar la hash-ul curent),
// magazinul nu mai încarcă admin.css, mascotele sunt WebP.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),zlib=require('node:zlib'),{DatabaseSync}=require('node:sqlite');
const pub=path.join(__dirname,'../public');
(async()=>{
 // Modulul pe un folder temporar: hash-ul urmează conținutul, nu data sau ?v= scris de mână.
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dms-assets-'));
 try{
  fs.mkdirSync(path.join(dir,'assets'));fs.writeFileSync(path.join(dir,'a.js'),'one');fs.writeFileSync(path.join(dir,'assets/x.webp'),'img1');
  fs.writeFileSync(path.join(dir,'s.css'),"b{background:url('assets/x.webp')}i{background:url(data:image/png;base64,AA)}");
  const A=require('../src/asset-version.cjs')(dir,new Set(['a.js','s.css','assets/x.webp']));
  const page='<script src="/a.js?v=manual"></script><link rel="stylesheet" href="s.css"><img src="assets/x.webp"><a href="a.js">x</a><script src="missing.js?v=1"></script>';
  const out=A.html(page),va=A.version('a.js'),vs=A.version('s.css');
  assert.match(va,/^[a-f0-9]{16}$/);
  assert.ok(out.includes(`src="/a.js?v=${va}"`)&&out.includes(`href="s.css?v=${vs}"`),'scripturile și foile de stil primesc hash-ul conținutului');
  assert.ok(out.includes('<img src="assets/x.webp">')&&out.includes('<a href="a.js">')&&out.includes('missing.js?v=1'),'imaginile, linkurile și fișierele nepermise rămân neatinse');
  const sheet=A.css('s.css').bytes.toString();
  assert.match(sheet,/url\('assets\/x\.webp\?v=[a-f0-9]{16}'\)/);assert.ok(sheet.includes('url(data:image/png;base64,AA)'));
  assert.ok(A.current('a.js','/a.js?v='+va)&&!A.current('a.js','/a.js?v=manual')&&!A.current('a.js','/a.js'));
  fs.writeFileSync(path.join(dir,'assets/x.webp'),'img2-schimbat');
  assert.notEqual(A.version('s.css'),vs,'CSS-ul primește alt hash când se schimbă o imagine referită');
  fs.writeFileSync(path.join(dir,'a.js'),'two!');assert.notEqual(A.version('a.js'),va,'alt conținut, alt hash');
 }finally{fs.rmSync(dir,{recursive:true,force:true});}

 // Paginile magazinului: fără admin.css, cu shop-forms.css în același loc din cascadă.
 const shopPages=fs.readdirSync(pub).filter(f=>f.endsWith('.html')&&!['admin.html','login.html'].includes(f));
 for(const file of shopPages){
  const html=fs.readFileSync(path.join(pub,file),'utf8');
  assert.ok(!/href="admin\.css/.test(html),file+' nu încarcă admin.css');
  const sheets=[...html.matchAll(/<link rel="stylesheet" href="([^"?]+)/g)].map(m=>m[1]);
  if(sheets.includes('shop-forms.css'))assert.equal(sheets[sheets.indexOf('shop-forms.css')-1],'styles.css',file+': shop-forms.css stă unde era admin.css');
 }
 const forms=fs.readFileSync(path.join(pub,'shop-forms.css'),'utf8');
 assert.ok(forms.length<8000&&/\.sr-only\{/.test(forms)&&/@keyframes chat-pane/.test(forms)&&!/admin-body/.test(forms));
 for(const name of ['dms-golden-chat-web-v2','dms-terrier-showroom-web-v2','dms-wave-reference-v2'])assert.ok(fs.statSync(path.join(pub,'assets/mascot',name+'.webp')).size<80000);
 assert.ok(fs.statSync(path.join(pub,'favicon.png')).size<40000,'favicon-ul nu mai are 1024 px');

 // Serverul: JSON comprimat, HTML versionat, immutable doar la hash-ul curent.
 const db=new DatabaseSync(':memory:'),N=require('../src/nomenclator.cjs');db.exec('CREATE TABLE catalog(id INTEGER PRIMARY KEY,revision INTEGER,document TEXT)');db.prepare('INSERT INTO catalog VALUES(1,0,?)').run(JSON.stringify(N.ensureDocument({products:[],revision:0,history:[],...N.defaults()})));
 const hosts=[],app=require('../src/server.cjs')({database:db,allowedHosts:hosts,directPrices:false}),server=http.createServer(app.handler);
 const get=(url,headers={})=>new Promise((resolve,reject)=>http.get(url,{headers:{Host:hosts[0],...headers}},res=>{const c=[];res.on('data',b=>c.push(b));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(c)}));}).on('error',reject));
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port;hosts.push('127.0.0.1:'+server.address().port);
  const nom=await get(base+'/api/nomenclator',{'Accept-Encoding':'gzip, deflate, br'});
  assert.equal(nom.headers['content-encoding'],'br');assert.equal(nom.headers['cache-control'],'no-store');
  const plain=await get(base+'/api/nomenclator');assert.equal(plain.headers['content-encoding'],undefined);
  assert.deepEqual(JSON.parse(zlib.brotliDecompressSync(nom.body)),JSON.parse(plain.body));
  assert.ok(nom.body.length*3<plain.body.length,'nomenclatorul comprimat e de cel puțin 3 ori mai mic');
  const home=(await get(base+'/ro/')).body.toString();
  const ref=home.match(/href="(dms-final\.css)\?v=([a-f0-9]{16})"/);assert.ok(ref,'homepage cere dms-final.css cu hash');
  assert.ok(/src="app\.js\?v=[a-f0-9]{16}"/.test(home)&&/inter-variable\.woff2\?v=[a-f0-9]{16}/.test(home));
  const fresh=await get(base+'/ro/dms-final.css?v='+ref[2]);assert.equal(fresh.headers['cache-control'],'public, max-age=31536000, immutable');
  const old=await get(base+'/ro/dms-final.css?v=20261103-fixes1');assert.equal(old.headers['cache-control'],'no-cache','un ?v= vechi nu se păstrează un an');
  const font=fresh.body.toString().match(/inter-variable\.woff2\?v=([a-f0-9]{16})/);
  if(font)assert.equal(font[1],home.match(/inter-variable\.woff2\?v=([a-f0-9]{16})/)[1],'preload și @font-face cer același URL');
  const css=await get(base+'/dms-final.css?v='+ref[2],{'Accept-Encoding':'br'});assert.equal(css.headers['content-encoding'],'br');
  console.log('PASS asset versions: JSON br/gzip, hash de conținut în HTML/CSS, immutable doar la hash curent, fără admin.css în magazin, mascote WebP.');
 }finally{await new Promise(resolve=>server.close(resolve));app.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
