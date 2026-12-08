'use strict';
const identity=require('./competitor-identity.cjs');
const matching=require('./product-match.cjs');
const BASE='https://catcosta.md';
function safeUrl(value,product=false){
 const u=new URL(value,BASE);
 if(u.protocol!=='https:'||u.hostname!=='catcosta.md'||u.port||u.username||u.password||!(product?/^\/product\/[a-z0-9/_-]+$/:/^\/(?:product\/|api-proxy\/v1\/products\/)/).test(u.pathname))throw Error('Adresă de oferte nepermisă.');
 return u.href;
}
async function get(url,fetcher=fetch){
 safeUrl(url);
 const {response}=await require('./competitor-fetch.cjs').request(url,fetcher,{validate:safeUrl,accept:'text/html, application/json'});
 const reader=response.body.getReader();let size=0,chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>4*1024*1024)throw Error('Răspuns prea mare de la sursa de oferte.');chunks.push(Buffer.from(value));}}finally{await reader.cancel();}
 return Buffer.concat(chunks).toString('utf8');
}
// Decode Next.js data as JSON, never execute remote JavaScript.
function parsePage(html){
 const offers=[];let found=false;
 for(const m of html.matchAll(/self\.__next_f\.push\((\[[\s\S]*?\])\)\s*;?/g)){
  let payload;try{payload=JSON.parse(m[1])[1];}catch{continue;}
  if(typeof payload!=='string'||!payload.includes('initialOffers'))continue;
  for(const line of payload.split('\n')){const i=line.indexOf(':');if(i<0)continue;try{
   const node=JSON.parse(line.slice(i+1));
   if(Array.isArray(node)&&Array.isArray(node[3]?.initialOffers)){found=true;offers.push(...node[3].initialOffers);}
  }catch{}}
 }
 if(!found)throw Error('Formatul paginii sursei de oferte nu mai poate fi citit.');
 return offers;
}
function merchantUrl(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}}
function normalize(o,catcostaUrl,suggested=false){
 const price=Number(o.price),name=String(o.product_name||o.raw_name||o.name||'').slice(0,500);
 const checkedAt=o.last_scraped_at||null;
 return {id:String(o.id),name,mpn:String(o.mpn||o.manufacturer_code||o.part_number||'').slice(0,200),gtin:String(o.gtin||o.ean||'').slice(0,20),store:String(o.store_name||o.store?.name||'Necunoscut').slice(0,100),image:merchantUrl(o.image||o.image_url),storeLogo:merchantUrl(o.store_logo||o.store?.logo_url),price,regularPrice:Number(o.old_price)>price?Number(o.old_price):null,currency:o.currency,url:merchantUrl(o.url),catcostaUrl,checkedAt,
  availability:o.is_available===true?'in_stock':o.is_available===false?'out_of_stock':'unknown',
  validated:!suggested&&o.store?.tier==='simple',suggested};
}
function reason(o,now=Date.now()){
 if(o.manuallyRejected)return 'Asociere respinsă de administrator';
 if(o.reviewRequired)return 'Date contradictorii între grupările sursei de oferte';
 if(!o.identityMatched)return 'Identitatea produsului neconfirmată';
 if(o.suggested)return 'Ofertă sugerată, neasociată de sursa de oferte';
 if(!o.validated)return 'Ofertă nevalidată de sursa de oferte';
 if(o.currency!=='MDL'||!Number.isFinite(o.price)||o.price<=0||o.price>1e8)return 'Preț sau monedă invalidă';
 const at=Date.parse(o.checkedAt);if(!Number.isFinite(at)||at>now+300000||now-at>48*3600000)return 'Date mai vechi de 48 ore sau fără dată';
 if(o.availability==='out_of_stock')return 'Stoc epuizat';
 if(!o.url)return 'Link de ofertă invalid';
 return null;
}
function classify(p,offer,decisions={}){
 const match=matching.assess(p,offer,offer.url||offer.catcostaUrl);
 const decision=decisions[offer.id],applies=decision&&decision.signature===signatureOf(offer);
 const manuallyConfirmed=!!(applies&&decision.accept&&match.level!=='incompatible'),manuallyRejected=!!(applies&&!decision.accept);
 return {...offer,matchLevel:match.level,matchReason:match.reason,manuallyConfirmed,manuallyRejected,identityMatched:!manuallyRejected&&(match.level==='confirmed'||manuallyConfirmed)};
}
async function collect(p,previous,fetcher=fetch,options={}){
 const readPage=async url=>{
  if(!options.cache)return get(url,fetcher);
  if(options.cache.has(url))return options.cache.get(url);
  if(options.cache.size>=128)options.cache.delete(options.cache.keys().next().value);
  const pending=get(url,fetcher);options.cache.set(url,pending);
  try{return await pending;}catch(e){options.cache.delete(url);throw e;}
 };
 const discovery=require('./catcosta-discovery.cjs'),queries=[...new Set([options.query,...discovery.queries(p)].filter(Boolean))].slice(0,6);
 if(!queries.length)return {offers:[],urls:[],fingerprint:fingerprintOf(p),reason:'Denumire / cod insuficient pentru căutare'};
 const fingerprint=fingerprintOf(p);
 const decisions=previous?.fingerprint===fingerprint?previous.decisions||{}:{};
 const customQuery=options.query??previous?.customQuery??'';
 if(customQuery&&!queries.includes(customQuery))queries.unshift(customQuery);
 const now=Date.now(),ttl=previous?.status==='matched'?24*3600000:3600000,cacheValid=!options.force&&previous?.discoveryVersion===3&&previous.fingerprint===fingerprint&&now-Date.parse(previous.discoveredAt)<ttl;
 let urls=cacheValid?previous.urls||[]:[],searches=cacheValid?previous.searches||[]:[],discoveredAt=cacheValid?previous.discoveredAt:new Date().toISOString();
 searches=searches.filter(s=>s.kind!=='raw');
 if(!cacheValid){
  const candidates=new Map();
  for(const query of queries){
   let found=0,strong=false;
   for(const offset of [0,20,40]){
    const data=JSON.parse(await readPage(BASE+'/api-proxy/v1/products/search?q='+encodeURIComponent(query)+'&limit=20&offset='+offset));
    if(!Array.isArray(data.hits))throw Error('Format necunoscut al rezultatelor.');
    for(const h of data.hits){if(typeof h.slug!=='string')continue;const score=discovery.rank(p,h);if(!score)continue;let url;try{url=safeUrl(BASE+'/product/'+h.slug,true);}catch{continue;}found++;if(score>=100)strong=true;if(!candidates.has(url)||score>candidates.get(url))candidates.set(url,score);}
    if(strong||data.hits.length<20||data.total!=null&&Number(data.total)<=offset+20)break;
   }
   searches.push({query,candidates:found});
  }
  urls=[...candidates].sort((a,b)=>b[1]-a[1]).slice(0,12).map(([url])=>url);
 }
 const all=[],warnings=[];
 const classifyOffer=offer=>classify(p,offer,decisions);
 let cursor=0,successfulGroups=0;const groupFailures=[];
 async function worker(){while(cursor<urls.length){
  const url=urls[cursor++];let raw;
  try{raw=parsePage(await readPage(safeUrl(url,true)));successfulGroups++;}
  catch(error){groupFailures.push(error);warnings.push('O grupare de oferte nu a putut fi verificată: '+error.message);continue;}
  for(const o of raw)all.push(classifyOffer(normalize(o,url)));
  const productId=raw[0]?.product_id;
  if(productId){
   try{
    const suggestions=JSON.parse(await readPage(BASE+'/api-proxy/v1/products/unmatched-offers?q='+encodeURIComponent(p.mpn||p.name)+'&limit=20&offset=0&product_id='+encodeURIComponent(productId)));
    if(!Array.isArray(suggestions.offers))throw Error('Format sugestii necunoscut.');
    for(const o of suggestions.offers){const offer=classifyOffer(normalize(o,url,true));if(offer.matchLevel!=='incompatible')all.push(offer);}
   }catch(e){warnings.push('Sugestiile sursei de oferte nu au putut fi citite: '+e.message);}
  }
 }}
 const workers=await Promise.allSettled([worker(),worker()]);
 const failure=workers.find(r=>r.status==='rejected');if(failure)throw failure.reason;
 if(urls.length&&!successfulGroups&&groupFailures.length)throw groupFailures[0];
 // Independently search offers that CatCosta has not yet assigned to a product group.
 // They remain outside the trusted minimum even after identity approval.
 if(!all.some(o=>!reason(o))||customQuery){
  for(const query of queries.slice(0,3)){
   let found=0;
   try{for(const offset of [0,20]){
    const data=JSON.parse(await readPage(BASE+'/api-proxy/v1/products/unmatched-offers?q='+encodeURIComponent(query)+'&limit=20&offset='+offset));
    if(!Array.isArray(data.offers))throw Error('Format oferte negrupate necunoscut');
    for(const raw of data.offers){const offer=classifyOffer(normalize(raw,null,true));if(offer.matchLevel!=='incompatible'){all.push(offer);found++;}}
    if(data.offers.length<20)break;
   }}catch(e){warnings.push('Căutare oferte negrupate: '+e.message);}
   searches.push({query,kind:'raw',candidates:found});
  }
 }
 const unique=new Map();for(const o of all){
  const prior=unique.get(o.id);if(prior?.reviewRequired)continue;
  if(prior&&!prior.suggested&&!o.suggested&&(prior.price!==o.price||prior.currency!==o.currency||prior.identityMatched!==o.identityMatched)){unique.set(o.id,{...prior,reviewRequired:true});continue;}
  if(!prior||!o.suggested)unique.set(o.id,o);
 }
 const offers=[...unique.values()].sort((a,b)=>a.price-b.price);
 const valid=offers.filter(o=>!reason(o)),matched=offers.filter(o=>o.identityMatched);
 const status=valid.length?'matched':matched.length?'excluded':offers.length?'review':'not_found';
 const explanation=valid.length?null:matched.length?'Produse identificate, dar ofertele sunt vechi, nevalidate sau fără stoc':offers.length?'Modele apropiate găsite; codul sau varianta nu poate fi confirmată':'Nicio ofertă găsită pentru variantele de căutare încercate';
 return {offers,urls,fingerprint,warnings,searches,decisions,customQuery,discoveryVersion:3,discoveredAt,status,reason:explanation};
}
function fingerprintOf(p){return JSON.stringify([p.name,p.mpn,p.ean,p.manufacturerCode,p.partNumber]);}
function signatureOf(o){return JSON.stringify([o.name,o.mpn,o.gtin,o.url]);}
module.exports={get,parsePage,normalize,reason,collect,safeUrl,fingerprintOf,signatureOf,classify};
