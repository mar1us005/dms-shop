'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {spawn}=require('node:child_process'),{once}=require('node:events');
const port=process.env.DMS_PC_TEST_PORT||'3161',dir=fs.mkdtempSync(path.join(os.tmpdir(),'dms-pcs-')),base='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['server.cjs'],{cwd:path.resolve(__dirname,'..'),windowsHide:true,stdio:['ignore','pipe','pipe'],env:{...process.env,PORT:port,DEMOTRADE_HOST:'127.0.0.1',DEMOTRADE_DB:path.join(dir,'test.sqlite')}});let cookie='';
async function call(route,method='GET',data,key=crypto.randomUUID()){const r=await fetch(base+route,{method,headers:{Origin:base,Cookie:cookie,'Content-Type':'application/json','Idempotency-Key':key},...(data?{body:JSON.stringify(data)}:{})});return{status:r.status,data:await r.json(),headers:r.headers};}
async function ok(route,method='GET',data,key){const r=await call(route,method,data,key);assert.ok(r.status>=200&&r.status<300,route+' '+JSON.stringify(r.data));return r.data;}
(async()=>{try{
 const migration=require('../scripts/migrate-pc-storage.cjs');const migrated=migration.prepare({subcategories:[{id:1,slug:'hard-disk-uri',typeKey:null},{id:2,slug:'hdd-externe',typeKey:null}],products:[{id:1,subcategoryId:1,type:'peripheral',stockOwn:7,price:99},{id:2,subcategoryId:2,type:'peripheral'}]});assert.equal(migrated.document.products[0].type,'ssd');assert.equal(migrated.document.products[0].stockOwn,7);assert.equal(migrated.document.products[0].price,99);assert.equal(migrated.document.products[1].type,'peripheral');assert.equal(migration.prepare(migrated.document).changed,0);
 await once(server.stdout,'data');assert.equal((await call('/api/admin/pcs')).status,401);const auth=await call('/api/auth/setup','POST',{username:'pcs.test',password:'PCs-test-only-12345'});cookie=auth.headers.get('set-cookie').split(';')[0];
 let state=await ok('/api/admin/state'),byType=Object.fromEntries(['cpu','board','ram','ssd','psu','case','cooler','monitor'].map(t=>[t,state.products.find(p=>p.type===t)]));
 for(const p of state.products){p.price=1000;p.sale=null;p.costOwn=100;p.stockOwn=20;p.stockAccent=0;p.stock=20;p.published=true;p.specValueIds=[];}
 const ram={...structuredClone(byType.ram),id:Math.max(...state.products.map(p=>p.id))+1,code:'QA-RAM-32',name:'RAM upgrade 32 GB',price:1500},ssd={...structuredClone(byType.ssd),id:Math.max(...state.products.map(p=>p.id))+2,code:'QA-SATA',name:'SSD SATA suplimentar',price:1200};state.products.push(ram,ssd);state=await ok('/api/admin/state','PUT',state);
 const specs={cpu:{socket:'AM5',integratedGraphics:true},board:{socket:'AM5',ramType:'DDR5',formFactor:'ATX',ramSlots:4,maxRam:128,nvmeSlots:2,sataPorts:1,cpuCodes:[byType.cpu.code]},ram:{ramType:'DDR5',modules:1,capacity:8},psu:{wattage:750,formFactor:'ATX'},case:{boardFormats:['ATX'],maxGpuLength:350,maxCoolerHeight:180,psuFormats:['ATX']},cooler:{sockets:['AM5'],height:160},ssd:{interface:'NVMe'}};
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aO2kAAAAASUVORK5CYII=','base64');
 for(const id of [ram.id,ssd.id]){const response=await fetch(base+'/api/admin/products/'+id+'/image',{method:'PUT',headers:{Origin:base,Cookie:cookie,'Content-Type':'image/png'},body:png});assert.equal(response.status,200);const p=state.products.find(p=>p.id===id),sub=state.subcategories.find(s=>s.id===p.subcategoryId);p.specValueIds=sub.specificationIds.map(sid=>state.specificationValues.find(v=>v.specificationId===sid)?.id).filter(Boolean);p.published=true;}
 state=await ok('/api/admin/state','PUT',state);
 for(const [type,values] of Object.entries(specs))await ok('/api/admin/products/'+byType[type].id+'/technical','PUT',{type,revision:0,values});
 await ok('/api/admin/products/'+ram.id+'/technical','PUT',{type:'ram',revision:0,values:{ramType:'DDR5',modules:1,capacity:32}});await ok('/api/admin/products/'+ssd.id+'/technical','PUT',{type:'ssd',revision:0,values:{interface:'SATA'}});
 const assembly={profile:'office',pricing:'manual',feeBani:0,parts:['cpu','board','ram','ssd','psu','case','cooler'].map(t=>({productId:byType[t].id,quantity:t==='ram'?2:1})),options:[{name:'Memorie RAM',mode:'replace',baseProductId:byType.ram.id,productIds:[ram.id]},{name:'SSD suplimentar',mode:'add',quantity:1,productIds:[ssd.id]}]};
 const created=await ok('/api/admin/pcs','PUT',{revision:state.revision,code:'QA-PC',name:'PC Office QA',spec:'PC compus pentru test',price:9000,published:true,assembly});const id=created.id;
 let catalog=await ok('/api/products'),p=catalog.products.find(p=>p.id===id);assert.equal(p.type,'pc');assert.equal(p.stock,10);assert.ok(!JSON.stringify(p).includes('costOwn'));
 assert.ok(catalog.nomenclator.categories.some(c=>c.slug==='calculatoare'));assert.equal(catalog.nomenclator.pcProfiles.length,3);
 const choices={'option-0':ram.id,'option-1':ssd.id},q=await ok('/api/pc/quote','POST',{id,choices});assert.equal(q.totalBani,1120000);assert.ok(q.parts.some(x=>x.id===ram.id&&x.quantity===2));assert.ok(!q.parts.some(x=>x.id===byType.ram.id));assert.equal(q.parts.reduce((s,x)=>s+x.lineTotalBani,0),q.totalBani);
 const engine=require('../src/assembled-pcs.cjs');assert.throws(()=>engine.definition({...assembly,parts:assembly.parts.map(x=>({...x,quantity:x.productId===byType.cpu.id?2:x.quantity}))},catalog.products),/singură/);
 const insufficient=structuredClone(catalog.products);insufficient.find(x=>x.id===byType.board.id).technical.maxRam=32;assert.throws(()=>engine.quote(p,choices,insufficient,catalog.nomenclator),/RAM/);
 const extra=structuredClone(p);extra.assembly.options[1].quantity=2;assert.throws(()=>engine.quote(extra,choices,catalog.products,catalog.nomenclator),/porturi/);
 const crossStorage=structuredClone(catalog.products),crossNom=structuredClone(catalog.nomenclator);crossStorage.find(x=>x.id===ssd.id).subcategoryId=999;crossNom.subcategories.push({id:999,typeKey:'ssd',specificationIds:[]});assert.equal(engine.quote(p,choices,crossStorage,crossNom).totalBani,1120000);
 assert.equal((await call('/api/pc/quote','POST',{id,choices:{unknown:ram.id}})).status,400);assert.equal((await call('/api/pc/quote','POST',{id,choices:{'option-0':ssd.id}})).status,400);
 const customer={type:'fizica',name:'Client PC QA',phone:'060123456',email:'qa@example.test'},body={customer,payment:'la_primire',delivery:'ridicare',bundles:[],items:[{id,choices,quantity:1,unitBani:q.totalBani},{id,choices:{},quantity:1,unitBani:900000}]};
 assert.equal((await call('/api/orders','POST',{...body,items:[{id,choices,quantity:1,unitBani:1}]})).status,400);
 assert.equal((await call('/api/orders','POST',{...body,items:[...body.items,{id:byType.cpu.id,quantity:19,unitBani:100000}]})).status,400);
 const key=crypto.randomUUID(),order=await ok('/api/orders','POST',body,key);assert.equal(order.total,20200);assert.equal((await call('/api/orders','POST',body,key)).status,200);
 let stored=(await ok('/api/admin/orders')).orders.find(x=>x.id===order.id);assert.equal(stored.cartLines.length,2);assert.ok(stored.cartLines.every(x=>x.kind==='pc'));assert.ok(!stored.items.some(x=>x.id===id));assert.equal(stored.items.find(x=>x.id===byType.cpu.id).quantity,2);
 await ok('/api/admin/orders/'+order.id,'PATCH',{status:'finalizat',expectedStatus:'nou'});await ok('/api/admin/orders/'+order.id,'PATCH',{status:'finalizat',expectedStatus:'finalizat'});
 let stock=(await ok('/api/admin/inventory')).products;assert.equal(stock.find(x=>x.id===byType.cpu.id).available,18);assert.equal(stock.find(x=>x.id===ram.id).available,18);assert.equal(stock.find(x=>x.id===byType.ram.id).available,18);
 state=await ok('/api/admin/state');assert.equal(state.products.find(p=>p.id===id).cost,800);assert.equal(state.products.find(p=>p.id===id).stock,9);
 await ok('/api/admin/bundles','PUT',{name:'PC plus monitor QA',revision:0,enabled:true,parts:[{productId:id,quantity:1,gift:false,priceBani:850000},{productId:byType.monitor.id,quantity:1,gift:true}]});
 const offer=(await ok('/api/bundles')).bundles.find(x=>x.name==='PC plus monitor QA');assert.equal(offer.commercialItems.length,2);assert.ok(offer.commercialItems.some(x=>x.id===id));assert.ok(!offer.items.some(x=>x.id===id));assert.equal(offer.items.reduce((s,x)=>s+x.lineTotalBani,0),850000);
 const packaged=await ok('/api/orders','POST',{...body,items:[],bundles:[{id:offer.id,quantity:1,revision:offer.revision,totalBani:offer.totalBani}]});await ok('/api/admin/orders/'+packaged.id,'PATCH',{status:'finalizat',expectedStatus:'nou'});stock=(await ok('/api/admin/inventory')).products;assert.equal(stock.find(x=>x.id===byType.cpu.id).available,17);assert.equal(stock.find(x=>x.id===byType.monitor.id).available,19);
 state=await ok('/api/admin/state');const profiles=state.pcProfiles.map(p=>({...p,productIds:p.id==='custom'?[]:[byType.cpu.id],recommended:{},requiredStepIds:[]}));await ok('/api/admin/pc-profiles','PUT',{revision:state.revision,profiles});
 const rejected=await ok('/api/configuration/validate','POST',{selection:{cpu:ram.id},profile:'office',cart:{}});assert.ok(rejected.errors.length);assert.equal((await call('/api/configuration/validate','POST',{selection:{},profile:'bad'})).status,400);
 // The same stock engine is used by administrator orders and customized bundles.
 const manual=await ok('/api/admin/orders','POST',{customer:body.customer,payment:'la_primire',items:[{id,quantity:1,unitBani:900000}]});
 let manualDoc=(await ok('/api/admin/orders')).orders.find(x=>x.id===manual.id);assert.equal(manualDoc.cartLines[0].kind,'pc');assert.ok(!manualDoc.items.some(x=>x.id===id));
 await ok('/api/admin/orders/'+manual.id,'PATCH',{status:'finalizat',expectedStatus:'nou'});
 const afterManual=(await ok('/api/admin/inventory')).products.find(x=>x.id===byType.cpu.id).available;await ok('/api/admin/orders/'+manual.id,'PATCH',{status:'anulat',expectedStatus:'finalizat'});assert.equal((await ok('/api/admin/inventory')).products.find(x=>x.id===byType.cpu.id).available,afterManual+1);
 await ok('/api/admin/bundles','PUT',{name:'PC personalizabil QA',revision:0,enabled:true,parts:[{productId:id,quantity:1,gift:false,priceBani:850000,customizable:true},{productId:byType.monitor.id,quantity:1,gift:true}]});
 const cb=(await ok('/api/bundles')).bundles.find(x=>x.name==='PC personalizabil QA'),pcChoices={[id]:{'option-0':ram.id,'option-1':ssd.id}},cq=await ok('/api/bundles/quote','POST',{id:cb.id,pcChoices});
 assert.equal(cq.totalBani,1070000);assert.ok(cq.items.some(x=>x.id===ssd.id));assert.ok(!cq.items.some(x=>x.id===byType.ram.id));
 const customOrder=await ok('/api/orders','POST',{...body,items:[],bundles:[{id:cb.id,quantity:1,revision:cq.revision,totalBani:cq.totalBani,pcChoices}]});
 const customDoc=(await ok('/api/admin/orders')).orders.find(x=>x.id===customOrder.id);assert.deepEqual(customDoc.cartLines[0].pcChoices,pcChoices);
 assert.equal((await call('/api/cart/quote','POST',{items:[{id,quantity:1,unitBani:1120000,choices:pcChoices[id],pcRevision:'stale'}],bundles:[]})).status,400);
 // Verified physical costs support dealer attribution without exposing cost information.
 let content=await ok('/api/admin/site-content');await ok('/api/admin/site-content','PUT',{...content,store:{...content.storeDefaults,vatStatus:'not-registered'}});
 const dealer=await ok('/api/admin/partners/save','POST',{revision:0,name:'PC dealer QA',active:true,contact:''});
 await ok('/api/admin/partners/code','POST',{revision:0,code:'PCQA3',partnerId:dealer.id,active:true,discountBps:300,floorBps:500,productIds:[id],start:'2020-01-01',end:'2099-01-01'});
 for(const part of q.parts)await ok('/api/admin/partners/cost','POST',{productId:part.id,source:'own',netCostBani:10000});
 const pq=await ok('/api/promo/quote','POST',{code:'PCQA3',items:[{id,quantity:1,choices:pcChoices[id]}],bundles:[]});assert.ok(pq.discountBani>0);assert.deepEqual(pq.cartLines[0].choices,pcChoices[id]);assert.ok(!JSON.stringify(pq).includes('netCostBani'));
 const discounted=await ok('/api/orders','POST',{...body,items:[{id,quantity:1,unitBani:1120000,choices:pcChoices[id],pcRevision:q.revision}],bundles:[],promoCode:'PCQA3',promoQuoteId:pq.quoteId});assert.equal(discounted.total,pq.totalBani/100);
 assert.ok((await ok('/api/admin/partners')).sales.some(x=>x.orderId===discounted.id));
 // B2B quotes use separate USD prices, while orders retain MDL and an FX snapshot.
 const registration=await call('/api/customer/register','POST',{name:'PC Partner QA',email:'pc@example.test',password:'PC-partner-only-12345'});assert.equal(registration.status,201);
 let panel=await ok('/api/admin/customers'),client=panel.customers.find(x=>x.email==='pc@example.test');await ok('/api/admin/customers/save','POST',{...client,b2b:true,active:true});
 const ids=new Set([id,...assembly.parts.map(x=>x.productId),ram.id,ssd.id]);await ok('/api/admin/customers/prices','POST',{revision:0,rate:200000,prices:[...ids].map(productId=>({productId,usdCents:productId===id?50000:5000}))});
 const login=await call('/api/customer/login','POST',{email:'pc@example.test',password:'PC-partner-only-12345'}),adminCookie=cookie;cookie=adminCookie+'; '+login.headers.get('set-cookie').split(';')[0];
 const b2b=await ok('/api/pc/quote','POST',{id,choices:{'option-1':ssd.id}});assert.equal(b2b.totalBani,1100000);
 const b2bOrder=await ok('/api/orders','POST',{...body,items:[{id,quantity:1,unitBani:b2b.totalBani,pcRevision:b2b.revision,choices:{'option-1':ssd.id}}],bundles:[],pricingRevision:1});cookie=adminCookie;
 const bd=(await ok('/api/admin/orders')).orders.find(x=>x.id===b2bOrder.id);assert.equal(bd.b2b.items[0].usdCents,55000);assert.equal(bd.b2b.rate,200000);assert.equal(bd.cartLines[0].kind,'pc');
 console.log('PASS assembled PCs: admin creation/orders, physical stock/cost, approved RAM/SSD choices, compatibility, exact allocation, mixed variants, stale/forged quote rejection, idempotent finalization, customized PC bundles, profiles, dealer discount/attribution and separate B2B USD/FX snapshots.');
 if(process.env.DMS_PC_UI_FIXTURE==='1'){console.log('UI fixture '+base+' PC '+id+' admin pcs.test / PCs-test-only-12345');await new Promise(()=>{});}
}finally{server.kill();}})().catch(e=>{console.error(e);process.exitCode=1;});
