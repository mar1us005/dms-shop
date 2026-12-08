'use strict';
const assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite'),{Readable}=require('node:stream');
const match=require('../src/product-match.cjs'),cat=require('../src/catcosta.cjs');
assert.equal(require('../src/catcosta-discovery.cjs').rank({name:'Dell Pro KM5221W'},{normalized_name:'Dell Pro 16',slug:'laptopuri/dell-pro-16'}),0);
const level=(p,r)=>match.assess(p,r,'https://example.com/product').level;
assert.equal(level({name:'BenQ GW2490 Black',mpn:'GW2490'},{name:'Monitor BenQ GW2490 Black'}),'confirmed');
assert.equal(level({name:'Samsung SSD 1TB',mpn:'MZ-V9P1T0BW'},{name:'Samsung SSD 1000GB',mpn:'MZ-V9P1T0BW'}),'confirmed');
assert.equal(level({name:'Samsung SSD 1.0TB',mpn:'MZ-V9P1T0BW'},{name:'Samsung SSD 1000GB',mpn:'MZ-V9P1T0BW'}),'confirmed');
assert.equal(level({name:'Corsair RAM DDR5 32GB (2x16GB)',mpn:'CMK-1234'},{name:'Corsair RAM DDR5 32GB',mpn:'CMK-1234'}),'confirmed');
assert.equal(level({name:'Corsair RAM DDR5 32GB (2x16GB)',mpn:'CMK-1234'},{name:'Corsair RAM DDR5 16GB',mpn:'CMK-1234'}),'incompatible');
assert.equal(level({name:'Corsair RAM DDR5 32GB (2x16GB)',mpn:'CMK-1234'},{name:'Corsair RAM DDR5 32GB (4x8GB)',mpn:'CMK-1234'}),'incompatible');
assert.equal(level({name:'Deepcool CH560 White',mpn:'CH560'},{name:'Deepcool CH560 WH'}),'confirmed');
assert.equal(level({name:'Deepcool CH560 White',mpn:'CH560'},{name:'Deepcool CH560 Black'}),'incompatible');
assert.equal(level({name:'Intel i5 14400 BOX',mpn:'CODE-1234'},{name:'Intel i5 14400 tray',mpn:'CODE-1234'}),'incompatible');
assert.equal(level({name:'ASUS TUF GAMING B650M-E WIFI'},{name:'ASUS TUF GAMING B650M-E WIFI DDR5'}),'probable');
assert.equal(level({name:'AM5 ASUS TUF GAMING B650M-E WIFI (B650, mATX)'},{name:'Placă de bază ASUS TUF GAMING B650M-E WIFI'}),'probable');
assert.equal(level({name:'ASUS TUF GAMING B650M-E'},{name:'ASUS PRIME B650M-R'}),'incompatible');
assert.equal(level({name:'ASUS TUF GAMING B650M-E WIFI'},{name:'ASUS TUF GAMING B650M-E'}),'incompatible');
assert.equal(level({name:'ASUS RTX 5060 Ti'},{name:'ASUS RTX 5060'}),'incompatible');
assert.equal(level({name:'Intel Core i7 14700'},{name:'Intel Core i7 12700'}),'incompatible');
assert.equal(level({name:'Intel Core i7 14700'},{name:'Intel Core i7 14700'}),'probable');
assert.equal(level({name:'Corsair RAM DDR5-6000 CL30 32GB',mpn:'CODE-1234'},{name:'Corsair RAM DDR5-5600 CL30 32GB',mpn:'CODE-1234'}),'incompatible');
assert.equal(level({name:'Logitech M100 Black',mpn:'910-006652'},{name:'Logitech M100 Black 910-006867'}),'incompatible');
assert.equal(level({name:'Samsung SSD',mpn:'ABC1234'},{name:'Samsung SSD',mpn:'ABC9999'}),'incompatible');
assert.equal(level({name:'Samsung SSD',mpn:'ABC1234',ean:'4006381333931'},{name:'Samsung SSD',mpn:'ABC1234',ean:'5901234123457'}),'incompatible');
const p={id:1,name:'ASUS TUF GAMING B650M-E WIFI',price:2000};
const raw={id:123,product_id:111,name:p.name,price:1900,currency:'MDL',store:{tier:'simple'},store_name:'Test',last_scraped_at:new Date().toISOString(),url:'https://shop.example/product'};
const page=offers=>'<script>self.__next_f.push('+JSON.stringify([1,'1:'+JSON.stringify(['$','x',null,{initialOffers:offers}])+'\n'])+')</script>';
let lastQueries=[];
const fetcher=async url=>{
 const u=new URL(url);if(u.pathname.endsWith('/search')){lastQueries.push(u.searchParams.get('q'));return Response.json({hits:[{normalized_name:p.name,slug:'boards/asus-tuf-gaming-b650m-e-wifi'}]});}
 if(u.pathname.endsWith('/unmatched-offers'))return Response.json({offers:[]});
 return new Response(page([raw]));
};
(async()=>{
 const db=new DatabaseSync(':memory:'),state={products:[p]},before=JSON.stringify(state);
 const monitor=require('../src/catcosta-monitor.cjs')(db,(res,status,data)=>Object.assign(res,{status,data}),()=>state,{fetcher,schedule:{timer:false}});
 await monitor.refresh(1,true,'ASUS B650M-E');
 let row=monitor.snapshot().items[0];assert.equal(row.customQuery,'ASUS B650M-E');assert.equal(row.offers[0].matchLevel,'probable');assert.ok(row.offers[0].exclusion);
 async function action(body){const req=Readable.from([Buffer.from(JSON.stringify(body))]);req.method='POST';req.headers={'content-type':'application/json',origin:'http://127.0.0.1:3000'};const res={};await monitor.handle(req,res,'/api/admin/competitor-prices/monitor','127.0.0.1:3000');return res;}
 assert.equal((await action({action:'associate',productId:1,offerId:'123',accept:true})).status,200);
 assert.equal(monitor.snapshot().items[0].offers[0].exclusion,null);
 lastQueries=[];await monitor.refresh(1,true);assert.ok(lastQueries.includes('ASUS B650M-E'));assert.equal(monitor.snapshot().items[0].offers[0].manuallyConfirmed,true);
 raw.price=1800;await monitor.refresh(1,true);assert.equal(monitor.snapshot().items[0].offers[0].manuallyConfirmed,true);
 raw.name+=' BLACK';await monitor.refresh(1,true);assert.equal(monitor.snapshot().items[0].offers[0].manuallyConfirmed,false,'Changed offer identity must invalidate approval');
 await action({action:'associate',productId:1,offerId:'123',accept:false});await monitor.refresh(1,true);assert.equal(monitor.snapshot().items[0].offers[0].manuallyRejected,true);
 raw.name='ASUS RTX 5060 Ti';await monitor.refresh(1,true);assert.equal((await action({action:'associate',productId:1,offerId:'123',accept:true})).status,400);
 p.name+=' NEW';assert.equal((await action({action:'associate',productId:1,offerId:'123',accept:false})).status,400);p.name=p.name.replace(' NEW','');
 assert.equal((await action({action:'search',productId:1,query:'x'})).status,400);
 assert.equal(JSON.stringify(state),before);monitor.close();db.close();
 // No grouped results: raw search still runs and remains excluded from the minimum.
 const rawOnly=await cat.collect({name:'BenQ GW2490 Black',mpn:'GW2490'},null,async url=>url.includes('/search?')?Response.json({hits:[]}):Response.json({offers:[{...raw,name:'BenQ GW2490 Black'}]}));
 assert.equal(rawOnly.offers.length,1);assert.equal(rawOnly.offers[0].identityMatched,true);assert.match(cat.reason(rawOnly.offers[0]),/sugerată/);
 console.log('PASS CatCosta matching: normalized specs, confidence levels, raw fallback, persistent approval/rejection, identity invalidation and custom query; catalog unchanged');
})().catch(e=>{console.error(e);process.exitCode=1;});
