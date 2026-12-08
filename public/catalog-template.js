(function(root,factory){const api=factory();if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.CatalogTemplate=api;})(typeof window!=='undefined'?window:globalThis,()=>{
'use strict';
const key=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
// Kept as a compatibility export for existing clients; every real subgroup is supported.
function pilot(sub){return !!sub&&Number.isSafeInteger(sub.id)&&sub.id>0;}
function reviewedStorage(sub){return sub?.typeKey==='ssd'&&['ssd-interne','ssd','ssd-hdd'].includes(sub.slug);}
function family(sub){return sub.typeKey||(/memorii-ram/.test(sub.slug||'')?'ram':/ventilatoare/.test(sub.slug||'')?'cooler':'');}
const priorities={cpu:['socket','generatie procesor','numar nuclee','grafica integrata','ambalare','fire de executie','frecventa de baza','frecventa maxima'],ssd:['capacitate','interfata stocare','format stocare','viteza citire','viteza scriere','tip memorie nand']};
Object.assign(priorities,{ram:['tip memorie','capacitate ram','viteza memorie'],board:['socket','chipset','tip memorie','format placa','sloturi memorie','capacitate maxima ram'],gpu:['procesor grafic','capacitate memorie video','interfata placa video','consum','lungime placa video'],monitor:['diagonala','rezolutie','rata de reimprospatare','tip panou'],psu:['putere','format sursa','certificare'],case:['format placa','tip carcasa','format sursa','culoare','sursa inclusa'],cooler:['socket','tip racire','dimensiuni ventilator','putere disipata (tdp)','viteza ventilator']});
function defaults(nom,sub){
 if(!pilot(sub))return null;
 const specs=(nom.specifications||[]).filter(s=>(sub.specificationIds||[]).includes(s.id));
 const priority=priorities[family(sub)]||['utilizare','tip conectare','interfata conectare','rezolutie senzor','rezolutie video','frecventa cadre','culoare'];
 const ranked=specs.slice().sort((a,b)=>{const rank=s=>{const i=priority.indexOf(key(s.name));return i<0?100+(s.sort||0):i;};return rank(a)-rank(b);});
 const canonical=specs.find(s=>s.slug==='interfata-stocare'),alias=specs.find(s=>s.slug==='interfata');
 const labels=id=>(nom.specificationValues||[]).filter(v=>v.specificationId===id).map(v=>key(v.label)).sort().join('|');
 // Only the reviewed internal-SSD equivalence is automatic, never unrelated categories.
 const merge=reviewedStorage(sub)&&canonical&&alias&&labels(alias.id)&&labels(alias.id)===labels(canonical.id);
 return {version:1,fields:ranked.map((s,i)=>{
  const n=key(s.name),units={'capacitate':'GB','capacitate ram':'GB','capacitate maxima ram':'GB','capacitate memorie video':'GB','frecventa de baza':'GHz','frecventa maxima':'GHz','memorie cache':'MB','tdp procesor':'W','putere':'W','consum':'W','putere disipata (tdp)':'W','proces de fabricatie':'nm','viteza citire':'MB/s','viteza scriere':'MB/s','lungime placa video':'mm','lungime maxima placa video':'mm','inaltime maxima cooler cpu':'mm','rata de reimprospatare':'Hz'},numeric=Object.hasOwn(units,n)||/^(numar nuclee|fire de executie|sloturi memorie|numar ventilatoare)$/.test(n);
  const unit=units[n]||'';
  const manufacturer=n==='producator';
  const originalPilot=sub.typeKey==='cpu'||reviewedStorage(sub),general=manufacturer||/cod producator|^model$|ambalare/.test(n);
  return {specId:s.id,order:i+1,filter:merge&&s.id===alias.id?'off':manufacturer||priority.indexOf(n)>=0&&priority.indexOf(n)<5?'primary':originalPilot&&/cod producator|dimensiuni|^model$|^controler$/.test(n)?'off':'advanced',required:!(sub.optionalSpecificationIds||[]).includes(s.id),card:originalPilot?priority.indexOf(n)>=0&&priority.indexOf(n)<3:!general&&n!=='tipul dispozitivului',detail:true,compare:true,group:general?'Date generale':sub.typeKey==='cpu'?'Procesor':family(sub)==='ssd'?'Stocare':'Caracteristici',kind:/^(grafica integrata|autofocus|microfon integrat|sursa inclusa)$/.test(n)?'boolean':numeric?'number':'choice',unit,control:'choices',aliasOf:merge&&s.id===alias.id?canonical.id:null};
 })};
}
function template(nom,sub,raw=sub?.catalogTemplate,strict=false){
 const base=defaults(nom,sub);if(!base)return null;
 if(raw===undefined||raw===null)return base;
 if(!raw||raw.version!==1||!Array.isArray(raw.fields)||raw.fields.length>200)throw Error('Șablon catalog invalid.');
 const assigned=new Set(base.fields.map(f=>f.specId)),seen=new Set();
 for(const f of raw.fields){
  if(!f||!assigned.has(f.specId)||seen.has(f.specId))throw Error('Specificație neasociată sau duplicată în șablon.');seen.add(f.specId);
  if(f.required!==undefined&&typeof f.required!=='boolean')throw Error('Starea obligatorie a câmpului este invalidă.');
  if(!Number.isSafeInteger(f.order)||f.order<1||f.order>10000||!['off','primary','advanced'].includes(f.filter)||!['choice','number','boolean','text'].includes(f.kind)||!['choices','range'].includes(f.control)||typeof f.unit!=='string'||f.unit.length>20||typeof f.group!=='string'||f.group.length>60||/[<>\u0000-\u001f]/.test(f.group+f.unit)||['card','detail','compare'].some(k=>typeof f[k]!=='boolean')||f.control==='range'&&f.kind!=='number')throw Error('Setări de afișare, tip sau unitate invalide în șablon.');
  if(strict&&f.aliasOf!=null&&f.aliasOf!==base.fields.find(b=>b.specId===f.specId).aliasOf)throw Error('Legătura istorică a specificației nu poate fi schimbată din setările de afișare.');
 }
 return {version:1,fields:base.fields.map(b=>{const f=raw.fields.find(f=>f.specId===b.specId);return f?{...b,order:f.order,filter:b.aliasOf?'off':f.filter,required:f.required??b.required,card:f.card,detail:f.detail,compare:f.compare,group:f.group.trim(),kind:f.kind,unit:f.unit.trim(),control:f.control}:b;}).sort((a,b)=>a.order-b.order||a.specId-b.specId)};
}
function numeric(label,field){
 const match=String(label).trim().match(/^([\d]+(?:[.,]\d+)?)\s*([^\d]*)$/);if(!match)return null;
 let n=Number(match[1].replace(',','.')),u=key(match[2]),unit=key(field.unit);
 if(!Number.isFinite(n)||field.unit==='MB/s'&&match[2].trim()&&match[2].trim()!=='MB/s')return null;
 if(u===unit||!u)return n;
 if(unit==='gb'&&u==='tb')return n*1000;
 if(unit==='mb'&&u==='gb')return n*1000;
 if(unit==='ghz'&&u==='mhz')return n/1000;
 return null;
}
function project(product,nom){
 const sub=(nom.subcategories||[]).find(s=>s.id===product.subcategoryId),t=template(nom,sub);if(!t)return product;
 const ids=new Set(product.specValueIds||[]),values=nom.specificationValues||[];
 // Older configurator records may only carry the verified socket in technical.
 // Match an existing admin value exactly; explicit specification values win.
 if(['cpu','board'].includes(sub.typeKey)&&typeof product.technical?.socket==='string'){
  const socket=(nom.specifications||[]).find(s=>s.active!==false&&(sub.specificationIds||[]).includes(s.id)&&key(s.name)==='socket');
  if(socket&&!values.some(v=>v.specificationId===socket.id&&ids.has(v.id))){
   const matches=values.filter(v=>v.specificationId===socket.id&&key(v.label)===key(product.technical.socket));
   if(matches.length===1)ids.add(matches[0].id);
  }
 }
 for(const f of t.fields.filter(f=>f.aliasOf)){
  const group=new Set([f.specId,f.aliasOf]);
  const selected=new Set(values.filter(v=>ids.has(v.id)&&group.has(v.specificationId)).map(v=>key(v.label)));
  for(const v of values)if(group.has(v.specificationId)&&selected.has(key(v.label)))ids.add(v.id);
 }
 return {...product,specValueIds:[...ids]};
}
function rows(product,nom,surface='detail'){
 const sub=(nom.subcategories||[]).find(s=>s.id===product.subcategoryId),t=template(nom,sub);if(!t)return null;
 const p=project(product,nom),ids=new Set(p.specValueIds||[]),specs=new Map((nom.specifications||[]).map(s=>[s.id,s]));
 return t.fields.filter(f=>!f.aliasOf&&f[surface]&&specs.get(f.specId)?.active!==false).map(f=>{
  const values=(nom.specificationValues||[]).filter(v=>v.specificationId===f.specId&&ids.has(v.id));
  return {...f,name:specs.get(f.specId)?.name,values,value:[...new Set(values.map(v=>v.label))].join(', ')};
 }).filter(f=>f.value);
}
function normalizeSelection(active,nom,sub){
 const t=template(nom,sub);if(!t)return {...active};const out={...active},values=nom.specificationValues||[];
 for(const f of t.fields.filter(f=>f.aliasOf)){
  const old='s_'+f.specId,target='s_'+f.aliasOf;if(!out[old])continue;
  const ids=String(out[old]).split(',').map(Number),labels=new Set(values.filter(v=>ids.includes(v.id)&&v.specificationId===f.specId).map(v=>key(v.label)));
  let mapped=values.filter(v=>v.specificationId===f.aliasOf&&labels.has(key(v.label))).map(v=>v.id);
  if(out[target])mapped=mapped.filter(id=>String(out[target]).split(',').map(Number).includes(id));
  // Conflicting/unknown historical predicates stay intact, never broaden silently.
  if(mapped.length){out[target]=mapped.join(',');delete out[old];}
 }
 return out;
}
function rangePredicate(active,nom){
 const sub=(nom.subcategories||[]).find(s=>'sub-'+s.id===active.category),t=template(nom,sub);
 const groups=new Map();for(const [k,value] of Object.entries(active).filter(([k])=>/^n_\d+_(min|max)$/.test(k))){const [,id,edge]=k.split('_');if(!groups.has(Number(id)))groups.set(Number(id),{});groups.get(Number(id))[edge]=value;}
 return product=>{const p=project(product,nom),ids=new Set(p.specValueIds||[]);return [...groups].every(([id,bounds])=>{
  const f=t?.fields.find(f=>f.specId===id&&f.kind==='number');if(!f||Object.values(bounds).some(v=>v===''||!Number.isFinite(Number(v))||Number(v)<0)||bounds.min!==undefined&&bounds.max!==undefined&&Number(bounds.min)>Number(bounds.max))return false;
  return (nom.specificationValues||[]).some(v=>v.specificationId===id&&ids.has(v.id)&&numeric(v.label,f)!==null&&(bounds.min===undefined||numeric(v.label,f)>=Number(bounds.min))&&(bounds.max===undefined||numeric(v.label,f)<=Number(bounds.max)));
 });};
}
function writeValues(selected,original,nom,sub){
 const t=template(nom,sub);if(!t)return selected;
 const ids=new Set(selected),values=nom.specificationValues||[];
 for(const f of t.fields.filter(f=>f.aliasOf)){
  const old=values.filter(v=>v.specificationId===f.specId&&(original||[]).includes(v.id));
  if(!old.length)continue;
  const chosen=values.filter(v=>v.specificationId===f.aliasOf&&ids.has(v.id)).map(v=>key(v.label));
  for(const v of values.filter(v=>v.specificationId===f.specId&&chosen.includes(key(v.label))))ids.add(v.id);
 }
 return [...ids];
}
function comparisonKey(p){return Number.isSafeInteger(p?.subcategoryId)&&p.subcategoryId>0?'sub-'+p.subcategoryId:'type-'+String(p?.type||'unknown');}
function homeShortcuts(nom={},selection=null){
 const parents=new Map((nom.categories||[]).filter(c=>c.active!==false).map(c=>[c.id,c]));
 const eligible=(nom.subcategories||[]).filter(s=>s.active!==false&&parents.has(s.categoryId)).slice().sort((a,b)=>(a.sort||0)-(b.sort||0)||a.id-b.id);
 let selected;
 if(Array.isArray(selection))selected=[...new Set(selection)].slice(0,12).map(id=>eligible.find(s=>s.id===id)).filter(Boolean);
 else{
  // Ordine pe grupe: componente, stocare, monitoare și laptopuri, periferice.
  selected=[];
  for(const [slug,type] of [['procesoare','cpu'],['placi-de-baza','board'],['placi-video','gpu'],['memorii-ram-desktop','ram'],['carcase','case'],['surse-pc','psu'],['ssd-interne','ssd'],['hard-disk-uri',null],['monitoare','monitor'],['laptopuri',null],['tastaturi',null],['mouse-uri',null]]){
   const sub=eligible.find(s=>s.slug===slug)||type&&eligible.find(s=>s.typeKey===type&&!selected.includes(s));
   if(sub&&!selected.includes(sub))selected.push(sub);
  }
  for(const sub of eligible){if(selected.length>=12)break;if(!selected.includes(sub))selected.push(sub);}
 }
 const icons={'hard-disk-uri':'hdd','hdd-externe':'hdd','tastaturi':'keyboard-full','mouse-uri':'mouse','laptopuri':'laptop'};
 return selected.map(s=>({...s,shortcutIcon:s.icon||icons[s.slug]||s.typeKey||parents.get(s.categoryId).icon||'generic'}));
}
// Presentation-only normalization: never change stored specification names or values.
function manufacturerLabel(label){return ['brand','producator'].includes(key(label));}
function comparisonBrand(product,technicalRows){
 const values=[product.brand,...technicalRows.filter(r=>manufacturerLabel(r[0])).map(r=>r[1])],seen=new Set();
 return values.filter(v=>{const normalized=key(v);if(!normalized||seen.has(normalized))return false;seen.add(normalized);return true;}).join(' / ')||'Necompletat';
}
function groupTechnical(technicalRows,fallbackGroup='Caracteristici'){
 const groups=new Map();
 for(const [name,value,rawGroup] of technicalRows){const label=String(rawGroup||'').trim()||(key(name)==='garantie'?'Date generale':fallbackGroup),id=key(label);if(!groups.has(id))groups.set(id,{label,rows:[]});groups.get(id).rows.push([name,value]);}
 const general=key('Date generale'),ordered=[...groups.entries()].sort(([a],[b])=>a===general?-1:b===general?1:0);
 return ordered.flatMap(([,g])=>g.rows.map(([name,value])=>[name,value,g.label]));
}
function comparisonRecord(p){return {id:p.id,type:p.type,...(Number.isSafeInteger(p.subcategoryId)&&p.subcategoryId>0?{subcategoryId:p.subcategoryId}:{})};}
function hydrateComparison(saved,products){return saved.map(entry=>{const current=products.find(p=>p.id===entry.id);return current?comparisonRecord(current):entry;});}
return {pilot,defaults,template,numeric,project,rows,normalizeSelection,rangePredicate,writeValues,key,comparisonKey,comparisonRecord,hydrateComparison,manufacturerLabel,comparisonBrand,groupTechnical,homeShortcuts};
});
