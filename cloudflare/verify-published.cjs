// Read-only verification: never creates orders or modifies online content.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const base=process.argv[2]||'https://your-worker.example.workers.dev',root=path.resolve(__dirname,'..');
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
async function main(){
 const health=await(await fetch(base+'/healthz')).json();assert.equal(health.storefrontReady,true);assert.equal(health.stage,'complete-store');
 const source=fs.readFileSync(path.join(root,'src/server.cjs'),'utf8'),allowed=Function('return '+source.match(/const allowed=new Set\((\[[^;]+\])\);/)[1])();
 const failures=[];let checked=0,pages=0;
 for(let at=0;at<allowed.length;at+=6)await Promise.all(allowed.slice(at,at+6).map(async file=>{
  const expected=fs.readFileSync(path.join(root,'public',file)),r=await fetch(base+'/'+file,{redirect:'manual',signal:AbortSignal.timeout(20000)});
  if(file==='admin.html'){if(r.status!==302||r.headers.get('location')!=='/login.html')failures.push({file,status:r.status,error:'Admin authentication guard'});return;}
  const actual=Buffer.from(await r.arrayBuffer());if(r.status!==200||sha(actual)!==sha(expected))failures.push({file,status:r.status,error:'Missing or different deployed bytes'});
  checked++;if(file.endsWith('.html'))pages++;
 }));
 const products=await(await fetch(base+'/api/products')).json(),bundles=await(await fetch(base+'/api/bundles')).json();
 assert.equal(products.products.length,253);assert.equal(products.nomenclator.categories.length,8);assert.equal(bundles.bundles.length,3);
 for(const p of products.products)for(const key of ['cost','costOwn','costAccent','netCostBani'])assert.equal(Object.hasOwn(p,key),false,'Private cost leaked');
 for(const route of ['/api/nomenclator','/api/homepage','/api/business','/api/site-content','/api/contact','/api/customer/session'])assert.equal((await fetch(base+route)).status,200,route);
 for(const route of ['/api/admin/state','/api/admin/orders','/api/admin/inventory','/api/admin/customers','/api/admin/partners','/api/admin/mail','/api/admin/operations/backups'])assert.equal((await fetch(base+route)).status,401,route);
 for(const route of ['/admin','/admin/']){const r=await fetch(base+route,{redirect:'manual'});assert.equal(r.status,302);assert.equal(r.headers.get('location'),'/login.html');}
 for(const route of ['/data/demotrade.sqlite','/project.json.gz','/__migration','/__test/qa-00000000-0000-0000-0000-000000000000/api/products'])assert.equal((await fetch(base+route)).status,404,route);
 const images=[...new Set(products.products.flatMap(p=>[p.image,...(p.images||[]).map(i=>typeof i==='string'?i:i.url)].filter(x=>typeof x==='string'&&x.startsWith('/media/'))))];
 for(let at=0;at<images.length;at+=6)await Promise.all(images.slice(at,at+6).map(async image=>{const r=await fetch(base+image,{method:'HEAD',signal:AbortSignal.timeout(20000)});if(r.status!==200)failures.push({image,status:r.status});}));
 const result={at:new Date().toISOString(),base,stage:health.stage,checkedAssets:checked,publicPages:pages,protectedAdmin:true,products:products.products.length,categories:products.nomenclator.categories.length,bundles:bundles.bundles.length,checkedImages:images.length,failures};
 fs.writeFileSync(path.join(__dirname,'generated/published-verification.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));assert.equal(failures.length,0,'Publication errors found');
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
