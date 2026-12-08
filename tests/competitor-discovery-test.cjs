const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const factory=require('../src/competitor-discovery.cjs');
const {productUrl}=require('../src/competitor-monitor.cjs');
const p={id:1,stock:1,name:'ASUS RTX 5060 DUAL, DUAL-RTX5060-O8G'};
assert.ok(factory.identifiers(p).includes('dualrtx5060o8g'));
assert.deepEqual(factory.identifiers({name:'16GB DDR4-3200'}),[]);
assert.equal(factory.exact(p,{name:'ASUS DUAL-RTX5060-O8G',mpn:'DUAL-RTX5060-O8G'},'https://ultra.md/product/dual-rtx5060-o8g'),true);
assert.equal(factory.exact(p,{name:'ASUS DUAL-RTX5060-O8G-EVO',mpn:'DUAL-RTX5060-O8G-EVO'},'https://ultra.md/product/dual-rtx5060-o8g-evo'),false);
assert.equal(factory.exact(p,{name:'ASUS DUAL-RTX5060-O8G WHITE',mpn:'DUAL-RTX5060-O8G'},'https://ultra.md/product/dual-rtx5060-o8g-white'),false);
(async()=>{
 const db=new DatabaseSync(':memory:');let requests=0,offers=[];
 const fetcher=async url=>{requests++;const host=new URL(url).hostname;return new Response('<urlset><url><loc>https://'+host+(host==='atehno.md'?'/products/':'/product/')+'dual-rtx5060-o8g</loc></url></urlset>');};
 const discovery=factory(db,productUrl,async()=>({name:'ASUS DUAL-RTX5060-O8G',mpn:'DUAL-RTX5060-O8G',price:100}),{fetcher});
 const result=await discovery.discover([p,{id:2,stock:0,name:p.name}],()=>offers,(id,source,doc)=>offers.push({productId:id,source,...doc}),()=>{});
 assert.equal(result.matched,2);assert.equal(offers.length,2);assert.equal(offers[0].automatic,true);assert.equal(offers[0].result.price,100);
 await discovery.discover([p],()=>offers,()=>{throw Error('Duplicate');},()=>{});assert.equal(requests,3);
 db.close();console.log('PASS automatic discovery: exact identity, variant exclusion, no generic DDR match, stock scope, sitemap cache and existing associations');
})().catch(error=>{console.error(error);process.exitCode=1;});
