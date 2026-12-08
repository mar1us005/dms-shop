const crypto=require('node:crypto');
const nom=require('./nomenclator.cjs');
module.exports=(db,json,read)=>{
db.exec(`CREATE TABLE IF NOT EXISTS order_stock_adjustments (order_id TEXT NOT NULL, product_id INTEGER NOT NULL, quantity INTEGER NOT NULL, state TEXT NOT NULL, created TEXT NOT NULL, closed TEXT, PRIMARY KEY(order_id,product_id));
CREATE TABLE IF NOT EXISTS inventory_version (id INTEGER PRIMARY KEY CHECK(id=1), version INTEGER NOT NULL); INSERT OR IGNORE INTO inventory_version VALUES(1,0);`);
db.exec('CREATE INDEX IF NOT EXISTS order_stock_active ON order_stock_adjustments(state,product_id)');
const adjustmentCols=db.prepare('PRAGMA table_info(order_stock_adjustments)').all().map(col=>col.name);
if(!adjustmentCols.includes('source'))db.exec('ALTER TABLE order_stock_adjustments ADD COLUMN source TEXT');
if(!adjustmentCols.includes('unpublished'))db.exec('ALTER TABLE order_stock_adjustments ADD COLUMN unpublished INTEGER NOT NULL DEFAULT 0');
const version=()=>db.prepare('SELECT version FROM inventory_version WHERE id=1').get().version;
const bump=()=>db.prepare('UPDATE inventory_version SET version=version+1 WHERE id=1').run();
function reserved(){return new Map(db.prepare("SELECT product_id, SUM(quantity) AS quantity FROM order_stock_adjustments WHERE state='active' GROUP BY product_id").all().map(r=>[r.product_id,r.quantity]));}
function adjustments(id){return db.prepare('SELECT product_id AS productId,quantity,state,created,closed FROM order_stock_adjustments WHERE order_id=?').all(id);}
function release(id){const result=db.prepare("UPDATE order_stock_adjustments SET state='released',closed=? WHERE order_id=? AND state='active'").run(new Date().toISOString(),id);if(result.changes)bump();return result.changes;}
function writeCatalog(doc){
  db.prepare('UPDATE catalog SET revision=?,document=? WHERE id=1').run(doc.revision,JSON.stringify(doc));
}
function logHistory(operator,title,changes=[]){
  // Jurnalul nu schimbă catalogul, deci nu mărește revizia și nu invalidează salvările din admin.
  const current=read();
  current.history=Array.isArray(current.history)?current.history:[];
  current.history.unshift({
    time:new Date().toISOString(),
    operator:operator||'sistem',
    title:String(title||'Operațiune'),
    changes:Array.isArray(changes)?changes.map(c=>String(c)).slice(0,300):[]
  });
  current.history=current.history.slice(0,500);
  writeCatalog(current);
  return current;
}
function finalize(id,items){
  const existing=db.prepare('SELECT product_id,quantity,state FROM order_stock_adjustments WHERE order_id=?').all(id);
  if(existing.some(r=>r.state==='finalized'))return;
  const active=existing.filter(r=>r.state==='active');
  const current=read();
  const byId=new Map(current.products.map(p=>[p.id,p]));
  const lines=active.length?active:items.map(item=>({product_id:item.id,quantity:item.quantity}));
  const consumed=new Map();
  for(const line of lines){
    const p=byId.get(line.product_id);
    const qty=line.quantity;
    if(!p||!Number.isSafeInteger(qty)||qty<1)throw Error('Produs invalid la finalizarea stocului.');
    const wasPublished=!!p.published;
    consumed.set(p.id,{source:nom.consumeSellable(p,qty),unpublished:wasPublished&&!p.published?1:0});
  }
  const at=new Date().toISOString();
  if(active.length){
    db.prepare("UPDATE order_stock_adjustments SET state='finalized',closed=? WHERE order_id=? AND state='active'").run(at,id);
  }else{
    const upsert=db.prepare(`INSERT INTO order_stock_adjustments(order_id,product_id,quantity,state,created,closed)
      VALUES(?,?,?,'finalized',?,?)
      ON CONFLICT(order_id,product_id) DO UPDATE SET
        quantity=excluded.quantity,
        state='finalized',
        closed=excluded.closed`);
    for(const item of items)upsert.run(id,item.id,item.quantity,at,at);
  }
  const mark=db.prepare('UPDATE order_stock_adjustments SET source=?,unpublished=? WHERE order_id=? AND product_id=?');
  for(const [productId,effect] of consumed)mark.run(effect.source,effect.unpublished,id,productId);
  current.revision++;
  current.history=Array.isArray(current.history)?current.history:[];
  current.history.unshift({time:at,operator:'sistem',title:`Stoc scăzut la finalizarea comenzii ${id}`,changes:lines.map(l=>{
    const p=byId.get(l.product_id);return `${p.code}: −${l.quantity}`;
  })});
  writeCatalog(current);
  bump();
}
function unfinalize(id,items){
  const rows=db.prepare("SELECT product_id,quantity,source,unpublished FROM order_stock_adjustments WHERE order_id=? AND state='finalized'").all(id);
  if(!rows.length)return;
  const current=read();
  const byId=new Map(current.products.map(p=>[p.id,p]));
  const sourceById=new Map((items||[]).map(item=>[item.id,item.stockSource==='accent'?'accent':'own']));
  for(const row of rows){
    const p=byId.get(row.product_id);
    if(!p)continue;
    nom.restoreSellable(p,row.quantity,row.source||sourceById.get(row.product_id)||'own');
    if(row.unpublished)p.published=true;
  }
  const at=new Date().toISOString();
  db.prepare("UPDATE order_stock_adjustments SET state='released',closed=? WHERE order_id=? AND state='finalized'").run(at,id);
  current.revision++;
  current.history=Array.isArray(current.history)?current.history:[];
  current.history.unshift({time:at,operator:'sistem',title:`Stoc restituit (comandă ${id} scoasă din finalizat)`,changes:rows.map(r=>{
    const p=byId.get(r.product_id);return `${p?p.code:r.product_id}: +${r.quantity}`;
  })});
  writeCatalog(current);
  bump();
}
const plans=new Map();
async function handle(req,res,route,authority,user){
if(route==='/api/admin/inventory'&&req.method==='GET'){const counts=reserved();json(res,200,{products:read().products.map(p=>({id:p.id,reported:p.stock,stockOwn:nom.stockOwnOf(p),stockAccent:nom.stockAccentOf(p),temporary:counts.get(p.id)||0,available:Math.max(0,p.stock-(counts.get(p.id)||0))}))});return true;}
if(!['/api/admin/stock-import/preview','/api/admin/stock-import/apply'].includes(route))return false;
if(req.method!=='POST'||req.headers.origin!==require('./request-origin.cjs')(req,authority)||!String(req.headers['content-type']).startsWith('application/json')){json(res,403,{error:'Cerere nepermisă.'});return true;}
try{let size=0,chunks=[];for await(const chunk of req){size+=chunk.length;if(size>5*1024*1024)throw Error('Fișier prea mare.');chunks.push(chunk);}const data=JSON.parse(Buffer.concat(chunks).toString());for(const [token,plan] of plans)if(plan.expires<Date.now())plans.delete(token);
if(route.endsWith('/preview')){
const source=data.source==='accent'?'accent':'own';
if(!Array.isArray(data.rows)||data.rows.length>20000||typeof data.zeroMissing!=='boolean')throw Error('Import invalid.');
const usdRate=source==='accent'?Number(data.usdRate):null;
if(source==='accent'&&(!Number.isFinite(usdRate)||usdRate<0.01||usdRate>1000))throw Error('Introdu cursul USD → MDL (0.01–1000).');
const state=read(),byCode=new Map(state.products.map(p=>[p.code,p])),byAccent=new Map(),seen=new Set(),updates=[],skipped=[];
for(const p of state.products){const key=nom.accentCodeOf(p);if(key&&!byAccent.has(key))byAccent.set(key,p);}
for(const row of data.rows){
  const code=typeof row.code==='string'?row.code.trim():'';
  if(!code){skipped.push({code:'',reason:'cod lipsă'});continue;}
  if(seen.has(code)){skipped.push({code,reason:'duplicat în fișier'});continue;}
  seen.add(code);
  const p=source==='accent'?byAccent.get(code):byCode.get(code);
  if(!p){skipped.push({code,reason:'nu e în nomenclator'});continue;}
  if(!Number.isSafeInteger(row.quantity)||row.quantity<0||row.quantity>100000000){skipped.push({code,reason:'cantitate invalidă'});continue;}
  let cost=null,costUsd=null;
  if(source==='own'){
    if(row.cost!=null&&row.cost!==''){
      const n=Number(row.cost);
      if(!Number.isFinite(n)||n<0||n>1e8){skipped.push({code,reason:'sinecost invalid'});continue;}
      cost=Math.round(n*100)/100;
    }
  }else{
    const n=Number(row.costUsd);
    if(!Number.isFinite(n)||n<0||n>1e8){skipped.push({code,reason:'ClientPrice invalid'});continue;}
    costUsd=Math.round(n*10000)/10000;
    cost=Math.round(n*usdRate*100)/100;
  }
  updates.push({id:p.id,code:p.code,accentCode:nom.accentCodeOf(p),quantity:row.quantity,cost,costUsd});
}
if(data.zeroMissing)for(const p of state.products){
  const key=source==='accent'?nom.accentCodeOf(p):p.code;
  if(!key||seen.has(key))continue;
  const currentQty=source==='accent'?nom.stockAccentOf(p):nom.stockOwnOf(p);
  if(currentQty!==0)updates.push({id:p.id,code:p.code,accentCode:nom.accentCodeOf(p),quantity:0,cost:null,costUsd:null,missing:true});
}
const byId=new Map(state.products.map(p=>[p.id,p])),counts=reserved();
const changes=updates.map(u=>{
  const p=byId.get(u.id);
  const old=source==='accent'?nom.stockAccentOf(p):nom.stockOwnOf(p);
  const oldCost=source==='accent'?nom.costAccentOf(p):nom.costOwnOf(p);
  return{id:u.id,code:p.code,old,value:u.quantity,oldCost,newCost:u.cost,temporary:counts.get(u.id)||0,missing:!!u.missing};
});
if(plans.size>=100)plans.delete(plans.keys().next().value);const token=crypto.randomBytes(24).toString('hex');
plans.set(token,{updates,source,usdRate,revision:state.revision,inventoryVersion:version(),expires:Date.now()+15*60000,operator:user.username,fileName:typeof data.fileName==='string'?data.fileName.slice(0,200):'Import stoc'});
json(res,200,{token,source,usdRate,changes,skipped:skipped.slice(0,200),skippedCount:skipped.length,updatedProducts:updates.length,reconciledQuantity:changes.reduce((s,c)=>s+c.temporary,0)});return true;
}
const plan=plans.get(data.token);if(!plan||plan.operator!==user.username){json(res,409,{error:'Previzualizarea a expirat. Verifică din nou fișierul.'});return true;}
db.exec('BEGIN IMMEDIATE');try{const current=read();if(current.revision!==plan.revision||version()!==plan.inventoryVersion){db.exec('ROLLBACK');plans.delete(data.token);json(res,409,{error:'Stocul sau comenzile în pregătire s-au schimbat după previzualizare. Verifică exportul și repetă previzualizarea.'});return true;}
const changes=[],at=new Date().toISOString(),byId=new Map(current.products.map(p=>[p.id,p])),ordersTouched=new Map();
for(const u of plan.updates){
  const p=byId.get(u.id);if(!p)continue;
  const previousOwn=nom.stockOwnOf(p);
  if(plan.source==='accent'){
    changes.push(`${p.code}: Accent ${nom.stockAccentOf(p)} → ${u.quantity}`);
    p.stockAccent=u.quantity;
    if(u.costUsd!=null)p.costAccentUsd=u.costUsd;
    if(u.cost!=null)p.costAccent=u.cost;
  }else{
    changes.push(`${p.code}: propriu ${previousOwn} → ${u.quantity}`);
    p.stockOwn=u.quantity;
    if(u.cost!=null)p.costOwn=u.cost;
  }
  nom.afterOwnStockChange(p,previousOwn);
  if(previousOwn>0&&nom.stockOwnOf(p)===0)changes.push(`${p.code}: nepublicat (stoc propriu epuizat)`);
  for(const adjustment of db.prepare("SELECT order_id,quantity FROM order_stock_adjustments WHERE product_id=? AND state='active'").all(u.id)){if(!ordersTouched.has(adjustment.order_id))ordersTouched.set(adjustment.order_id,[]);ordersTouched.get(adjustment.order_id).push(`${p.code}: ${adjustment.quantity} buc.`);}db.prepare("UPDATE order_stock_adjustments SET state='reconciled',closed=? WHERE product_id=? AND state='active'").run(at,u.id);
}
for(const [id,lines] of ordersTouched){const row=db.prepare('SELECT document FROM orders WHERE id=?').get(id);if(row){const order=JSON.parse(row.document);order.events=Array.isArray(order.events)?order.events:[];order.events.push({time:at,text:`${user.username}: scădere temporară închisă prin import (${lines.join(', ')}).`});db.prepare('UPDATE orders SET document=? WHERE id=?').run(JSON.stringify(order),id);}}
current.revision++;current.history.unshift({time:at,operator:user.username,title:`Import ${plan.source==='accent'?'Accent':'propriu'}: ${plan.fileName}`,changes});db.prepare('UPDATE catalog SET revision=?,document=? WHERE id=1').run(current.revision,JSON.stringify(current));bump();db.exec('COMMIT');plans.delete(data.token);json(res,200,{state:current,reconciledOrders:ordersTouched.size});return true;
}catch(error){if(db.isTransaction)db.exec('ROLLBACK');throw error;}
}catch(error){json(res,400,{error:error.message});return true;}
}
function remove(id){
  const result=db.prepare('DELETE FROM order_stock_adjustments WHERE order_id=?').run(id);
  if(result.changes)bump();
}
return{handle,reserved,release,finalize,unfinalize,remove,adjustments,logHistory};};
