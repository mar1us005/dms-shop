'use strict';
const brands=['asus','msi','gigabyte','intel','amd','logitech','deepcool','samsung','kingston','corsair','adata','crucial','palit','gskill','asrock','benq','transcend','patriot','aoc','acer','dell','lenovo','hp','western digital','seagate'];
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
function attributes(value){
 const text=String(value||'').toLowerCase().replace(/(\d),(\d)/g,'$1.$2').replace(/\bwi[- ]fi\b/g,'wifi');
 const get=re=>[...text.matchAll(re)].map(m=>m[1]);
 const capacities=[...text.matchAll(/\b(\d+(?:\.\d+)?)\s*(gb|tb)\b/g)].map(m=>Number(m[1])*(m[2]==='tb'?1000:1));
 const kit=text.match(/\b(\d+)\s*[x×]\s*(\d+)\s*gb\b/);
 if(kit)capacities.push(Number(kit[1])*Number(kit[2]));
 const colors=[];for(const [color,re] of Object.entries({white:/\b(?:white|wh|alb|белый|белая)\b/,black:/\b(?:black|bk|negru|черный|чёрный)\b/,red:/\b(?:red|rosu|roșu|красный)\b/,blue:/\b(?:blue|albastru|синий)\b/,grey:/\b(?:grey|gray|gri|серый)\b/}))if(re.test(text))colors.push(color);
 const category=/\b(?:motherboard|placa de baza|[abxzh][456789]\d0[a-z-]*)\b/.test(text)?'board':/\b(?:ssd|nvme|hdd)\b/.test(text)?'storage':/\b(?:rtx|gtx|radeon|geforce)\b/.test(text)?'gpu':/\b(?:ryzen|core i[3579]|celeron|pentium)\b/.test(text)?'cpu':/\b(?:monitor|monitoare)\b/.test(text)?'monitor':/\b(?:ddr[345]|ram|memorie|memory)\b/.test(text)?'ram':null;
 const ramSpeed=category==='ram'?(text.match(/\bddr[345][ -]+(\d{4,5})\b/)?.[1]||text.match(/\b(\d{4,5})\s*(?:mhz|mt\/s)\b/)?.[1]):null;
 return {category,capacities:[...new Set(capacities)],colors,ddr:get(/\bddr\s*([345])\b/g),socket:get(/\b(?:lga|s)\s*(\d{4})\b/g).concat(get(/\b(am[45])\b/g)),ramSpeed,latency:category==='ram'?text.match(/\bcl\s*(\d{2})\b/)?.[1]:null,kit:kit?Number(kit[1]):null,pack:/\b(?:tray|bulk|oem)\b/.test(text)?'tray':/\bbox\b/.test(text)?'box':null,text};
}
function assess(p,r,url){
 const identity=require('./competitor-identity.cjs');
 const a=attributes(p.name),b=attributes(r.name),left=identity.explicit(p),right=identity.explicit(r);
 const incompatible=reason=>({level:'incompatible',reason});
 if(left.length&&right.length&&!left.some(x=>right.includes(x)))return incompatible('Coduri producător diferite');
 const ag=identity.gtin(p.ean||p.gtin),bg=identity.gtin(r.ean||r.gtin);if(ag&&bg&&ag!==bg)return incompatible('Coduri EAN diferite');
 const registry=[...brands,...(p.brand?[String(p.brand).toLowerCase()]:[])];
 const brandOf=x=>registry.filter(v=>norm(x.brand+' '+x.name).includes(norm(v)));
 const ab=brandOf(p),bb=brandOf(r),shared=ab.some(v=>bb.includes(v));
 if(ab.length&&bb.length&&!shared)return incompatible('Brand diferit');
 if(a.category&&b.category&&a.category!==b.category)return incompatible('Categorie diferită');
 if(a.capacities.length&&b.capacities.length&&Math.max(...a.capacities)!==Math.max(...b.capacities))return incompatible('Capacitate diferită');
 for(const key of ['colors','ddr','socket'])if(a[key].length&&b[key].length&&!a[key].some(x=>b[key].includes(x)))return incompatible('Specificație diferită: '+key);
 if(a.kit&&b.kit&&a.kit!==b.kit)return incompatible('Număr diferit de module în kit');
 if(a.ramSpeed&&b.ramSpeed&&a.ramSpeed!==b.ramSpeed)return incompatible('Viteză RAM diferită');
 if(a.latency&&b.latency&&a.latency!==b.latency)return incompatible('Latență RAM diferită');
 if(a.pack&&b.pack&&a.pack!==b.pack)return incompatible('Ambalare BOX / tray diferită');
 for(const variant of ['evo','rgb','argb','rev2','v2','ti','super','digital','mesh','lite','pro','plus','max','se','wifi']){
  const re=new RegExp('(?:^|[^a-z0-9])'+variant+'(?:$|[^a-z0-9])');
  if(re.test(a.text.split(',')[0])!==re.test(b.text.split(',')[0]))return incompatible('Variantă diferită: '+variant.toUpperCase());
 }
 const boundary=(text,id)=>new RegExp('(?:^|[^a-z0-9])'+id.split('').join('[\\s_/-]*')+'(?:$|[^a-z0-9])','i').test(text);
 const confirmed=ag&&bg&&ag===bg||left.some(x=>right.includes(x))||shared&&left.some(id=>boundary(r.name,id))||identity.identifiers(p).some(id=>identity.identifiers(r).includes(id));
 if(confirmed)return {level:'confirmed',reason:'Cod producător / EAN confirmat; fără contradicții detectate'};
 const remoteIds=identity.identifiers(r).concat((String(r.name||'').match(/\b\d{3}[- ]\d{6}\b/g)||[]).map(norm));
 if(left.some(id=>remoteIds.some(other=>id.length===other.length&&id.length>=8&&id.slice(0,4)===other.slice(0,4))))return incompatible('Alt cod producător în denumirea ofertei');
 const tokens=s=>{const text=String(s).toLowerCase().replace(/\([^)]*\)/g,' '),ts=text.match(/[a-z0-9]+/g)||[],compound=(text.match(/\b[a-z][a-z0-9]*\d[a-z0-9]*(?:[-/][a-z0-9]+)+\b/g)||[]).filter(t=>! /^(?:ddr|lga|am[45])/.test(t)).map(norm);return ts.filter(t=>/[a-z]/.test(t)&&/\d/.test(t)&&t.length>=3&&!/^(?:ddr|lga|am[45]$|s\d{4}|\d+(?:gb|tb|mm|mhz)|i[3579]$)/.test(t)).concat(compound,ts.flatMap((t,i)=>/^(?:i[3579]|rtx|gtx|rx)$/.test(t)&&/^\d{4,}[a-z]*$/.test(ts[i+1]||'')?[t+ts[i+1]]:[]));};
 const models=tokens(p.name),remote=tokens(r.name);
 if(shared&&models.length&&models.every(t=>remote.includes(t)))return {level:'probable',reason:'Brand și model apropiate; confirmă produsul și varianta'};
 if(shared&&['ram','storage'].includes(a.category)&&a.category===b.category&&a.capacities.length&&b.capacities.length){
  const ignored=new Set([...brands,'memory','memorie','ram','ssd','hdd','kit','black','white','gb','tb','nvme','sata','pcie','ddr']);
  const series=(a.text.match(/\b[a-z]{3,}\b/g)||[]).filter(t=>!ignored.has(t));
  const unique=[...new Set(series)];
  if(unique.length>=2&&unique.every(t=>new RegExp('\\b'+t+'\\b').test(b.text)))return {level:'probable',reason:'Serie și capacitate similare; verifică viteza, kitul și codul producător'};
 }
 return incompatible('Modelul exact nu este confirmat');
}
module.exports={assess,attributes,brands};
