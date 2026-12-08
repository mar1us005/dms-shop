import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {scryptSync,createHash} from 'node:crypto';
import {adminAuth,adminUser} from '../src/admin-auth.mjs';

const password='Test-only-password-123';
const salt='a'.repeat(32);
const passwordHash=scryptSync(password,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024}).toString('hex');
function setup(){
 const sqlite=new DatabaseSync(':memory:');
 sqlite.exec(readFileSync(new URL('../migrations/0002_admin_auth.sql',import.meta.url),'utf8'));
 sqlite.prepare('INSERT INTO cf_admin_users VALUES(?,?,?,?,?,?)').run(1,'test-admin',salt,passwordHash,'admin',1);
 const db={prepare(sql){return {bind(...params){return {first:async()=>sqlite.prepare(sql).get(...params)||null,run:async()=>({meta:{changes:sqlite.prepare(sql).run(...params).changes}})};},first:async()=>sqlite.prepare(sql).get()||null};},async batch(statements){sqlite.exec('BEGIN');try{const results=[];for(const s of statements)results.push(await s.run());sqlite.exec('COMMIT');return results;}catch(e){sqlite.exec('ROLLBACK');throw e;}}};
 return {sqlite,env:{DB:db}};
}
function req(route='login',data={username:'test-admin',password},headers={}){return new Request('https://example.test/api/auth/'+route,{method:'POST',headers:{origin:'https://example.test','content-type':'application/json','cf-connecting-ip':'192.0.2.1',...headers},body:JSON.stringify(data)});}
test('Admin login preserves scrypt and issues a secure hashed session; logout revokes it',async()=>{
 const {sqlite,env}=setup();
 try{
  const response=await adminAuth(req(),env);assert.equal(response.status,200);
  const cookie=response.headers.get('set-cookie');
  for(const flag of ['Secure','HttpOnly','SameSite=Strict','Path=/','Max-Age=28800'])assert.ok(cookie.includes(flag));
  const sessionCookie=cookie.split(';')[0],value=sessionCookie.split('=')[1];
  assert.equal(sqlite.prepare('SELECT token_hash FROM cf_admin_sessions').get().token_hash,createHash('sha256').update(value).digest('hex'));
  const user=await adminUser(new Request('https://example.test',{headers:{cookie:sessionCookie}}),env.DB);
  assert.equal(user.role,'admin');assert.equal(user.username,'test-admin');
  const logout=await adminAuth(req('logout',{}, {cookie:sessionCookie}),env);assert.equal(logout.status,200);
  assert.equal(await adminUser(new Request('https://example.test',{headers:{cookie:sessionCookie}}),env.DB),null);
 }finally{sqlite.close();}
});
test('Admin authentication rejects foreign origin, setup and inactive accounts',async()=>{
 const {sqlite,env}=setup();try{
  assert.equal((await adminAuth(req('login',{}, {origin:'https://other.test'}),env)).status,403);
  assert.equal((await adminAuth(req('setup'),env)).status,404);
  sqlite.prepare('UPDATE cf_admin_users SET active=0').run();
  assert.equal((await adminAuth(req(),env)).status,401);
 }finally{sqlite.close();}
});
test('Persisted rate limit blocks the sixth attempt before password verification',async()=>{
 const {sqlite,env}=setup();try{
  for(let i=0;i<5;i++)assert.equal((await adminAuth(req('login',{username:'test-admin',password:'incorrect-password'}),env)).status,401);
  const response=await adminAuth(req(),env);assert.equal(response.status,429);assert.ok(Number(response.headers.get('retry-after'))>0);
 }finally{sqlite.close();}
});
test('Session stops working after expiry or account deactivation',async()=>{
 const {sqlite,env}=setup();try{
  const response=await adminAuth(req(),env);
  const request=new Request('https://example.test',{headers:{cookie:response.headers.get('set-cookie').split(';')[0]}});
  sqlite.prepare('UPDATE cf_admin_users SET active=0').run();assert.equal(await adminUser(request,env.DB),null);
  sqlite.prepare('UPDATE cf_admin_users SET active=1').run();sqlite.prepare('UPDATE cf_admin_sessions SET expires=0').run();
  assert.equal(await adminUser(request,env.DB),null);
 }finally{sqlite.close();}
});
