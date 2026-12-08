'use strict';
// Remote API is read-only. Local supplier updates require a single-use preview token.
const MAX_BYTES=20*1024*1024,MAX_ROWS=50000;
const priceFields=['lastprice','price1','dprice1','onlineprice','retailprice','promoprice'];
function configuration(env){
 const base=env.ACCENT_API_BASE_URL;
 if(!base)return {ready:false,reason:'Adresa API-ului Accent nu este configurată pe server.'};
 try{const u=new URL(base);const approvedHttp=u.protocol==='http:'&&u.port==='8090'&&env.ACCENT_API_ALLOW_HTTP==='1';if((u.protocol!=='https:'&&!approvedHttp)||u.hostname!=='b2brestful.accent.md'||u.username||u.password||u.search||u.hash||!['','/'].includes(u.pathname))throw Error();}
 catch{return {ready:false,reason:'Adresă Accent nepermisă. HTTP necesită activare explicită pe server, exclusiv pentru portul 8090. Redirecționările nu sunt acceptate.'};}
 if(!env.ACCENT_API_LOGIN||!env.ACCENT_API_PASSWORD_HASH)return {ready:false,reason:'Datele de autentificare Accent nu sunt configurate pe server.'};
 return {ready:true,reason:base.startsWith('http:')?'API activ · HTTP necriptat, conform ghidului Accent. Importul citește datele fără să modifice catalogul.':'Conexiunea este configurată. Disponibilitatea serviciului se verifică la import.'};
}
function preview(hard,stock,state){
 if(!Array.isArray(hard)||!Array.isArray(stock)||hard.length>MAX_ROWS||stock.length>MAX_ROWS)throw Error('Liste JSON invalide sau prea mari (maximum 50.000 de rânduri fiecare).');
 const local=new Map(),localIds=new Map(),remoteCount=new Map(),articleCount=new Map(),statuses=new Map(),duplicateStock=new Set();
 for(const p of state.products||[])if(p.accentId){if(!localIds.has(p.accentId))localIds.set(p.accentId,[]);localIds.get(p.accentId).push(p);}
 for(const p of state.products||[]){const key=String(p.accentCode||'').trim();if(key){if(!local.has(key))local.set(key,[]);local.get(key).push(p);}}
 const isProduct=p=>p&&typeof p==='object'&&!Array.isArray(p)&&p.isfolder!==1;
 const validCode=x=>Number.isSafeInteger(x)&&x>0;
 for(const p of hard.filter(isProduct)){if(validCode(p.code))remoteCount.set(p.code,(remoteCount.get(p.code)||0)+1);const article=typeof p.hardnum==='string'?p.hardnum.trim():'';if(article)articleCount.set(article,(articleCount.get(article)||0)+1);}
 for(const s of stock){if(!s||!validCode(s.code))continue;if(statuses.has(s.code))duplicateStock.add(s.code);statuses.set(s.code,s);}
 const rows=[],counts={matched:0,unmatched:0,ambiguous:0,invalid:0,folders:0,available:0,onOrder:0,unavailable:0,unknown:0};const matchedIds=new Set();
 for(const p of hard){if(p?.isfolder===1){counts.folders++;continue;}
  if(!isProduct(p)||!validCode(p.code)||typeof p.hardname!=='string'||p.hardname.length>2000){counts.invalid++;continue;}
  const article=typeof p.hardnum==='string'?p.hardnum.trim().slice(0,200):'',idMatches=localIds.get(p.code),matches=idMatches||(local.get(article)||[]).filter(x=>!x.accentId);
  const ambiguous=remoteCount.get(p.code)>1||(!idMatches&&article&&articleCount.get(article)>1)||matches.length>1;
  const match=ambiguous?'ambiguous':matches.length===1&&!matches[0].assembly?'matched':'unmatched',own=match==='matched'?matches[0]:null;counts[match]++;if(own)matchedIds.add(own.id);
  const s=statuses.get(p.code);let availability='unknown';
  const quantity=!duplicateStock.has(p.code)&&s&&Number.isSafeInteger(s.qty)&&s.qty>=0&&s.qty<=1e8?s.qty:null;
  const outsideQuantity=!duplicateStock.has(p.code)&&s&&Number.isSafeInteger(s.oqty)&&s.oqty>=0&&s.oqty<=1e8?s.oqty:null;
  if(quantity!==null)availability=quantity>0?'available':'unavailable';
  counts[availability]++;
  const prices={};for(const field of priceFields)prices[field]=typeof p[field]==='number'&&Number.isFinite(p[field])&&p[field]>=0&&p[field]<=1e8?p[field]:null;
  rows.push({accentId:p.code,article,name:p.hardname.slice(0,300),match,localId:own?.id||null,localCode:own?.code||'',localName:own?.name||'',oldQuantity:own?.stockAccent??null,oldCost:own?.costAccent??null,oldCostUsd:own?.costAccentUsd??null,availability,prices,promoCurrency:typeof p.promopricevalute==='string'?p.promopricevalute.slice(0,10):'',listed:p.inpricelist===1,issues:[...(ambiguous?['Cod duplicat; asocierea trebuie verificată.']:[]),...(availability==='unknown'?['Disponibilitate lipsă, duplicată sau neclară.']:[]),...(p.inpricelist!==1?['Produsul nu este marcat pentru vânzare.']:[])]});
  Object.assign(rows.at(-1),{quantity,outsideQuantity});
 }
 return {readOnly:true,created:new Date().toISOString(),revision:state.revision,counts,rows,notReceived:(state.products||[]).filter(p=>(p.accentCode||p.accentId)&&!matchedIds.has(p.id)).map(p=>({id:p.id,code:p.code,article:p.accentCode})),notice:'Sinecost USD cu TVA; online și recomandat MDL cu TVA. Prețurile de vânzare și stocul propriu rămân neschimbate.'};
}
function create(json,read,{env=process.env,fetcher=fetch,db=null}={}){
 let busy=false,lastAttempt=0;const plans=new Map();
 function offer(result,user){
  for(const [key,p] of plans)if(p.expires<Date.now())plans.delete(key);
  const updates=result.rows.filter(r=>r.match==='matched'&&r.quantity!==null);
  if(!db||!updates.length)return result;
  const token=require('node:crypto').randomBytes(24).toString('hex');
  if(plans.size>=20)plans.delete(plans.keys().next().value);
  plans.set(token,{updates,revision:result.revision,operator:user?.username,expires:Date.now()+15*60000});
  return {...result,applyToken:token,updatedProducts:updates.length};
 }
 async function remote(path,body){
  try{const response=await fetcher(env.ACCENT_API_BASE_URL.replace(/\/$/,'')+path,{method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(25000),headers:{Accept:'application/json',...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
   if(!response.ok)throw Error();const reader=response.body.getReader(),parts=[];let size=0;
   try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES){await reader.cancel();throw Error();}parts.push(Buffer.from(value));}}finally{reader.releaseLock();}
   return JSON.parse(Buffer.concat(parts).toString('utf8'));
  }catch{throw Error('Accent nu a furnizat un răspuns valid. Verifică adresa, accesul și disponibilitatea serviciului. Catalogul nu a fost modificat.');}
 }
 async function handle(req,res,route,authority,user){
  if(!['/api/admin/accent/status','/api/admin/accent/preview','/api/admin/accent/apply'].includes(route))return false;
  if(route.endsWith('/status')&&req.method==='GET'){json(res,200,{...configuration(env),readOnly:true});return true;}
  if(req.method!=='POST'||route.endsWith('/status')){json(res,405,{error:'Metodă nepermisă.'});return true;}
  if(req.headers.origin!==require('./request-origin.cjs')(req,authority)||req.headers['content-type']?.split(';')[0]!=='application/json'){json(res,403,{error:'Cerere nepermisă.'});return true;}
  try{let size=0,parts=[];for await(const chunk of req){size+=chunk.length;if(size>MAX_BYTES)throw Error('Importul depășește 20 MB.');parts.push(chunk);}let data;try{data=JSON.parse(Buffer.concat(parts).toString());}catch{throw Error('JSON invalid.');}
   if(route.endsWith('/apply')){
    const plan=plans.get(data.token);
    if(!db||!plan||plan.expires<Date.now()||!user?.username||plan.operator!==user.username){json(res,409,{error:'Previzualizarea a expirat. Repetă importul.'});return true;}
    db.exec('BEGIN IMMEDIATE');try{
     const current=read();if(current.revision!==plan.revision)throw Error('Catalogul s-a schimbat. Repetă previzualizarea.');
     const nom=require('./nomenclator.cjs'),byId=new Map(current.products.map(p=>[p.id,p])),at=new Date().toISOString();
     for(const r of plan.updates){const p=byId.get(r.localId);if(!p||p.assembly)throw Error('Asociere invalidă. Repetă previzualizarea.');
      if(db.prepare("SELECT 1 FROM order_stock_adjustments WHERE product_id=? AND state='active' LIMIT 1").get(p.id))throw Error('Există rezervări active pentru '+p.code+'. Finalizează sau eliberează rezervările înainte de import.');
      p.accentId=r.accentId;p.stockAccent=r.quantity;p.costAccentUsd=r.prices.dprice1;
      p.accentSupplier={id:r.accentId,article:r.article,costUsd:r.prices.dprice1,onlineMdl:r.prices.onlineprice,recommendedMdl:r.prices.retailprice,promo:r.prices.promoprice,promoCurrency:r.promoCurrency,quantity:r.quantity,outsideQuantity:r.outsideQuantity,syncedAt:at};
      require('./product-mpn.cjs').fill(p,[],r.article);
      p.stock=nom.sellableStock(p);
     }
     current.revision++;current.history=current.history||[];current.history.unshift({time:at,operator:user.username,title:'Sincronizare Accent API',changes:plan.updates.map(r=>r.localCode+': date furnizor și stoc Accent '+r.quantity)});current.history=current.history.slice(0,500);
     db.prepare('UPDATE catalog SET revision=?,document=? WHERE id=1').run(current.revision,JSON.stringify(current));
     db.prepare('UPDATE inventory_version SET version=version+1 WHERE id=1').run();db.exec('COMMIT');plans.delete(data.token);
     json(res,200,{updatedProducts:plan.updates.length,revision:current.revision});return true;
    }catch(error){if(db.isTransaction)db.exec('ROLLBACK');plans.delete(data.token);json(res,409,{error:error.message});return true;}
   }
   if(data?.source==='json'){json(res,200,offer({...preview(data.products,data.stock,read()),source:'json'},user));return true;}
   if(data?.source!=='api')throw Error('Alege API sau fișiere JSON.');
   const config=configuration(env);if(!config.ready){json(res,409,{error:config.reason});return true;}
   if(busy||Date.now()-lastAttempt<60000){json(res,429,{error:'Un import este în curs sau a fost pornit recent. Reîncearcă peste un minut.'});return true;}
   busy=true;lastAttempt=Date.now();try{
    const login=await remote('/loginuser/getid',{userlogin:env.ACCENT_API_LOGIN,userpassword:env.ACCENT_API_PASSWORD_HASH});
    if(typeof login?.guid!=='string'||!/^[a-fA-F0-9-]{20,64}$/.test(login.guid))throw Error('Autentificarea Accent nu a returnat un token valid.');
    const token=encodeURIComponent(login.guid);
    const hard=await remote('/hard/'+token),stock=await remote('/stockstate/'+token+'/modifiedfrom/0');
    json(res,200,offer({...preview(hard,stock,read()),source:'api'},user));
   }finally{busy=false;}
  }catch(error){json(res,400,{error:error.message});}return true;
 }
 return {handle};
}
module.exports={create,preview,configuration};
