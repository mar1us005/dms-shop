'use strict';
const assert=require('node:assert/strict');
const nom=require('../src/nomenclator.cjs'),{adapt,fields}=require('../src/accent-nomenclator.cjs');
const state=nom.ensureDocument({revision:1,products:[]});
const make=(id,type)=>({id,accentId:id+100,subcategoryId:state.subcategories.find(s=>s.typeKey===type).id,type,specValueIds:[]});
state.products=[make(1,'cpu'),make(2,'case'),make(3,'cooler'),make(4,'ssd')];
const items=[
 {id:1,accentId:101,specs:[{label:'Tip socket',value:'1851'},{label:'Numarul de nuclee',value:'14C (6P+8E)'},{label:'Tipul dispozitivului',value:'CPU'}]},
 {id:2,accentId:102,specs:[{label:'Form-Factorul placii de baza',value:'Mini-ITX / Micro-ATX / ATX / E-ATX'}]},
 {id:3,accentId:103,specs:[{label:'Socket INTEL',value:'LGA 1851/1700/115x'},{label:'Socket AMD',value:'AM5/AM4'}]},
 {id:4,accentId:104,specs:[{label:'Volumul unitatii de stocare',value:'1 TB'},{label:'Interfete',value:'PCIe4.0 x4 / NVMe2.0'},{label:'Form-Factor',value:'M.2 2280'}]}
];
adapt(state,items);
const labels=(id,slug)=>state.products.find(p=>p.id===id).specValueIds.map(id=>state.specificationValues.find(v=>v.id===id)).filter(v=>state.specifications.find(s=>s.id===v.specificationId).slug===slug).map(v=>v.label);
assert.deepEqual(labels(1,'socket'),['LGA1851']);
assert.deepEqual(labels(2,'format-placa'),['Mini-ITX','Micro-ATX','ATX','E-ATX']);
assert.deepEqual(labels(3,'socket'),['LGA1851','LGA1700','LGA115x','AM5','AM4']);
assert.deepEqual(labels(4,'interfata-stocare'),['NVMe']);
assert.deepEqual(labels(4,'format-stocare'),['M.2 2280']);
assert(!state.specifications.some(s=>s.slug==='tipul-dispozitivului'));
const again=structuredClone(state);adapt(again,items);assert.deepEqual(again,state);
const stale=structuredClone(state);adapt(stale,[{id:1,accentId:999,specs:[{label:'Tip socket',value:'1200'}]}]);assert.deepEqual(stale,state);
const sub=state.subcategories.find(s=>s.typeKey==='cpu'),core=state.specifications.find(s=>s.slug==='numar-nuclee');
assert(sub.optionalSpecificationIds.includes(core.id));assert(!sub.optionalSpecificationIds.includes(state.specifications.find(s=>s.slug==='socket').id));
assert(!nom.specsComplete(state,{...state.products[0],specValueIds:[]}));assert(nom.specsComplete(state,state.products[0]));
assert.equal(fields({type:'board'},[{label:'Form-Factor',value:'mATX'}])[0].value,'Micro-ATX');
// Decimal separators must not collide: 1.5 and 15 are different specification values.
adapt(state,[{id:1,accentId:101,specs:[{label:'Frecventa de baza',value:'1.5 GHz'}]}]);
adapt(state,[{id:1,accentId:101,specs:[{label:'Frecventa de baza',value:'15 GHz'}]}]);
assert.equal(state.specificationValues.filter(v=>['1.5 GHz','15 GHz'].includes(v.label)).length,2);
console.log('PASS Accent nomenclator mapping, multi-values, optional fields and idempotency');
