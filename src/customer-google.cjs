'use strict';
const crypto=require('node:crypto');
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
module.exports=({db,json,user,account,login,passwordHash,audit,limit=()=>{},fetchGoogle=fetch})=>{
 db.exec('CREATE TABLE IF NOT EXISTS customer_google(subject TEXT PRIMARY KEY,customer_id TEXT UNIQUE NOT NULL); CREATE TABLE IF NOT EXISTS customer_google_states(state TEXT PRIMARY KEY,verifier TEXT NOT NULL,customer_id TEXT,expires INTEGER NOT NULL);');
 const config=()=>{const clientId=process.env.GOOGLE_CLIENT_ID,secret=process.env.GOOGLE_CLIENT_SECRET,redirect=process.env.GOOGLE_REDIRECT_URI;let valid=false;try{const u=new URL(redirect);valid=u.pathname==='/api/customer/google/callback'&&!u.search&&!u.hash&&(u.protocol==='https:'||(u.protocol==='http:'&&['localhost','127.0.0.1'].includes(u.hostname)));}catch{}return {clientId,secret,redirect,enabled:!!(clientId&&secret&&valid)};};
 const stateCookie=(res,value,age)=>{const previous=res.getHeader('Set-Cookie');res.setHeader('Set-Cookie',[...(previous?[previous].flat():[]),`dms_google_state=${value}; Path=/api/customer/google; HttpOnly; SameSite=Lax; Max-Age=${age}${(res.secure||process.env.DEMOTRADE_SECURE_COOKIES==='1')?'; Secure':''}`]);};
 const redirectTo=(res,url)=>{res.writeHead(302,{'Location':url,'Cache-Control':'no-store'});res.end();};
 async function handle(req,res,route){
  if(!route.startsWith('/api/customer/google/'))return false;
  res.setHeader('Cache-Control','no-store');
  const cfg=config();
  if(route==='/api/customer/google/config'&&req.method==='GET'){json(res,200,{enabled:cfg.enabled});return true;}
  if(req.method!=='GET'){json(res,405,{error:'Metodă nepermisă.'});return true;}
  try{
   if(!cfg.enabled)throw Error('Autentificarea Google nu este configurată încă.');
   if(route==='/api/customer/google/start'){
    limit(require('./rate-limit.cjs').clientKey(req)+':google-start',30);
    const current=user(req);if(current?.mustChange)throw Error('Schimbă mai întâi parola temporară.');
    const state=crypto.randomBytes(32).toString('hex'),verifier=crypto.randomBytes(32).toString('base64url');
    db.prepare('DELETE FROM customer_google_states WHERE expires<?').run(Date.now());
    db.prepare('INSERT INTO customer_google_states VALUES(?,?,?,?)').run(hash(state),verifier,current?.id||null,Date.now()+600000);
    stateCookie(res,state,600);
    const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.search=new URLSearchParams({client_id:cfg.clientId,redirect_uri:cfg.redirect,response_type:'code',scope:'openid email profile',state,code_challenge:crypto.createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256',prompt:'select_account'}).toString();
    redirectTo(res,url.toString());return true;
   }
   if(route!=='/api/customer/google/callback'){json(res,404,{error:'Adresă invalidă.'});return true;}
   const params=new URL(req.url,'http://localhost').searchParams,state=params.get('state')||'',cookie=String(req.headers.cookie||'').match(/(?:^|;\s*)dms_google_state=([a-f0-9]{64})(?:;|$)/)?.[1];
   if(!/^[a-f0-9]{64}$/.test(state)||!cookie||!crypto.timingSafeEqual(Buffer.from(state),Buffer.from(cookie)))throw Error('Sesiunea Google a expirat. Încearcă din nou.');
   const stored=db.prepare('SELECT * FROM customer_google_states WHERE state=? AND expires>?').get(hash(state),Date.now());
   if(!stored||!db.prepare('DELETE FROM customer_google_states WHERE state=?').run(hash(state)).changes)throw Error('Sesiunea Google a expirat. Încearcă din nou.');
   if(params.has('error'))throw Error('Autentificarea Google a fost anulată.');
   const code=params.get('code');if(!code||code.length>4096)throw Error('Răspuns Google invalid.');
   const response=await fetchGoogle('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code,client_id:cfg.clientId,client_secret:cfg.secret,redirect_uri:cfg.redirect,grant_type:'authorization_code',code_verifier:stored.verifier}),signal:AbortSignal.timeout(10000)});
   const tokens=await response.json();if(!response.ok||typeof tokens.access_token!=='string')throw Error('Autentificarea Google nu a reușit. Reîncearcă.');
   const identityResponse=await fetchGoogle('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+tokens.access_token},signal:AbortSignal.timeout(10000)});
   const identity=await identityResponse.json();
   if(!identityResponse.ok||identity.email_verified!==true||typeof identity.sub!=='string'||!identity.sub||identity.sub.length>255||typeof identity.email!=='string'||!/^\S+@\S+\.\S+$/.test(identity.email))throw Error('Google nu a confirmat identitatea contului.');
   const email=identity.email.toLowerCase(),linked=db.prepare('SELECT customer_id FROM customer_google WHERE subject=?').get(identity.sub);
   let customer=linked&&account(linked.customer_id);
   if(linked&&stored.customer_id&&linked.customer_id!==stored.customer_id)throw Error('Acest Google este asociat altui cont.');
   if(!linked){
    const existing=db.prepare('SELECT id FROM customers WHERE email=?').get(email);
    if(existing){
     const current=user(req);
     if(!stored.customer_id||current?.id!==stored.customer_id||existing.id!==stored.customer_id||current.mustChange)throw Error('Ai deja un cont cu acest email. Intră cu parola și conectează Google din securitatea contului.');
     customer=account(existing.id);
    }else{
     if(stored.customer_id)throw Error('Folosește aceeași adresă Google ca adresa contului tău.');
     const id=crypto.randomUUID(),encoded=await passwordHash(crypto.randomBytes(32).toString('hex'));
     customer={id,email,active:true,b2b:false,partnerId:null,mustChange:false,profile:{name:String(identity.name||'').slice(0,150),type:'fizica'},favorites:[]};
     db.prepare('INSERT INTO customers VALUES(?,?,?,0,?)').run(id,email,encoded,JSON.stringify(customer));
    }
    if(!customer?.active)throw Error('Contul este inactiv.');
    db.prepare('INSERT INTO customer_google VALUES(?,?)').run(identity.sub,customer.id);
   }
   if(!customer?.active||customer.mustChange)throw Error('Contul nu permite autentificarea Google.');
   login(res,customer);stateCookie(res,'',0);audit(customer.id,'google-login',customer.id);
   redirectTo(res,'/account.html');
  }catch(e){stateCookie(res,'',0);redirectTo(res,'/account.html?'+new URLSearchParams({googleError:String(e.message).includes('UNIQUE')?'Contul Google este deja asociat.':e.message}).toString());}
  return true;
 }
 return {handle};
};
