'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {spawn}=require('node:child_process'),{once}=require('node:events');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dms-document-routes-')),base='http://127.0.0.1:3143';
const child=spawn(process.execPath,['server.cjs'],{cwd:path.resolve(__dirname,'..'),windowsHide:true,stdio:['ignore','pipe','pipe'],env:{...process.env,PORT:'3143',DEMOTRADE_DB:path.join(dir,'fixture.sqlite'),DEMOTRADE_HOST:'127.0.0.1',DMS_CLOUD_TEST_URL:''}});let cookie='';
async function raw(route,method='GET',data){return fetch(base+route,{method,headers:{Origin:base,Cookie:cookie,'Content-Type':'application/json','Idempotency-Key':crypto.randomUUID()},body:data?JSON.stringify(data):undefined});}
async function api(route,method='GET',data){const r=await raw(route,method,data),value=await r.json();assert.ok(r.ok,JSON.stringify(value));return value;}
(async()=>{try{
 await once(child.stdout,'data');const login=await raw('/api/auth/setup','POST',{username:'document.qa',password:'Document-test-only-1234'});assert.equal(login.status,201);cookie=login.headers.get('set-cookie').split(';')[0];
 const p=(await api('/api/products')).products.find(p=>p.stock>0);
 const order=await api('/api/orders','POST',{customer:{type:'fizica',name:'Document QA',phone:'060123456',email:'qa@example.test'},delivery:'ridicare',payment:'la_primire',items:[{id:p.id,quantity:1,unitBani:Math.round((p.sale??p.price)*100)}]});
 const route='/api/admin/orders/'+order.id;
 assert.equal((await raw(route+'/talon?format=pdf')).status,409);
 await api(route+'/serials','PUT',{items:[{id:p.id,serials:['QA-SERIAL-001']}]});
 for(const suffix of ['/confirmare?format=pdf','/talon?format=pdf']){const r=await raw(route+suffix);assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'application/pdf');assert.match(r.headers.get('content-disposition'),/\.pdf/);assert.equal(Buffer.from(await r.arrayBuffer()).subarray(0,5).toString(),'%PDF-');}
 const h=await raw(route+'/talon?format=html');assert.equal(h.status,200);assert.match(await h.text(),/QA-SERIAL-001/);
 const missing=await raw('/api/admin/orders/NO-SUCH-ORDER/talon?format=pdf');assert.equal(missing.status,404);
 const mail=await raw(route+'/send-docs','POST',{types:['confirmare','talon']});assert.equal(mail.status,400);assert.match((await mail.json()).error,/SMTP/);
 await api(route,'PATCH',{status:'anulat'});assert.equal((await raw(route+'/talon?format=pdf')).status,409);assert.equal((await raw(route+'/confirmare?format=pdf')).status,409);
 cookie='';assert.equal((await raw(route+'/confirmare?format=pdf')).status,401);
 console.log('PASS document routes: PDF downloads, HTML, serial/cancellation/auth guards and mail attachments generation.');
 }finally{const done=once(child,'exit');child.kill();await done;}
})().catch(e=>{console.error(e);process.exitCode=1;});
