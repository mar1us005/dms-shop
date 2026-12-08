'use strict';
const cat=require('./catcosta.cjs');
module.exports=function(db,json,read,options={}){
 db.exec('CREATE TABLE IF NOT EXISTS catcosta_monitor(product_id INTEGER PRIMARY KEY,document TEXT NOT NULL)');
 let busy=false,closed=false,job={running:false};
 const list=()=>db.prepare('SELECT product_id,document FROM catcosta_monitor').all().map(r=>({productId:r.product_id,source:'catcosta',...JSON.parse(r.document)}));
 const save=(id,doc)=>{if(!closed)db.prepare('INSERT INTO catcosta_monitor VALUES(?,?) ON CONFLICT(product_id) DO UPDATE SET document=excluded.document').run(id,JSON.stringify(doc));};
 const direct=options.direct?require('./direct-price-engine.cjs')(db,read,options.direct===true?{}:options.direct):null;
 if(direct)db.exec("CREATE TABLE IF NOT EXISTS price_engine_settings(id INTEGER PRIMARY KEY,include_supplemental INTEGER NOT NULL); INSERT OR IGNORE INTO price_engine_settings VALUES(1,1)");
 const includeSupplemental=()=>!direct||!!db.prepare('SELECT include_supplemental FROM price_engine_settings WHERE id=1').get().include_supplemental;
 const settingsSnapshot=()=>({...schedule.read(),...(direct?{includeSupplemental:includeSupplemental()}: {})});
 function snapshot(){
  const now=Date.now(),products=new Map(read().products.map(p=>[p.id,p]));
  const items=list().filter(r=>products.has(r.productId)).map(r=>{
   const p=products.get(r.productId),changed=r.fingerprint!==cat.fingerprintOf(p);
   const offers=(r.offers||[]).map(original=>{
    const o=cat.classify(p,original,changed?{}:r.decisions);
    return {...o,exclusion:r.error?'Actualizarea sursei de oferte a eșuat':changed?'Produs modificat; actualizează asocierea':cat.reason(o,now)};
   });
   return {...r,offers};
  });
  if(direct){for(const p of products.values()){
   if(p.assembly)continue;const own=direct.state(p);if(!own.importedAt)continue;
   let r=items.find(r=>r.productId===p.id);
   if(!r){r={productId:p.id,source:'catcosta',offers:[]};items.push(r);}
   if(r.error){r.warnings=[...(r.warnings||[]),'Unele oferte suplimentare nu au putut fi actualizate.'];r.error=null;}
   const key=url=>{try{const u=new URL(url);return u.hostname+u.pathname.replace(/\/$/,'');}catch{return '';}};
   for(const directOffer of own.offers){
    if(!directOffer.identityMatched||!directOffer.validated||!['Stoc epuizat',null].includes(directOffer.exclusion))continue;
    for(const other of r.offers)if(key(other.url)&&key(other.url)===key(directOffer.url)&&Date.parse(directOffer.checkedAt)>=Date.parse(other.checkedAt))other.exclusion='Oferta verificată direct și mai recentă are prioritate';
   }
   r.offers.push(...own.offers);r.fingerprint=cat.fingerprintOf(p);
   r.warnings=[...(r.warnings||[]),...(own.warnings||[])];r.searches=[...(r.searches||[]),...(own.searches||[])];
   r.importedAt=own.importedAt;
  }}
  return {provider:'catcosta',busy,job,items,direct:direct?.diagnostics()};
 }
 async function refresh(id,force=false,query,directOnly=false){
  if(busy){const e=Error('Actualizare deja în curs.');e.code='MONITOR_BUSY';throw e;}
  busy=true;let updated=0;const products=read().products.filter(p=>!p.assembly&&(!id||p.id===id));
  const old=new Map(list().map(r=>[r.productId,r]));
  const cache=new Map();let delay=500;
  const directErrors=[];
  const directContext={indexes:new Map(),pages:new Map(),query};
  try{for(const [index,p] of products.entries()){
   if(closed)break;job={...job,message:`Verificare oferte: ${index+1}/${products.length} · ${p.name}`};
   if(direct){try{const result=await direct.collect(p,directContext);directErrors.push(...(result.warnings||[]).slice(0,3));}catch(e){directErrors.push(e.message);job={...job,message:'Verificarea directă: '+e.message};}}
   if(directOnly||direct&&!includeSupplemental()){updated++;continue;}
   try{const result=await cat.collect(p,old.get(p.id),options.fetcher,{force,cache,query});save(p.id,{...result,importedAt:new Date().toISOString(),error:null});updated++;}
   catch(e){save(p.id,{...old.get(p.id),error:String(e.message).slice(0,300),attemptedAt:new Date().toISOString()});if(e.code==='HTTP_429'&&!closed){delay=Math.min(5000,delay*4);job={...job,message:'Sursa de oferte a limitat cererile. Pauză de 30 secunde, apoi ritm redus.'};await new Promise(r=>setTimeout(r,30000));}}
   if(index<products.length-1&&!closed)await new Promise(r=>setTimeout(r,delay));
  }}finally{busy=false;}
  return {updated,total:products.length,...(direct?{discovery:{errors:[...new Set(directErrors)].slice(0,100)}}:{})};
 }
 const schedule=require('./competitor-schedule.cjs')(db,()=>refresh(),options.schedule||{});
 async function handle(req,res,route,authority){
  const settings=route==='/api/admin/competitor-prices/schedule';
  if(!settings&&route!=='/api/admin/competitor-prices/monitor')return false;
  if(req.method==='GET'){json(res,200,settings?settingsSnapshot():snapshot());return true;}
  if(req.method!=='POST'){json(res,405,{error:'Metodă nepermisă.'});return true;}
  if(req.headers.origin!==require('./request-origin.cjs')(req,authority)){json(res,403,{error:'Origine nepermisă.'});return true;}
  try{
   if(!String(req.headers['content-type']).startsWith('application/json'))throw Error('Se acceptă JSON.');
   const chunks=[];let size=0;for await(const c of req){size+=c.length;if(size>8192)throw Error('Cerere prea mare.');chunks.push(c);}
   const data=JSON.parse(Buffer.concat(chunks).toString());
   if(settings){
    if(direct&&data.includeSupplemental!==undefined&&typeof data.includeSupplemental!=='boolean')throw Error('Setare comparator invalidă.');
    schedule.configure(data);
    if(direct&&data.includeSupplemental!==undefined)db.prepare('UPDATE price_engine_settings SET include_supplemental=? WHERE id=1').run(Number(data.includeSupplemental));
    json(res,200,settingsSnapshot());return true;
   }
   if(!['refresh','discover','search','associate','direct','local-search','acknowledge'].includes(data.action))throw Error('Acțiune necunoscută.');
   if(data.productId!=null&&(!Number.isSafeInteger(data.productId)||!read().products.some(p=>p.id===data.productId&&!p.assembly)))throw Error('Produs inexistent sau PC asamblat.');
   if(busy){json(res,409,{error:'Actualizare deja în curs.'});return true;}
   if(data.action==='acknowledge'){
    if(!direct||!Number.isSafeInteger(data.alertId))throw Error('Alertă invalidă.');direct.acknowledge(data.alertId);json(res,200,snapshot());return true;
   }
   if(data.action==='direct'&&!direct)throw Error('Comparatorul direct nu este activ.');
   if(data.action==='local-search'){
    if(!direct||!data.productId||typeof data.query!=='string'||data.query.trim().length<3||data.query.length>200)throw Error('Căutare locală invalidă.');
    json(res,200,{offers:direct.search(read().products.find(p=>p.id===data.productId),data.query.trim())});return true;
   }
   if(['search','associate'].includes(data.action)&&!data.productId)throw Error('Selectează produsul.');
   if(data.action==='associate'){
    if(direct&&String(data.offerId).startsWith('direct:')){
     if(typeof data.accept!=='boolean')throw Error('Decizie invalidă.');
     direct.associate(read().products.find(p=>p.id===data.productId),data.offerId,data.accept);json(res,200,snapshot());return true;
    }
    const p=read().products.find(p=>p.id===data.productId),doc=list().find(r=>r.productId===data.productId);
    if(!doc||doc.fingerprint!==cat.fingerprintOf(p))throw Error('Produs modificat; reia căutarea înainte de asociere.');
    const offer=doc.offers?.find(o=>o.id===String(data.offerId));
    if(!offer||typeof data.accept!=='boolean')throw Error('Ofertă sau decizie invalidă.');
    const match=require('./product-match.cjs').assess(p,offer,offer.url||offer.catcostaUrl);
    if(data.accept&&match.level==='incompatible')throw Error('Produs incompatibil: '+match.reason);
    const decisions={...doc.decisions,[offer.id]:{accept:data.accept,signature:cat.signatureOf(offer),at:new Date().toISOString()}};
    const offers=doc.offers.map(o=>o.id===offer.id?{...o,matchLevel:match.level,matchReason:match.reason,identityMatched:data.accept,manuallyConfirmed:data.accept,manuallyRejected:!data.accept}:o);
    const valid=offers.some(o=>!cat.reason(o));
    save(p.id,{...doc,decisions,offers,status:valid?'matched':offers.some(o=>o.identityMatched)?'excluded':'review',reason:valid?null:'Asocieri revizuite; verifică ofertele și motivele de excludere.'});json(res,200,snapshot());return true;
   }
   let query;
   if(data.action==='search'){
    if(typeof data.query!=='string'||data.query.trim().length<3||data.query.length>200)throw Error('Căutarea trebuie să aibă între 3 și 200 caractere.');
    query=data.query.trim();
   }
   job={running:true,startedAt:new Date().toISOString(),message:'Căutare oferte…'};
   refresh(data.productId,data.action!=='refresh',query,data.action==='direct').then(r=>{job={running:false,finishedAt:new Date().toISOString(),...r};}).catch(e=>{job={running:false,error:e.message};});
   json(res,202,snapshot());
  }catch(e){json(res,400,{error:e.message});}return true;
 }
 return {handle,refresh,snapshot,schedule,close(){closed=true;direct?.close();schedule.close();}};
};
