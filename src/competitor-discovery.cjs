const HOSTS={ultra:'ultra.md',atehno:'atehno.md',xstore:'xstore.md'};
const {identifiers,exact,candidates:rankCandidates}=require('./competitor-identity.cjs');
async function xml(url,source,fetcher){
 const parsed=new URL(url);if(parsed.protocol!=='https:'||parsed.hostname!==HOSTS[source]||parsed.port||parsed.username||parsed.password)throw Error('Sitemap nepermis.');
 const {response}=await require('./competitor-fetch.cjs').request(parsed.href,fetcher,{timeout:25000,accept:'application/xml,text/xml',validate:value=>{const next=new URL(value);if(next.hostname!==HOSTS[source])throw Error('Sitemap nepermis.');}});
 const reader=response.body.getReader();let size=0,chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>20*1024*1024)throw Error('Sitemap prea mare.');chunks.push(Buffer.from(value));}}finally{await reader.cancel();}
 const text=Buffer.concat(chunks).toString('utf8');return {index:/<sitemapindex\b/i.test(text),urls:[...text.matchAll(/<loc>\s*(?:<!\[CDATA\[)?([^<]+?)(?:\]\]>)?\s*<\/loc>/gi)].map(m=>m[1].replaceAll('&amp;','&').trim())};
}
module.exports=function(db,validateUrl,fetchProduct,options={}){
 db.exec('CREATE TABLE IF NOT EXISTS competitor_discovery_index(source TEXT PRIMARY KEY,document TEXT NOT NULL,updated TEXT NOT NULL); CREATE TABLE IF NOT EXISTS competitor_discovery_attempt(product_id INTEGER NOT NULL,source TEXT NOT NULL,document TEXT NOT NULL,PRIMARY KEY(product_id,source))');
 const fetcher=options.fetcher||fetch;
 async function index(source,control){
  const cache=db.prepare('SELECT document,updated FROM competitor_discovery_index WHERE source=?').get(source);
  if(cache&&Date.now()-Date.parse(cache.updated)<24*3600000)return JSON.parse(cache.document);
  const pending=['https://'+HOSTS[source]+'/sitemap.xml'],seen=new Set(),urls=new Set();
  while(pending.length){if(control.closed?.())throw Error('Verificare oprită.');const url=pending.shift();if(seen.has(url))continue;if(seen.size>=16)throw Error('Prea multe sitemap-uri.');seen.add(url);const result=await xml(url,source,fetcher);
   if(result.index){for(const next of result.urls){if(/ru\.xml|static|promos|filters|categories/i.test(next))continue;pending.push(next);}}
   else for(const value of result.urls){try{const valid=validateUrl(source,value);if(/\/ru\//.test(new URL(valid).pathname))continue;urls.add(valid);}catch{}}
   if(urls.size>100000)throw Error('Index prea mare.');
  }
  if(control.closed?.())throw Error('Verificare oprită.');const values=[...urls];db.prepare('INSERT INTO competitor_discovery_index VALUES(?,?,?) ON CONFLICT(source) DO UPDATE SET document=excluded.document,updated=excluded.updated').run(source,JSON.stringify(values),new Date().toISOString());return values;
 }
 async function discover(products,existing,save,progress,control={}){
  const summary={matched:0,unmatched:0,ambiguous:0,errors:[]};
  const addError=message=>{if(summary.errors.length<100)summary.errors.push(message);};
  const pages=new Map();
  const physical=products.filter(p=>!p.assembly&&p.stock>0);
  for(const source of Object.keys(HOSTS)){
   if(control.closed?.())break;
   let urls;try{progress({source,message:'Se citește catalogul '+source});urls=await index(source,control);}catch(error){if(control.closed?.())break;addError(source+': '+error.message);for(const p of physical)db.prepare('INSERT OR REPLACE INTO competitor_discovery_attempt VALUES(?,?,?)').run(p.id,source,JSON.stringify({at:new Date().toISOString(),status:'error',reason:'Catalog indisponibil'}));continue;}
   for(const p of physical){
    if(control.closed?.())break;
    const linked=existing().find(r=>r.productId===p.id&&r.source===source);
    if(linked&&!linked.error)continue;
    if(linked&&Number(linked.failures||0)<3&&linked.errorCode!=='IDENTITY'&&!control.force)continue;
    const last=db.prepare('SELECT document FROM competitor_discovery_attempt WHERE product_id=? AND source=?').get(p.id,source);
    const fingerprint=JSON.stringify([2,p.name,p.mpn,p.ean,p.gtin,p.partNumber,p.manufacturerCode]);
    if(last&&!control.force){const record=JSON.parse(last.document);if(record.fingerprint===fingerprint&&Date.now()-Date.parse(record.at)<(record.status==='error'?3600000:86400000))continue;}
    progress({source,product:p.name,message:'Se caută '+p.name});
    const ids=identifiers(p),ranked=rankCandidates(p,urls),candidates=ranked.slice(0,6).map(r=>r.url);
    const verified=[],suggestions=[];let failures=0;
    for(const url of candidates){try{if(!pages.has(url))pages.set(url,await fetchProduct(url));const result=pages.get(url);if(exact(p,result,url))verified.push({url,result});else suggestions.push({url,name:result.name,price:result.price});}catch(error){failures++;addError(source+' / '+p.code+': '+error.message);}await new Promise(resolve=>setTimeout(resolve,options.delay??300));}
    if(control.closed?.())break;
    const truncated=ranked.length>6&&ranked[6].score>=ranked[0].score;
    const safe=verified.length===1&&!truncated&&!failures&&!verified[0].result.reviewRequired;
    if(safe){const offer=verified[0];save(p.id,source,{url:offer.result.canonicalUrl||offer.url,automatic:true,matchMethod:'Cod verificat · variante compatibile',matchedFor:fingerprint,result:offer.result,checkedAt:new Date().toISOString(),error:null,failures:0});summary.matched++;}
    else if(verified.length>1||truncated)summary.ambiguous++;else summary.unmatched++;
    const status=safe?'matched':failures?'error':verified.length>1||truncated?'ambiguous':suggestions.length||verified.some(r=>r.result.reviewRequired)?'review':!ids.length?'no_code':'unmatched';
    const reasons={matched:'Identitate verificată',error:'Unele pagini nu au putut fi citite',ambiguous:'Mai multe variante posibile',review:'Model găsit; codul sau varianta nu confirmă identitatea',no_code:'Fără cod suficient pentru asociere',unmatched:'Produs negăsit în catalogul verificat'};
    db.prepare('INSERT INTO competitor_discovery_attempt VALUES(?,?,?) ON CONFLICT(product_id,source) DO UPDATE SET document=excluded.document').run(p.id,source,JSON.stringify({at:new Date().toISOString(),fingerprint,status,reason:reasons[status],candidates:ranked.length,suggestions:[...verified.map(r=>({url:r.url,name:r.result.name,price:r.result.price})),...suggestions].slice(0,6)}));
   }
  }
  return summary;
 }
 return {discover,index};
};
module.exports.identifiers=identifiers;module.exports.exact=exact;
