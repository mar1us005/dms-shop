'use strict';
const assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite'),{Readable}=require('node:stream');
const p={id:1,name:'Samsung 990 PRO MZ-V9P1T0BW',mpn:'MZ-V9P1T0BW',price:3000,cost:1500},catalog={products:[p]},before=JSON.stringify(catalog);
let price=2200,broken=false,count=0;
function html(){return '<script type="application/ld+json">'+JSON.stringify({'@type':'Product',name:p.name,mpn:p.mpn,additionalProperty:[{name:'Capacitate',value:'1TB'}],offers:{price,priceCurrency:'MDL',availability:'https://schema.org/InStock'}})+'</script><div class="product-purchase-card__new-price">'+price+' lei</div><div class="xp-price">'+price+' lei</div><div class="product-details__availability"><span class="badge">În stoc</span></div><div class="product-body"><ins><span class="amount">'+price+'</span></ins><div class="product-available_wr"><span class="product-available"></span></div>'}
const fetcher=async url=>{count++;const u=new URL(url);if(u.pathname.endsWith('sitemap.xml'))return new Response('<urlset><url><loc>https://'+u.hostname+(u.hostname==='atehno.md'?'/products/':u.hostname==='ultra.md'?'/product/':'/componente-pc/')+'samsung-990-pro-mz-v9p1t0bw</loc></url></urlset>',{headers:{'content-type':'application/xml'}});if(broken)return new Response('',{status:404});return new Response(html(),{headers:{'content-type':'text/html'}});};
(async()=>{
 const db=new DatabaseSync(':memory:'),engine=require('../src/direct-price-engine.cjs')(db,()=>catalog,{fetcher,delay:0});
 const result=await engine.collect(p);assert.equal(result.offers.length,3);assert.equal(result.offers.filter(o=>!o.exclusion).length,3);assert.equal(result.offers[0].specs[0].value,'1TB');
 const calls=count;assert.equal(engine.search(p,'Samsung 990').length,3);assert.equal(count,calls,'Local search must not request websites');
 await engine.collect(p);assert.equal(engine.state(p).offers[0].history.length,1,'Unchanged prices should not duplicate history');
 price=2100;await engine.collect(p);assert.equal(engine.state(p).offers[0].history.length,2);assert.equal(engine.diagnostics().alerts.length,1);engine.acknowledge(engine.diagnostics().alerts[0].id);assert.ok(engine.diagnostics().alerts[0].seen);
 const offer=engine.state(p).offers[0];engine.associate(p,offer.id,false);assert.ok(engine.state(p).offers.find(o=>o.id===offer.id).exclusion);engine.associate(p,offer.id,true);assert.equal(engine.state(p).offers.find(o=>o.id===offer.id).exclusion,null);
 p.mpn='DIFFERENT';assert.ok(engine.state(p).offers.every(o=>o.exclusion));assert.throws(()=>engine.associate(p,offer.id,true));p.mpn='MZ-V9P1T0BW';
 broken=true;await engine.collect(p);assert.ok(engine.state(p).offers.every(o=>o.exclusion));assert.equal(engine.state(p).offers[0].history.length,2);assert.equal(JSON.stringify(catalog),before);engine.close();
 const monitor=require('../src/catcosta-monitor.cjs')(db,(r,status,data)=>Object.assign(r,{status,data}),()=>catalog,{direct:{fetcher,delay:0},schedule:{timer:false}});
 const req=Readable.from([Buffer.from(JSON.stringify({action:'local-search',productId:1,query:'Samsung'}))]);req.method='POST';req.headers={'content-type':'application/json',origin:'http://127.0.0.1:3000'};const res={};await monitor.handle(req,res,'/api/admin/competitor-prices/monitor','127.0.0.1:3000');assert.equal(res.status,200);assert.equal(res.data.offers.length,3);
 assert.equal(monitor.snapshot().items[0].offers.length,3);
 async function action(body,route='/api/admin/competitor-prices/schedule'){const req=Readable.from([Buffer.from(JSON.stringify(body))]);req.method='POST';req.headers={'content-type':'application/json',origin:'http://127.0.0.1:3000'};const res={};await monitor.handle(req,res,route,'127.0.0.1:3000');return res;}
 const configured=await action({revision:0,enabled:false,mode:'daily',time:'08:00',hours:24,includeSupplemental:false});assert.equal(configured.status,200);assert.equal(configured.data.includeSupplemental,false);
 broken=false;await monitor.refresh(1);assert.ok(monitor.snapshot().items[0].offers.some(o=>!o.exclusion));assert.equal(JSON.stringify(catalog),before);
 monitor.close();db.close();console.log('PASS direct comparator: three adapters, local index/search, identity, history, alerts, approval, stale/error exclusion, independent scheduled mode and no catalog mutation');
})().catch(e=>{console.error(e);process.exitCode=1;});
