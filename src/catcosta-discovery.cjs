'use strict';
const identity=require('./competitor-identity.cjs');
const BRANDS=/\b(?:asus|msi|gigabyte|intel|amd|logitech|deepcool|samsung|kingston|corsair|adata|crucial|palit|g[ .-]?skill|asrock|benq|transcend|patriot|aoc|acer|dell|lenovo|hp|western digital|seagate)\b/i;
function queries(p){
 if(String(p.name||'').trim().length<3&&!identity.identifiers(p).length)return [];
 const original=String(p.mpn||p.manufacturerCode||p.partNumber||'').trim();
 // Preserve separators for search; punctuation-free identifiers are only for comparison.
 let clean=original;
 if(identity.aliases(original,p).length>1)clean=original.replace(/^(?:LO[ _-]+|XDC[-_]|GA[_ ]|MSI_)/i,'');
 clean=clean.replace(/_/g,' ').replace(/\s+/g,' ').trim();
 const name=String(p.name||'').replace(/\([^)]*\)/g,' ').replace(/\b(?:S|LGA|AM)\s*\d{3,4}\b/gi,' ').replace(/\s+/g,' ').trim();
 const core=name.split(',')[0].trim(),brand=core.match(BRANDS),model=brand?core.slice(brand.index):core;
 const values=[original,clean,p.ean,model,name];
 return [...new Set(values.filter(v=>v&&String(v).length>=3).map(String))].slice(0,5);
}
function tokens(value){return String(value||'').toLowerCase().match(/[a-z0-9]+/g)||[];}
function rank(p,hit){
 const text=String(hit.normalized_name||'')+' '+String(hit.slug||''),normalized=identity.norm(text);
 const code=identity.identifiers(p).filter(c=>c.length>=4&&normalized.includes(c)).sort((a,b)=>b.length-a.length)[0];
 if(code)return 100+code.length;
 const brand=String(p.name||'').match(BRANDS)?.[0]||p.brand;if(!brand||!identity.norm(text).includes(identity.norm(brand)))return 0;
 const meaningful=tokens(String(p.name||'').split(',')[0].replace(/\([^)]*\)/g,'')).filter(t=>!/^(?:s\d{4}|lga\d+|atx|matx|ssd|hdd|usb|pcie|black|white|grey|gray|red|blue|wireless|\d+(?:gb|tb|mm))$/.test(t));
 const compound=list=>list.flatMap((t,i)=>/^(?:i[3579]|rtx|gtx|rx)$/.test(t)&&/^\d{4,}[a-z]*$/.test(list[i+1]||'')?[t+list[i+1]]:[]);
 const model=meaningful.filter(t=>/\d/.test(t)&&/[a-z]/.test(t)&&! /^(?:ddr[345]|i[3579])$/.test(t)).concat(compound(meaningful));
 const remoteTokens=tokens(text),remote=new Set([...remoteTokens,...compound(remoteTokens)]);
 // FL12R can belong to a broad FL12 group; confirm the actual variant inside later.
 const modelMatches=model.filter(t=>remote.has(t)||t.length>=4&&remote.has(t.replace(/[a-z]$/,'')));
 if(!modelMatches.length){
  if(!/\b(?:ddr[345]|ram|memory|memorie|ssd|hdd)\b/i.test(p.name))return 0;
  // RAM/storage group titles often carry a series, not the manufacturer's part number.
  const series=meaningful.filter(t=>/^[a-z]+$/.test(t)&&t.length>=3&&!/^(?:memory|memorie|ram|ssd|hdd|kit|case|cooler|mouse|tastatura|core|cpu|processor|procesor|graphics|gaming|intel|amd|logitech|deepcool|corsair|samsung|kingston|crucial|gigabyte|asus|msi)$/.test(t));
  if(series.length>=2&&series.every(t=>remote.has(t)))return 8+series.length;
  return 0;
 }
 const shared=meaningful.filter(t=>remote.has(t)).length;
 return 10+shared*3+modelMatches.length*5;
}
module.exports={queries,rank};
