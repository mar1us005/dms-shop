import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {contentAdmin} from '../src/content-admin.mjs';
import {preview} from '../src/preview.mjs';

const token='a'.repeat(64),cookie='__Host-dms_admin='+token;
function setup(){
 const db=new DatabaseSync(':memory:');
 for(const file of ['0001_public_preview.sql','0002_admin_auth.sql','0003_content_history.sql'])db.exec(readFileSync(new URL('../migrations/'+file,import.meta.url),'utf8'));
 db.prepare('INSERT INTO cf_admin_users VALUES(1,?,?,?,?,1)').run('test','a'.repeat(32),'b'.repeat(128),'admin');
 db.prepare('INSERT INTO cf_admin_sessions VALUES(?,1,?)').run(createHash('sha256').update(token).digest('hex'),Date.now()+60000);
 const doc={revision:0,texts:{introTitle:'Before'},store:{},theme:{action:'#ff0030',secondary:'#711bff',surface:'#f8fbff',motion:true},visible:{},fields:{introTitle:['Title','.mosaic-intro h2','Default']},sections:{intro:'.mosaic-intro'},storeFields:{company:'Company'},storeDefaults:{}};
 db.prepare('INSERT INTO preview_documents VALUES(?,?,?)').run('/api/site-content','application/json',JSON.stringify(doc));
 db.prepare('INSERT INTO preview_documents VALUES(?,?,?)').run('/api/business','application/json',JSON.stringify({font:'Inter',configurator:true,bundles:true,mascots:true}));
 const env={CONTENT_ADMIN_ENABLED:'1',DB:{prepare(sql){const stmt={bind(...args){return {first:async()=>db.prepare(sql).get(...args)||null,run:async()=>({meta:{changes:db.prepare(sql).run(...args).changes}})};},first:async()=>db.prepare(sql).get()||null};return stmt;},async batch(statements){db.exec('BEGIN');try{const result=[];for(const stmt of statements)result.push(await stmt.run());db.exec('COMMIT');return result;}catch(error){db.exec('ROLLBACK');throw error;}}}};
 return{db,env,doc};
}
function request(data,headers={}){return new Request('https://example.test/api/admin/site-content',{method:data?'PUT':'GET',headers:{cookie,origin:'https://example.test','content-type':'application/json',...headers},...(data?{body:JSON.stringify(data)}:{})});}
test('Content save updates public API and initial theme, preserving metadata and history',async()=>{
 const {db,env,doc}=setup();try{
  const next={...doc,texts:{introTitle:'After'},theme:{...doc.theme,action:'#123456'}};
  const response=await contentAdmin(request(next),env);assert.equal(response.status,200);
  const result=await response.json();assert.equal(result.revision,1);assert.deepEqual(result.fields,doc.fields);
  const publicData=await (await preview(new Request('https://example.test/api/site-content'),env)).json();assert.equal(publicData.texts.introTitle,'After');
  assert.match(await (await preview(new Request('https://example.test/storefront-theme.css'),env)).text(),/#123456/);
  assert.equal(JSON.parse(db.prepare('SELECT document FROM cf_content_versions').get().document).texts.introTitle,'Before');
  assert.equal((await contentAdmin(request(next),env)).status,409);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM cf_content_versions').get().n,1);
 }finally{db.close();}
});
test('Anonymous users, restricted operators and cross-origin writes cannot edit',async()=>{
 const {db,env,doc}=setup();try{
  assert.equal((await contentAdmin(request(null,{cookie:''}),env)).status,401);
  assert.equal((await contentAdmin(request(doc,{origin:'https://other.test'}),env)).status,403);
  db.prepare("UPDATE cf_admin_users SET role='user'").run();
  db.prepare('INSERT INTO cf_operator_permissions VALUES(1,0,?)').run('["catalog"]');
  assert.equal((await contentAdmin(request(),env)).status,403);
 }finally{db.close();}
});
test('Rejects invalid fields and executable links without changing public content',async()=>{
 const {db,env,doc}=setup();try{
  for(const texts of [{introTitle:42},{unknown:'bad'},{catalogBuildHref:'javascript:alert(1)'},{catalogBuildImage:'//evil.example/image.svg'}])assert.equal((await contentAdmin(request({...doc,texts}),env)).status,400);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM cf_content_versions').get().n,0);
 }finally{db.close();}
});
test('A concurrent revision change cannot be overwritten or audited as a successful write',async()=>{
 const {db,env,doc}=setup();try{
  const batch=env.DB.batch;
  env.DB.batch=async statements=>{db.prepare("UPDATE preview_documents SET body=json_set(body,'$.revision',1) WHERE path='/api/site-content'").run();return batch(statements);};
  assert.equal((await contentAdmin(request({...doc,texts:{introTitle:'Stale'}}),env)).status,409);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM cf_content_versions').get().n,0);
  assert.equal(JSON.parse(db.prepare("SELECT body FROM preview_documents WHERE path='/api/site-content'").get().body).texts.introTitle,'Before');
 }finally{db.close();}
});
