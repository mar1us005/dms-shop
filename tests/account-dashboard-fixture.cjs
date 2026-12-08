'use strict';
// Disposable browser-QA fixture: no database, real authentication, mail or order writes.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const allowed=require('node:vm').runInNewContext(fs.readFileSync(path.resolve(__dirname,'../src/server.cjs'),'utf8').match(/const allowed=new Set\((\[[^\n]+\])\);/)[1]);
let revision=0,profile={name:'Client Test',phone:'060000000',type:'fizica',company:'Firma Test',idno:'1234567890123',billingAddress:'Adresă test',bank:'Bancă test',iban:'MD00TEST',bankCode:'TEST',vatCode:'TEST',address:'Adresă opțională'};
let builds=[{id:'fixture-build',name:'Gaming cu suplimente',profile:'gaming',selection:{cpu:2,gpu:3},extras:{15:2},created:'2026-10-20T10:00:00Z'}];
const customer=()=>({id:'fixture',email:'client@example.test',revision,profile,favorites:[2,3],b2b:false,dealer:false,mustChange:false});
const orders=[{id:'DMS-TEST-001',created:'2026-10-21T10:00:00Z',status:'Nouă',total:1500,delivery:'Ridicare showroom',items:[{id:2,name:'Procesor test',quantity:1,unitBani:150000}]},{id:'DMS-TEST-002',created:'2026-10-19T10:00:00Z',status:'Finalizată',total:2400,delivery:'Ridicare showroom',b2b:{rate:195000},items:[{id:3,name:'Pachet test',quantity:1,lineTotalBani:240000,unitBani:240000,parts:[{name:'Componentă inclusă',quantity:2}]}]}];
const json=(res,data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
const server=http.createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost:3138'),route=url.pathname;
 if(route.startsWith('/api/customer/')){
  let body='';for await(const chunk of req)body+=chunk;const data=body?JSON.parse(body):{};
  if(route.endsWith('/session'))return json(res,{customer:customer()});
  if(route.endsWith('/google/config'))return json(res,{enabled:false});
  if(route.endsWith('/orders'))return json(res,{orders});
  if(route.endsWith('/configurations')){if(req.method==='POST'&&data.remove){builds=builds.filter(b=>b.id!==data.remove);revision++;}return json(res,{configurations:builds});}
  if(route.endsWith('/profile')&&req.method==='POST'){if(data.revision!==revision)return json(res,{error:'Date modificate'},400);profile=data.profile;revision++;return json(res,{customer:customer()});}
  return json(res,{error:'Operațiune nepermisă în fixture'},403);
 }
 if(req.method!=='GET'||route.startsWith('/api/admin')||route.startsWith('/api/auth'))return json(res,{error:'Read-only fixture'},403);
 if(route.startsWith('/api/')||route==='/storefront-theme.css'){
  const upstream=await fetch('http://127.0.0.1:3000'+url.pathname+url.search);res.writeHead(upstream.status,{'Content-Type':upstream.headers.get('content-type')||'application/json','Cache-Control':'no-store'});return res.end(Buffer.from(await upstream.arrayBuffer()));
 }
 const base=path.resolve(__dirname,'../public'),file=path.resolve(base,'.'+decodeURIComponent(route==='/'?'/account.html':route));if(!file.startsWith(base+path.sep)||!allowed.includes(path.relative(base,file).split(path.sep).join('/')))return json(res,{error:'Path'},404);
 const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
 const bytes=fs.readFileSync(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);
 }catch(e){json(res,{error:e.message},404);}});
server.listen(3138,'127.0.0.1',()=>console.log('Disposable account UI fixture: http://127.0.0.1:3138/account.html'));
