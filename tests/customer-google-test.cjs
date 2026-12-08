'use strict';
const assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite'),crypto=require('node:crypto');
const init=require('../src/customer-google.cjs');
(async()=>{
 const db=new DatabaseSync(':memory:');db.exec('CREATE TABLE customers(id TEXT PRIMARY KEY,email TEXT UNIQUE,password TEXT,revision INTEGER,document TEXT)');
 let signedIn=null,current=null,identity={sub:'google-123',email:'test@gmail.com',email_verified:true,name:'Test'},requests=0;
 const account=id=>{const r=db.prepare('SELECT * FROM customers WHERE id=?').get(id);return r?JSON.parse(r.document):null;};
 const google=init({db,json:(res,status,data)=>{res.status=status;res.data=data;},user:()=>current,account,login:(_,c)=>{signedIn=c;},passwordHash:async()=> 'opaque-generated-password',audit:()=>{},fetchGoogle:async(url,options)=>{requests++;if(url.includes('/token')){assert.ok(options.body.get('code_verifier'));assert.equal(options.body.get('client_secret'),'test-secret');return {ok:true,json:async()=>({access_token:'token'})};}return {ok:true,json:async()=>identity};}});
 const res=()=>({headers:{},getHeader(k){return this.headers[k];},setHeader(k,v){this.headers[k]=v;},writeHead(status,headers){this.status=status;Object.assign(this.headers,headers);},end(){}});
 const req=(url,cookie='')=>({method:'GET',url,headers:{cookie},socket:{remoteAddress:'127.0.0.1'}});
 const saved=Object.fromEntries(['GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','GOOGLE_REDIRECT_URI'].map(k=>[k,process.env[k]]));
 try{
  delete process.env.GOOGLE_CLIENT_ID;let response=res();await google.handle(req(''),response,'/api/customer/google/config');assert.equal(response.data.enabled,false);
  Object.assign(process.env,{GOOGLE_CLIENT_ID:'test-id',GOOGLE_CLIENT_SECRET:'test-secret',GOOGLE_REDIRECT_URI:'http://127.0.0.1:3000/api/customer/google/callback'});
  const start=async()=>{const response=res();await google.handle(req(''),response,'/api/customer/google/start');const url=new URL(response.headers.Location);assert.equal(url.hostname,'accounts.google.com');assert.equal(url.searchParams.get('code_challenge_method'),'S256');return {state:url.searchParams.get('state'),cookie:response.headers['Set-Cookie'][0].split(';')[0]};};
  const callback=async(s,cookie=s.cookie)=>{const response=res();await google.handle(req('/api/customer/google/callback?'+new URLSearchParams({code:'code',state:s.state}),cookie),response,'/api/customer/google/callback');return response;};
  let s=await start();response=await callback(s,'dms_google_state='+crypto.randomBytes(32).toString('hex'));assert.match(response.headers.Location,/googleError=/);assert.equal(requests,0);
  response=await callback(s);assert.equal(response.headers.Location,'/account.html');assert.equal(signedIn.email,'test@gmail.com');assert.equal(signedIn.b2b,false);assert.equal(signedIn.partnerId,null);
  signedIn=null;response=await callback(s);assert.match(response.headers.Location,/googleError=/);assert.equal(signedIn,null);
  s=await start();response=await callback(s);assert.equal(response.headers.Location,'/account.html');
  identity={...identity,sub:'different-subject'};signedIn=null;s=await start();response=await callback(s);assert.match(response.headers.Location,/googleError=/);assert.equal(signedIn,null);
  current=account(db.prepare('SELECT id FROM customers').get().id);s=await start();response=await callback(s);assert.match(response.headers.Location,/googleError=/); // A second Google subject cannot replace the existing association.
  current=null;identity={sub:'unverified',email:'other@gmail.com',email_verified:false};s=await start();signedIn=null;response=await callback(s);assert.match(response.headers.Location,/googleError=/);assert.equal(signedIn,null);
  console.log('PASS Google OAuth: configuration, PKCE, cookie/state, replay, verified identity, no automatic email linking or role elevation.');
 }finally{for(const [key,value] of Object.entries(saved)){if(value===undefined)delete process.env[key];else process.env[key]=value;}db.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
