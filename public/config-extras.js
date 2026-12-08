(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ConfigExtras=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const groups=[{id:'software',name:'Software'},{id:'peripherals',name:'Periferice'},{id:'furniture',name:'Mobilier'},{id:'accessories',name:'Accesorii'}];
const definitions=[
 ['windows','Windows','software',/windows|sisteme-de-operare/],['office','Microsoft Office','software',/microsoft-office|aplicatii-office/],
 ['monitors','Monitoare','peripherals',/^monitoare$/],['keyboards','Tastaturi','peripherals',/^tastaturi$|seturi-tastatura/],['mice','Mouse-uri','peripherals',/^mouse-uri$/],['mousepads','Covorașe pentru mouse','peripherals',/mousepad|covorase/],
 ['headsets','Căști','peripherals',/casti|headset/],['microphones','Microfoane','peripherals',/^microfoane$/],['webcams','Camere web','peripherals',/camere-web|webcam/],
 ['chairs','Scaune','furniture',/scaune/],['desks','Birouri și mese','furniture',/birouri|mese-gaming/],
 ['readers','Cititoare de carduri','accessories',/cititoare.*card|card-reader/],['arms','Brațe și suporturi','accessories',/brate|suporturi.*monitor|suporturi.*microfon/],['optical','Unități DVD / optice','accessories',/unitati-optice|dvd/],['small','Huburi, adaptoare și alte accesorii','accessories',/huburi|cabluri|adaptoare|memorii-usb|carduri-microsd/]
];
function sections(raw,subs=[]){
 const source=Array.isArray(raw)?raw:definitions.map(([id,name,group,pattern],sort)=>({id,name,group,sort,active:true,subcategoryIds:subs.filter(s=>pattern.test(s.slug||'')).map(s=>s.id)}));
 const ids=new Set(),used=new Set(),subIds=new Set(subs.map(s=>s.id));
 return source.slice(0,60).filter(s=>s&&/^[a-z][a-z0-9-]{0,39}$/.test(s.id)&&!ids.has(s.id)&&groups.some(g=>g.id===s.group)&&typeof s.name==='string'&&s.name.trim()&&s.name.length<=80&&ids.add(s.id)).map((s,i)=>({id:s.id,name:s.name.trim(),group:s.group,active:s.active!==false,sort:Number.isSafeInteger(s.sort)?s.sort:i,subcategoryIds:[...new Set(Array.isArray(s.subcategoryIds)?s.subcategoryIds:[])].filter(id=>subIds.has(id)&&!used.has(id)&&used.add(id))})).sort((a,b)=>a.sort-b.sort);
}
function quantities(value={}){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length>100)throw Error('Suplimente invalide.');
 const out={};for(const [id,qty] of Object.entries(value)){if(!/^[1-9]\d*$/.test(id)||!Number.isSafeInteger(Number(id))||!Number.isSafeInteger(qty)||qty<1||qty>99)throw Error('Cantitate supliment invalidă (1–99).');out[id]=qty;}return out;
}
function sectionFor(product,list){return list.find(s=>s.active&&s.subcategoryIds.includes(product.subcategoryId));}
function evaluate(result,value,products,cart,nom){
 const extra=quantities(value),list=sections(nom.configurator?.extras,nom.subcategories).filter(s=>s.active),errors=[...result.errors],warnings=[...result.warnings],items=result.items.map(i=>({...i}));
 const totals={pc:result.total,software:0,peripherals:0,furniture:0,accessories:0};let cents=Math.round(result.total*100);
 const activeSubs=new Set((nom.subcategories||[]).filter(s=>s.active!==false).map(s=>s.id));
 for(const [id,quantity] of Object.entries(extra)){
  const p=products.find(p=>p.id===Number(id)),section=p&&sectionFor(p,list);
  if(!p||p.assembly||!section||!activeSubs.has(p.subcategoryId)){errors.push('Supliment indisponibil: '+id);continue;}
  if(p.requestPrice||p.b2b||!Number.isFinite(p.sale??p.price)){errors.push('Solicită preț pentru '+p.name);continue;}
  const existing=cart[id]??0,coreQty=items.filter(i=>i.id===p.id).reduce((n,i)=>n+i.quantity,0);
  if(!Number.isSafeInteger(existing)||existing<0||p.stock<existing+coreQty+quantity)errors.push(p.name+': stoc insuficient pentru configurație și coș.');
  const unitBani=Math.round((p.sale??p.price)*100);cents+=unitBani*quantity;totals[section.group]=Math.round((totals[section.group]*100+unitBani*quantity))/100;
  items.push({id:p.id,name:p.name,quantity,unitBani,group:section.group,section:section.name});
 }
 if(Object.keys(extra).length)warnings.push('Pentru suplimente verifică separat conexiunile, prinderile și condițiile licențelor. Acestea nu sunt validate automat.');
 return {...result,errors,warnings,items,totals,total:cents/100,canAdd:!errors.length&&!result.missing.length};
}
// Rânduri suplimentare („Încă un rând”): la orice pas, maximum 3, validate ca restul configurației.
// Memoria și stocarea se montează împreună; la restul pieselor a doua bucată e o piesă separată (de rezervă), semnalată în avertismente.
const STACKABLE_TYPES=new Set(['ram','ssd','hdd','storage','fan','fans']);
function rows(value={}){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length>8)throw Error('Rânduri suplimentare invalide.');
 const out={};for(const [key,ids] of Object.entries(value)){if(!/^[a-zA-Z0-9_-]{1,60}$/.test(key)||!Array.isArray(ids)||ids.length>3||ids.some(id=>!Number.isSafeInteger(id)||id<1))throw Error('Rânduri suplimentare invalide.');if(ids.length)out[key]=[...ids];}return out;
}
function evaluateRows(result,value,selection,products,cart,nom){
 const list=rows(value);if(!Object.keys(list).length)return result;
 const errors=[...result.errors],warnings=[...result.warnings],items=result.items.map(i=>({...i}));let cents=Math.round(result.total*100);
 const subs=new Map((nom.subcategories||[]).map(s=>[s.id,s])),steps=nom.configurator?.steps||[],typeOf=s=>s.typeKey||subs.get(s.subcategoryId)?.typeKey;
 for(const [key,ids] of Object.entries(list)){
  const step=steps.find(s=>String(s.id)===key);
  if(!step){errors.push('Rândurile suplimentare nu sunt disponibile pentru această componentă.');continue;}
  if(!STACKABLE_TYPES.has(typeOf(step)))warnings.push(step.name+': piesele din rândurile suplimentare se livrează separat; nu se montează în același PC.');
  if(!Number(selection?.[key])){errors.push('Alege mai întâi componenta principală: '+step.name+'.');continue;}
  for(const id of ids){
   const p=products.find(p=>p.id===id);
   if(!p||p.assembly||p.subcategoryId!==step.subcategoryId){errors.push('Produs indisponibil în rândurile pentru '+step.name+'.');continue;}
   if(p.requestPrice||p.b2b||!Number.isFinite(p.sale??p.price)){errors.push('Solicită preț pentru '+p.name);continue;}
   const used=items.filter(i=>i.id===p.id).reduce((n,i)=>n+i.quantity,0),existing=cart?.[p.id]??0;
   if(!Number.isSafeInteger(existing)||existing<0||p.stock<existing+used+1)errors.push(p.name+': stoc insuficient pentru configurație și coș.');
   const unitBani=Math.round((p.sale??p.price)*100);cents+=unitBani;items.push({id:p.id,name:p.name,quantity:1,unitBani,row:key});
  }
 }
 const ramStep=steps.find(s=>typeOf(s)==='ram'),boardStep=steps.find(s=>typeOf(s)==='board');
 if(ramStep&&list[ramStep.id]){
  const board=boardStep&&products.find(p=>p.id===Number(selection?.[boardStep.id])),slots=Number(board?.technical?.ramSlots);
  const modules=[Number(selection?.[ramStep.id]),...list[ramStep.id]].reduce((n,id)=>n+(Number(products.find(p=>p.id===id)?.technical?.modules)||1),0);
  if(slots&&modules>slots)errors.push('Placa de bază are '+slots+' sloturi RAM, iar configurația are '+modules+' module.');else if(!slots)warnings.push('Verifică numărul de sloturi RAM libere ale plăcii de bază.');
 }
 if(Object.keys(list).some(k=>{const s=steps.find(x=>String(x.id)===k);return s&&['ssd','hdd','storage'].includes(typeOf(s));}))warnings.push('Pentru stocarea suplimentară verifică porturile M.2 / SATA libere ale plăcii de bază.');
 return {...result,errors,warnings:[...new Set(warnings)],items,total:cents/100,canAdd:!errors.length&&!result.missing.length};
}
return {groups,sections,quantities,sectionFor,evaluate,rows,evaluateRows};
});
