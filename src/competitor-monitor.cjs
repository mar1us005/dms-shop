const SOURCES={ultra:'ultra.md',atehno:'atehno.md',xstore:'xstore.md'};
function productUrl(source,value){
 const host=SOURCES[source];if(!host)throw Error('Magazin necunoscut.');
 const url=new URL(value);
 if(url.protocol!=='https:'||url.hostname!==host||url.port||url.username||url.password||url.search||url.hash)throw Error('Folosește un link HTTPS direct, fără parametri, de pe '+host+'.');
 const valid=source==='ultra'?/^\/(?:ru\/)?product\//.test(url.pathname):source==='atehno'?/^\/products\//.test(url.pathname):/^\/(?:ru\/)?(?:componente-pc|komplektuyushhie-pk|laptopuri|calculatoare-pc|periferice|monitoare|programe|accesorii)\/.+/.test(url.pathname);
 if(!valid)throw Error('Introdu linkul paginii produsului, nu al căutării.');return url.href;
}
function atehnoAvailability(html){
 // Only the main product's availability wrapper: related cards have their own stock labels.
 const clean=html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<!--[\s\S]*?-->/g,'');
 const block=clean.match(/<div\b[^>]*class\s*=\s*["'][^"']*\bproduct-available_wr\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i)?.[1];
 if(!block)return 'unknown';
 const unavailable=/<span\b[^>]*class\s*=\s*["'][^"']*\bproduct-not-available\b[^"']*["']/i.test(block);
 const available=/<span\b[^>]*class\s*=\s*["'][^"']*\bproduct-available\b[^"']*["']/i.test(block);
 return unavailable&&!available?'out_of_stock':available&&!unavailable?'in_stock':'unknown';
}
function parse(html,source){
 const products=[];
 function visit(node){if(!node||typeof node!=='object')return;if(Array.isArray(node)){node.forEach(visit);return;}if([node['@type']].flat().some(t=>String(t).toLowerCase()==='product'))products.push(node);if(node['@graph'])visit(node['@graph']);}
 for(const match of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){try{visit(JSON.parse(match[1]));}catch{}}
 if(products.length!==1)throw Error('Pagina nu conține un produs unic identificabil. Verifică linkul.');
 const p=products[0],offers=[p.offers].flat().filter(Boolean);
 if(offers.length!==1||offers[0]['@type']==='AggregateOffer')throw Error('Prețul exact nu poate fi confirmat.');
 const offer=offers[0],price=Number(typeof offer.price==='string'?offer.price.replace(/[\s\u00a0]/g,'').replace(',','.'):offer.price);
 if(offer.price==null||offer.price===''||!Number.isFinite(price)||price<=0||price>1e8)throw Error('Preț invalid sau indisponibil.');
 if(!['MDL','лей','lei'].includes(offer.priceCurrency))throw Error('Monedă neacceptată.');
 const status=String(offer.availability||'').split('/').pop().toLowerCase();
 const availability=['instock','limitedavailability'].includes(status)?'in_stock':['outofstock','soldout','discontinued'].includes(status)?'out_of_stock':['preorder','backorder'].includes(status)?'preorder':'unknown';
 const result={name:String(p.name||'').slice(0,300),brand:String(typeof p.brand==='object'?p.brand?.name||'':p.brand||'').slice(0,80),sku:String(p.sku||'').slice(0,100),mpn:String(p.mpn||'').slice(0,200),gtin:String(p.gtin13||p.gtin14||p.gtin12||p.gtin8||p.gtin||'').slice(0,20),price,currency:'MDL',availability:source==='atehno'?atehnoAvailability(html):availability,warnings:[],priceType:'Preț public afișat; condițiile speciale nu sunt incluse',priceVerified:source?false:undefined};
 result.specs=[p.additionalProperty].flat().filter(x=>x&&typeof x==='object').slice(0,100).map(x=>({name:String(x.name||'').slice(0,100),value:String(x.value??'').slice(0,500)}));
 if(source==='atehno'&&result.availability!==availability)result.warnings.push('Stocul vizibil diferă de datele tehnice; folosit indicatorul produsului.');
 const clean=html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<!--[\s\S]*?-->/g,'');
 if(source==='ultra'){
  const block=clean.match(/<div\b[^>]*class=["'][^"']*\bproduct-details__availability\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i)?.[1];
  const first=block?.match(/<span\b[^>]*class=["'][^"']*\bbadge\b[^"']*["'][^>]*>([\s\S]*?)(?:<\/span>\s*<span\b[^>]*class=["'][^"']*badge|$)/i)?.[1]||block||'';
  const text=first.replace(/<[^>]*>/g,' ');
  const visible=/stoc epuizat|nu este în stoc|нет в наличии/i.test(text)?'out_of_stock':/în stoc|in stoc|в наличии/i.test(text)?'in_stock':null;
  if(!visible){result.availability='unknown';result.warnings.push('Stocul vizibil nu a putut fi confirmat.');}
  if(visible&&visible!==availability){result.availability='unknown';result.reviewRequired=true;result.warnings.push('Stocul vizibil diferă de datele tehnice.');}
 }
 if(source==='atehno'){
  const start=clean.indexOf('class="product-body"'),main=start>=0?clean.slice(start):'',amount=main.match(/<ins\b[^>]*>\s*<span\b[^>]*class=["']amount["'][^>]*>\s*([\d\s.,]+)/i)?.[1];
  if(amount){result.priceVerified=Number(amount.trim().replace(/\s/g,'').replace(',','.'))===price;if(!result.priceVerified){result.reviewRequired=true;result.warnings.push('Prețul vizibil diferă de datele tehnice.');}}
 }
 const priceClass=source==='ultra'?'product-purchase-card__new-price':source==='xstore'?'xp-price':null;
 if(priceClass){const m=clean.match(new RegExp('<(?:div|p)\\b[^>]*class=["\'][^"\']*\\b'+priceClass+'\\b[^"\']*["\'][^>]*>([\\s\\S]*?)<\\/(?:div|p)>','i'));if(m){const text=m[1].replace(/<[^>]*>/g,'').replace(/&nbsp;|&#160;/g,' '),raw=text.match(/\d[\d\s.,]*/)?.[0];if(raw){const visible=Number(raw.trim().replace(/\s/g,'').replace(',','.'));result.priceVerified=visible===price;if(Number.isFinite(visible)&&visible!==price){result.warnings.push('Prețul vizibil diferă de datele tehnice.');result.reviewRequired=true;}}}}
 if(source&&result.priceVerified===false&&!result.reviewRequired)result.warnings.push('Prețul vizibil nu a putut fi verificat; valoare din datele tehnice.');
 if(source==='xstore'){const meta=clean.match(/<meta\b[^>]*property=["']product:availability["'][^>]*content=["']([^"']+)/i)?.[1]?.toLowerCase();const visible=meta==='in stock'?'in_stock':meta==='out of stock'?'out_of_stock':null;if(visible&&visible!==availability){result.availability='unknown';result.reviewRequired=true;result.warnings.push('Indicatorii de stoc se contrazic.');}}
 const oldClass=source==='ultra'?'product-purchase-card__old-price':source==='xstore'?'x-old':null;
 const oldBlock=oldClass?clean.match(new RegExp('<(?:span|p)\\b[^>]*class=["\'][^"\']*\\b'+oldClass+'\\b[^"\']*["\'][^>]*>([\\s\\S]*?)<\\/(?:span|p)>','i'))?.[1]:source==='atehno'?clean.slice(Math.max(0,clean.indexOf('class="product-body"'))).match(/<del\b[^>]*>([\s\S]*?)<\/del>/i)?.[1]:null;
 const oldPrice=Number((oldBlock?.replace(/<[^>]*>/g,' ').match(/\d[\d\s.,]*/)?.[0]||'').trim().replace(/\s/g,'').replace(',','.'));
 if(oldPrice>price&&oldPrice<=1e8){result.regularPrice=oldPrice;result.priceType='Preț promoțional public';}
 return result;
}
async function fetchProduct(url,fetcher=fetch){
 const source=Object.keys(SOURCES).find(key=>SOURCES[key]===new URL(url).hostname);if(!source)throw Error('Magazin necunoscut.');productUrl(source,url);
 const fetched=await require('./competitor-fetch.cjs').request(url,fetcher,{validate:value=>productUrl(source,value)}),response=fetched.response;
 if(!String(response.headers.get('content-type')).includes('text/html'))throw Error('Răspunsul nu este o pagină HTML.');
 const reader=response.body.getReader();let size=0,chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>3*1024*1024)throw Error('Pagina este prea mare.');chunks.push(Buffer.from(value));}}finally{await reader.cancel();}
 return {...parse(Buffer.concat(chunks).toString('utf8'),source),canonicalUrl:fetched.url};
}
module.exports=function(db,json,read,options={}){
 db.exec('CREATE TABLE IF NOT EXISTS competitor_monitor(product_id INTEGER NOT NULL,source TEXT NOT NULL,document TEXT NOT NULL,PRIMARY KEY(product_id,source))');
 let busy=false,closed=false,job={running:false};
 const list=()=>db.prepare('SELECT product_id,source,document FROM competitor_monitor').all().map(r=>({productId:r.product_id,source:r.source,...JSON.parse(r.document)}));
 const attempts=()=>db.prepare('SELECT product_id,source,document FROM competitor_discovery_attempt').all().map(r=>({productId:r.product_id,source:r.source,...JSON.parse(r.document)}));
 const save=(id,source,doc)=>closed?undefined:db.prepare('INSERT INTO competitor_monitor VALUES(?,?,?) ON CONFLICT(product_id,source) DO UPDATE SET document=excluded.document').run(id,source,JSON.stringify(doc));
 const discovery=require('./competitor-discovery.cjs')(db,productUrl,url=>fetchProduct(url,options.fetcher),options.discovery||{});
 async function refresh(productId,force=false){
  if(busy){const error=Error('O actualizare este deja în curs.');error.code='MONITOR_BUSY';throw error;}
  busy=true;let updated=0;
  let targets=[],discovered;
  try{
   if(!options.disableDiscovery)discovered=await discovery.discover(read().products.filter(p=>!productId||p.id===Number(productId)),list,save,progress=>{job={...job,...progress};},{force,closed:()=>closed});
   if(closed)return {updated:0,total:0,items:[],attempts:[]};
   const products=read().products,current=new Map(products.map(p=>[p.id,p]));
   targets=list().filter(r=>current.has(r.productId)&&(!productId||r.productId===Number(productId)));
   for(const row of targets){
    if(closed)break;
    try{
     job={...job,message:'Actualizare '+row.source,product:current.get(row.productId).name};
     const result=await fetchProduct(productUrl(row.source,row.url),options.fetcher);
     if(row.automatic&&!require('./competitor-discovery.cjs').exact(current.get(row.productId),result,row.url)){const error=Error('Identitatea produsului nu mai poate fi confirmată.');error.code='IDENTITY';throw error;}
     if(result.reviewRequired){const error=Error(result.warnings.join(' '));error.code='CONFLICT';throw error;}
     const priceHistory=[...(row.priceHistory||[]),{at:new Date().toISOString(),price:result.price,availability:result.availability}].slice(-60);
     save(row.productId,row.source,{...row,url:result.canonicalUrl||row.url,result,priceHistory,checkedAt:new Date().toISOString(),error:null,errorCode:null,failures:0});updated++;
    }catch(error){save(row.productId,row.source,{...row,error:String(error.message).slice(0,300),errorCode:error.code||'FETCH',failures:Number(row.failures||0)+1,attemptedAt:new Date().toISOString()});}
    if(targets.length>1)await new Promise(resolve=>setTimeout(resolve,750));
   }
  }finally{busy=false;}
  return {updated,total:targets.length,discovery:discovered,items:closed?[]:list(),attempts:closed?[]:attempts()};
 }
 const schedule=require('./competitor-schedule.cjs')(db,()=>refresh(),options.schedule||{});
 async function handle(req,res,route,authority){
  const settingsRoute=route==='/api/admin/competitor-prices/schedule';
  if(route!=='/api/admin/competitor-prices/monitor'&&!settingsRoute)return false;
  if(req.method==='GET'){json(res,200,settingsRoute?schedule.read():{items:list(),attempts:attempts(),codes:read().products.filter(p=>p.mpn).map(p=>({productId:p.id,search:require('./competitor-identity.cjs').explicit(p)})),job,busy});return true;}
  if(req.method!=='POST'){json(res,405,{error:'Metodă nepermisă.'});return true;}
  if(req.headers.origin!==require('./request-origin.cjs')(req,authority)){json(res,403,{error:'Origine nepermisă.'});return true;}
  try{
   if(!String(req.headers['content-type']).startsWith('application/json'))throw Error('Se acceptă JSON.');
   let size=0,body=[];for await(const c of req){size+=c.length;if(size>8192)throw Error('Cerere prea mare.');body.push(c);}const data=JSON.parse(Buffer.concat(body).toString());
   if(settingsRoute){json(res,200,schedule.configure(data));return true;}
   if(data.action==='link'){
    if(busy){json(res,409,{error:'Actualizarea este în curs. Încearcă după finalizare.'});return true;}
    const id=Number(data.productId);if(!read().products.some(p=>p.id===id))throw Error('Produs inexistent.');
    if(!SOURCES[data.source])throw Error('Magazin necunoscut.');
    if(!data.url){db.prepare('DELETE FROM competitor_monitor WHERE product_id=? AND source=?').run(id,data.source);}
    else{const url=productUrl(data.source,String(data.url).trim());save(id,data.source,{url,confirmed:true,checkedAt:null,result:null,error:null});}
    json(res,200,{items:list()});return true;
   }
   if(data.action==='discover'){
    if(data.productId!=null&&(!Number.isSafeInteger(data.productId)||!read().products.some(p=>p.id===data.productId)))throw Error('Produs inexistent.');
    if(busy){json(res,409,{error:'O actualizare este deja în curs.'});return true;}
    job={running:true,startedAt:new Date().toISOString(),message:'Pornire căutare automată'};
    refresh(data.productId,true).then(result=>{job={running:false,finishedAt:new Date().toISOString(),updated:result.updated,total:result.total,discovery:result.discovery};}).catch(error=>{job={running:false,error:error.message};});
    json(res,202,{items:list(),attempts:attempts(),job});return true;
   }
   if(data.action!=='refresh')throw Error('Acțiune necunoscută.');
   if(busy){json(res,409,{error:'O actualizare este deja în curs.'});return true;}
   json(res,200,await refresh(data.productId));
  }catch(error){json(res,400,{error:error.message});}return true;
 }
 return {handle,close(){closed=true;schedule.close();},schedule};
};
module.exports.parse=parse;module.exports.productUrl=productUrl;module.exports.fetchProduct=fetchProduct;
