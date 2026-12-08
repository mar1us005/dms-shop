'use strict';
const assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite'),{Readable}=require('node:stream');
const cat=require('../src/catcosta.cjs'),factory=require('../src/catcosta-monitor.cjs');
const discovery=require('../src/catcosta-discovery.cjs');
assert.ok(discovery.queries({name:'Logitech M100, USB, Black',mpn:'LO 910-006652'}).includes('910-006652'));
assert.ok(discovery.queries({name:'S1700 Gigabyte B760M GAMING X AX (B760, mATX)',mpn:'GA_B760M GAMING X AX'}).includes('B760M GAMING X AX'));
assert.ok(discovery.rank({name:'Logitech M100, USB, Black',mpn:'LO 910-006652'},{normalized_name:'Logitech M100',slug:'mouse/logitech-m100'})>0);
assert.equal(discovery.rank({name:'Logitech M100',mpn:'910-006652'},{normalized_name:'Logitech H390',slug:'headsets/logitech-h390'}),0);
assert.ok(discovery.rank({name:'16Gb DDR4-3200 CORSAIR Vengeance LPX, CMDMSGX4M2E3200C16'},{normalized_name:'Corsair Vengeance LPX',slug:'ram/corsair-vengeance-lpx'})>0);
const product={id:1,name:'Samsung 990 PRO MZ-V9P1T0BW',mpn:'MZ-V9P1T0BW',price:7000};
const raw=(id,price,tier='simple')=>({id,product_id:123,name:product.name,price,currency:'MDL',store_name:'Test '+id,store:{tier},last_scraped_at:new Date().toISOString(),url:'https://xstore.md/componente-pc/test'});
const page=offers=>'<script>self.__next_f.push('+JSON.stringify([1,'57:'+JSON.stringify(['$','$L59',null,{initialOffers:offers}])+'\n'])+')</script>';
assert.equal(cat.parsePage(page([raw(1,100)])).length,1);
assert.deepEqual(cat.parsePage(page([])),[]);
assert.throws(()=>cat.parsePage('<script>initialOffers changed</script>'));
for(const u of ['https://evil.test/product/x','http://catcosta.md/product/x','https://catcosta.md@evil.test/product/x','https://catcosta.md/admin'])assert.throws(()=>cat.safeUrl(u));
 const offer={...cat.normalize(raw(1,100),'https://catcosta.md/product/test'),identityMatched:true};
assert.equal(cat.reason(offer),null);
assert.match(cat.reason({...offer,reviewRequired:true}),/contradictorii/);
assert.match(cat.reason({...offer,identityMatched:false}),/Identitatea/);
assert.match(cat.reason({...offer,validated:false}),/nevalidată/);
assert.match(cat.reason({...offer,currency:'USD'}),/Monedă|monedă/);
assert.match(cat.reason({...offer,checkedAt:'invalid'}),/48/);
assert.match(cat.reason({...offer,checkedAt:new Date(Date.now()-49*3600000).toISOString()}),/48/);
assert.match(cat.reason({...offer,availability:'out_of_stock'}),/Stoc/);
assert.match(cat.reason({...offer,suggested:true}),/sugerată/);
(async()=>{
 const noCode=await cat.collect({name:'Cablu simplu'},null,async url=>Response.json(url.includes('/search?')?{hits:[]}:{offers:[]}));assert.equal(noCode.fingerprint,cat.fingerprintOf({name:'Cablu simplu'}));assert.equal(noCode.offers.length,0);
 let fail=false;const requested=[];
 const fetcher=async url=>{requested.push(url);assert.equal(new URL(url).hostname,'catcosta.md');if(fail)return new Response('Denied',{status:403});
  if(url.includes('/search?'))return Response.json({hits:[{normalized_name:product.name,slug:'ssd/samsung-990-pro-mz-v9p1t0bw'}]});
  if(url.includes('/unmatched-offers?'))return Response.json({offers:[]});
  return new Response(page([raw(1,6000),raw(2,5000,'untrusted'),{...raw(3,4000),name:'Samsung 990 PRO MZ-V9P2T0BW'}]));
 };
 const result=await cat.collect(product,null,fetcher);assert.equal(result.offers.length,3);assert.equal(result.offers.filter(o=>!cat.reason(o)).length,1);
 const cached=result;const beforeSearch=requested.filter(u=>u.includes('/search?')).length;await cat.collect(product,cached,fetcher);assert.equal(requested.filter(u=>u.includes('/search?')).length,beforeSearch);
 await cat.collect(product,cached,fetcher,{force:true});assert.ok(requested.filter(u=>u.includes('/search?')).length>beforeSearch);
 const expired={...cached,discoveredAt:new Date(Date.now()-25*3600000).toISOString()};const beforeExpiry=requested.filter(u=>u.includes('/search?')).length;await cat.collect(product,expired,fetcher);assert.ok(requested.filter(u=>u.includes('/search?')).length>beforeExpiry);
 const sharedCache=new Map();await cat.collect(product,null,fetcher,{cache:sharedCache});const afterCache=requested.length;await cat.collect(product,null,fetcher,{cache:sharedCache});assert.equal(requested.length,afterCache);
 let pageTwo=false;await cat.collect(product,null,async url=>{
  if(url.includes('/search?')){const second=new URL(url).searchParams.get('offset')==='20';if(second)pageTwo=true;return Response.json({total:21,hits:second?[{normalized_name:product.name,slug:'ssd/samsung-990-pro-mz-v9p1t0bw'}]:Array.from({length:20},(_,i)=>({normalized_name:'Unrelated item '+i,slug:'other/item-'+i}))});}
  if(url.includes('/unmatched-offers?'))return Response.json({offers:[]});return new Response(page([raw(77,6000)]));
 });assert.ok(pageTwo,'Discovery should inspect the next result page when the first has no relevant hit');
 let pageThree=false;
 const deepResult=await cat.collect(product,null,async url=>{
  if(url.includes('/search?')){const offset=Number(new URL(url).searchParams.get('offset'));if(offset===40)pageThree=true;return Response.json({total:41,hits:offset===40?[{normalized_name:product.name,slug:'ssd/exact-target'}]:Array.from({length:20},(_,i)=>({normalized_name:'Samsung 990 PRO V9P1T0BW another variant',slug:'ssd/variant-'+(offset+i)}))});}
  if(url.includes('/unmatched-offers?'))return Response.json({offers:[]});
  if(!url.endsWith('/exact-target'))return new Response('Unavailable',{status:403});
  return new Response(page([raw(88,6000)]));
 });
 assert.ok(pageThree,'Weak matches must not stop pagination');assert.ok(deepResult.offers.some(o=>!cat.reason(o)));assert.ok(deepResult.warnings.length,'Broken groups should not discard valid groups');
 const modelOnly={name:'Logitech M100, USB, Black',mpn:'LO 910-006652'};let modelSearches=[];
 const fallback=await cat.collect(modelOnly,null,async url=>{
  if(url.includes('/search?')){const q=new URL(url).searchParams.get('q');modelSearches.push(q);return Response.json({total:1,hits:q==='Logitech M100'?[{normalized_name:'Logitech M100',slug:'mouse/logitech-m100'}]:[]});}
  if(url.includes('/unmatched-offers?'))return Response.json({offers:[]});
  return new Response(page([{...raw(71,100),name:'Logitech M100 Black 910-006652'},{...raw(72,90),name:'Logitech M100 White 910-006867'}]));
 });
 assert.ok(modelSearches.includes('Logitech M100'));assert.equal(fallback.offers.filter(o=>!cat.reason(o)).length,1);assert.equal(fallback.offers.find(o=>o.id==='71').identityMatched,true);assert.equal(fallback.offers.find(o=>o.id==='72').identityMatched,false);
 const db=new DatabaseSync(':memory:'),state={revision:10,products:[product]},before=JSON.stringify(state);
 const monitor=factory(db,(r,status,data)=>Object.assign(r,{status,data}),()=>state,{fetcher,schedule:{timer:false}});
 assert.equal((await monitor.refresh(1)).updated,1);
 let snapshot=monitor.snapshot();assert.equal(snapshot.items[0].offers.filter(o=>!o.exclusion)[0].price,6000);
 const prior=snapshot.items[0].importedAt;
 product.mpn='DIFFERENT-123';assert.ok(monitor.snapshot().items[0].offers.every(o=>o.exclusion));product.mpn='MZ-V9P1T0BW';
 fail=true;assert.equal((await monitor.refresh(1)).updated,0);snapshot=monitor.snapshot();assert.equal(snapshot.items[0].importedAt,prior);assert.ok(snapshot.items[0].offers.every(o=>o.exclusion));
 const req=Readable.from([Buffer.from(JSON.stringify({action:'discover',productId:999}))]);req.method='POST';req.headers={'content-type':'application/json',origin:'http://127.0.0.1:3000'};const res={};await monitor.handle(req,res,'/api/admin/competitor-prices/monitor','127.0.0.1:3000');assert.equal(res.status,400);
 assert.equal(JSON.stringify(state),before);assert.ok(requested.length);monitor.close();db.close();
 console.log('PASS CatCosta: structured extraction, exact identity, trusted minimum, stale/invalid/out-of-stock exclusion, fixed host, errors preserve old data, catalog unchanged.');
})().catch(e=>{console.error(e);process.exitCode=1;});
