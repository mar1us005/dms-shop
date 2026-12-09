'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {spawn}=require('node:child_process'),{once}=require('node:events'),{DatabaseSync}=require('node:sqlite');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dms-partners-test-')),dbPath=path.join(dir,'test.sqlite'),base='http://127.0.0.1:3123';
const server=spawn(process.execPath,['server.cjs'],{cwd:path.resolve(__dirname,'..'),windowsHide:true,stdio:['ignore','pipe','pipe'],env:{...process.env,PORT:'3123',DEMOTRADE_HOST:'127.0.0.1',DEMOTRADE_DB:dbPath}});
let cookie='';
async function call(route,method='GET',data,auth=cookie,key){const r=await fetch(base+route,{method,headers:{Origin:base,Cookie:auth,'Content-Type':'application/json',...(key?{'Idempotency-Key':key}:{})},...(data?{body:JSON.stringify(data)}:{})});const b=await r.json();return{status:r.status,data:b,headers:r.headers};}
async function ok(route,method='GET',data){const r=await call(route,method,data);assert.ok(r.status>=200&&r.status<300,route+' '+JSON.stringify(r.data));return r.data;}
(async()=>{try{
 await once(server.stdout,'data');const auth=await call('/api/auth/setup','POST',{username:'partners.test',password:'Testing-Only-12345'},'');assert.equal(auth.status,201);cookie=auth.headers.get('set-cookie').split(';')[0];
 let content=await ok('/api/admin/site-content');await ok('/api/admin/site-content','PUT',{...content,store:{...content.storeDefaults,vatStatus:'not-registered'}});
 let settings=await ok('/api/admin/business');assert.equal(settings.brand,'DMS');settings=await ok('/api/admin/business','PUT',{...settings,brand:'Magazin Test',orderPrefix:'TEST',delivery:true,deliveryFeeBani:2500});assert.equal((await call('/api/admin/business','PUT',{...settings,revision:0})).status,409);assert.equal((await call('/api/admin/business','PUT',{...settings,logo:'javascript:alert(1)'})).status,400);
 let state=await ok('/api/admin/state');for(const p of state.products.slice(0,2)){p.price=1000;p.sale=null;p.costOwn=p.id===1?900:940;p.stockOwn=10;p.stock=10;}state=await ok('/api/admin/state','PUT',state);
 const p=await ok('/api/admin/partners/save','POST',{revision:0,name:'Partener test',contact:'dealer@example.test',active:true});
 const rule={code:'TEST3',partnerId:p.id,revision:0,active:true,discountBps:300,floorBps:500,start:new Date(Date.now()-60000).toISOString(),end:new Date(Date.now()+86400000).toISOString(),maxUses:0,perCustomer:1,rewardMode:'margin',rewardBps:1000,holdDays:14,productIds:[],excludedIds:[],categoryIds:[]};
 await ok('/api/admin/partners/code','POST',rule);
 const quoteData={code:'test3',items:[{id:1,quantity:1},{id:2,quantity:1}]};
 let q=await ok('/api/promo/quote','POST',quoteData);assert.equal(q.discountBani,0,'unverified costs cannot discount');assert.ok(!JSON.stringify(q).includes('netCostBani'),'costs are private');
 for(const id of [1,2])await ok('/api/admin/partners/cost','POST',{productId:id,source:'own',netCostBani:id===1?90000:94000});
 q=await ok('/api/promo/quote','POST',quoteData);assert.equal(q.discountBani,3000);assert.equal(q.totalBani,197000);assert.equal(q.items[1].discountBani,0,'5% floor is after discount');
 const payload={customer:{type:'fizica',name:'Test Client',phone:'060123456',email:'client@example.test'},payment:'la_primire',delivery:'ridicare',items:[{id:1,quantity:1,unitBani:100000},{id:2,quantity:1,unitBani:100000}],promoCode:q.code,promoQuoteId:q.quoteId};
 const key=crypto.randomUUID(),placed=await call('/api/orders','POST',payload,'',key);assert.equal(placed.status,201,JSON.stringify(placed.data));assert.equal(placed.data.total,1970);assert.match(placed.data.id,/^TEST\./);assert.equal((await call('/api/orders','POST',payload,'',key)).status,200);
 assert.equal((await call('/api/orders','POST',payload,'',crypto.randomUUID())).status,400,'per customer limit');
 assert.equal((await call('/api/orders','POST',{...payload,customer:{...payload.customer,phone:'+37360123456'}},'',crypto.randomUUID())).status,400,'international phone variant shares limit');
 const order=(await ok('/api/admin/orders')).orders.find(x=>x.id===placed.data.id);assert.equal(order.seller.brand,'Magazin Test');assert.equal(order.items.reduce((s,l)=>s+l.lineTotalBani,0),197000);assert.equal(order.promotion.code,'TEST3');
 assert.equal((await call('/api/admin/orders/'+order.id,'PUT',{...order,customer:order.customer})).status,400,'no silent repricing');
 assert.equal((await call('/api/admin/orders/'+order.id,'DELETE')).status,409,'active attribution cannot be deleted');
 const settle=(kind,extra={})=>ok('/api/admin/partners/settle','POST',{orderId:order.id,kind,note:'Test intern',requestKey:crypto.randomUUID(),...extra});
 await settle('payment',{amountBani:197000});assert.equal((await call('/api/admin/partners/settle','POST',{orderId:order.id,kind:'payment',amountBani:1,note:'test',requestKey:crypto.randomUUID()})).status,400,'no overpayment');
 await ok('/api/admin/orders/'+order.id,'PATCH',{status:'finalizat',expectedStatus:'nou'});await settle('delivered');
 assert.equal((await call('/api/admin/partners/settle','POST',{orderId:order.id,kind:'reward-approved',amountBani:700,note:'test',requestKey:crypto.randomUUID()})).status,400,'wait period');
 const inspect=new DatabaseSync(dbPath,{timeout:5000});const e=inspect.prepare('SELECT id,document FROM settlement_events').all().find(r=>JSON.parse(r.document).kind==='delivered'),ev=JSON.parse(e.document);ev.at=new Date(Date.now()-15*86400000).toISOString();inspect.prepare('UPDATE settlement_events SET document=? WHERE id=?').run(JSON.stringify(ev),e.id);inspect.close();
 await settle('reward-approved',{amountBani:700});await settle('reward-paid',{amountBani:700});await settle('refund',{items:[{id:1,quantity:1}]});let report=await ok('/api/admin/partners');assert.equal(report.sales[0].balanceBani,-700,'refund reverses commission');assert.equal(report.sales[0].refundBani,97000);
 const access=await ok('/api/admin/partners/access','POST',{partnerId:p.id});const portal=await fetch(base+'/api/partner-portal',{headers:{Authorization:'Bearer '+access.token}});assert.equal(portal.status,200);const portalText=await portal.text();assert.ok(!portalText.includes('client@example.test'));assert.ok(!portalText.includes('netCost'));await ok('/api/admin/partners/access','POST',{partnerId:p.id,revoke:true});assert.equal((await fetch(base+'/api/partner-portal',{headers:{Authorization:'Bearer '+access.token}})).status,401);
 // Cost changes invalidate quotes and verification.
 state=await ok('/api/admin/state');state.products[0].costOwn=920;await ok('/api/admin/state','PUT',state);const stale=await call('/api/orders','POST',{...payload,customer:{...payload.customer,phone:'060999999'}},'',crypto.randomUUID());assert.equal(stale.status,400);q=await ok('/api/promo/quote','POST',quoteData);assert.equal(q.discountBani,0);
 assert.equal((await call('/api/admin/partners','GET',undefined,'')).status,401);
 console.log('PASS platform + partners: settings, ACL, real cost requirement, post-discount margin, private costs, atomic attribution, idempotency, limits, locked history, payments, hold period, refund clawback, portal privacy/revocation, stale quote/cost rejection.');
}finally{const done=once(server,'exit');server.kill();await done;}})().catch(e=>{console.error(e);process.exitCode=1;});
