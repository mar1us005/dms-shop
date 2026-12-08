'use strict';
const crypto=require('node:crypto');
const nom=require('./nomenclator.cjs');
const hash=value=>crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
const integer=(n,min,max,label)=>{if(!Number.isSafeInteger(n)||n<min||n>max)throw Error(label+' invalid.');return n;};
const text=(s,max,label)=>{if(typeof s!=='string'||!s.trim()||s.length>max)throw Error(label+' invalid.');return s.trim();};
const stamp=()=>new Date().toISOString();
async function body(req){if(!String(req.headers['content-type']).startsWith('application/json'))throw Error('Se acceptă JSON.');let n=0,cs=[];for await(const c of req){n+=c.length;if(n>100000)throw Error('Cerere prea mare.');cs.push(c);}let value;try{value=JSON.parse(Buffer.concat(cs));}catch{throw Error('Date invalide.');}if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Date invalide.');return value;}
module.exports=(db,json,read,catalog,bundleQuote,business,pcQuote)=>{
 db.exec(`CREATE TABLE IF NOT EXISTS partners(id TEXT PRIMARY KEY,revision INTEGER NOT NULL,document TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS partner_codes(code TEXT PRIMARY KEY,revision INTEGER NOT NULL,document TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS verified_costs(product_id INTEGER NOT NULL,source TEXT NOT NULL,document TEXT NOT NULL,PRIMARY KEY(product_id,source));
 CREATE TABLE IF NOT EXISTS partner_quotes(id TEXT PRIMARY KEY,expires INTEGER NOT NULL,document TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS partner_sales(order_id TEXT PRIMARY KEY,partner_id TEXT NOT NULL,code TEXT NOT NULL,customer_hash TEXT NOT NULL,document TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS settlement_events(id INTEGER PRIMARY KEY,order_id TEXT NOT NULL,request_key TEXT UNIQUE NOT NULL,document TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS partner_access(partner_id TEXT PRIMARY KEY,token_hash TEXT NOT NULL UNIQUE,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS partner_audit(id INTEGER PRIMARY KEY,at TEXT NOT NULL,actor TEXT NOT NULL,action TEXT NOT NULL,document TEXT NOT NULL);`);
 const limited=require('./rate-limit.cjs').createLimiter(json);
 const rows=table=>db.prepare('SELECT document FROM '+table).all().map(r=>JSON.parse(r.document));
 const audit=(user,action,data)=>db.prepare('INSERT INTO partner_audit(at,actor,action,document) VALUES(?,?,?,?)').run(stamp(),user?.username||'magazin',action,JSON.stringify(data));
 const costSignature=(p,source)=>hash([source,p[source==='own'?'costOwn':'costAccent']??null,p.costAccentUsd??null]);
 function verified(p,source){const r=db.prepare('SELECT document FROM verified_costs WHERE product_id=? AND source=?').get(p.id,source);if(!r)return null;const c=JSON.parse(r.document);return c.signature===costSignature(p,source)?c:null;}
 function codeOf(input){const code=String(input||'').trim().toUpperCase();if(!/^[A-Z0-9-]{3,32}$/.test(code))throw Error('Cod promoțional invalid.');const r=db.prepare('SELECT document FROM partner_codes WHERE code=?').get(code);if(!r)throw Error('Cod promoțional invalid.');const rule=JSON.parse(r.document),partner=rows('partners').find(p=>p.id===rule.partnerId);if(!rule.active||!partner?.active||Date.now()<Date.parse(rule.start)||Date.now()>=Date.parse(rule.end))throw Error('Codul nu este activ.');return{rule,partner};}
 function usage(code,customerHash){return db.prepare(`SELECT s.customer_hash,o.status FROM partner_sales s LEFT JOIN orders o ON o.id=s.order_id WHERE s.code=?`).all(code).filter(x=>x.status!=='anulat'&&(!customerHash||x.customer_hash===customerHash)).length;}
 function quote(data,trustedOffer=null){
  if(!trustedOffer){const assembled=new Set(catalog().filter(p=>p.assembly).map(p=>p.id));if(data.bundles!==undefined||data.items?.some(x=>assembled.has(x.id)))return mixedQuote(data);}
  const {rule,partner}=codeOf(data.code),settings=business.read(),seller=business.store();
  if(rule.maxUses&&usage(rule.code)>=rule.maxUses)throw Error('Codul a atins limita de utilizări.');
  let offer=trustedOffer,baseItems;
  if(trustedOffer)baseItems=trustedOffer.items;
  else if(data.bundle){if(!settings.bundles)throw Error('Pachetele sunt dezactivate.');offer=bundleQuote(data.bundle.id,data.bundle.pcChoices||{});const quantity=data.bundle.quantity??1;integer(quantity,1,100,'Cantitate pachet');baseItems=offer.items.map(x=>({...x,quantity:x.quantity*quantity,lineTotalBani:x.lineTotalBani*quantity}));}
  else{if(!Array.isArray(data.items)||!data.items.length||data.items.length>100)throw Error('Coș invalid.');const products=new Map(catalog().map(p=>[p.id,p])),seen=new Set();baseItems=data.items.map(x=>{const p=products.get(x.id);if(!p||seen.has(x.id))throw Error('Produs indisponibil sau duplicat.');seen.add(x.id);integer(x.quantity,1,p.stock,'Cantitate');return{id:p.id,name:p.name,quantity:x.quantity,unitBani:Math.round((p.sale??p.price)*100),lineTotalBani:Math.round((p.sale??p.price)*100)*x.quantity,stockSource:p.stockSource};});}
  const products=new Map(read().products.map(p=>[p.id,p])),publicProducts=new Map(catalog().map(p=>[p.id,p]));
  const taxBps=seller.vatStatus==='registered'?settings.taxRateBps:0;
  const toNet=n=>Number(BigInt(n)*10000n/BigInt(10000+taxBps));
  const reward=rule.rewardMode!=='off';
  const lines=baseItems.map(item=>{
   const p=products.get(item.id),source=item.stockSource==='accent'?'accent':'own',cost=verified(p,source),base=item.lineTotalBani??item.unitBani*item.quantity;
   const candidate=offer?Math.floor(base*rule.discountBps/10000):Math.floor(item.unitBani*rule.discountBps/10000)*item.quantity;
   const netCost=cost?cost.netCostBani*item.quantity:null;
   const parent=trustedOffer?.pc?products.get(trustedOffer.id):null;
   let eligible=!!cost&&seller.vatStatus!=='unconfirmed'&&!item.gift&&(!offer||trustedOffer?.pc||rule.allowBundles)&&(!rule.productIds.length||rule.productIds.includes(p.id)||parent&&rule.productIds.includes(parent.id))&&!rule.excludedIds.includes(p.id)&&(!parent||!rule.excludedIds.includes(parent.id))&&(!rule.categoryIds.length||rule.categoryIds.includes(p.subcategoryId)||parent&&rule.categoryIds.includes(parent.subcategoryId))&&(rule.stack||(parent?parent.sale==null&&publicProducts.get(parent.id)?.sale==null:offer||p.sale==null&&publicProducts.get(p.id)?.sale==null));
   function marginOk(finalBani){const net=toNet(finalBani),gain=net-(netCost??net),commission=!reward?0:Math.max(0,Math.floor((rule.rewardMode==='margin'?gain:net)*rule.rewardBps/10000));return net>0&&(gain-commission-settingsCost(finalBani,rule))*10000>=net*rule.floorBps;}
   if(!offer)eligible=eligible&&marginOk(base-candidate);
   return{...item,baseBani:base,discountBani:eligible?candidate:0,eligible,cost:cost?{...cost,quantity:item.quantity}:null};
  });
  if(offer){
   // Gifts have a real cost; evaluate a bundle atomically, never as free inventory.
   const base=lines.reduce((s,l)=>s+l.baseBani,0),discount=lines.reduce((s,l)=>s+l.discountBani,0),net=toNet(base-discount),costs=lines.every(l=>l.cost)?lines.reduce((s,l)=>s+l.cost.netCostBani*l.quantity,0):null,gain=net-(costs??net),commission=!reward?0:Math.max(0,Math.floor((rule.rewardMode==='margin'?gain:net)*rule.rewardBps/10000));
   const ok=(trustedOffer?.pc||rule.allowBundles)&&lines.filter(l=>!l.gift).every(l=>l.eligible)&&costs!=null&&net>0&&(gain-commission-settingsCost(base-discount,rule))*10000>=net*rule.floorBps;
   if(!ok)for(const l of lines){l.discountBani=0;l.eligible=false;}
  }
  let remaining=rule.maxDiscountBani||Number.MAX_SAFE_INTEGER;
  for(const l of lines){const cap=offer?remaining:Math.floor(remaining/l.quantity)*l.quantity;l.discountBani=Math.min(l.discountBani,cap);remaining-=l.discountBani;l.finalBani=l.baseBani-l.discountBani;l.unitBani=Math.floor(l.finalBani/l.quantity);l.lineTotalBani=l.finalBani;}
  const totalBani=lines.reduce((s,l)=>s+l.finalBani,0),discountBani=lines.reduce((s,l)=>s+l.discountBani,0);
  integer(totalBani,1,Number.MAX_SAFE_INTEGER,'Total');
  const signature=hash([rule,partner.revision,business.fingerprint(),lines.map(l=>[l.id,l.quantity,l.baseBani,l.discountBani,l.cost]),offer?.revision]);
  return{code:rule.code,partnerId:partner.id,partnerName:partner.name,rule,lines,totalBani,discountBani,signature,bundle:offer?{id:offer.id,revision:offer.revision,totalBani:offer.totalBani}:null,taxBps,created:stamp()};
 }
 function settingsCost(amount,rule){return Math.ceil(amount*rule.directCostBps/10000);}
 function mixedQuote(data){
  const cart=require('./cart-quote.cjs')(data,catalog(),bundleQuote,{checkPrices:false,bundlesEnabled:business.read().bundles,pcQuote});
  const groups=cart.cartLines.map(line=>({line,q:line.kind==='pc'?quote({code:data.code},{pc:true,id:line.id,name:line.name,items:line.parts,totalBani:line.lineTotalBani}):quote(line.kind==='bundle'?{code:data.code,bundle:{id:line.id,quantity:line.quantity,pcChoices:line.pcChoices}}:{code:data.code,items:[{id:line.id,quantity:line.quantity}]})}));
  let remaining=groups[0].q.rule.maxDiscountBani||Number.MAX_SAFE_INTEGER;
  for(const group of groups)for(const l of group.q.lines){l.discountBani=Math.min(l.discountBani,remaining);remaining-=l.discountBani;l.finalBani=l.baseBani-l.discountBani;l.lineTotalBani=l.finalBani;l.unitBani=Math.floor(l.finalBani/l.quantity);}
  const merged=new Map();for(const {q} of groups)for(const l of q.lines){const old=merged.get(l.id);if(old){for(const k of ['quantity','baseBani','discountBani','finalBani','lineTotalBani'])old[k]+=l[k];old.unitBani=Math.floor(old.finalBani/old.quantity);old.eligible=old.eligible||l.eligible;old.gift=old.gift&&l.gift;}else merged.set(l.id,{...l});}
  const lines=[...merged.values()],cartLines=groups.map(({line,q})=>({...line,baseBani:line.lineTotalBani,discountBani:q.lines.reduce((s,l)=>s+l.discountBani,0),lineTotalBani:q.lines.reduce((s,l)=>s+l.finalBani,0)}));
  const first=groups[0].q;return{...first,bundle:null,lines,cartLines,groups:groups.map(g=>({bundle:g.line.kind==='bundle',lines:g.q.lines})),totalBani:lines.reduce((s,l)=>s+l.finalBani,0),discountBani:lines.reduce((s,l)=>s+l.discountBani,0),signature:hash([groups.map(g=>g.q.signature),data.bundles,lines.map(l=>[l.id,l.quantity,l.discountBani])])};
 }
 const publicQuote=q=>({code:q.code,totalBani:q.totalBani,discountBani:q.discountBani,...(q.cartLines?{cartLines:q.cartLines.map(({id,kind,choices,quantity,lineTotalBani,discountBani})=>({id,kind,choices,quantity,lineTotalBani,discountBani}))}:{}),items:q.lines.map(l=>({id:l.id,quantity:l.quantity,baseBani:l.baseBani,discountBani:l.discountBani,lineTotalBani:l.finalBani,eligible:l.discountBani>0})),message:q.discountBani?'Cod aplicat la produsele eligibile.':'Cod înregistrat; produsele selectate nu sunt eligibile pentru reducere.'});
 function apply(data,items,totalBani){
  if(!data.promoCode)return null;
  const stored=db.prepare('SELECT * FROM partner_quotes WHERE id=?').get(String(data.promoQuoteId||''));if(!stored||stored.expires<Date.now())throw Error('Oferta promocodului a expirat. Aplică din nou codul.');
  const previous=JSON.parse(stored.document),q=quote({code:data.promoCode,items:data.items||items,bundle:data.bundle,...(data.bundles!==undefined?{bundles:data.bundles}:{})});
  if(previous.signature!==q.signature||q.lines.reduce((s,l)=>s+l.baseBani,0)!==totalBani)throw Error('Prețurile sau regulile s-au schimbat. Aplică din nou codul.');
  const customerHash=hash(String(data.customer?.phone||'').replace(/\D/g,'').replace(/^00/,'').replace(/^0(?=\d{8}$)/,'373'));if(q.rule.perCustomer&&usage(q.code,customerHash)>=q.rule.perCustomer)throw Error('Limita de utilizări pentru acest client a fost atinsă.');
  return{...q,customerHash};
 }
 function record(order,q){if(!q)return;db.prepare('INSERT INTO partner_sales VALUES(?,?,?,?,?)').run(order.id,q.partnerId,q.code,q.customerHash,JSON.stringify(q));}
 function summary(partnerId){
  return db.prepare('SELECT s.order_id,s.document,o.status,o.document AS order_doc FROM partner_sales s LEFT JOIN orders o ON o.id=s.order_id WHERE s.partner_id=?').all(partnerId).map(row=>{
   const sale=JSON.parse(row.document),order=JSON.parse(row.order_doc||'{}'),events=db.prepare('SELECT document FROM settlement_events WHERE order_id=? ORDER BY id').all(row.order_id).map(r=>JSON.parse(r.document));
   const payments=events.filter(e=>e.kind==='payment').reduce((s,e)=>s+e.amountBani,0),refunds=events.filter(e=>e.kind==='refund').reduce((s,e)=>s+e.amountBani,0),paidReward=events.filter(e=>e.kind==='reward-paid').reduce((s,e)=>s+e.amountBani,0);
   const returned=new Map();for(const e of events.filter(e=>e.kind==='refund'))for(const x of e.items||[])returned.set(x.id,(returned.get(x.id)||0)+x.quantity);
   let basis=0;for(const l of sale.lines){const qty=l.quantity-(returned.get(l.id)||0);if(qty<0||!l.cost||!l.eligible)continue;const net=Math.floor((l.finalBani/l.quantity)*qty*10000/(10000+sale.taxBps)),cost=l.cost.netCostBani*qty;basis+=sale.rule.rewardMode==='margin'?Math.max(0,net-cost-settingsCost(Math.round(l.finalBani/l.quantity*qty),sale.rule)):net;}
   if(sale.bundle&&sale.lines.some(l=>l.eligible)&&sale.rule.rewardMode==='margin'){
    basis=0;for(const l of sale.lines){const qty=l.quantity-(returned.get(l.id)||0);basis+=Math.floor(l.finalBani/l.quantity*qty*10000/(10000+sale.taxBps))-(l.cost?.netCostBani||0)*qty-settingsCost(Math.round(l.finalBani/l.quantity*qty),sale.rule);}basis=Math.max(0,basis);
   }
   if(sale.groups){basis=0;for(const group of sale.groups){let groupBasis=0;const activeBundle=group.bundle&&group.lines.some(l=>l.eligible);for(const l of group.lines){if(!l.cost||(!l.eligible&&!activeBundle))continue;const all=sale.lines.find(x=>x.id===l.id),fraction=Math.max(0,1-(returned.get(l.id)||0)/all.quantity);const net=Math.floor(l.finalBani*fraction*10000/(10000+sale.taxBps)),cost=Math.ceil(l.cost.netCostBani*l.quantity*fraction);groupBasis+=sale.rule.rewardMode==='margin'?net-cost-settingsCost(Math.round(l.finalBani*fraction),sale.rule):net;}basis+=Math.max(0,groupBasis);}}
   const estimate=sale.rule.rewardMode==='off'||row.status==='anulat'?0:Math.max(0,Math.floor(basis*sale.rule.rewardBps/10000));
   const orderTotal=Math.round(Number(order.total??sale.totalBani/100)*100);
   const delivered=events.filter(e=>e.kind==='delivered').at(-1),ready=row.status==='finalizat'&&payments>=orderTotal&&delivered&&Date.now()>=Date.parse(delivered.at)+sale.rule.holdDays*86400000;
   const approval=events.filter(e=>e.kind==='reward-approved').at(-1),approved=ready&&approval?Math.min(estimate,approval.amountBani):0;
   return{orderId:row.order_id,created:order.created||sale.created,code:sale.code,status:row.status||'arhivat',totalBani:orderTotal,discountBani:sale.discountBani,refundBani:refunds,paymentBani:payments,delivered:!!delivered,estimatedRewardBani:estimate,approvedRewardBani:approved,paidRewardBani:paidReward,balanceBani:approved-paidReward,ready:!!ready,returned:[...returned].map(([id,quantity])=>({id,quantity})),items:sale.lines.map(l=>({id:l.id,name:l.name,quantity:l.quantity,lineTotalBani:l.finalBani}))};
  });
 }
 async function handle(req,res,route,authority,user){
  if(!route.startsWith('/api/admin/partners')&&!['/api/promo/quote','/api/partner-portal'].includes(route))return false;
  try{
   if(route==='/api/partner-portal'){
    if(req.method!=='GET'){json(res,405,{error:'Metodă nepermisă.'});return true;}
    const token=String(req.headers.authorization||'').replace(/^Bearer /,'');if(token.length!==64)throw Error('Acces invalid.');const a=db.prepare('SELECT * FROM partner_access WHERE token_hash=? AND expires>?').get(hash(token),Date.now()),p=a&&rows('partners').find(p=>p.id===a.partner_id&&p.active);if(!p){json(res,401,{error:'Acces expirat sau revocat.'});return true;}
    json(res,200,{name:p.name,sales:summary(p.id).map(({items,returned,...s})=>s)});return true;
   }
   if(route==='/api/promo/quote'){
    if(req.method!=='POST'||req.headers.origin!==require('./request-origin.cjs')(req,authority))throw Error('Cerere nepermisă.');if(limited(req,res,'promo',60))return true;const q=quote(await body(req)),id=crypto.randomBytes(24).toString('hex'),expires=Date.now()+business.read().quoteMinutes*60000;
    db.prepare('DELETE FROM partner_quotes WHERE expires<?').run(Date.now());if(db.prepare('SELECT COUNT(*) AS n FROM partner_quotes').get().n>=5000)throw Error('Prea multe solicitări. Încearcă mai târziu.');db.prepare('INSERT INTO partner_quotes VALUES(?,?,?)').run(id,expires,JSON.stringify(q));json(res,200,{...publicQuote(q),quoteId:id,expiresAt:new Date(expires).toISOString()});return true;
   }
   if(user?.role!=='admin'){json(res,403,{error:'Doar administratorul gestionează partenerii și decontările.'});return true;}
   if(req.method==='GET'){
    json(res,200,{partners:rows('partners'),codes:rows('partner_codes'),costs:rows('verified_costs'),sales:rows('partners').flatMap(p=>summary(p.id).map(s=>({...s,partnerId:p.id,partnerName:p.name}))),products:read().products.map(p=>({id:p.id,name:p.name,code:p.code,source:nom.publicStockSource(p),costOwn:p.costOwn,costAccent:p.costAccent,verified:!!verified(p,nom.publicStockSource(p))}))});return true;
   }
   if(req.method!=='POST'||req.headers.origin!==require('./request-origin.cjs')(req,authority))throw Error('Cerere nepermisă.');const data=await body(req);
   db.exec('BEGIN IMMEDIATE');try{
    let result;
    if(route==='/api/admin/partners/save'){
     const id=data.id||crypto.randomUUID(),old=db.prepare('SELECT revision FROM partners WHERE id=?').get(id);if((old?.revision||0)!==data.revision)throw Error('Partener modificat. Reîncarcă.');const p={id,revision:data.revision+1,name:text(data.name,120,'Nume'),contact:String(data.contact||'').slice(0,250),active:data.active===true};db.prepare('INSERT OR REPLACE INTO partners VALUES(?,?,?)').run(id,p.revision,JSON.stringify(p));result=p;
    }else if(route==='/api/admin/partners/code'){
     const code=text(data.code,32,'Cod').toUpperCase();if(!/^[A-Z0-9-]{3,32}$/.test(code)||!rows('partners').some(p=>p.id===data.partnerId))throw Error('Cod sau partener invalid.');const old=db.prepare('SELECT * FROM partner_codes WHERE code=?').get(code);if((old?.revision||0)!==data.revision)throw Error('Cod modificat. Reîncarcă.');if(old&&JSON.parse(old.document).partnerId!==data.partnerId)throw Error('Un cod existent nu poate fi mutat la alt partener.');
     const rule={code,partnerId:data.partnerId,revision:data.revision+1,active:data.active===true,discountBps:integer(data.discountBps,0,5000,'Reducere'),floorBps:integer(data.floorBps,500,9000,'Marjă minimă (cel puțin 5%)'),maxUses:integer(data.maxUses||0,0,1000000,'Limită'),perCustomer:integer(data.perCustomer||0,0,10000,'Limită client'),maxDiscountBani:integer(data.maxDiscountBani||0,0,100000000,'Plafon'),directCostBps:integer(data.directCostBps||0,0,5000,'Costuri directe'),rewardMode:data.rewardMode||'off',rewardBps:integer(data.rewardBps||0,0,5000,'Recompensă'),holdDays:integer(data.holdDays??30,14,365,'Așteptare'),stack:data.stack===true,allowBundles:data.allowBundles===true,start:data.start,end:data.end};
     if(!['off','margin','sales'].includes(rule.rewardMode)||!Number.isFinite(Date.parse(rule.start))||!Number.isFinite(Date.parse(rule.end))||Date.parse(rule.start)>=Date.parse(rule.end))throw Error('Interval sau recompensă invalidă.');
     for(const k of ['productIds','excludedIds','categoryIds']){rule[k]=data[k]||[];if(!Array.isArray(rule[k])||rule[k].length>1000||rule[k].some(x=>!Number.isSafeInteger(x)||x<1))throw Error('Selecție de produse/categorii invalidă.');}
     db.prepare('INSERT OR REPLACE INTO partner_codes VALUES(?,?,?)').run(code,rule.revision,JSON.stringify(rule));result=rule;
    }else if(route==='/api/admin/partners/cost'){
     const p=read().products.find(p=>p.id===data.productId);if(!p||!['own','accent'].includes(data.source))throw Error('Produs sau sursă invalidă.');const c={productId:p.id,source:data.source,netCostBani:integer(data.netCostBani,1,10000000000,'Cost net'),signature:costSignature(p,data.source),at:stamp(),actor:user.username};db.prepare('INSERT OR REPLACE INTO verified_costs VALUES(?,?,?)').run(p.id,c.source,JSON.stringify(c));result=c;
    }else if(route==='/api/admin/partners/access'){
     if(!rows('partners').some(p=>p.id===data.partnerId))throw Error('Partener invalid.');if(data.revoke){db.prepare('DELETE FROM partner_access WHERE partner_id=?').run(data.partnerId);result={revoked:true};}else{const token=crypto.randomBytes(32).toString('hex');db.prepare('INSERT OR REPLACE INTO partner_access VALUES(?,?,?)').run(data.partnerId,hash(token),Date.now()+30*86400000);result={token,expiresDays:30};}
    }else if(route==='/api/admin/partners/settle'){
     const s=db.prepare('SELECT * FROM partner_sales WHERE order_id=?').get(data.orderId);if(!s)throw Error('Comanda nu este atribuită unui partener.');const current=summary(s.partner_id).find(x=>x.orderId===data.orderId),sale=JSON.parse(s.document);
     const requestKey=text(data.requestKey,80,'Cheie cerere'),existing=db.prepare('SELECT document FROM settlement_events WHERE request_key=?').get(requestKey);if(existing){const ev=JSON.parse(existing.document);if(ev.requestHash!==hash(data))throw Error('Cheie reutilizată cu alte date.');db.exec('ROLLBACK');json(res,200,{ok:true});return true;}
     if(!['payment','delivered','refund','reward-approved','reward-paid'].includes(data.kind))throw Error('Eveniment invalid.');
     const event={kind:data.kind,at:stamp(),actor:user.username,note:text(data.note,500,'Notă / referință'),amountBani:0,requestHash:hash(data)};
     if(data.kind==='payment'){event.amountBani=integer(data.amountBani,1,current.totalBani-current.paymentBani,'Încasare');if(current.status==='anulat')throw Error('Comandă anulată.');}
     if(data.kind==='delivered'&&(current.status!=='finalizat'||current.delivered))throw Error('Predarea necesită o comandă finalizată, nepredată.');
     if(data.kind==='refund'){
      if(!Array.isArray(data.items)||!data.items.length)throw Error('Selectează pozițiile returnate.');const seen=new Set();event.items=data.items.map(x=>{const l=sale.lines.find(l=>l.id===x.id),prior=current.returned.find(r=>r.id===x.id)?.quantity||0;if(!l||seen.has(x.id))throw Error('Poziție invalidă.');seen.add(x.id);integer(x.quantity,1,l.quantity-prior,'Cantitate returnată');const amount=Math.floor(l.finalBani*(prior+x.quantity)/l.quantity)-Math.floor(l.finalBani*prior/l.quantity);event.amountBani+=amount;return{id:x.id,quantity:x.quantity};});if(event.amountBani>current.paymentBani-current.refundBani)throw Error('Rambursarea depășește încasarea.');
     }
     if(data.kind==='reward-approved'){if(!current.ready)throw Error('Necesită încasare integrală, predare, finalizare și expirarea perioadei de așteptare.');event.amountBani=integer(data.amountBani,0,current.estimatedRewardBani,'Recompensă aprobată');}
     if(data.kind==='reward-paid')event.amountBani=integer(data.amountBani,1,current.balanceBani,'Recompensă achitată');
     db.prepare('INSERT INTO settlement_events(order_id,request_key,document) VALUES(?,?,?)').run(data.orderId,requestKey,JSON.stringify(event));result={ok:true,event};
    }else throw Error('Operațiune necunoscută.');
    audit(user,route,{...data,...(route.endsWith('/access')?{token:undefined}:{})});db.exec('COMMIT');json(res,200,result);
   }catch(e){if(db.isTransaction)db.exec('ROLLBACK');throw e;}
  }catch(e){json(res,400,{error:e.message});}return true;
 }
 return{handle,quote,apply,record,summary};
};
