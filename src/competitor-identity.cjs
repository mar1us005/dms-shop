'use strict';
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const preparedIndexes=new WeakMap();
function aliases(code,p){
 const value=String(code||'').trim(),brand=(p.brand+' '+p.name).toLowerCase(),values=[value];
 if(/logitech/.test(brand)&&/^LO[ _-]+\d{3}-\d{6}$/i.test(value))values.push(value.replace(/^LO[ _-]+/i,''));
 if(/deepcool/.test(brand)&&/^XDC[-_]/i.test(value))values.push(value.replace(/^XDC[-_]/i,''));
 if(/gigabyte/.test(brand)&&/^GA[_ ]/i.test(value))values.push(value.replace(/^GA[_ ]/i,''));
 if(/msi/.test(brand)&&/^MSI_/i.test(value))values.push(value.replace(/^MSI_/i,''));
 return [...new Set(values.map(norm).filter(Boolean))];
}
function explicit(p){return [...new Set([p.mpn,p.manufacturerCode,p.partNumber].filter(Boolean).flatMap(code=>aliases(code,p)))];}
function gtin(value){const s=String(value||'');if(!/^\d{8}$|^\d{12,14}$/.test(s))return '';let sum=0;for(let i=s.length-2,weight=3;i>=0;i--,weight=4-weight)sum+=Number(s[i])*weight;return (10-sum%10)%10===Number(s.at(-1))?s.padStart(14,'0'):'';}
function identifiers(p){
 const name=String(p.name||'').toUpperCase();
 const found=[...name.matchAll(/\bGV-[A-Z0-9-]+(?:\s+OC-[A-Z0-9]+)?|\b[A-Z][A-Z0-9]*(?:[-/][A-Z0-9]+)+|\b[A-Z]{2,}\d[A-Z0-9]{7,}\b/g)].map(m=>m[0]);
 const ean=gtin(p.ean||p.gtin);
 const codes=explicit(p).filter(x=>x.length>=4&&/\d/.test(x));
 return [...new Set([...codes,...found.map(norm).filter(x=>x.length>=8&&!/^(ddr|pcie|sodimm|lga)/.test(x)&&/\d/.test(x)&&/[a-z]/.test(x)),...(ean?[ean,ean.replace(/^0+/,'')]:[])])];
}
function exact(p,remote,url){
 const left=explicit(p),right=explicit(remote);
 if(left.length&&right.length&&!left.some(x=>right.includes(x)))return false;
 const a=gtin(p.ean||p.gtin),b=gtin(remote.ean||remote.gtin);if(a&&b&&a!==b)return false;
 const ids=identifiers(p),rids=identifiers(remote);
 const brands=['asus','msi','gigabyte','intel','amd','logitech','deepcool','samsung','kingston','corsair','adata','crucial','palit','gskill','asrock'];
 const localBrands=brands.filter(b=>norm(p.brand+' '+p.name).includes(b)),remoteBrands=brands.filter(b=>norm(remote.brand+' '+remote.name).includes(b));
 if(localBrands.length&&remoteBrands.length&&!localBrands.some(b=>remoteBrands.includes(b)))return false;
 const sharedBrand=brands.some(b=>norm(p.brand+' '+p.name).includes(b)&&norm(remote.brand+' '+remote.name).includes(b));
 const nameCode=sharedBrand&&left.some(id=>id.length>=4&&new RegExp('(?:^|[^a-z0-9])'+id.split('').join('[\\s_/-]*')+'(?:$|[^a-z0-9])','i').test(remote.name));
 if(!ids.some(id=>rids.includes(id))&&!nameCode)return false;
 const local=(p.name+' '+(p.mpn||'')).toLowerCase(),other=(remote.name+' '+(remote.mpn||'')+' '+decodeURIComponent(new URL(url).pathname)).toLowerCase();
 for(const variant of ['white','evo','bulk','tray','box','rgb','argb','rev2','v2','ti','super','digital','mesh','lite','pro','plus','max']){
  const re=new RegExp('(?:^|[^a-z0-9])'+variant+'(?:$|[^a-z0-9])');if(re.test(local)!==re.test(other))return false;
 }
 // Contradictory capacity, RAM generation or socket never qualifies as an exact match.
 for(const re of [/\b\d+\s*(?:gb|tb)\b/gi,/\bddr\s*[345]\b/gi,/\b(?:lga|s)\s*\d{4}\b/gi]){
  const x=[...local.matchAll(re)].map(m=>norm(m[0])),y=[...other.matchAll(re)].map(m=>norm(m[0]));
  if(x.length&&y.length&&!x.some(v=>y.includes(v)))return false;
 }
 return true;
}
function candidates(p,urls){
 const ids=identifiers(p),tokens=String(p.name||'').toLowerCase().match(/[a-z0-9]+/g)||[];
 const models=[...new Set(tokens.filter(t=>/\d/.test(t)&&/[a-z]/.test(t)&&t.length>=3&&!/^(?:i[3579]$|ddr|pcie|sata|usb|\d+(?:gb|tb|mhz|ghz|mm))/.test(t)))];
 for(let i=0;i<tokens.length-1;i++)if(/^(?:i[3579]|rtx|gtx|rx)$/.test(tokens[i])&&/^\d{4,}[a-z]*$/.test(tokens[i+1]))models.push(tokens[i]+tokens[i+1]);
 const brands=tokens.filter(t=>/^(asus|msi|gigabyte|intel|amd|logitech|deepcool|samsung|kingston|corsair|adata|crucial|palit|gskill|asrock)$/.test(t));
 let prepared=preparedIndexes.get(urls);if(!prepared){prepared=urls.flatMap(url=>{try{const path=decodeURIComponent(new URL(url).pathname).toLowerCase();return [{url,path,n: norm(path)}];}catch{return [];}});preparedIndexes.set(urls,prepared);}
 return prepared.map(({url,path,n})=>{
  const id=ids.filter(x=>n.includes(x)).sort((a,b)=>b.length-a.length)[0];
  const model=models.filter(t=>new RegExp('(?:^|[^a-z0-9])'+t.split('').join('[-_ ]*')+'(?:$|[^a-z0-9])').test(path)).length;
  const brand=brands.some(t=>path.includes(t));return {url,score:id?100+id.length:brand&&model?model*10:0};
 }).filter(r=>r.score>0).sort((a,b)=>b.score-a.score||a.url.localeCompare(b.url));
}
module.exports={norm,aliases,explicit,gtin,identifiers,exact,candidates};
