'use strict';
const {evaluate}=require('./compatibility.cjs');
const TYPES=new Set(['cpu','board','ram','gpu','ssd','psu','case','cooler']);
function definition(value,products){
 if(value==null)return null;
 if(!value||!Array.isArray(value.parts)||value.parts.length<6||value.parts.length>20)throw Error('PC-ul necesită între 6 și 20 de componente.');
 const map=new Map(products.map(p=>[p.id,p])),seen=new Set();
 const parts=value.parts.map(x=>{const p=map.get(x.productId);if(!p||p.assembly||!TYPES.has(p.type)||seen.has(p.id)||!Number.isSafeInteger(x.quantity)||x.quantity<1||x.quantity>16)throw Error('Componentă PC sau cantitate invalidă.');seen.add(p.id);return{productId:p.id,quantity:x.quantity};});
 for(const type of ['cpu','board','ram','ssd','psu','case'])if(!parts.some(x=>map.get(x.productId).type===type))throw Error('Lipsește componenta obligatorie: '+type);
 for(const type of ['cpu','board','gpu','psu','case','cooler'])if(parts.filter(x=>map.get(x.productId).type===type).reduce((n,x)=>n+x.quantity,0)>1)throw Error('PC-ul acceptă o singură componentă de tip '+type+'.');
 const options=(value.options||[]).map((o,i)=>{
  if(!o||!['replace','add'].includes(o.mode)||!Array.isArray(o.productIds)||!o.productIds.length||o.productIds.length>100||typeof o.name!=='string'||!o.name.trim()||o.name.length>80)throw Error('Opțiune PC invalidă.');
  const base=o.mode==='replace'?parts.find(x=>x.productId===o.baseProductId):null;
  if(o.mode==='replace'&&(!base||!['ram','ssd'].includes(map.get(base.productId).type)))throw Error('Se pot înlocui numai RAM și stocarea.');
  const productIds=[...new Set(o.productIds)];
  if(productIds.some(id=>!map.has(id)||map.get(id).assembly||map.get(id).type!==(base?map.get(base.productId).type:'ssd')))throw Error('Alternativele trebuie să fie produse fizice din categoria potrivită.');
  const quantity=o.mode==='replace'?base.quantity:o.quantity;
  if(!Number.isSafeInteger(quantity)||quantity<1||quantity>16)throw Error('Cantitate pentru opțiune invalidă.');
  return{id:'option-'+i,name:o.name.trim(),mode:o.mode,baseProductId:base?.productId||null,quantity,productIds};
 });
 if(options.length>10||new Set(options.filter(o=>o.mode==='replace').map(o=>o.baseProductId)).size!==options.filter(o=>o.mode==='replace').length)throw Error('Opțiuni duplicate sau prea multe.');
 const feeBani=value.feeBani??0;if(!Number.isSafeInteger(feeBani)||feeBani<0||feeBani>100000000)throw Error('Taxă asamblare invalidă.');
 return{parts,options,pricing:value.pricing==='components'?'components':'manual',feeBani,profile:['office','gaming','custom'].includes(value.profile)?value.profile:'custom'};
}
function derive(products){
 const byId=new Map(products.map(p=>[p.id,p]));
 return products.map(p=>{if(!p.assembly)return p;const parts=p.assembly.parts.map(x=>({...x,product:byId.get(x.productId)}));
 const stock=Math.max(0,Math.min(...parts.map(x=>x.product&&!x.product.assembly&&x.product.published?Math.floor(x.product.stock/x.quantity):0)));
 const cost=parts.every(x=>Number.isFinite(x.product?.cost))?parts.reduce((s,x)=>s+x.product.cost*x.quantity,0):null;
 const price=p.assembly.pricing==='components'?parts.reduce((s,x)=>s+Math.round((x.product?.sale??x.product?.price??0)*100)*x.quantity,0)/100+p.assembly.feeBani/100:p.price;
 return{...p,stock,stockOwn:stock,stockAccent:0,cost,costOwn:cost,costAccent:null,price,sale:p.assembly.pricing==='components'?null:p.sale,stockSource:'own'};
 });
}
function compatibility(parts,products,nom){
 const map=new Map(products.map(p=>[p.id,p])),selection={};
 const subTypes=new Map((nom.subcategories||[]).map(s=>[s.id,s.typeKey]));
 const steps=(nom.configurator?.steps||[]).map(s=>{const selected=parts.map(x=>map.get(x.productId)).find(p=>p?.type===subTypes.get(s.subcategoryId));return selected?{...s,subcategoryId:selected.subcategoryId}:s;});
 for(const x of parts){const p=map.get(x.productId);if(!p)throw Error('Componentă indisponibilă.');const step=steps.find(s=>s.subcategoryId===p.subcategoryId||subTypes.get(s.subcategoryId)===p.type),key=step?.id??p.type;if(selection[key]==null)selection[key]=p.id;}
 const result=evaluate(selection,products,{}, {...nom,configurator:{...nom.configurator,steps}});
 if(result.errors.length)throw Error(result.errors.join(' '));
 const board=parts.map(x=>map.get(x.productId)).find(p=>p.type==='board');
 const ram=parts.filter(x=>map.get(x.productId).type==='ram');
 if(board?.technical?.ramType&&ram.some(x=>map.get(x.productId).technical?.ramType&&map.get(x.productId).technical.ramType!==board.technical.ramType))throw Error('Tipul RAM nu este compatibil cu placa de bază.');
 for(const [field,limit] of [['modules','ramSlots'],['capacity','maxRam']]){
  if(Number.isFinite(board?.technical?.[limit])&&ram.every(x=>Number.isFinite(map.get(x.productId).technical?.[field]))&&ram.reduce((s,x)=>s+map.get(x.productId).technical[field]*x.quantity,0)>board.technical[limit])throw Error('RAM depășește capacitatea sau sloturile plăcii de bază.');
 }
 for(const [inter,port] of [['NVMe','nvmeSlots'],['SATA','sataPorts']]){const count=parts.filter(x=>map.get(x.productId).type==='ssd'&&map.get(x.productId).technical?.interface===inter).reduce((s,x)=>s+x.quantity,0);if(Number.isFinite(board?.technical?.[port])&&count>board.technical[port])throw Error('Nu sunt suficiente porturi pentru stocarea selectată.');}
 return result.warnings.map(w=>w.replace(' Sunt acceptate un kit RAM, o unitate de stocare și un cooler cu aer.',''));
}
function quote(p,choices,products,nom,{unitBani,checkStock=true}={}){
 if(!p?.assembly)throw Error('Produsul nu este un PC asamblat.');
 if(p.requestPrice)throw Error('Solicită preț pentru '+p.name+'.');
 if(!choices||typeof choices!=='object'||Array.isArray(choices))throw Error('Opțiuni PC invalide.');
 const byId=new Map(products.map(x=>[x.id,x])),a=p.assembly,parts=a.parts.map(x=>({...x}));
 if(Object.keys(choices).some(key=>!a.options.some(o=>o.id===key)))throw Error('Opțiune PC necunoscută.');
 let delta=0;
 const priceOf=id=>{const x=byId.get(id);if(!x)throw Error('Componentă PC nepublicată: '+id);if(x.requestPrice)throw Error('Solicită preț pentru '+x.name+'.');return Math.round((x.sale??x.price)*100);};
 for(const o of a.options){const id=choices[o.id];if(id==null||id===0)continue;if(!Number.isSafeInteger(id)||!o.productIds.includes(id))throw Error('Alternativă PC nepermisă.');
  if(o.mode==='replace'){const part=parts.find(x=>x.productId===o.baseProductId);delta+=(priceOf(id)-priceOf(part.productId))*part.quantity;part.productId=id;}else{parts.push({productId:id,quantity:o.quantity});delta+=priceOf(id)*o.quantity;}
 }
 const merged=new Map();for(const x of parts)merged.set(x.productId,(merged.get(x.productId)||0)+x.quantity);
 const effective=[...merged].map(([productId,quantity])=>({productId,quantity}));
 for(const x of effective){const component=byId.get(x.productId);if(!component||component.assembly||component.requestPrice||(checkStock&&component.stock<x.quantity))throw Error('Componentă indisponibilă: '+(component?.name||x.productId));}
 const warnings=compatibility(effective,products,nom),totalBani=(unitBani??Math.round((p.sale??p.price)*100))+delta;
 if(!Number.isSafeInteger(totalBani)||totalBani<1)throw Error('Preț PC invalid.');
 const weights=effective.map(x=>Math.max(1,priceOf(x.productId))*x.quantity),sum=weights.reduce((s,x)=>s+x,0);let allocated=0;
 const items=effective.map((x,i)=>{const c=byId.get(x.productId),lineTotalBani=Number(BigInt(totalBani)*BigInt(weights[i])/BigInt(sum));allocated+=lineTotalBani;return{id:c.id,code:c.code,name:c.name,quantity:x.quantity,unitBani:Math.floor(lineTotalBani/x.quantity),lineTotalBani,warrantyMonths:c.warrantyMonths??null,stockSource:c.stockSource==='accent'?'accent':'own'};});
 items[items.length-1].lineTotalBani+=totalBani-allocated;
 const revision=require('node:crypto').createHash('sha256').update(JSON.stringify([a,totalBani,effective,effective.map(x=>byId.get(x.productId).technical)])).digest('hex');
 return{id:p.id,name:p.name,choices:{...choices},revision,totalBani,parts:items,warnings,available:Math.min(...items.map(x=>Math.floor(byId.get(x.id).stock/x.quantity)))};
}
function profiles(value,products=[],{prune=false}={}){
 return ['office','gaming','custom'].map((id,i)=>{const p=(Array.isArray(value)?value:[]).find(x=>x.id===id)||{};
  let productIds=Array.isArray(p.productIds)?[...new Set(p.productIds)]:products.filter(x=>!x.assembly&&TYPES.has(x.type)&&(id!=='office'||x.type!=='gpu')&&(x.type!=='cpu'||!(id==='office'?/Core i[79]|Ryzen [79]|Threadripper/i:/Celeron|Pentium|Athlon/i).test(x.name))).map(x=>x.id);
  if(prune)productIds=productIds.filter(pid=>products.some(x=>x.id===pid&&!x.assembly));
  if(productIds.some(pid=>!Number.isSafeInteger(pid)||!products.some(x=>x.id===pid&&!x.assembly)))throw Error('Produs invalid în profilul configuratorului.');
  let recommended=p.recommended&&typeof p.recommended==='object'&&!Array.isArray(p.recommended)?p.recommended:{};
  if(prune)recommended=Object.fromEntries(Object.entries(recommended).filter(([,pid])=>products.some(x=>x.id===pid&&!x.assembly)&&(id==='custom'||productIds.includes(pid))));
  if(Object.values(recommended).some(pid=>!products.some(x=>x.id===pid&&!x.assembly)||(id!=='custom'&&!productIds.includes(pid))))throw Error('Recomandare nepermisă pentru profil.');
  return{id,name:typeof p.name==='string'&&p.name.trim()?p.name.trim().slice(0,80):['Office','Gaming','Custom'][i],description:typeof p.description==='string'?p.description.slice(0,300):['Pentru lucru, studiu și utilizare zilnică.','Componente selectate pentru jocuri.','Toate componentele eligibile.'][i],productIds:id==='custom'?[]:productIds,recommended,requiredStepIds:Array.isArray(p.requiredStepIds)?p.requiredStepIds.filter(x=>Number.isSafeInteger(x)||typeof x==='string').slice(0,30):null};
 });
}
module.exports={definition,derive,quote,compatibility,profiles};
