const crypto=require('node:crypto');
/**
 * orders.cjs — comenzi: CRUD admin/public, link plată, merge, serii, talon, confirmare, email.
 * Statusuri: nou | asteapta_plata | procesare | finalizat | anulat
 * Plăți: la_primire | mia | efactura | pending  (juridica → doar efactura)
 * Documentație: DOCUMENTATIE.md §6
 */
const localTalon=require('./talon.cjs');
const orderDocs=require('./order-docs.cjs');
const nomenclator=require('./nomenclator.cjs');
const companyCustomer=require('./company-customer.cjs');
module.exports=(db,json,read,price=p=>p,inventory,bundleQuote,mail=null,platform={})=>{
const business=platform.business;
const talon=platform.talon||localTalon;
function finishPricing(order,data){
 if(business){order.seller=business.seller();const config=business.read();if((order.bundle||order.cartLines?.some(l=>l.kind==='bundle'))&&!config.bundles)throw Error('Pachetele sunt dezactivate.');const method={la_primire:'cash',mia:'mia',efactura:'bank'}[order.payment];if(method&&!config[method])throw Error('Metoda de plată este dezactivată.');}
 const q=platform.partners?.().apply(data,order.items,Math.round(order.total*100));
 if(q){order.items=order.items.map(item=>{const l=q.lines.find(l=>l.id===item.id);return{...item,baseBani:l.baseBani,discountBani:l.discountBani,lineTotalBani:l.finalBani,unitBani:l.unitBani};});if(q.cartLines)order.cartLines=q.cartLines;order.total=q.totalBani/100;order.promotion={code:q.code,partnerId:q.partnerId,discountBani:q.discountBani};platform.partners().record(order,q);}
 return order;
}
db.exec('CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, request_key TEXT UNIQUE NOT NULL, request_hash TEXT NOT NULL, status TEXT NOT NULL, document TEXT NOT NULL)');
db.exec('CREATE TABLE IF NOT EXISTS order_seq (id INTEGER PRIMARY KEY CHECK(id=1), next INTEGER NOT NULL)');
if(!db.prepare('SELECT id FROM order_seq WHERE id=1').get()){
  let start=0;
  for(const row of db.prepare('SELECT id FROM orders').all()){
    const m=String(row.id).match(/^DMS\.(\d+)$/i);
    if(m)start=Math.max(start,Number(m[1])+1);
  }
  db.prepare('INSERT INTO order_seq VALUES(1,?)').run(start);
}
const statusHandler=require('./order-status.cjs')(db,json,inventory);
const normalizeStatus=s=>{
  if(['nou','procesare','finalizat','anulat','asteapta_plata'].includes(s))return s;
  if(s==='finalizata')return 'finalizat';
  if(s==='anulata')return 'anulat';
  if(['pregatire','expediata','confirmata'].includes(s))return 'procesare';
  if(s==='pending_payment'||s==='await_payment')return 'asteapta_plata';
  return 'nou';
};
const normalizePayment=p=>{
  if(p==='mia')return 'mia';
  if(p==='efactura'||p==='e-factura'||p==='factura')return 'efactura';
  if(p==='pending'||p==='asteapta')return 'pending';
  if(p==='la_primire'||p==='cod'||p==='cash'||p==='achitat'||p==='paid'||p==='neachitata-demo')return 'la_primire';
  return 'la_primire';
};
const resolvePayment=(customerType,payment)=>customerType==='juridica'?'efactura':(['mia','efactura','pending'].includes(payment)?payment:'la_primire');
const paymentLabel=p=>p==='mia'?'MIA':p==='efactura'?'Efactura':p==='pending'?'în așteptare':'cash la primire';
function healAwaitingOrders(){
  let threadIds,callIds;
  try{threadIds=new Set(db.prepare('SELECT id FROM contact_threads').all().map(r=>r.id));}catch{threadIds=new Set();}
  try{callIds=new Set(db.prepare('SELECT id FROM contact_calls').all().map(r=>r.id));}catch{callIds=new Set();}
  for(const row of db.prepare('SELECT id,document FROM orders').all()){
    const order=JSON.parse(row.document);
    let status=normalizeStatus(order.status);
    const payment=normalizePayment(order.payment);
    let changed=false;
    if(payment==='pending'&&!order.payUsedAt&&status==='nou'){
      order.status='asteapta_plata';
      status='asteapta_plata';
      changed=true;
    }
    if(order.customer?.type==='juridica'&&payment!=='efactura'){
      order.payment='efactura';
      changed=true;
    }
    if(status==='asteapta_plata'&&!order.payUsedAt&&order.origin&&(order.origin.kind==='chat'||order.origin.kind==='call')){
      const sourceId=Number(order.origin.id);
      const orphan=order.origin.kind==='chat'?!threadIds.has(sourceId):!callIds.has(sourceId);
      if(orphan){
        const now=new Date().toISOString();
        order.status='anulat';
        order.payUsedAt=now;
        order.events=Array.isArray(order.events)?order.events:[];
        order.events.push({time:now,text:'Anulată automat: conversația sursă a fost ștearsă.'});
        changed=true;
      }
    }
    if(changed)db.prepare('UPDATE orders SET status=?,document=? WHERE id=?').run(order.status,JSON.stringify(order),order.id);
  }
}
const list=()=>{
  healAwaitingOrders();
  return db.prepare('SELECT document FROM orders ORDER BY rowid DESC').all().map(r=>{
    const order=JSON.parse(r.document);
    return{
      ...order,
      status:normalizeStatus(order.status),
      payment:normalizePayment(order.payment),
      stockAdjustments:inventory.adjustments(order.id)
    };
  });
};
function orderView(id){
  const row=db.prepare('SELECT document FROM orders WHERE id=?').get(id);
  if(!row)return null;
  const order=JSON.parse(row.document);
  return{...order,status:normalizeStatus(order.status),payment:normalizePayment(order.payment),stockAdjustments:inventory.adjustments(order.id)};
}
function findByPayToken(token){
  if(typeof token!=='string'||!/^[a-f0-9]{24,64}$/i.test(token))return null;
  const row=db.prepare("SELECT document FROM orders WHERE json_extract(document,'$.payToken')=?").get(token);
  return row?JSON.parse(row.document):null;
}
function publicPayView(order){
  const status=normalizeStatus(order.status);
  const used=!!order.payUsedAt;
  const expired=order.payExpiresAt&&Date.parse(order.payExpiresAt)<Date.now();
  const available=status==='asteapta_plata'&&!used&&!expired;
  return{
    id:order.id,
    status,
    available,
    used,
    expired:!!expired&&!used,
    total:order.total,
    needsEmail:!String(order.customer?.email||'').trim(),
    customer:{name:order.customer?.name||'',phone:order.customer?.phone||'',email:order.customer?.email||'',type:order.customer?.type||'fizica'},
    items:(order.cartLines||order.items||[]).map(item=>({name:item.name,code:item.code||'',quantity:item.quantity,unitBani:item.unitBani,lineTotalBani:item.lineTotalBani??item.unitBani*item.quantity})),
    expiresAt:order.payExpiresAt||null
  };
}
function catalog(){
 const reservations=inventory.reserved();
 const products=require('./assembled-pcs.cjs').derive(read().products.map(p=>({...price(p),stock:Math.max(0,p.stock-(reservations.get(p.id)||0))}))).map(p=>p.assembly?price(p):p);
 return products.filter(p=>p.published).map(p=>({id:p.id,brand:p.brand||'',code:p.code,name:p.name,spec:p.spec,type:p.type,subcategoryId:p.subcategoryId||null,specValueIds:Array.isArray(p.specValueIds)?p.specValueIds:[],isNew:!!p.isNew,isRecommended:!!p.isRecommended,assembly:p.assembly||null,stockSource:nomenclator.publicStockSource(p),warrantyMonths:Number.isSafeInteger(p.warrantyMonths)?p.warrantyMonths:null,price:p.price,sale:p.sale,promotionEndsAt:p.promotionEndsAt||null,stock:p.stock}));
}
function nextOrderId(){
  const row=db.prepare('SELECT next FROM order_seq WHERE id=1').get();
  const n=row.next;
  db.prepare('UPDATE order_seq SET next=next+1 WHERE id=1').run();
  return (business?.read().orderPrefix||'DMS')+'.'+String(n).padStart(6,'0');
}
async function body(req){let size=0,chunks=[];for await(const chunk of req){size+=chunk.length;if(size>64000)throw Error('Cerere prea mare.');chunks.push(chunk);}const data=JSON.parse(Buffer.concat(chunks).toString());if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Date invalide.');return data;}
async function handle(req,res,route,authority,user){
const payGet=route.match(/^\/api\/pay\/([a-f0-9]{24,64})$/i);
if(payGet&&req.method==='GET'){
  const order=findByPayToken(payGet[1]);
  if(!order){json(res,404,{error:'Linkul de plată nu este valid.'});return true;}
  json(res,200,publicPayView(order));
  return true;
}
if(payGet&&req.method==='POST'){
  if(req.headers.origin!==require('./request-origin.cjs')(req,authority)||!String(req.headers['content-type']).startsWith('application/json')){json(res,403,{error:'Cerere nepermisă.'});return true;}
  let data;try{data=await body(req);}catch{json(res,400,{error:'Date invalide.'});return true;}
  db.exec('BEGIN IMMEDIATE');
  try{
    const order=findByPayToken(payGet[1]);
    if(!order){db.exec('ROLLBACK');json(res,404,{error:'Linkul de plată nu este valid.'});return true;}
    if(normalizeStatus(order.status)!=='asteapta_plata'||order.payUsedAt){db.exec('ROLLBACK');json(res,409,{error:'Această comandă a fost deja confirmată sau nu mai este disponibilă.',view:publicPayView(order)});return true;}
    if(order.payExpiresAt&&Date.parse(order.payExpiresAt)<Date.now()){db.exec('ROLLBACK');json(res,410,{error:'Linkul de plată a expirat.',view:publicPayView(order)});return true;}
    if(order.customer?.type==='juridica'){
      order.payment='efactura';
    }else{
      const pay=resolvePayment('fizica',data.payment);
      if(business&&!business.read()[{mia:'mia',efactura:'bank',la_primire:'cash'}[pay]])throw Error('Metoda de plată este dezactivată.');
      order.payment=pay;
      if(pay==='mia'){
        let email=String(order.customer?.email||'').trim();
        if(!email){
          email=String(data.email||'').trim();
          if(!/^\S+@\S+\.\S+$/.test(email))throw Error('Pentru MIA este necesar un e-mail valid.');
          order.customer={...order.customer,email};
        }
      }
    }
    order.payUsedAt=new Date().toISOString();
    order.status='nou';
    order.events=Array.isArray(order.events)?order.events:[];
    order.events.push({time:order.payUsedAt,text:`Clientul a confirmat comanda (${paymentLabel(order.payment)}).`});
    db.prepare('UPDATE orders SET status=?,document=? WHERE id=?').run(order.status,JSON.stringify(order),order.id);
    inventory.logHistory('client',`Comandă ${order.id} confirmată pe link`,[
      `Client: ${order.customer?.name||'—'}`,
      `Plată: ${paymentLabel(order.payment)}`,
      `Total: ${order.total} MDL`
    ]);
    db.exec('COMMIT');
    json(res,200,{id:order.id,total:order.total,status:order.status,payment:order.payment});
  }catch(e){if(db.isTransaction)db.exec('ROLLBACK');json(res,400,{error:e.message||'Confirmarea a eșuat.'});}
  return true;
}
if(route==='/api/admin/orders'&&req.method==='GET'){json(res,200,{orders:list()});return true;}
if(route==='/api/admin/orders/merge'&&req.method==='POST'){
  if(req.headers.origin!==require('./request-origin.cjs')(req,authority)||!String(req.headers['content-type']).startsWith('application/json')){json(res,403,{error:'Cerere nepermisă.'});return true;}
  let data;try{data=await body(req);}catch{json(res,400,{error:'Date invalide.'});return true;}
  const targetId=String(data.targetId||'');
  const sourceIds=[...new Set((Array.isArray(data.sourceIds)?data.sourceIds:[]).map(String))].filter(id=>id&&id!==targetId);
  if(!targetId||!sourceIds.length){json(res,400,{error:'Alege comanda țintă și cel puțin o comandă sursă.'});return true;}
  db.exec('BEGIN IMMEDIATE');
  try{
    const loadOrder=id=>{
      const row=db.prepare('SELECT document FROM orders WHERE id=?').get(id);
      if(!row)throw Error(`Comanda ${id} nu există.`);
      return JSON.parse(row.document);
    };
    const target=loadOrder(targetId);
    const tStatus=normalizeStatus(target.status);
    if(tStatus!=='nou'&&tStatus!=='procesare')throw Error('Comanda țintă trebuie să fie Nou sau Procesare.');
    if(target.b2b)throw Error('Comenzile B2B nu se cumulează pentru a păstra cursul și prețurile istorice.');
    if(target.bundle||target.cartLines?.some(l=>l.kind==='bundle'||l.kind==='pc'))throw Error('Nu cumulăm comenzi din pachet pe țintă.');
    if(target.promotion)throw Error('Comenzile atribuite partenerilor nu pot fi cumulate.');
    const phone=String(target.customer?.phone||'').trim();
    const type=target.customer?.type==='juridica'?'juridica':'fizica';
    if(!phone)throw Error('Comanda țintă nu are telefon.');
    const merged=new Map();
    const addItems=(items,serialsKeep)=>{
      for(const item of items||[]){
        if(item.gift)continue;
        const id=item.id;
        const qty=Number(item.quantity)||0;
        if(!id||qty<1)continue;
        const prev=merged.get(id);
        const serials=Array.isArray(item.serials)?item.serials.map(s=>String(s||'').trim()).filter(Boolean):[];
        if(prev){
          prev.quantity+=qty;
          if(serialsKeep)prev.serials=[...prev.serials,...serials];
        }else{
          merged.set(id,{id,code:item.code||'',name:item.name,quantity:qty,unitBani:item.unitBani,warrantyMonths:item.warrantyMonths??null,stockSource:item.stockSource==='accent'?'accent':'own',serials:serialsKeep?serials:[]});
        }
      }
    };
    addItems(target.items,true);
    const cancelled=[];
    for(const sid of sourceIds){
      const src=loadOrder(sid);
      if(src.promotion||src.b2b||src.customerId!==target.customerId)throw Error('Comenzile B2B, atribuite partenerilor sau ale altui cont nu pot fi cumulate.');
      const sStatus=normalizeStatus(src.status);
      if(sStatus!=='nou'&&sStatus!=='procesare')throw Error(`Comanda ${sid} nu poate fi cumulată (status ${sStatus}).`);
      if(src.bundle||src.cartLines?.some(l=>l.kind==='bundle'||l.kind==='pc'))throw Error(`Comanda ${sid} este pachet și nu poate fi cumulată.`);
      if(String(src.customer?.phone||'').trim()!==phone||(src.customer?.type==='juridica'?'juridica':'fizica')!==type){
        throw Error(`Comanda ${sid} aparține altui client.`);
      }
      addItems(src.items,true);
      const now=new Date().toISOString();
      src.status='anulat';
      if(src.payToken&&!src.payUsedAt)src.payUsedAt=now;
      src.events=Array.isArray(src.events)?src.events:[];
      src.events.push({time:now,text:`Cumulată în ${targetId} de ${user.username}.`});
      db.prepare('UPDATE orders SET status=?,document=? WHERE id=?').run(src.status,JSON.stringify(src),src.id);
      cancelled.push(src.id);
    }
    const products=new Map(catalog().map(p=>[p.id,p]));
    let totalBani=0;
    const items=[];
    for(const item of merged.values()){
      const p=products.get(item.id);
      if(!p)throw Error(`Produsul ${item.name||item.id} nu mai există în catalog.`);
      // Doar unim linii deja validate pe comenzi — fără re-verificare stoc liber.
      const siteBani=Math.round((p.sale??p.price)*100);
      let unitBani=Number.isSafeInteger(item.unitBani)?item.unitBani:siteBani;
      if(unitBani>siteBani)unitBani=siteBani;
      totalBani+=unitBani*item.quantity;
      items.push({...item,unitBani,serials:(item.serials||[]).slice(0,item.quantity)});
    }
    target.items=items;target.cartLines=items.map(i=>({...i,kind:'product'}));
    target.total=(totalBani+(target.deliveryFeeBani||0)+(target.assemblyFeeBani||0))/100;
    target.events=Array.isArray(target.events)?target.events:[];
    target.events.push({time:new Date().toISOString(),text:`${user.username} a cumulat comenzile ${cancelled.join(', ')}.`});
    db.prepare('UPDATE orders SET status=?,document=? WHERE id=?').run(target.status,JSON.stringify(target),target.id);
    inventory.logHistory(user.username,`Comenzi cumulate în ${targetId}`,[
      `Surse: ${cancelled.join(', ')}`,
      `Client: ${target.customer?.name||'—'}`,
      `Total: ${target.total} MDL`
    ]);
    db.exec('COMMIT');
    json(res,200,{order:{...target,status:normalizeStatus(target.status),payment:normalizePayment(target.payment)},cancelled});
  }catch(e){if(db.isTransaction)db.exec('ROLLBACK');json(res,400,{error:e.message||'Cumularea a eșuat.'});}
  return true;
}
const serialsMatch=route.match(/^\/api\/admin\/orders\/([^/]+)\/serials$/);
if(serialsMatch&&req.method==='PUT'){
  if(req.headers.origin!==require('./request-origin.cjs')(req,authority)||!String(req.headers['content-type']).startsWith('application/json')){json(res,403,{error:'Cerere nepermisă.'});return true;}
  const id=decodeURIComponent(serialsMatch[1]);
  let data;try{data=await body(req);}catch{json(res,400,{error:'Date invalide.'});return true;}
  db.exec('BEGIN IMMEDIATE');
  try{
    const row=db.prepare('SELECT document FROM orders WHERE id=?').get(id);
    if(!row){db.exec('ROLLBACK');json(res,404,{error:'Comanda nu există.'});return true;}
    const order=JSON.parse(row.document);
    if(normalizeStatus(order.status)==='anulat')throw Error('Nu poți edita seriile pe o comandă anulată.');
    const byId=new Map((Array.isArray(data.items)?data.items:[]).map(item=>[item.id,item]));
    order.items=(order.items||[]).map(item=>{
      const next=byId.get(item.id);
      if(!next)return item;
      const serials=Array.isArray(next.serials)?next.serials.map(s=>String(s||'').trim()).filter(Boolean):[];
      return{...item,serials};
    });
    order.events=Array.isArray(order.events)?order.events:[];
    order.events.push({time:new Date().toISOString(),text:`${user.username} a actualizat numerele de serie.`});
    db.prepare('UPDATE orders SET status=?,document=? WHERE id=?').run(order.status,JSON.stringify(order),id);
    db.exec('COMMIT');
    json(res,200,{...order,status:normalizeStatus(order.status),payment:normalizePayment(order.payment)});
  }catch(e){if(db.isTransaction)db.exec('ROLLBACK');json(res,400,{error:e.message||'Seriile nu au putut fi salvate.'});}
  return true;
}
const confirmMatch=route.match(/^\/api\/admin\/orders\/([^/]+)\/confirmare$/);
if(confirmMatch&&req.method==='GET'){
  const id=decodeURIComponent(confirmMatch[1]);
  const order=orderView(id);
  if(!order){json(res,404,{error:'Comanda nu există.'});return true;}
  if(order.status==='anulat'){json(res,409,{error:'Nu poți genera confirmare pentru o comandă anulată.'});return true;}
  const asPdf=new URL(req.url,require('./request-origin.cjs')(req,authority)).searchParams.get('format')==='pdf';
  if(asPdf){
    try{
    const buf=await orderDocs.confirmPdf(order);
    const fileName=orderDocs.exportConfirmName(order,'pdf');
    res.writeHead(200,{
      'Content-Type':'application/pdf',
      'Content-Disposition':talon.contentDisposition(fileName),
      'Content-Length':buf.length,
      'Cache-Control':'no-store'
    });
    res.end(buf);
    }catch(e){json(res,500,{error:'Confirmarea PDF nu a putut fi generată.'});}
  }else{
    const html=orderDocs.confirmHtml(order);
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
    res.end(html);
  }
  return true;
}
const sendDocsMatch=route.match(/^\/api\/admin\/orders\/([^/]+)\/send-docs$/);
if(sendDocsMatch&&req.method==='POST'){
  if(req.headers.origin!==require('./request-origin.cjs')(req,authority)||!String(req.headers['content-type']).startsWith('application/json')){json(res,403,{error:'Cerere nepermisă.'});return true;}
  if(!mail){json(res,500,{error:'Modulul de mail nu este disponibil.'});return true;}
  const id=decodeURIComponent(sendDocsMatch[1]);
  let data;try{data=await body(req);}catch{json(res,400,{error:'Date invalide.'});return true;}
  const order=orderView(id);
  if(!order){json(res,404,{error:'Comanda nu există.'});return true;}
  if(order.status==='anulat'){json(res,409,{error:'Nu trimiți acte pentru o comandă anulată.'});return true;}
  const to=String(data.to||order.customer?.email||'').trim();
  const types=Array.isArray(data.types)?data.types:['confirmare'];
  const attachments=[];
  try{
    if(types.includes('confirmare')){
      attachments.push({filename:orderDocs.exportConfirmName(order,'pdf'),content:await orderDocs.confirmPdf(order)});
    }
    if(types.includes('talon')){
      if(!orderSerialsComplete(order))throw Error('Completează toate numerele de serie înainte de a trimite talonul.');
      const catalogById=new Map(read().products.map(p=>[p.id,p]));
      attachments.push({filename:talon.exportFileName(order,'pdf'),content:await orderDocs.warrantyPdf(order,catalogById)});
    }
    if(!attachments.length){json(res,400,{error:'Alege cel puțin un document.'});return true;}
    await mail.sendMail({
      to,
      subject:`${order.seller?.brand||business?.read().brand||'DMS'} — documente comandă ${order.id}`,
      text:`Salut,\n\nAtașat găsești documentele pentru comanda ${order.id}.\n\n${order.seller?.company||business?.seller().company||'DMS / DemoTrade'}`,
      attachments
    });
    inventory.logHistory(user.username,`Documente trimise pentru ${order.id}`,[`Către: ${to}`,`Tipuri: ${types.join(', ')}`]);
    json(res,200,{ok:true,to,types});
  }catch(e){json(res,400,{error:e.message||'Trimiterea a eșuat.'});}
  return true;
}
function orderSerialsComplete(order){
  const items=(order.items||[]).filter(item=>!item.gift&&(Number(item.quantity)||0)>0);
  if(!items.length)return false;
  return items.every(item=>{
    const qty=Number(item.quantity)||0;
    const serials=Array.isArray(item.serials)?item.serials.map(s=>String(s||'').trim()).filter(Boolean):[];
    return serials.length>=qty;
  });
}
const talonMatch=route.match(/^\/api\/admin\/orders\/(.+)\/talon$/);
if(talonMatch&&req.method==='GET'){
  const id=decodeURIComponent(talonMatch[1]);
  const order=orderView(id);
  if(!order){json(res,404,{error:'Comanda nu există.'});return true;}
  if(order.status==='anulat'){json(res,409,{error:'Nu poți genera talon pentru o comandă anulată.'});return true;}
  if(!orderSerialsComplete(order)){json(res,409,{error:'Completează toate numerele de serie înainte de a genera talonul.'});return true;}
  try{
    const catalogById=new Map(read().products.map(p=>[p.id,p]));
    const format=new URL(req.url,require('./request-origin.cjs')(req,authority)).searchParams.get('format')||'xls';
    if(format==='html'){
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
      res.end(orderDocs.warrantyHtml(order,catalogById));return true;
    }
    const pdf=format==='pdf';
    const buf=await (pdf?orderDocs.warrantyPdf(order,catalogById):talon.generate(order,catalogById));
    const fileName=talon.exportFileName(order,pdf?'pdf':'xls');
    res.writeHead(200,{
      'Content-Type':pdf?'application/pdf':'application/vnd.ms-excel',
      'Content-Disposition':talon.contentDisposition(fileName),
      'Content-Length':buf.length,
      'Cache-Control':'no-store'
    });
    res.end(buf);
  }catch(e){json(res,500,{error:e.message||'Eroare la generarea talonului.'});}
  return true;
}
const deleteMatch=route.match(/^\/api\/admin\/orders\/([^/]+)$/);
if(deleteMatch&&req.method==='DELETE'){
  if(req.headers.origin!==require('./request-origin.cjs')(req,authority)){json(res,403,{error:'Cerere nepermisă.'});return true;}
  const id=decodeURIComponent(deleteMatch[1]);
  db.exec('BEGIN IMMEDIATE');
  try{
    const row=db.prepare('SELECT document FROM orders WHERE id=?').get(id);
    if(!row){db.exec('ROLLBACK');json(res,404,{error:'Comanda nu există.'});return true;}
    const order=JSON.parse(row.document);
    if(normalizeStatus(order.status)!=='anulat'){db.exec('ROLLBACK');json(res,409,{error:'Ștergi doar o comandă anulată.'});return true;}
    if(order.promotion)throw Error('Comanda atribuită unui partener se păstrează în istoric. Folosește anularea.');
    inventory.remove(id);
    db.prepare('DELETE FROM orders WHERE id=?').run(id);
    db.prepare("UPDATE contact_calls SET order_id='' WHERE order_id=?").run(id);
    db.prepare("UPDATE contact_threads SET order_id='' WHERE order_id=?").run(id);
    inventory.logHistory(user.username,`Comandă ${id} ștearsă`,[
      `Client: ${order.customer?.name||'—'}`,
      `Total: ${order.total} MDL`,
      ...(Array.isArray(order.items)?order.items.map(item=>`${item.code||item.id}: ${item.quantity} buc`):[])
    ]);
    db.exec('COMMIT');
    json(res,200,{ok:true,id});
  }catch(e){if(db.isTransaction)db.exec('ROLLBACK');json(res,500,{error:e.message||'Comanda nu a putut fi ștearsă.'});}
  return true;
}
if(deleteMatch&&req.method==='PUT'){
  if(req.headers.origin!==require('./request-origin.cjs')(req,authority)){json(res,403,{error:'Cerere nepermisă.'});return true;}
  const id=decodeURIComponent(deleteMatch[1]);
  let data;try{data=await body(req);}catch{json(res,400,{error:'Date invalide.'});return true;}
  const text=(value,min,max)=>typeof value==='string'&&value.trim().length>=min&&value.length<=max;
  db.exec('BEGIN IMMEDIATE');
  try{
    const row=db.prepare('SELECT document FROM orders WHERE id=?').get(id);
    if(!row){db.exec('ROLLBACK');json(res,404,{error:'Comanda nu există.'});return true;}
    const order=JSON.parse(row.document);
    const status=normalizeStatus(order.status);
    if(status!=='nou'&&status!=='procesare'&&status!=='asteapta_plata')throw Error('Se redactează doar comenzile noi, în așteptare sau în procesare.');
    const c=data.customer;
    if(!c||!['fizica','juridica'].includes(c.type)||!text(c.name,2,150)||!text(c.phone,6,30))throw Error('Completează numele și telefonul.');
    const type=order.customer?.type==='juridica'?'juridica':'fizica';
    if(c.type!==type)throw Error('Tipul de client nu poate fi schimbat.');
    const email=String(c.email||'').trim();
    if(email&&!/^\S+@\S+\.\S+$/.test(email))throw Error('E-mailul nu este valid.');
    if(type==='juridica')companyCustomer(c,email);
    const customer={type,name:c.name.trim(),phone:c.phone.trim(),email,...(type==='juridica'?companyCustomer(c,email):{})};
    if(data.customerOnly===true){
      order.customer=customer;
      if(type==='juridica')order.payment='efactura';
      else if(order.payment==='efactura')order.payment='la_primire';
      order.events=Array.isArray(order.events)?order.events:[];
      order.events.push({time:new Date().toISOString(),text:`${user.username} a actualizat datele clientului din chat.`});
      db.prepare('UPDATE orders SET status=?,document=? WHERE id=?').run(order.status,JSON.stringify(order),id);
      inventory.logHistory(user.username,`Comandă ${id} — date client actualizate`,[
        `Client: ${customer.name}`,
        `Telefon: ${customer.phone}`,
        email?`Email: ${email}`:'Email: —'
      ]);
      db.exec('COMMIT');
      json(res,200,{...order,stockAdjustments:inventory.adjustments(id)});
      return true;
    }
    if(order.promotion||order.b2b)throw Error('Produsele și prețurile unei comenzi cu pachete, promocod sau B2B sunt fixe. Pentru corecții, anulează și creează o comandă nouă.');
    const payment=resolvePayment(type,data.payment);
    let items=order.items;
    let totalBani=Math.round(Number(order.total||0)*100);
    const atomic=!!order.bundle||order.cartLines?.some(l=>l.kind==='bundle'||l.kind==='pc');
    if(!atomic){
      if(!Array.isArray(data.items)||!data.items.length||data.items.length>100)throw Error('Adaugă cel puțin un produs.');
      const products=new Map(catalog().map(p=>[p.id,p]));
      const seen=new Set();
      totalBani=0;
      items=data.items.map(item=>{
        const p=products.get(item.id);
        if(!p||seen.has(item.id)||!Number.isSafeInteger(item.quantity)||item.quantity<1||item.quantity>p.stock)throw Error('Un produs nu este disponibil în cantitatea cerută.');
        seen.add(item.id);
        const siteBani=Math.round((p.sale??p.price)*100);
        let unitBani=siteBani;
        if(item.unitBani!=null){
          if(!Number.isSafeInteger(item.unitBani)||item.unitBani<0||item.unitBani>siteBani)throw Error('Prețul pentru client nu poate fi mai mare decât prețul de pe site.');
          unitBani=item.unitBani;
        }
        totalBani+=unitBani*item.quantity;
        const prev=(order.items||[]).find(x=>x.id===item.id);
        const serials=Array.isArray(item.serials)
          ?item.serials.map(s=>String(s||'').trim()).filter(Boolean)
          :(Array.isArray(prev?.serials)?prev.serials:[]);
        return{id:p.id,code:p.code,name:p.name,quantity:item.quantity,unitBani,warrantyMonths:Number.isSafeInteger(p.warrantyMonths)?p.warrantyMonths:null,stockSource:p.stockSource==='accent'?'accent':'own',serials};
      });
      if(!Number.isSafeInteger(totalBani))throw Error('Totalul comenzii depășește limita acceptată.');
    }
    order.customer=customer;
    order.payment=payment;
    order.items=items;
    if(!atomic&&order.cartLines)order.cartLines=items.map(i=>({...i,kind:'product'}));
    order.total=(totalBani+(!atomic?(order.deliveryFeeBani||0)+(order.assemblyFeeBani||0):0))/100;
    order.status=status;
    order.events=Array.isArray(order.events)?order.events:[];
    order.events.push({time:new Date().toISOString(),text:`${user.username} a redactat comanda.`});
    db.prepare('UPDATE orders SET status=?,document=? WHERE id=?').run(order.status,JSON.stringify(order),id);
    inventory.logHistory(user.username,`Comandă ${id} redactată`,[
      `Client: ${customer.name}`,
      `Telefon: ${customer.phone}`,
      `Plată: ${paymentLabel(payment)}`,
      `Total: ${order.total} MDL`,
      ...items.map(item=>`${item.code||item.id}: ${item.quantity} buc`)
    ]);
    db.exec('COMMIT');
    json(res,200,{...order,stockAdjustments:inventory.adjustments(id)});
  }catch(e){if(db.isTransaction)db.exec('ROLLBACK');json(res,400,{error:e.message||'Comanda nu a putut fi redactată.'});}
  return true;
}
if(route==='/api/admin/orders'&&req.method==='POST'){
  if(req.headers.origin!==require('./request-origin.cjs')(req,authority)||!String(req.headers['content-type']).startsWith('application/json')){json(res,403,{error:'Cerere nepermisă.'});return true;}
  let data;try{data=await body(req);}catch{json(res,400,{error:'Date invalide.'});return true;}
  try{
    const text=(value,min,max)=>typeof value==='string'&&value.trim().length>=min&&value.length<=max;
    const c=data.customer;
    if(!c||!['fizica','juridica'].includes(c.type)||!text(c.name,2,150)||!text(c.phone,6,30))throw Error('Completează numele și telefonul.');
    const email=String(c.email||'').trim();
    if(email&&!/^\S+@\S+\.\S+$/.test(email))throw Error('E-mailul nu este valid.');
    if(c.type==='juridica')companyCustomer(c,email);
    if(!Array.isArray(data.items)||!data.items.length||data.items.length>100)throw Error('Adaugă cel puțin un produs.');
    const key=req.headers['idempotency-key'];
    if(typeof key!=='string'||!/^[a-zA-Z0-9-]{20,80}$/.test(key))throw Error('Identificatorul cererii lipsește.');
    const source=data.source&&(data.source.kind==='chat'||data.source.kind==='call')?{kind:data.source.kind,id:Number(data.source.id)}:null;
    const awaitPayment=!!source||data.awaitPayment===true;
    const payment=c.type==='juridica'?'efactura':(awaitPayment?'pending':resolvePayment(c.type,data.payment));
    const requestHash=crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');
    db.exec('BEGIN IMMEDIATE');
    try{
      const prior=db.prepare('SELECT document,request_hash FROM orders WHERE request_key=?').get(key);
      if(prior){db.exec('ROLLBACK');if(prior.request_hash!==requestHash){json(res,409,{error:'Cererea a fost schimbată.'});return true;}const p=JSON.parse(prior.document);json(res,200,{id:p.id,total:p.total,status:normalizeStatus(p.status),payToken:p.payToken||null,payUrl:p.payToken?`/pay.html?t=${p.payToken}`:null});return true;}
      const products=new Map(catalog().map(p=>[p.id,p]));
      const seen=new Set();
      let totalBani=0,cartLines;
      let items=data.items.map(item=>{
        const p=products.get(item.id);
        if(!p||seen.has(item.id)||!Number.isSafeInteger(item.quantity)||item.quantity<1||item.quantity>p.stock)throw Error('Un produs nu este disponibil în cantitatea cerută.');
        seen.add(item.id);
        const siteBani=Math.round((p.sale??p.price)*100);
        let unitBani=siteBani;
        if(item.unitBani!=null){
          if(!Number.isSafeInteger(item.unitBani)||item.unitBani<0||item.unitBani>siteBani)throw Error('Prețul pentru client nu poate fi mai mare decât prețul de pe site.');
          unitBani=item.unitBani;
        }
        totalBani+=unitBani*item.quantity;
        return{id:p.id,code:p.code,name:p.name,quantity:item.quantity,unitBani,warrantyMonths:Number.isSafeInteger(p.warrantyMonths)?p.warrantyMonths:null,stockSource:p.stockSource==='accent'?'accent':'own'};
      });
      if(!Number.isSafeInteger(totalBani))throw Error('Totalul comenzii depășește limita acceptată.');
      const customer={type:c.type,name:c.name.trim(),phone:c.phone.trim(),email, ...(c.type==='juridica'?companyCustomer(c,email):{})};
      const orderId=nextOrderId();
      if(items.some(i=>products.get(i.id)?.assembly)){
        const quotedProducts=[...products.values()].map(p=>{const submitted=items.find(i=>i.id===p.id);return submitted?{...p,price:submitted.unitBani/100,sale:null}:p;});
        const quote=require('./cart-quote.cjs')({items,bundles:[]},quotedProducts,bundleQuote,{pcQuote:platform.pcQuote});
        items=quote.items;cartLines=quote.cartLines;totalBani=quote.totalBani;
      }
      const from=source?.kind==='call'?'apel':source?.kind==='chat'?'chat':'admin';
      const payToken=awaitPayment?crypto.randomBytes(24).toString('hex'):null;
      const payExpiresAt=awaitPayment?new Date(Date.now()+48*60*60*1000).toISOString():null;
      const status=awaitPayment?'asteapta_plata':'nou';
      const order={id:orderId,created:new Date().toISOString(),status,payment,stockCommitted:false,customer,delivery:'ridicare',address:'',items,bundle:null,total:totalBani/100,origin:source?{kind:source.kind,id:source.id,operator:user.username}:null,payToken,payExpiresAt,payUsedAt:null,events:[{time:new Date().toISOString(),text:awaitPayment?`Comandă pregătită din ${from} de ${user.username}. Așteaptă confirmarea plății pe link.`:`Comandă creată din ${from} de ${user.username}.`}]};
      if(cartLines)order.cartLines=cartLines;
      finishPricing(order,data);
      db.prepare('INSERT INTO orders VALUES(?,?,?,?,?)').run(order.id,key,requestHash,order.status,JSON.stringify(order));
      if(source?.kind==='chat'){
        const prev=db.prepare('SELECT order_id FROM contact_threads WHERE id=?').get(source.id);
        if(prev?.order_id&&prev.order_id!==order.id){
          const oldRow=db.prepare('SELECT document FROM orders WHERE id=?').get(prev.order_id);
          if(oldRow){
            const old=JSON.parse(oldRow.document);
            if(normalizeStatus(old.status)==='asteapta_plata'&&!old.payUsedAt){
              old.payUsedAt=new Date().toISOString();
              old.status='anulat';
              old.events=Array.isArray(old.events)?old.events:[];
              old.events.push({time:old.payUsedAt,text:`Comanda a fost înlocuită de ${order.id} din chat.`});
              db.prepare('UPDATE orders SET status=?,document=? WHERE id=?').run(old.status,JSON.stringify(old),old.id);
            }
          }
        }
        db.prepare('UPDATE contact_threads SET order_id=? WHERE id=?').run(order.id,source.id);
      }
      if(source?.kind==='call')db.prepare('UPDATE contact_calls SET order_id=? WHERE id=?').run(order.id,source.id);
      inventory.logHistory(user.username,`Comandă ${order.id} creată din ${from}`,[
        `Client: ${customer.name}`,
        `Telefon: ${customer.phone}`,
        email?`Email: ${email}`:'Email: —',
        `Status: ${status}`,
        `Total: ${order.total} MDL`,
        ...items.map(item=>`${item.code||item.id}: ${item.quantity} buc × ${(item.unitBani/100).toFixed(2)} MDL`)
      ]);
      db.exec('COMMIT');
      json(res,201,{id:order.id,total:order.total,status:order.status,payToken,payUrl:payToken?`/pay.html?t=${payToken}`:null,items:order.items.map(item=>({name:item.name,code:item.code,quantity:item.quantity,unitBani:item.unitBani,lineTotalBani:item.lineTotalBani}))});
      return true;
    }catch(e){if(db.isTransaction)db.exec('ROLLBACK');throw e;}
  }catch(e){json(res,400,{error:e.message});return true;}
}
if(!(route==='/api/orders'&&req.method==='POST')&&!(route.startsWith('/api/admin/orders/')&&req.method==='PATCH'))return false;
if(req.headers.origin!==require('./request-origin.cjs')(req,authority)||!String(req.headers['content-type']).startsWith('application/json')){json(res,403,{error:'Cerere nepermisă.'});return true;}
let data;try{data=await body(req);}catch{json(res,400,{error:'Date invalide.'});return true;}
if(route.startsWith('/api/admin/orders/')){statusHandler.change(decodeURIComponent(route.slice('/api/admin/orders/'.length)),data,user,res);return true;}
try{
const text=(value,min,max)=>typeof value==='string'&&value.trim().length>=min&&value.length<=max;
const context=platform.customers?.().prepare(req,data);
const c=data.customer;if(!c||!['fizica','juridica'].includes(c.type)||!text(c.name,2,150)||!text(c.phone,6,30)||!text(c.email,3,180)||!/^\S+@\S+\.\S+$/.test(c.email))throw Error('Completează corect numele, telefonul și e-mailul.');
if(c.type==='juridica')companyCustomer(c,c.email);
if(data.delivery==='livrare'){if(!business?.read().delivery||!text(data.address,5,500))throw Error('Livrarea este indisponibilă sau adresa lipsește.');}else if(data.delivery!=='ridicare'||business?.read().pickup===false)throw Error('Ridicarea este indisponibilă.');
if(data.service!==undefined&&!['none','assembly'].includes(data.service))throw Error('Serviciu invalid.');if(data.service==='assembly'&&business?.read().configurator===false)throw Error('Asamblarea nu este disponibilă.');
const payment=resolvePayment(c.type,data.payment);
if(!data.bundle&&!data.bundles?.length&&(!Array.isArray(data.items)||!data.items.length||data.items.length>100))throw Error('Coșul este gol sau prea mare.');
const key=req.headers['idempotency-key'];if(typeof key!=='string'||!/^[a-zA-Z0-9-]{20,80}$/.test(key))throw Error('Identificatorul cererii lipsește.');
const requestHash=crypto.createHash('sha256').update(JSON.stringify([data,context?.customer?.id||null])).digest('hex');
db.exec('BEGIN IMMEDIATE');try{const prior=db.prepare('SELECT document,request_hash FROM orders WHERE request_key=?').get(key);if(prior){db.exec('ROLLBACK');if(prior.request_hash!==requestHash){json(res,409,{error:'Cererea a fost schimbată. Reîncepe finalizarea comenzii.'});return true;}const p=JSON.parse(prior.document);json(res,200,{id:p.id,total:p.total,status:normalizeStatus(p.status)});return true;}
let totalBani=0,items,bundleInfo=null,cartLines;const assembled=new Set(read().products.filter(p=>p.assembly).map(p=>p.id));if(data.bundles!==undefined||data.items?.some(x=>assembled.has(x.id))){if(data.bundle)throw Error('Format de coș invalid.');const mixed=require('./cart-quote.cjs')(data,platform.customers?platform.customers().decorate(catalog(),context.customer):catalog(),bundleQuote,{bundlesEnabled:business?.read().bundles!==false,pcQuote:platform.pcQuote});({items,totalBani,cartLines}=mixed);}else if(data.bundle){const offer=bundleQuote(data.bundle.id);if(data.bundle.revision!==offer.revision||data.bundle.totalBani!==offer.totalBani)throw Error('Pachetul sau prețul s-a schimbat. Reîncarcă pagina comenzii.');items=offer.items;totalBani=offer.totalBani;bundleInfo={id:offer.id,name:offer.name,revision:offer.revision};}else{const products=new Map((platform.customers?platform.customers().decorate(catalog(),context.customer):catalog()).map(p=>[p.id,p])),seen=new Set();items=data.items.map(item=>{const p=products.get(item.id);if(!p||seen.has(item.id)||!Number.isSafeInteger(item.quantity)||item.quantity<1||item.quantity>p.stock)throw Error('Un produs nu mai este disponibil în cantitatea cerută. Reîncarcă magazinul.');seen.add(item.id);const unitBani=Math.round((p.sale??p.price)*100);if(item.unitBani!==unitBani)throw Error('Prețurile s-au schimbat. Reîncarcă magazinul înainte de comandă.');totalBani+=unitBani*item.quantity;return{id:p.id,code:p.code,name:p.name,quantity:item.quantity,unitBani,warrantyMonths:Number.isSafeInteger(p.warrantyMonths)?p.warrantyMonths:null,stockSource:p.stockSource==='accent'?'accent':'own'};});}
if(!Number.isSafeInteger(totalBani))throw Error('Totalul comenzii depășește limita acceptată.');
const customer={type:c.type,name:c.name.trim(),phone:c.phone.trim(),email:c.email.trim(),...(c.type==='juridica'?companyCustomer(c,c.email):{})};
const orderId=nextOrderId();
const order={id:orderId,created:new Date().toISOString(),status:'nou',payment,stockCommitted:false,customer,delivery:data.delivery,address:data.delivery==='livrare'?String(data.address||'').trim():'',items,cartLines,bundle:bundleInfo,total:totalBani/100,events:[{time:new Date().toISOString(),text:`Comandă creată (${paymentLabel(payment)}).`}]};
platform.customers?.().attach(order,context);
finishPricing(order,data);
order.deliveryFeeBani=data.delivery==='livrare'?(business?.read().deliveryFeeBani||0):0;
order.service=data.service==='assembly'?'assembly':'none';order.assemblyFeeBani=order.service==='assembly'?(business?.read().assemblyFeeBani||0):0;
if(order.service==='assembly')order.events.push({time:new Date().toISOString(),text:`Serviciu: asamblare și testare PC (${order.assemblyFeeBani/100} MDL).`});
order.total=(Math.round(order.total*100)+order.deliveryFeeBani+order.assemblyFeeBani)/100;
db.prepare('INSERT INTO orders VALUES(?,?,?,?,?)').run(order.id,key,requestHash,order.status,JSON.stringify(order));
inventory.logHistory('magazin',`Comandă ${order.id} creată`,[
  `Client: ${customer.name}`,
  `Plată: ${paymentLabel(payment)}`,
  `Total: ${order.total} MDL`,
  ...items.map(item=>`${item.code||item.id}: ${item.quantity} buc`)
]);
db.exec('COMMIT');json(res,201,{id:order.id,total:order.total,status:order.status});return true;
}catch(e){if(db.isTransaction)db.exec('ROLLBACK');throw e;}
}catch(e){json(res,400,{error:e.message});return true;}
}
return{handle,catalog};
};
