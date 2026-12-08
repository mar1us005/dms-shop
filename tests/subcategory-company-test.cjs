'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const T=require('../public/catalog-template.js'),company=require('../src/company-customer.cjs');
const mouse={id:1,type:'peripheral',subcategoryId:215},keyboard={id:2,type:'peripheral',subcategoryId:214},second={id:3,type:'peripheral',subcategoryId:215},ssd={id:4,type:'ssd',subcategoryId:218},hdd={id:5,type:'ssd',subcategoryId:219};
assert.notEqual(T.comparisonKey(mouse),T.comparisonKey(keyboard));assert.equal(T.comparisonKey(mouse),T.comparisonKey(second));assert.notEqual(T.comparisonKey(ssd),T.comparisonKey(hdd));
const legacy=[{id:1,type:'peripheral'},{id:2,type:'peripheral'},{id:99,type:'cpu'}],snapshot=JSON.stringify(legacy);
const hydrated=T.hydrateComparison(legacy,[mouse,keyboard]);assert.equal(hydrated.length,3);assert.equal(hydrated[0].subcategoryId,215);assert.equal(hydrated[1].subcategoryId,214);assert.equal(hydrated[2].id,99);assert.equal(JSON.stringify(legacy),snapshot);
const minimal={company:'Firma Test',idno:'1234567890123',billingAddress:'Adresa firmei',email:'test@example.test'};
assert.deepEqual(company(minimal),{company:minimal.company,idno:minimal.idno,billingAddress:minimal.billingAddress,bank:'',iban:'',bankCode:'',vatCode:''});
assert.equal(company({...minimal,bank:' Banca ',iban:'md00test00000000000',bankCode:' TEST ',vatCode:' 123 '}).iban,'MD00TEST00000000000');
for(const bad of [{company:''},{idno:'123'},{billingAddress:''},{email:'bad'},{bank:'X'},{iban:'short'},{bankCode:{}},{vatCode:'X'.repeat(41)}])assert.throws(()=>company({...minimal,...bad}));
// Exercise the shared orders policy without submitting an order.
const orders=fs.readFileSync(require.resolve('../src/orders.cjs'),'utf8');assert.equal((orders.match(/companyCustomer\(c,/g)||[]).length,6);
assert.doesNotMatch(orders,/!text\(c\.(?:bank|iban|bankCode|vatCode),/);
const compare=fs.readFileSync(require.resolve('../public/compare.js'),'utf8');assert.match(compare,/hydrateComparison/);assert.match(compare,/data-keep-sub/);assert.doesNotMatch(compare,/p\.type!==list\[0\]\.type/);
(async()=>{
 for(const file of ['shop.js','customer-tools.js']){
  let saved=[{id:1,type:'peripheral'}],messages=[];
  const catalog=[mouse,keyboard,second],code=fs.readFileSync(require.resolve('../public/'+file),'utf8');
  const source=code.slice(code.indexOf('let comparing=false;'),code.indexOf(file==='shop.js'?'function refreshCompare()':'function register(products)'));
  const context={CatalogTemplate:T,known:new Map(catalog.map(p=>[p.id,p])),compareSelection:()=>saved,compareList:()=>saved,refreshCompare(){},notify:m=>messages.push(m),message:m=>messages.push(m),get:async()=>({products:catalog}),fetch:async()=>({ok:true,json:async()=>({products:catalog})}),localStorage:{setItem(k,v){saved=JSON.parse(v);}}};
  vm.createContext(context);vm.runInContext(source,context);
  const choose=p=>context.compare(file==='shop.js'?p:p.id);
  await choose(keyboard);assert.equal(saved.length,1,file+' rejects a different real subgroup');assert.match(messages.at(-1),/aceeași subcategorie/);
  await choose(second);assert.equal(saved.length,2);assert.equal(saved[0].subcategoryId,215,file+' hydrates legacy entries');
  await choose(mouse);assert.deepEqual(saved.map(p=>p.id),[3],file+' supports removal');
 }
 let saved=[{id:1,type:'peripheral'},{id:2,type:'peripheral'}];const target={innerHTML:'',onclick:null};
 const renderSource=compare.slice(compare.indexOf('let catalog=[]'),compare.indexOf('\ntry{const data=await S.get'));
 const sandbox={CatalogTemplate:T,window:{},target,document:{getElementById:()=>({})},localStorage:{setItem(k,v){saved=JSON.parse(v);},removeItem(){saved=[];}},S:{compareSelection:()=>saved,esc:s=>String(s).replace(/</g,'&lt;'),categories:{peripheral:'Periferice'}}};
 vm.createContext(sandbox);vm.runInContext(renderSource+';catalog='+JSON.stringify([mouse,keyboard])+';nomenclator={subcategories:[{id:215,name:"Mouse-uri"},{id:214,name:"Tastaturi"}]};render();',sandbox);
 assert.equal(saved.length,2,'Opening a legacy mixed selection must never discard items');assert.match(target.innerHTML,/Selecția include subcategorii diferite/);assert.match(target.innerHTML,/Păstrează Mouse-uri/);assert.doesNotMatch(target.innerHTML,/<table/);
 target.onclick({target:{closest:()=>({dataset:{keepSub:'sub-215'}})}});assert.deepEqual(saved.map(p=>p.id),[1]);assert.match(target.innerHTML,/category=sub-215/);
 console.log('PASS real subcategories, homepage/catalog compare actions, lossless legacy hydration, minimal company validation and optional-field safeguards; no orders submitted.');
})().catch(error=>{console.error(error);process.exitCode=1;});
