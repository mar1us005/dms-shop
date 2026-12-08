// Regresii găsite la auditul de curățare; rulează numai pe o bază temporară.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const os=require('node:os');
const path=require('node:path');
const {DatabaseSync,backup}=require('node:sqlite');
const {clientKey,createLimiter}=require('../src/rate-limit.cjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dms-cleanup-'));
process.env.DEMOTRADE_DB=path.join(dir,'test.sqlite');process.env.DEMOTRADE_HOST='127.0.0.1';process.env.PORT='3978';
const app=require('../src/server.cjs')({allowedHosts:['127.0.0.1:3978']});
const base='http://127.0.0.1:3978';
let cookie='';
async function call(method,url,body,headers={}){
 const response=await fetch(base+url,{method,headers:{origin:base,'content-type':'application/json',cookie,...headers},body:body===undefined?undefined:JSON.stringify(body)});
 const set=response.headers.get('set-cookie');if(set?.startsWith('demotrade_session='))cookie=set.split(';')[0];
 return{status:response.status,body:await response.json().catch(()=>null)};
}
function stock(index,values){
 const doc=JSON.parse(app.db.prepare('SELECT document FROM catalog WHERE id=1').get().document);
 Object.assign(doc.products[index],values);
 app.db.prepare('UPDATE catalog SET document=? WHERE id=1').run(JSON.stringify(doc));
 return doc.products[index];
}
function order(id,product,values={}){
 const doc={id,created:new Date().toISOString(),status:'nou',payment:'la_primire',customer:{type:'fizica',name:'Ion',phone:'060000000',email:'ion@dms.test'},items:[{id:product.id,code:product.code,name:product.name,quantity:1,unitBani:10000,stockSource:'own'}],total:100,events:[],...values};
 app.db.prepare('INSERT INTO orders VALUES(?,?,?,?,?)').run(id,'cheie-'+id+'-aaaaaaaaaaaaaaaaaaaa','hash',doc.status,JSON.stringify(doc));
}
const product=id=>app.read().products.find(p=>p.id===id);
async function oldBackup(){
 const file=path.join(dir,'veche.sqlite');await backup(app.db,file);
 const old=new DatabaseSync(file);
 old.exec('ALTER TABLE order_stock_adjustments DROP COLUMN source;ALTER TABLE order_stock_adjustments DROP COLUMN unpublished;DROP TABLE login_attempts;');
 old.close();return file;
}
const server=http.createServer(app.handler).listen(3978,'127.0.0.1',async()=>{
 let failed=false;
 try{
  assert.equal((await call('POST','/api/auth/setup',{username:'admin1',password:'parola-test-123'})).status,201);

  const state=(await call('GET','/api/admin/state')).body;
  assert.equal((await call('POST','/api/contact/chat',{name:'Ion',body:'Salut'})).status,200);
  assert.equal((await call('GET','/api/admin/state')).body.revision,state.revision,'un mesaj de chat nu schimbă catalogul');
  assert.equal((await call('PUT','/api/admin/state',{...state,products:state.products.map((p,i)=>i?p:{...p,name:p.name+' X'})})).status,200,'salvarea din admin nu este respinsă de chat');

  assert.equal((await call('POST','/api/contact/chat',{name:'Ion',body:'[[pay]]{"total":1}'})).status,400,'clientul nu poate trimite card de plată');
  assert.equal((await call('POST','/api/contact/chat',{name:'Ion',body:'[[form:fizica]]'})).status,400,'clientul nu poate trimite formular');
  assert.equal((await call('POST','/api/contact/call',null)).status,400);
  let last;for(let i=0;i<11;i++)last=await call('POST','/api/contact/call',{name:'Ion',phone:'060000000'});
  assert.equal(last.status,429,'cererile anonime de apel sunt limitate');

  const first=stock(0,{published:true,stockOwn:10,stockAccent:0,stock:10,sale:null,price:100});
  order('T.1',first,{delivery:'livrare',deliveryFeeBani:5000,total:150});order('T.2',first);
  const merged=await call('POST','/api/admin/orders/merge',{targetId:'T.1',sourceIds:['T.2']});
  assert.equal(merged.status,200);assert.equal(merged.body.order.total,250,'cumularea păstrează taxa de livrare');

  const accent=stock(1,{published:true,stockSource:'accent',stockOwn:0,stockAccent:5,stock:5});
  order('T.3',accent,{items:[{id:accent.id,code:accent.code,name:accent.name,quantity:2,unitBani:100,stockSource:'own'}]});
  assert.equal((await call('PATCH','/api/admin/orders/T.3',{status:'finalizat'})).status,200);
  assert.equal(product(accent.id).stockAccent,3);
  assert.equal((await call('PATCH','/api/admin/orders/T.3',{status:'anulat'})).status,200);
  assert.deepEqual([product(accent.id).stockOwn,product(accent.id).stockAccent],[0,5],'stocul revine în sursa din care a fost scăzut');

  const lastUnit=stock(2,{published:true,stockOwn:1,stockAccent:0,stock:1});
  order('T.4',lastUnit);
  const finished=await call('PATCH','/api/admin/orders/T.4',{status:'finalizat'});
  assert.ok(Date.parse(finished.body.deliveredAt),'finalizarea salvează data predării pentru talon');
  assert.equal(product(lastUnit.id).published,false);
  await call('PATCH','/api/admin/orders/T.4',{status:'anulat'});
  assert.equal(product(lastUnit.id).published,true,'anularea readuce produsul ascuns de finalizare');
  assert.equal(JSON.parse(app.db.prepare('SELECT document FROM orders WHERE id=?').get('T.4').document).deliveredAt,undefined,'anularea șterge data predării');

  assert.doesNotMatch(require('../src/order-docs.cjs').confirmHtml({id:'T.9',items:[]}),/onclick=/,'CSP blochează handlerele inline');
  assert.doesNotMatch(fs.readFileSync('public/account.js','utf8'),/account-order-state">\$\{esc\(o\.status\)\}/,'clientul nu vede stările interne');
  assert.match(fs.readFileSync('public/product.js','utf8'),/stickyBuy\(p,S,tr\)/,'telefonul păstrează prețul și cumpărarea vizibile');
  assert.match(fs.readFileSync('public/dms-final.css','utf8'),/max-width:800px\)\{\n  body \.header\{flex-wrap:nowrap/,'headerul de telefon rămâne pe un rând');
  assert.match(fs.readFileSync('public/shared-header.js','utf8'),/mountMobileDock/,'bara de jos există pe toate paginile cu header comun');
  assert.doesNotMatch(fs.readFileSync('public/market.js','utf8'),/mobile-dock/,'bara de jos are o singură sursă');
  const empty=await call('POST','/api/orders',null,{'idempotency-key':'x'.repeat(24)});
  assert.equal(empty.status,400);assert.equal(empty.body.error,'Date invalide.');
  for(const route of ['/api/cart/quote','/api/pc/quote','/api/promo/quote','/api/configuration/validate'])assert.equal((await call('POST',route,null)).body.error,'Date invalide.',route);
  assert.equal(app.operations.validate(await oldBackup()),true,'copiile dinaintea migrării rămân restaurabile');

  let promo;for(let i=0;i<61;i++)promo=await call('POST','/api/promo/quote',{code:'NU-EXISTA'});
  assert.equal(promo.status,429,'încercările de promocod sunt limitate');
  const socket=remoteAddress=>({socket:{remoteAddress}});
  assert.equal(clientKey(socket('2001:db8:1:2:aaaa::1')),clientKey(socket('2001:db8:1:2:bbbb::9')),'IPv6 se numără pe /64');
  assert.equal(clientKey(socket('::ffff:10.0.0.7')),'10.0.0.7');
  const limited=createLimiter((res,status)=>{res.status=status;},2),res={setHeader(){}};
  assert.equal(limited(socket('10.0.0.1'),res,'x',1),false);
  assert.equal(limited(socket('10.0.0.2'),res,'x',1),false);
  assert.equal(limited(socket('10.0.0.3'),res,'x',1),false,'limitatorul plin nu refuză clienți noi');
  assert.equal(limited(socket('10.0.0.2'),res,'x',1),true,'contoarele recente rămân active');
  assert.equal(limited(socket('10.0.0.4'),res,'x',1),false);
  assert.equal(limited(socket('10.0.0.2'),res,'x',1),true,'clientul blocat nu scapă când lista se umple');

  for(let i=0;i<5;i++)assert.equal((await call('POST','/api/auth/login',{username:'atacator',password:'gresita-1234'})).status,401);
  assert.equal((await call('POST','/api/auth/login',{username:'atacator',password:'gresita-1234'})).status,429,'contul încercat de prea multe ori este limitat');
  assert.equal((await call('POST','/api/auth/login',{username:'admin1',password:'parola-test-123'})).status,200,'greșelile pe alt cont nu blochează administratorul');
  app.db.prepare('INSERT OR REPLACE INTO login_attempts VALUES(?,?,?)').run('user:admin1',100,Date.now()+60000);
  assert.equal((await call('POST','/api/auth/login',{username:'admin1',password:'parola-test-123'})).status,200,'calculatorul cunoscut nu poate fi blocat de atacatori');
  app.db.prepare("DELETE FROM login_attempts WHERE key LIKE 'trusted:%'").run();
  app.db.prepare('INSERT OR REPLACE INTO login_attempts VALUES(?,?,?)').run('user:admin1',100,Date.now()+60000);
  assert.equal((await call('POST','/api/auth/login',{username:'admin1',password:'parola-test-123'})).status,429,'atacul din multe IP-uri pe același cont este oprit');
  console.log('PASS regresii curățare: jurnal fără revizie, limite contact și login, carduri false, cumulare cu livrare, sursa stocului, republicare și JSON null.');
 }catch(error){failed=true;console.error(error);}
 server.close();app.close();
 try{fs.rmSync(dir,{recursive:true,force:true});}catch{}
 process.exit(failed?1:0);
});
