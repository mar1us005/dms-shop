'use strict';
// Keep supplier descriptions apart from the manually maintained configurator rules.
function ensure(db){db.exec('CREATE TABLE IF NOT EXISTS accent_product_content(product_id INTEGER PRIMARY KEY,accent_id INTEGER NOT NULL,document TEXT NOT NULL,updated TEXT NOT NULL)');}
function specifications(raw,accentId){
 if(!Array.isArray(raw)||raw.length>1000)throw Error('Specificații Accent invalide.');
 const seen=new Set(),rows=[];
 const str=v=>typeof v==='string'?v.trim():typeof v==='number'&&Number.isFinite(v)?String(v):'';
 for(const r of [...raw].sort((a,b)=>(a?.sortOrder??9999)-(b?.sortOrder??9999))){
  if(!r||r.hardCode!==accentId)throw Error('Specificațiile nu aparțin produsului asociat.');
  if(r.webVisible===0)continue;
  const label=str(r.propertyNameRom)||str(r.propertyNameRus);
  // Description is the product's actual value. tagName can be an outdated filter bucket.
  const value=str(r.descriptionRom)||str(r.description)||str(r.propertyValue);
  if(!label||!value||label.length>200||value.length>8000)continue;
  const key=label.toLocaleLowerCase('ro')+'\0'+value;
  if(seen.has(key))continue;seen.add(key);rows.push({label,value});
 }return rows;
}
function decorate(db,products,state){
 const associated=new Map(state.products.map(p=>[p.id,p.accentId]));
 const details=new Map(db.prepare('SELECT product_id,accent_id,document,updated FROM accent_product_content').all().map(r=>[r.product_id,r]));
 return products.map(p=>{const r=details.get(p.id);if(!r||associated.get(p.id)!==r.accent_id)return p;const d=JSON.parse(r.document);return {...p,supplierSpecifications:d.specifications,supplierDescription:d.description||'',supplierContentUpdated:r.updated};});
}
module.exports={ensure,specifications,decorate};
