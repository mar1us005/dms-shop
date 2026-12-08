import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {catalogAdmin} from '../src/catalog-admin.mjs';
function setup(){
 const db=new DatabaseSync(':memory:');
 for(const file of ['0001_public_preview.sql','0002_admin_auth.sql','0004_catalog_history.sql'])db.exec(readFileSync(new URL('../migrations/'+file,import.meta.url),'utf8'));
 const token='b'.repeat(64);db.prepare('INSERT INTO cf_admin_users VALUES(1,?,?,?,?,1)').run('tester','a'.repeat(32),'b'.repeat(128),'admin');
 db.prepare('INSERT INTO cf_admin_sessions VALUES(?,1,?)').run(createHash('sha256').update(token).digest('hex'),Date.now()+60000);
 const nom={categories:[{id:1,name:'Components',sort:1}],subcategories:[{id:2,name:'CPU',sort:1}]};
 const product={id:10,name:'Original',brand:'Brand',spec:'Description',price:123,stock:4,subcategoryId:2};
 for(const [path,value] of [['/api/products',{revision:1,products:[product],nomenclator:nom}],['/api/nomenclator',nom],['/api/bundles',{bundles:[{items:[{id:10,name:'Original',unitBani:12300}]}]}]])db.prepare('INSERT INTO preview_documents VALUES(?,?,?)').run(path,'application/json',JSON.stringify(value));
 const env={DB:{prepare(sql){return {bind(...params){return {first:async()=>db.prepare(sql).get(...params)||null,run:async()=>({meta:{changes:db.prepare(sql).run(...params).changes}})};}};},async batch(statements){db.exec('BEGIN');try{const results=[];for(const stmt of statements)results.push(await stmt.run());db.exec('COMMIT');return results;}catch(error){db.exec('ROLLBACK');throw error;}}}};
 const req=(data,headers={})=>new Request('https://example.test/api/admin/catalog',{method:data?'PATCH':'GET',headers:{cookie:'__Host-dms_admin='+token,origin:'https://example.test','content-type':'application/json',...headers},...(data?{body:JSON.stringify(data)}:{})});
 const read=path=>JSON.parse(db.prepare('SELECT body FROM preview_documents WHERE path=?').get(path).body);
 return{db,env,req,read};
}
test('Renaming a product atomically updates detail, list and bundle item without prices or stocks',async()=>{
 const {db,env,req,read}=setup();try{
  assert.equal((await catalogAdmin(req({revision:1,kind:'product',id:10,changes:{name:'Updated',brand:'New brand',spec:'New text'}}),env)).status,200);
  const product=read('/api/products').products[0];assert.equal(product.name,'Updated');assert.equal(product.price,123);assert.equal(product.stock,4);
  assert.equal(read('/api/bundles').bundles[0].items[0].name,'Updated');assert.equal(read('/api/products').revision,2);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM cf_catalog_versions').get().n,1);
 }finally{db.close();}
});
test('Category and subcategory names are synchronized in both public nomenclator representations',async()=>{
 const {db,env,req,read}=setup();try{
  assert.equal((await catalogAdmin(req({revision:1,kind:'category',id:1,changes:{name:'Componente',sort:2}}),env)).status,200);
  assert.deepEqual(read('/api/products').nomenclator,read('/api/nomenclator'));
  assert.equal((await catalogAdmin(req({revision:2,kind:'subcategory',id:2,changes:{name:'Procesoare'}}),env)).status,200);
  assert.equal(read('/api/products').nomenclator.subcategories[0].name,'Procesoare');
 }finally{db.close();}
});
test('Write restrictions, stale revisions, unknown fields and invalid data are rejected',async()=>{
 const {db,env,req}=setup();try{
  assert.equal((await catalogAdmin(req(null,{cookie:''}),env)).status,401);
  const valid={revision:1,kind:'product',id:10,changes:{name:'Updated'}};
  assert.equal((await catalogAdmin(req(valid,{origin:'https://other.test'}),env)).status,403);
  assert.equal((await catalogAdmin(req({...valid,revision:0}),env)).status,409);
  for(const changes of [{price:1},{stock:0},{subcategoryId:3},{name:''},{name:'x'.repeat(201)}])assert.equal((await catalogAdmin(req({...valid,changes}),env)).status,400);
  db.prepare("UPDATE cf_admin_users SET role='user'").run();db.prepare('INSERT INTO cf_operator_permissions VALUES(1,0,?)').run('["design"]');
  assert.equal((await catalogAdmin(req(valid),env)).status,403);
 }finally{db.close();}
});
test('Revision race cannot partially update bundles or nomenclator',async()=>{
 const {db,env,req,read}=setup();try{
  const batch=env.DB.batch;env.DB.batch=async statements=>{db.exec("UPDATE preview_documents SET body=json_set(body,'$.revision',2) WHERE path='/api/products'");return batch(statements);};
  assert.equal((await catalogAdmin(req({revision:1,kind:'product',id:10,changes:{name:'Stale'}}),env)).status,409);
  assert.equal(read('/api/bundles').bundles[0].items[0].name,'Original');assert.equal(db.prepare('SELECT COUNT(*) n FROM cf_catalog_versions').get().n,0);
 }finally{db.close();}
});
test('A failed batch rolls back catalog, related documents and history together',async()=>{
 const {db,env,req,read}=setup();try{
  const before=read('/api/products');const batch=env.DB.batch;
  env.DB.batch=statements=>batch([...statements.slice(0,2),{run:async()=>{throw Error('Simulated storage failure');}},...statements.slice(2)]);
  await assert.rejects(catalogAdmin(req({revision:1,kind:'category',id:1,changes:{name:'Changed'}}),env),/Simulated storage failure/);
  assert.deepEqual(read('/api/products'),before);assert.equal(read('/api/nomenclator').categories[0].name,'Components');assert.equal(db.prepare('SELECT COUNT(*) n FROM cf_catalog_versions').get().n,0);
 }finally{db.close();}
});
