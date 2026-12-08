import {randomBytes,createHash,timingSafeEqual,scrypt as derive} from 'node:crypto';
import {promisify} from 'node:util';

const scrypt=promisify(derive);
const cookieName='__Host-dms_admin';
const lifetime=8*60*60*1000;
const hash=value=>createHash('sha256').update(value).digest('hex');
const token=request=>(request.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(cookieName+'='))?.slice(cookieName.length+1)||'';
const cookie=(value,age)=>`${cookieName}=${value}; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}`;
const json=(body,status=200,headers={})=>Response.json(body,{status,headers:{'Cache-Control':'no-store',...headers}});

export async function adminUser(request,db){
 const value=token(request);
 if(!/^[a-f0-9]{64}$/.test(value))return null;
 return await db.prepare(`SELECT u.id,u.username,u.role FROM cf_admin_sessions s JOIN cf_admin_users u ON u.id=s.user_id
   WHERE s.token_hash=? AND s.expires>? AND u.active=1`).bind(hash(value),Date.now()).first();
}

async function body(request){
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return null;
 const reader=request.body?.getReader();if(!reader)return null;
 const chunks=[];let length=0;
 try{
  while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>4096){await reader.cancel();return null;}chunks.push(value);}
  const bytes=new Uint8Array(length);let at=0;for(const c of chunks){bytes.set(c,at);at+=c.length;}
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 }catch{return null;}finally{reader.releaseLock();}
}

async function attempt(db,key,now){
 return db.prepare(`INSERT INTO cf_auth_limits(key,attempts,until_time) VALUES(?,1,?)
 ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN until_time<=? THEN 1 ELSE attempts+1 END,
 until_time=CASE WHEN until_time<=? THEN excluded.until_time ELSE until_time END
 RETURNING attempts,until_time`).bind(key,now+15*60*1000,now,now).first();
}

export async function adminAuth(request,env){
 const route=new URL(request.url).pathname;
 if(request.method==='GET'&&route==='/api/auth/status'){
  const configured=await env.DB.prepare('SELECT id FROM cf_admin_users WHERE active=1 LIMIT 1').first();
  return json({setupRequired:false,provisionRequired:!configured,user:await adminUser(request,env.DB)});
 }
 if(!['/api/auth/login','/api/auth/logout'].includes(route))return json({error:'Rută indisponibilă.'},404);
 if(request.method!=='POST')return json({error:'Metodă nepermisă.'},405);
 if(new URL(request.url).protocol!=='https:'||request.headers.get('origin')!==new URL(request.url).origin)return json({error:'Origine nepermisă.'},403);
 if(route==='/api/auth/logout'){
  const value=token(request);
  if(/^[a-f0-9]{64}$/.test(value))await env.DB.prepare('DELETE FROM cf_admin_sessions WHERE token_hash=?').bind(hash(value)).run();
  return json({ok:true},200,{'Set-Cookie':cookie('',0)});
 }
 const data=await body(request);
 const username=typeof data?.username==='string'?data.username.trim().toLowerCase():'';
 if(!/^[a-z0-9._@-]{3,100}$/.test(username)||typeof data?.password!=='string'||data.password.length<8||data.password.length>128)return json({error:'Date de autentificare invalide.'},400);
 const now=Date.now();
 // Atomic counters are shared across isolates; never keep login limits in memory.
 const accountKey='account:'+hash(username);
 const ipKey='ip:'+hash(request.headers.get('cf-connecting-ip')||'unknown');
 const ipLimit=await attempt(env.DB,ipKey,now);
 if(ipLimit.attempts>20)return json({error:'Prea multe încercări. Încearcă mai târziu.'},429,{'Retry-After':String(Math.max(1,Math.ceil((ipLimit.until_time-now)/1000)))});
 await env.DB.prepare('DELETE FROM cf_auth_limits WHERE key IN (SELECT key FROM cf_auth_limits WHERE until_time<=? LIMIT 50)').bind(now).run();
 const accountLimit=await attempt(env.DB,accountKey,now);
 if(accountLimit.attempts>5)return json({error:'Prea multe încercări. Încearcă mai târziu.'},429,{'Retry-After':String(Math.max(1,Math.ceil((accountLimit.until_time-now)/1000)))});
 const account=await env.DB.prepare('SELECT * FROM cf_admin_users WHERE username=? COLLATE NOCASE').bind(username).first();
 const salt=account?.salt||'00000000000000000000000000000000';
 // Preserve exactly the local admin's password derivation, including its cost.
 const derived=await scrypt(data.password,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024});
 const expected=/^[a-f0-9]{128}$/i.test(account?.password_hash||'')?Buffer.from(account.password_hash,'hex'):Buffer.alloc(64);
 const matches=timingSafeEqual(derived,expected);
 if(!matches||!account?.active)return json({error:'Utilizator sau parolă incorectă.'},401);
 const value=randomBytes(32).toString('hex');
 const result=await env.DB.batch([
  env.DB.prepare('DELETE FROM cf_admin_sessions WHERE expires<=? OR token_hash=?').bind(now,hash(token(request))),
  env.DB.prepare(`INSERT INTO cf_admin_sessions(token_hash,user_id,expires)
    SELECT ?,id,? FROM cf_admin_users WHERE id=? AND active=1 AND password_hash=?`).bind(hash(value),now+lifetime,account.id,account.password_hash),
 ]);
 if(result[1].meta.changes!==1)return json({error:'Contul s-a schimbat. Reîncearcă autentificarea.'},401);
 return json({ok:true},200,{'Set-Cookie':cookie(value,lifetime/1000)});
}
