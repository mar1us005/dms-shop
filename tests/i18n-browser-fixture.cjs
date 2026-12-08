'use strict';
// Explicit local-only, in-memory browser fixture. Never mounted by the real server.
const {DatabaseSync}=require('node:sqlite'),http=require('node:http'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const db=new DatabaseSync(':memory:'),N=require('../src/nomenclator.cjs'),sandbox={window:{}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../public/catalog-seed.js'),'utf8'),sandbox);
const fixtureProducts=sandbox.window.DEMOTRADE_SEED.map(p=>({...p,code:'TEST-'+p.id,published:true,sale:null}));
// Optional UI-only variants exercise four-column comparison without touching shop data.
if(process.env.DMS_FIXTURE_COMPARISON==='1'){const cpu=fixtureProducts.find(p=>p.type==='cpu');for(let i=1;i<=3;i++)fixtureProducts.push({...cpu,id:120+i,code:'QA-CPU-'+i,name:cpu.name+' — Performance Edition '+i,price:cpu.price+i*100,technical:{...cpu.technical,cores:8+i*2}});}
db.exec('CREATE TABLE catalog(id INTEGER PRIMARY KEY,revision INTEGER,document TEXT)');db.prepare('INSERT INTO catalog VALUES(1,0,?)').run(JSON.stringify(N.ensureDocument({products:fixtureProducts,revision:0,history:[],...N.defaults()})));
const app=require('../src/server.cjs')({database:db,allowedHosts:['localhost:3139','127.0.0.1:3139'],directPrices:false});let cookie='',customerCookie='';
const checks={orderPosts:0,payPosts:0,callPosts:0,messagePosts:0,profilePosts:0};
const server=http.createServer((req,res)=>{
 if(req.method==='GET'&&req.url==='/__fixture-checks'){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(checks));return;}
 if(req.method==='POST'){
  const counter=req.url.startsWith('/api/orders')?'orderPosts':req.url.startsWith('/api/pay/')?'payPosts':req.url==='/api/contact/call'?'callPosts':/^\/api\/contact\/chat(?:$|\/[^/]+\/messages(?:\?|$))/.test(req.url)?'messagePosts':req.url==='/api/customer/profile'?'profilePosts':null;
  if(counter){checks[counter]++;res.writeHead(403,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Submissions are blocked in this browser fixture.'}));return;}
 }
 if(req.url==='/__fixture-login'||req.url==='/__fixture-customer'){const customer=req.url.endsWith('customer'),value=customer?customerCookie:cookie;if(!value){res.writeHead(503);res.end();return;}res.writeHead(302,{'Set-Cookie':value,Location:customer?'/ru/account.html':'/admin.html#settings'});res.end();return;}
 app.handler(req,res);
});
server.listen(3139,'127.0.0.1',async()=>{const post=(path,body)=>fetch('http://127.0.0.1:3139'+path,{method:'POST',headers:{Origin:'http://127.0.0.1:3139','Content-Type':'application/json'},body:JSON.stringify(body)});const r=await post('/api/auth/setup',{username:'fixture-only',password:'Local-fixture-only-2026!'});if(r.status!==201)throw Error(await r.text());cookie=r.headers.get('set-cookie').split(';')[0]+'; Path=/; HttpOnly; SameSite=Strict';const c=await post('/api/customer/register',{name:'Client Test',email:'language-fixture@example.test',password:'Local-fixture-customer-only!'});if(c.status!==201)throw Error(await c.text());customerCookie=c.headers.get('set-cookie').split(';')[0]+'; Path=/; HttpOnly; SameSite=Strict';console.log('ISOLATED fixture ready: http://localhost:3139/__fixture-login; customer: /__fixture-customer; order submission blocked.');});
process.on('SIGTERM',()=>server.close(()=>{app.close();process.exit();}));
