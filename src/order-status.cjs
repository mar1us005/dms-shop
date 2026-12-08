/**
 * order-status.cjs — schimbare status comandă + efecte pe stoc (release / finalize / unfinalize).
 * Reguli: nu se setează manual asteapta_plata; anulat nu se reactivează.
 */
module.exports=(db,json,inventory)=>({change(id,data,user,res){
db.exec('BEGIN IMMEDIATE');try{
const row=db.prepare('SELECT document FROM orders WHERE id=?').get(id);
if(!row){db.exec('ROLLBACK');json(res,404,{error:'Comanda nu există.'});return;}
const order=JSON.parse(row.document);
const aliases={finalizata:'finalizat',anulata:'anulat',pregatire:'procesare',expediata:'procesare',confirmata:'procesare'};
const live=new Set(['nou','procesare','finalizat','anulat','asteapta_plata']);
const labels={nou:'Nou',procesare:'Procesare',finalizat:'Finalizat',anulat:'Anulat',asteapta_plata:'Așteaptă plata'};
const normalize=s=>live.has(s)?s:(aliases[s]||'nou');
const parseRequested=s=>{
  if(live.has(s))return s;
  if(aliases[s])return aliases[s];
  return null;
};
const current=normalize(order.status);
const next=parseRequested(data.status);
if(!next)throw Error('Statut invalid.');
if(data.expectedStatus&&normalize(data.expectedStatus)!==current)throw Error('Statutul a fost modificat în altă filă. Actualizează lista comenzilor.');
if(next===current){db.exec('ROLLBACK');json(res,200,{...order,status:current,stockAdjustments:inventory.adjustments(id)});return;}
if(current==='anulat')throw Error('Comanda anulată nu poate fi reactivată. O poți doar șterge.');
if(current==='asteapta_plata')throw Error('Comanda așteaptă plata pe link. Statusul se schimbă doar după ce clientul alege plata.');
if(next==='asteapta_plata')throw Error('Nu poți seta manual „Așteaptă plata”.');

let note='';
if(next==='anulat'){
  if(current==='finalizat'){
    inventory.unfinalize(id,order.items);
    order.stockCommitted=false;
    delete order.deliveredAt;
    note='Stocul scăzut la finalizare a fost restituit.';
  }else{
    inventory.release(id);
    note='Rezervările de stoc au fost eliberate.';
  }
  if(order.payToken&&!order.payUsedAt){order.payUsedAt=new Date().toISOString();note=(note?note+' ':'')+'Linkul de plată a fost invalidat.';}
}else{
  if(next==='finalizat'&&current!=='finalizat'){
    inventory.finalize(id,order.items);
    order.stockCommitted=true;
    order.deliveredAt=new Date().toISOString();
    note='Stocul a fost scăzut definitiv.';
  }
  if(current==='finalizat'&&next!=='finalizat'){
    inventory.unfinalize(id,order.items);
    order.stockCommitted=false;
    delete order.deliveredAt;
    note='Stocul scăzut la finalizare a fost restituit.';
  }
  if(next==='procesare'&&current==='nou')note=note||'Comanda a intrat în procesare.';
}

order.status=next;
order.events=Array.isArray(order.events)?order.events:[];
order.events.push({time:new Date().toISOString(),text:`${user.username}: ${next}.${note?` ${note}`:''}`});
db.prepare('UPDATE orders SET status=?,document=? WHERE id=?').run(order.status,JSON.stringify(order),id);

const customer=order.customer?.name||'Client';
const changes=[
  `Statut: ${labels[current]} → ${labels[next]}`,
  `Client: ${customer}`,
  `Total: ${order.total} MDL`,
  ...(Array.isArray(order.items)?order.items.map(item=>`${item.code||item.id}: ${item.quantity} buc`):[]),
  ...(note?[note]:[])
];
inventory.logHistory(user.username,`Comandă ${id}: ${labels[current]} → ${labels[next]}`,changes);

db.exec('COMMIT');
json(res,200,{...order,stockAdjustments:inventory.adjustments(id)});
}catch(error){if(db.isTransaction)db.exec('ROLLBACK');json(res,409,{error:error.message});}
}});
