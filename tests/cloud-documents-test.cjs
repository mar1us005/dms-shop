const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {spawn}=require('node:child_process'),{once}=require('node:events');
const XLSX=require('../public/vendor/xlsx.full.min.js');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dms-cloud-docs-')),base='http://127.0.0.1:3141';
const child=spawn(process.execPath,['server.cjs'],{cwd:path.resolve(__dirname,'..'),windowsHide:true,stdio:['ignore','pipe','pipe'],env:{...process.env,PORT:'3141',DEMOTRADE_DB:path.join(dir,'fixture.sqlite'),DEMOTRADE_HOST:'127.0.0.1'}});let cookie='';
async function raw(route,method='GET',data){return fetch(base+route,{method,headers:{Origin:base,Cookie:cookie,'Content-Type':'application/json','Idempotency-Key':crypto.randomUUID()},body:data?JSON.stringify(data):undefined});}
async function api(route,method='GET',data){const r=await raw(route,method,data),text=await r.text();let value;try{value=JSON.parse(text);}catch{throw Error(route+' '+r.status+' '+text.slice(0,100));}assert.ok(r.ok,route+' '+JSON.stringify(value));return value;}
(async()=>{try{
 await once(child.stdout,'data');const r=await raw('/api/auth/setup','POST',{username:'documents.qa',password:'Documents-only-test-12345'});assert.equal(r.status,201);cookie=r.headers.get('set-cookie').split(';')[0];
 const p=(await api('/api/products')).products.find(p=>p.stock>0);
 const order=await api('/api/orders','POST',{customer:{type:'fizica',name:'Client document test',phone:'060123456',email:'docs@example.test'},delivery:'ridicare',payment:'la_primire',items:[{id:p.id,quantity:1,unitBani:Math.round((p.sale??p.price)*100)}]});
 assert.equal((await raw('/api/admin/orders/'+order.id+'/talon')).status,409);
 await api('/api/admin/orders/'+order.id+'/serials','PUT',{items:[{id:p.id,serials:['QA-SERIAL-001']}]});
 const xls=await raw('/api/admin/orders/'+order.id+'/talon');assert.equal(xls.status,200);const book=XLSX.read(Buffer.from(await xls.arrayBuffer()),{type:'buffer'}),sheet=book.Sheets[book.SheetNames[0]];
 assert.equal(sheet.B10.v,'Nr: '+order.id);assert.equal(sheet.C15.v,p.name);assert.equal(sheet.H15.v,'QA-SERIAL-001');assert.equal(sheet.D15.v,Math.round((p.sale??p.price)*100)/100);
 const pdf=await raw('/api/admin/orders/'+order.id+'/confirmare?format=pdf');assert.equal(pdf.status,200);assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0,5).toString(),'%PDF-');
 const mail=await api('/api/admin/mail');assert.equal(mail.configured,false);const sent=await raw('/api/admin/orders/'+order.id+'/send-docs','POST',{types:['confirmare']});assert.equal(sent.status,400);assert.match((await sent.json()).error,/SMTP/);
 const state=await api('/api/admin/operations/backups');assert.equal(state.kind,'cloud-checkpoint');
 if(process.env.DMS_CLOUD_TEST_URL.startsWith('https:')){
   const created=await api('/api/admin/operations/backups','POST',{});assert.equal(created.kind,'cloud-checkpoint');assert.ok(created.bookmark);
   const downloaded=await api('/api/admin/operations/download/'+created.id);assert.equal(downloaded.bookmark,created.bookmark);
   const restore=await api('/api/admin/operations/restore','POST',{id:created.id});assert.equal(restore.kind,'cloud-checkpoint');assert.ok((await api('/api/admin/orders')).orders.find(o=>o.id===order.id));
 }
 console.log('PASS cloud documents: serial guard, original XLS values, PDF, SMTP configuration guard, private recovery checkpoints.');
}finally{const done=once(child,'exit');child.kill();await done;}})().catch(e=>{console.error(e);process.exitCode=1;});
