// „Cumpără într-un clic”: solicitarea de apel cu produs; rulează numai pe o bază temporară.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const os=require('node:os');
const path=require('node:path');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dms-one-click-'));
process.env.DEMOTRADE_DB=path.join(dir,'test.sqlite');process.env.DEMOTRADE_HOST='127.0.0.1';process.env.PORT='3979';
const app=require('../src/server.cjs')({allowedHosts:['127.0.0.1:3979']});
const base='http://127.0.0.1:3979';
async function call(body,headers={}){
 const response=await fetch(base+'/api/contact/call',{method:'POST',headers:{origin:base,'content-type':'application/json','x-forwarded-for':String(Math.random()),...headers},body:JSON.stringify(body)});
 return{status:response.status,body:await response.json().catch(()=>null)};
}
function edit(index,values){
 const doc=JSON.parse(app.db.prepare('SELECT document FROM catalog WHERE id=1').get().document);
 Object.assign(doc.products[index],values);
 app.db.prepare('UPDATE catalog SET document=? WHERE id=1').run(JSON.stringify(doc));
 return doc.products[index];
}
const lastNote=()=>app.db.prepare('SELECT note FROM contact_calls ORDER BY id DESC LIMIT 1').get()?.note;
const server=http.createServer(app.handler).listen(3979,'127.0.0.1',async()=>{
 let failed=false;
 try{
  const product=edit(0,{published:true,stockOwn:5,stockAccent:0,stock:5,price:1000,sale:900});
  const ok=await call({name:'Ion',phone:'060 000 000',productId:product.id,price:1,note:'ignorat'});
  assert.equal(ok.status,200);
  const note=lastNote();
  assert.ok(note.startsWith('[1 clic] '+product.name),'solicitarea poartă numele produsului din catalog');
  assert.ok(note.includes('· 1 buc. · 900 MDL'),'prețul vine de pe server (reducerea), nu din browser');
  assert.ok(!note.includes('ignorat'),'mesajul liber nu se amestecă în comanda 1 clic');

  assert.equal((await call({name:'Ion',phone:'060000000',productId:'1'})).status,400,'id-ul produsului trebuie să fie număr');
  assert.equal((await call({name:'Ion',phone:'060000000',productId:987654})).status,400,'produs inexistent');
  edit(0,{stockOwn:0,stock:0});
  assert.equal((await call({name:'Ion',phone:'060000000',productId:product.id})).status,409,'produsul fără stoc nu poate fi cumpărat într-un clic');
  edit(0,{stockOwn:5,stock:5,published:false});
  assert.equal((await call({name:'Ion',phone:'060000000',productId:product.id})).status,400,'produsul nepublicat nu e disponibil');
  assert.equal((await call({name:'I',phone:'060000000',productId:product.id})).status,400,'numele rămâne obligatoriu');
  assert.equal((await call({name:'Ion',phone:'123',productId:product.id})).status,400,'telefonul rămâne obligatoriu');
  // Limita de 10 apeluri / 15 minute: ceasul trece 16 minute, ca în viața reală, înainte de partea cu pachete.
  const realNow=Date.now;Date.now=()=>realNow()+16*60*1000;
  // Pachete: prețul vine din calculul strict al pachetelor; pachetul inexistent sau inactiv e respins.
  const doc=JSON.parse(app.db.prepare('SELECT document FROM catalog WHERE id=1').get().document);
  for(const p of doc.products.filter(p=>[1,2].includes(p.id)))Object.assign(p,{published:true,stockOwn:10,stockAccent:0,stock:10});
  app.db.prepare('UPDATE catalog SET document=? WHERE id=1').run(JSON.stringify(doc));
  const setup=await fetch(base+'/api/auth/setup',{method:'POST',headers:{origin:base,'content-type':'application/json'},body:JSON.stringify({username:'admin.oneclick',password:'parola-test-12345'})});
  const cookie=setup.headers.get('set-cookie').split(';')[0];
  const bundle={name:'Pachet 1 clic',enabled:true,revision:0,priceBani:250050,parts:[{productId:1,quantity:1,gift:false},{productId:2,quantity:1,gift:false}]};
  const saved=await (await fetch(base+'/api/admin/bundles',{method:'PUT',headers:{origin:base,'content-type':'application/json',cookie},body:JSON.stringify(bundle)})).json();
  assert.ok(saved.id,'pachetul de test a fost salvat');
  assert.equal((await call({name:'Ion',phone:'060000000',bundleId:saved.id,price:1})).status,200);
  assert.equal(lastNote(),'[1 clic] Pachet: Pachet 1 clic · 2500.50 MDL','pachetul poartă numele și prețul calculat pe server');
  assert.equal((await call({name:'Ion',phone:'060000000',bundleId:'PK-INEXISTENT'})).status,409,'pachet inexistent');
  assert.equal((await call({name:'Ion',phone:'060000000',bundleId:{id:1}})).status,409,'id-ul pachetului trebuie să fie text');
  const off=await fetch(base+'/api/admin/bundles',{method:'PUT',headers:{origin:base,'content-type':'application/json',cookie},body:JSON.stringify({...bundle,id:saved.id,revision:saved.revision,enabled:false})});
  assert.equal(off.status,200);
  assert.equal((await call({name:'Ion',phone:'060000000',bundleId:saved.id})).status,409,'pachetul inactiv nu poate fi cumpărat într-un clic');
  const plain=await call({name:'Ana',phone:'060111222',note:'Sunați-mă'});
  assert.equal(plain.status,200);assert.equal(lastNote(),'Sunați-mă','solicitarea de apel obișnuită rămâne neschimbată');
 }catch(error){failed=true;console.error(error);}
 server.close();app.close();
 try{fs.rmSync(dir,{recursive:true,force:true});}catch{}
 if(!failed)console.log('PASS one-click: produs, preț și stoc din server; validare nume/telefon; apelul obișnuit neschimbat.');
 process.exit(failed?1:0);
});
