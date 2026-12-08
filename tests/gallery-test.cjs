const assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite'),{Readable}=require('node:stream'),crypto=require('node:crypto');
const db=new DatabaseSync(':memory:'),png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aO2kAAAAASUVORK5CYII=','base64');
db.exec('CREATE TABLE product_images(product_id INTEGER PRIMARY KEY,mime TEXT,bytes BLOB,hash TEXT,updated TEXT,operator TEXT)');
db.prepare('INSERT INTO product_images VALUES(?,?,?,?,?,?)').run(1,'image/png',png,crypto.createHash('sha256').update(png).digest('hex'),'2026-09-07','test');
const products=[{id:1,published:true},{id:2,published:false}],read=()=>({products});
const create=()=>require('../src/images.cjs')(db,(res,status,body)=>{res.status=status;res.body=body;},read);let images=create();
async function call(method,route,body,rev,user={username:'test'}){const req=Readable.from(body?[Buffer.isBuffer(body)?body:Buffer.from(JSON.stringify(body))]:[]);Object.assign(req,{method,headers:{origin:'http://localhost:3000','x-gallery-revision':String(rev)}});const res={writeHead(status,headers){this.status=status;this.headers=headers;},end(bytes){this.bytes=bytes;}};await images.handle(req,res,route,'localhost:3000',user);return res;}
(async()=>{try{
const endpoint='/api/admin/products/1/images';let result=await call('GET',endpoint),state=result.body;assert.equal(state.images.length,1);assert.deepEqual((await call('GET',state.images[0].url.split('?')[0])).bytes,png);
images=create();assert.equal(images.decorate(products)[0].images.length,1,'migration is not repeated');
db.prepare('INSERT INTO product_gallery VALUES(?,?,?,?,?,?,?,?)').run('qa-placeholder',2,0,'image/png',png,'placeholder','2026-10-16','TEST: fotografie în curs de actualizare');
assert.equal(images.decorate(products)[1].images.length,0,'explicit test placeholders are not public photographs');
assert.equal((await call('GET','/api/admin/products/2/images')).body.images.length,1,'admin keeps placeholder for replacement');
assert.equal((await call('POST',endpoint,png,99)).status,409);
result=await call('POST',endpoint,png,state.revision);assert.equal(result.status,200);state=result.body;assert.equal(state.images.length,2);
const original=state.images.map(p=>p.id),rev=state.revision;
assert.equal((await call('PUT',endpoint,{ids:[original[0],original[0]]},rev)).status,400);
state=(await call('PUT',endpoint,{ids:original.toReversed()},rev)).body;assert.equal(state.images[0].id,original[1]);assert.equal((await call('DELETE',endpoint+'/'+original[0],null,rev)).status,409);
assert.equal((await call('DELETE','/api/admin/products/2/images/'+original[0],null,0)).status,400);
products[0].published=false;assert.equal((await call('GET',state.images[0].url.split('?')[0],null,null,null)).status,404);assert.equal((await call('GET',state.images[0].url.split('?')[0])).status,200);products[0].published=true;
for(let i=state.images.length;i<10;i++)state=(await call('POST',endpoint,png,state.revision)).body;
assert.equal((await call('POST',endpoint,png,state.revision)).status,400);assert.equal(images.decorate(products)[0].images.length,10);
const deleted=state.images[0];state=(await call('DELETE',endpoint+'/'+deleted.id,null,state.revision)).body;assert.equal(state.images.length,9);assert.equal((await call('GET',deleted.url.split('?')[0])).status,404);
for(const photo of [...state.images])state=(await call('DELETE',endpoint+'/'+photo.id,null,state.revision)).body;
assert.equal(state.image,null);images=create();assert.equal(images.decorate(products)[0].images.length,0,'old image must not reappear after restart');
console.log('PASS galerie: migrare, ordine, principală, conflicte, limite, izolare produse, ciorne, ștergere și repornire.');
}finally{db.close();}})().catch(error=>{console.error(error);process.exitCode=1;});
