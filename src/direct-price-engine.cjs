'use strict';
const adapter=require('./competitor-monitor.cjs'),matching=require('./product-match.cjs'),cat=require('./catcosta.cjs');
const STORES={ultra:'Ultra',atehno:'Atehno',xstore:'Xstore'};
module.exports=function(db,read,options={}){
 db.exec('CREATE TABLE IF NOT EXISTS direct_price_pages(url TEXT PRIMARY KEY,source TEXT NOT NULL,document TEXT NOT NULL); CREATE TABLE IF NOT EXISTS direct_price_products(product_id INTEGER PRIMARY KEY,document TEXT NOT NULL); CREATE TABLE IF NOT EXISTS direct_price_alerts(id INTEGER PRIMARY KEY,product_id INTEGER NOT NULL,document TEXT NOT NULL,seen INTEGER NOT NULL DEFAULT 0)');
 let closed=false;
 const indexer=require('./competitor-discovery.cjs')(db,adapter.productUrl,adapter.fetchProduct,{fetcher:options.fetcher});
 const load=p=>{const r=db.prepare('SELECT document FROM direct_price_products WHERE product_id=?').get(p.id);return r?JSON.parse(r.document):null;};
 const page=url=>{const r=db.prepare('SELECT document FROM direct_price_pages WHERE url=?').get(url);return r?JSON.parse(r.document):null;};
 const writePage=(url,source,doc)=>{if(!closed)db.prepare('INSERT INTO direct_price_pages VALUES(?,?,?) ON CONFLICT(url) DO UPDATE SET document=excluded.document,source=excluded.source').run(url,source,JSON.stringify(doc));};
 const state=p=>{
  const record=load(p);if(!record)return {offers:[],warnings:[]};
  const changed=record.fingerprint!==cat.fingerprintOf(p);
  const offers=(record.urls||[]).flatMap(url=>{const data=page(url);if(!data?.result)return [];const r=data.result;
   const original={...r,id:'direct:'+url,engine:'direct',store:STORES[data.source],url,checkedAt:data.checkedAt,validated:r.priceVerified===true&&!r.reviewRequired,history:data.history||[],priceType:r.priceType,specs:r.specs||[]};
   const offer=cat.classify(p,original,changed?{}:record.decisions);
   return [{...offer,exclusion:changed?'Produs modificat; reia căutarea':data.error?'Pagina magazinului nu a putut fi actualizată':r.reviewRequired?'Date contradictorii pe pagina magazinului':cat.reason(offer)}];
  });
  return {...record,offers};
 };
 async function collect(p,context={}){
  context.indexes||=new Map();context.pages||=new Map();context.prepared||=new Map();
  const old=load(p),urls=new Set(),warnings=[],searches=[];
  const fingerprint=cat.fingerprintOf(p),same=old?.fingerprint===fingerprint;
  if(same)for(const url of old.urls||[])urls.add(url);
  for(const source of Object.keys(STORES)){
   if(closed)break;
   let values;
   try{
    if(!context.indexes.has(source))context.indexes.set(source,indexer.index(source,{closed:()=>closed}));
    values=await context.indexes.get(source);
   }catch(e){warnings.push(STORES[source]+': '+e.message);continue;}
   const ranked=require('./catcosta-discovery.cjs');
   if(!context.prepared.has(source))context.prepared.set(source,values.flatMap(url=>{try{const pathname=new URL(url).pathname;return [{url,name:decodeURIComponent(pathname).replace(/[-_/]/g,' '),slug:pathname}];}catch{return [];}}));
   const terms=String(context.query||'').toLowerCase().match(/[a-z0-9]+/g)||[];
   const candidates=context.prepared.get(source).map(hit=>({url:hit.url,score:Math.max(ranked.rank(p,{normalized_name:hit.name,slug:hit.slug}),terms.length&&terms.every(t=>hit.name.toLowerCase().includes(t))?20:0)})).filter(r=>r.score>0).sort((a,b)=>b.score-a.score||a.url.localeCompare(b.url));
   searches.push({query:STORES[source]+' · index local',kind:'direct',candidates:candidates.length});
   for(const hit of candidates.slice(0,options.maxCandidates||6))urls.add(hit.url);
  }
  for(const url of [...urls].slice(0,30)){
   if(closed)break;
   const source=Object.keys(STORES).find(s=>new URL(url).hostname===({ultra:'ultra.md',atehno:'atehno.md',xstore:'xstore.md'})[s]);
   if(!source)continue;
   if(context.pages.has(url)){await context.pages.get(url);continue;}
   const pending=(async()=>{
    const previous=page(url),at=new Date().toISOString();
    try{
     const result=await adapter.fetchProduct(adapter.productUrl(source,url),options.fetcher);
     const point={at,price:result.price,availability:result.availability,verified:result.priceVerified===true&&!result.reviewRequired};
     const history=[...(previous?.history||[])];
     if(!history.length||history.at(-1).price!==point.price||history.at(-1).availability!==point.availability||history.at(-1).verified!==point.verified)history.push(point);
     writePage(url,source,{source,result,checkedAt:at,error:null,history:history.slice(-365)});
    }catch(e){writePage(url,source,{...previous,source,error:e.message,attemptedAt:at});warnings.push(STORES[source]+': '+e.message);}
    await new Promise(resolve=>setTimeout(resolve,options.delay??350));
   })();context.pages.set(url,pending);await pending;
  }
  if(closed)return state(p);
  const record={fingerprint,urls:[...urls].slice(0,30),warnings,searches,decisions:same?old.decisions||{}:{},importedAt:new Date().toISOString()};
  db.prepare('INSERT INTO direct_price_products VALUES(?,?) ON CONFLICT(product_id) DO UPDATE SET document=excluded.document').run(p.id,JSON.stringify(record));
  const current=state(p),valid=current.offers.filter(o=>!o.exclusion),best=valid.length?Math.min(...valid.map(o=>o.price)):null;
  const prior=old?.minimum;
  if(best!=null&&prior!=null&&best!==prior){const alert={at:record.importedAt,name:p.name,previous:prior,current:best,difference:best-prior};db.prepare('INSERT INTO direct_price_alerts(product_id,document) VALUES(?,?)').run(p.id,JSON.stringify(alert));}
  record.minimum=best;db.prepare('UPDATE direct_price_products SET document=? WHERE product_id=?').run(JSON.stringify(record),p.id);
  db.exec('DELETE FROM direct_price_alerts WHERE id NOT IN (SELECT id FROM direct_price_alerts ORDER BY id DESC LIMIT 1000)');
  return state(p);
 }
 function associate(p,id,accept){
  const record=load(p)||{fingerprint:cat.fingerprintOf(p),urls:[],importedAt:new Date().toISOString()};if(record.fingerprint!==cat.fingerprintOf(p))throw Error('Produs modificat; reia căutarea.');
  const url=String(id).replace(/^direct:/,''),data=page(url);if(!data?.result)throw Error('Ofertă inexistentă.');
  const offer=cat.classify(p,{...data.result,id,url},record.decisions);
  if(accept&&matching.assess(p,offer,offer.url).level==='incompatible')throw Error('Varianta nu este compatibilă.');
  record.decisions={...record.decisions,[id]:{accept,signature:cat.signatureOf(offer),at:new Date().toISOString()}};
  if(!record.urls.includes(url)){if(record.urls.length>=30)throw Error('Maximum 30 oferte asociate unui produs.');record.urls.push(url);}
  db.prepare('INSERT INTO direct_price_products VALUES(?,?) ON CONFLICT(product_id) DO UPDATE SET document=excluded.document').run(p.id,JSON.stringify(record));
 }
 function search(p,query){
  const terms=String(query||'').toLowerCase().match(/[a-z0-9]+/g)||[];
  const record=load(p),decisions=record?.fingerprint===cat.fingerprintOf(p)?record.decisions:{};
  const records=db.prepare('SELECT url,document FROM direct_price_pages').all();
  return records.flatMap(r=>{const d=JSON.parse(r.document);if(!d.result)return [];const text=(d.result.name+' '+(d.result.mpn||'')+' '+r.url).toLowerCase();if(!terms.every(t=>text.includes(t)))return [];
   const original={...d.result,id:'direct:'+r.url,engine:'direct',store:STORES[d.source],url:r.url,checkedAt:d.checkedAt,validated:d.result.priceVerified===true&&!d.result.reviewRequired,history:d.history||[]};
   const offer=cat.classify(p,original,decisions);return [{...offer,exclusion:d.error?'Pagina nu a putut fi actualizată':cat.reason(offer)}];
  }).slice(0,100);
 }
 function diagnostics(){return {pages:db.prepare('SELECT COUNT(*) AS n FROM direct_price_pages').get().n,stores:db.prepare('SELECT source,COUNT(*) AS pages FROM direct_price_pages GROUP BY source').all(),alerts:db.prepare('SELECT id,product_id,document,seen FROM direct_price_alerts ORDER BY id DESC LIMIT 100').all().map(r=>({id:r.id,productId:r.product_id,seen:!!r.seen,...JSON.parse(r.document)}))};}
 return {collect,state,search,associate,diagnostics,acknowledge(id){db.prepare('UPDATE direct_price_alerts SET seen=1 WHERE id=?').run(id);},close(){closed=true;}};
};
