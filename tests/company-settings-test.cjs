const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const {Readable}=require('node:stream');
const setup=require('../src/site-content.cjs');
const db=new DatabaseSync(':memory:');
const app=setup(db,(res,status,data)=>Object.assign(res,{status,data}));
async function request(method,data,user={username:'test'},allowed=true){
 const req=Readable.from(data?[Buffer.from(JSON.stringify(data))]:[]);req.method=method;req.headers={origin:'http://localhost:3000','content-type':'application/json'};
 const res={};await app.handle(req,res,'/api/admin/site-content','localhost:3000',user,()=>allowed);return res;
}
(async()=>{
 let {data}=await request('GET');assert.equal(data.storeDefaults.dataMode,'demo');assert.ok(data.storeFields.paymentMethods);
 const store={...data.storeDefaults,company:'Exemplu de test SRL',paymentMethods:'Numerar\nTransfer',vatStatus:'not-registered'};
 let r=await request('PUT',{...data,store});assert.equal(r.status,200);assert.equal(r.data.store.company,store.company);
 assert.equal((await request('PUT',{...data,store})).status,409);
 data=(await request('GET')).data;
 for(const invalid of [{idno:'12'},{email:'bad'},{vatStatus:'other'},{dataMode:'live'},{mapUrl:'javascript:alert(1)'}])assert.equal((await request('PUT',{...data,store:{...store,...invalid}})).status,400);
 assert.equal((await request('PUT',data,null)).status,403);
 assert.equal((await request('PUT',data,{username:'operator'},false)).status,403);
 r=await request('PUT',{...data,store:{...store,vat:'',complaintsEmail:'',returnsAddress:''}});assert.equal(r.status,200);assert.equal(r.data.store.vat,'');assert.deepEqual(r.data.theme,data.theme);assert.deepEqual(r.data.texts,data.texts);
 const revision=r.data.revision;
 assert.equal((await request('PUT',{revision,restoreVersion:data.versions[0].id})).status,200);
 db.close();console.log('PASS company settings: examples, persistence, revision conflicts, validation, permissions, optional clearing, theme preservation, restore.');
})().catch(e=>{console.error(e);process.exitCode=1;});
