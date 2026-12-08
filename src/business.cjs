'use strict';
const crypto=require('node:crypto');
const defaults={brand:'DMS',tagline:'Componente PC, monitoare și periferice.',logo:'/assets/brand/dms-logo.png',orderPrefix:'DMS',font:'Inter',configurator:true,bundles:true,mascots:true,cash:true,mia:true,bank:true,pickup:true,delivery:false,deliveryFeeBani:0,assemblyFeeBani:80000,currency:'MDL',taxRateBps:2000,quoteMinutes:15,menu:[],pages:[],sectionOrder:['home-categories','products','home-bundle-section']};
function validate(raw){
 const value={...defaults,...raw};
 for(const k of ['brand','tagline','logo','orderPrefix','font'])if(typeof value[k]!=='string'||value[k].length>300)throw Error('Setare invalidă: '+k);
 if(!value.brand.trim()||!/^[A-Z0-9-]{1,12}$/.test(value.orderPrefix))throw Error('Numele și prefixul comenzilor sunt obligatorii (prefix: A-Z, 0-9, cratimă).');
 if(value.logo&&!/^\/(?!\/)[a-zA-Z0-9/_\-.]+\.(png|webp|svg)$/.test(value.logo))throw Error('Logo: folosește calea locală a unei imagini servite de site.');
 if(!['Inter','Arial','Georgia','system-ui'].includes(value.font))throw Error('Font invalid.');
 if(value.currency!=='MDL')throw Error('În această versiune tranzacțiile sunt în MDL.');
 for(const k of ['configurator','bundles','mascots','cash','mia','bank','pickup','delivery'])if(typeof value[k]!=='boolean')throw Error('Setare booleană invalidă: '+k);
 if(!value.cash&&!value.mia&&!value.bank)throw Error('Activează o metodă de plată.');
 if(!value.pickup&&!value.delivery)throw Error('Activează o metodă de predare.');
 for(const [k,max] of [['deliveryFeeBani',10000000],['assemblyFeeBani',10000000],['taxRateBps',10000],['quoteMinutes',60]])if(!Number.isSafeInteger(value[k])||value[k]<0||value[k]>max)throw Error('Valoare invalidă: '+k);
 if(value.quoteMinutes<1)throw Error('Oferta trebuie să fie valabilă cel puțin un minut.');
 if(!Array.isArray(value.menu)||value.menu.length>12)throw Error('Maximum 12 linkuri de meniu.');
 value.menu=value.menu.map(x=>{if(typeof x.label!=='string'||!x.label.trim()||x.label.length>60||typeof x.href!=='string'||!/^\/?[a-z0-9-]+\.html(?:[?#][a-zA-Z0-9_=&%.-]*)?$/.test(x.href))throw Error('Link de meniu invalid.');return{label:x.label.trim(),href:x.href};});
 if(!Array.isArray(value.pages)||value.pages.length>20)throw Error('Maximum 20 pagini.');
 const slugs=new Set();value.pages=value.pages.map(x=>{if(!/^[a-z0-9-]{1,60}$/.test(x.slug)||slugs.has(x.slug)||typeof x.title!=='string'||!x.title.trim()||x.title.length>120||typeof x.body!=='string'||x.body.length>20000)throw Error('Pagină invalidă sau duplicată.');slugs.add(x.slug);return{slug:x.slug,title:x.title.trim(),body:x.body};});
 if(!Array.isArray(value.sectionOrder)||value.sectionOrder.length!==defaults.sectionOrder.length||new Set(value.sectionOrder).size!==defaults.sectionOrder.length||value.sectionOrder.some(x=>!defaults.sectionOrder.includes(x)))throw Error('Ordinea blocurilor este invalidă.');
 return Object.fromEntries(Object.keys(defaults).map(k=>[k,value[k]]));
}
module.exports=(db,json)=>{
 db.exec(`CREATE TABLE IF NOT EXISTS business_settings(id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL,document TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS business_versions(id INTEGER PRIMARY KEY,created TEXT NOT NULL,actor TEXT NOT NULL,document TEXT NOT NULL);`);
 db.prepare('INSERT OR IGNORE INTO business_settings VALUES(1,0,?)').run(JSON.stringify(defaults));
 const read=()=>{const r=db.prepare('SELECT * FROM business_settings WHERE id=1').get();return{revision:r.revision,...defaults,...JSON.parse(r.document)};};
 const store=()=>{const r=db.prepare('SELECT document FROM site_content WHERE id=1').get();return{...require('./site-content.cjs').storeDefaults,...JSON.parse(r?.document||'{}').store};};
 const seller=()=>({...store(),brand:read().brand});
 const fingerprint=()=>crypto.createHash('sha256').update(JSON.stringify([read(),store()])).digest('hex');
 async function handle(req,res,route,authority,user){
  if(!['/api/business','/api/admin/business'].includes(route))return false;
  if(req.method==='GET'){json(res,200,{...read(),...(route.includes('/admin/')?{versions:db.prepare('SELECT id,created,actor FROM business_versions ORDER BY id DESC LIMIT 20').all()}: {})});return true;}
  if(route!=='/api/admin/business'||req.method!=='PUT'||user?.role!=='admin'||req.headers.origin!==require('./request-origin.cjs')(req,authority)){json(res,403,{error:'Doar administratorul poate modifica platforma.'});return true;}
  try{
   if(!String(req.headers['content-type']).startsWith('application/json'))throw Error('Se acceptă JSON.');
   let size=0,chunks=[];for await(const c of req){size+=c.length;if(size>500000)throw Error('Date prea mari.');chunks.push(c);}
   const data=JSON.parse(Buffer.concat(chunks)),current=read();if(data.revision!==current.revision){json(res,409,{error:'Setările s-au modificat. Reîncarcă.'});return true;}
   const previous=data.restoreVersion?db.prepare('SELECT document FROM business_versions WHERE id=?').get(data.restoreVersion):null;if(data.restoreVersion&&!previous)throw Error('Versiune inexistentă.');
   const next=validate(previous?JSON.parse(previous.document):data);
   db.exec('BEGIN IMMEDIATE');try{db.prepare('INSERT INTO business_versions(created,actor,document) VALUES(?,?,?)').run(new Date().toISOString(),user.username,JSON.stringify(current));db.prepare('UPDATE business_settings SET revision=revision+1,document=? WHERE id=1').run(JSON.stringify(next));db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
   json(res,200,read());
  }catch(e){json(res,400,{error:e.message});}return true;
 }
 return{read,store,seller,fingerprint,handle};
};
module.exports.defaults=defaults;module.exports.validate=validate;
