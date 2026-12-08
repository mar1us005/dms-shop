(()=>{
const $=s=>document.querySelector(s);
let current=null,confirm=null,calls=[],threads=[],opened=null,showTemplate=false,orderSource=null,orderLines=[],orderType='fizica',orderPayment='la_primire',catalogProducts=null;
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
async function api(url,options){
  const response=await fetch(url,options);
  if(response.status===401){location.replace('login.html');throw Error('Sesiune expirată.');}
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(data.error||'Operațiunea a eșuat.');
  return data;
}
function paintSettings(settings){
  const form=$('#chat-settings');
  if(!form||!settings)return;
  form.phone.value=settings.phone||'';
  form.phone.readOnly=!!settings.companyPhone;
  form.phone.title=settings.companyPhone?'Telefonul se modifică în Setări → Datele firmei.':'';
  form.telegram.checked=!!settings.telegram;
  form.whatsapp.checked=!!settings.whatsapp;
  form.viber.checked=!!settings.viber;
}
function when(iso){
  const date=new Date(iso);
  if(Number.isNaN(date.getTime()))return '';
  return date.toLocaleString('ro-RO',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
}
function badge(id,count){
  const el=$(id);
  if(!el)return;
  el.hidden=count<1;
  el.textContent=count>9?'9+':String(count);
}
function confirmBar(kind,id,{title,detail,confirmLabel,needNote,placeholder}){
  return `<div class="chat-confirm${needNote?' is-note':''}"><div class="chat-confirm-copy"><strong>${esc(title)}</strong>${detail?`<p>${esc(detail)}</p>`:''}</div>${needNote?`<label class="chat-confirm-note">Comentariu<textarea class="chat-close-note" maxlength="300" placeholder="${esc(placeholder||'Ce s-a întâmplat')}" required></textarea></label><p class="chat-close-error" hidden>Scrie un comentariu înainte să schimbi starea.</p>`:''}<div class="chat-confirm-actions"><button type="button" data-confirm-cancel>Renunță</button><button type="button" data-confirm="${kind}" data-id="${id}">${esc(confirmLabel)}</button></div></div>`;
}
function callSwitcher(id,status){
  const items=[['nou','Nu sunat',''],['procesare','În procesare','is-busy'],['sunat','Sunat','is-done']];
  return `<div class="chat-state"><span>Stare</span><div class="chat-switch is-call" role="group" aria-label="Stare">${items.map(([value,label,extra])=>`<button type="button" class="${status===value?'is-active '+extra:''}" data-call="${id}" data-status="${value}">${label}</button>`).join('')}</div></div>`;
}
function callConfirm(call){
  if(!confirm||confirm.kind!=='call'||confirm.id!==call.id)return '';
  const copy={
    sunat:{title:'Marchezi apelul ca sunat',confirmLabel:'Marchează sunat',needNote:true,placeholder:'Ce s-a stabilit la telefon'},
    procesare:{title:'Rămâne de sunat mai târziu',confirmLabel:'Pune în procesare',needNote:true,placeholder:'De ce revenim mai târziu'},
    nou:{title:'Revii la nesunat?',detail:'Cererea apare din nou ca nouă în listă.',confirmLabel:'Marchează nesunat'}
  };
  return confirmBar('call',call.id,copy[confirm.status]||copy.nou);
}
function switcher(kind,id,value,onValue,offValue,onLabel,offLabel){
  const offOn=value!==onValue,onOn=value===onValue;
  return `<div class="chat-state"><span>Stare</span><div class="chat-switch" role="group" aria-label="Stare"><button type="button" class="${offOn?'is-active':''}" data-${kind}="${id}" data-status="${offValue}">${offLabel}</button><button type="button" class="${onOn?'is-active is-done':''}" data-${kind}="${id}" data-status="${onValue}">${onLabel}</button></div></div>`;
}
function isAdmin(){return window.AdminSession?.role==='admin';}
function paintCalls(calls){
  const list=$('#chat-calls');
  if(!list)return;
  const freshCalls=calls.filter(call=>call.status!=='sunat').length;
  badge('#chat-calls-badge',freshCalls);
  list.innerHTML=calls.length?calls.map(call=>{
    const done=call.status==='sunat';
    const asking=confirm&&confirm.kind==='call'&&confirm.id===call.id;
    const askingDelete=confirm&&confirm.kind==='delete-call'&&confirm.id===call.id;
    const remove=isAdmin()?`<button type="button" class="chat-delete" data-delete-call="${call.id}">Șterge</button>`:'';
    return `<article class="chat-card ${done?'is-done':''} ${call.status==='procesare'?'is-busy':''}">
    <div class="chat-card-main"><strong>${esc(call.name)}</strong><small><a href="tel:${esc(call.phone)}">${esc(call.phone)}</a> · ${esc(when(call.created))}</small><p>${esc(call.note||'Fără mesaj')}</p>${call.close_note?`<p class="chat-close-saved">${call.close_by?`<strong>${esc(call.close_by)}</strong> · `:''}${esc(call.close_note)}</p>`:''}</div>
    <div class="chat-card-actions">${call.order_id?`<a class="chat-order-link" href="#orders">${esc(call.order_id)}</a>`:`<button type="button" data-create-order="call" data-source-id="${call.id}">Creează comanda</button>`}${callSwitcher(call.id,call.status)}${remove}</div>
    ${asking?callConfirm(call):''}
    ${askingDelete?confirmBar('delete-call',call.id,{title:'Ștergi solicitarea?',detail:'Cererea dispare și nu se poate recupera.',confirmLabel:'Șterge'}):''}
  </article>`;
  }).join(''):'<p class="chat-empty">Nicio cerere de apel.</p>';
  list.querySelector('.chat-close-note')?.focus();
}
function paintThreads(threads){
  const list=$('#chat-threads');
  if(!list)return;
  const freshChats=threads.filter(thread=>(thread.status||'deschis')!=='inchis'&&thread.last_sender==='visitor').length;
  badge('#chat-live-badge',freshChats);
  badge('#chat-nav-badge',freshChats+calls.filter(call=>call.status!=='sunat').length);
  list.innerHTML=threads.length?threads.map(thread=>{
    const closed=(thread.status||'deschis')==='inchis';
    const askingDelete=confirm&&confirm.kind==='delete-thread'&&confirm.id===thread.id&&current!==thread.id;
    const remove=isAdmin()?`<button type="button" class="chat-delete" data-delete-thread="${thread.id}" aria-label="Șterge conversația ${esc(thread.name)}">Șterge</button>`:'';
    return `<div class="chat-thread-row"><button type="button" class="chat-thread ${current===thread.id?'is-active':''} ${closed?'is-closed':''} ${thread.last_sender==='visitor'&&!closed?'is-new':''}" data-thread="${thread.id}"><strong>${esc(thread.name)}</strong><small>${closed?'Încheiat':thread.last_sender==='visitor'?'Mesaj nou':'Deschis'} · ${esc(when(thread.updated))}</small></button>${remove}${askingDelete?confirmBar('delete-thread',thread.id,{title:'Ștergi conversația?',detail:'Mesajele dispar și nu se pot recupera.',confirmLabel:'Șterge'}):''}</div>`;
  }).join(''):'<p class="chat-empty">Nicio conversație.</p>';
}
async function openThread(id,opts){
  current=id;
  const keepScroll=opts&&opts.keepScroll;
  const prevStream=$('#chat-log .chat-log-stream');
  const prevTop=prevStream?prevStream.scrollTop:0;
  const nearBottom=!prevStream||prevStream.scrollHeight-prevStream.scrollTop-prevStream.clientHeight<96;
  const data=await api('/api/admin/contact/chat/'+id);
  const box=$('#chat-log');
  opened=data.thread;
  const closed=(data.thread.status||'deschis')==='inchis';
  const asking=confirm&&confirm.kind==='thread'&&confirm.id===id;
  const askingDelete=confirm&&confirm.kind==='delete-thread'&&confirm.id===id;
  const remove=isAdmin()?`<button type="button" class="chat-delete" data-delete-thread="${id}">Șterge</button>`:'';
  const reply=closed?'':`<div class="chat-compose"><button type="button" class="chat-send-form" data-order-template>Trimite formular</button><form id="chat-reply"><textarea aria-label="Răspuns către client" name="body" required maxlength="1000" rows="1" placeholder="Scrie răspunsul"></textarea><button type="submit">Trimite</button></form></div>`;
  box.hidden=false;
  box.innerHTML=`<header class="chat-log-head"><div class="chat-who"><span>Vorbești cu</span><h3>${esc(data.thread.name)}</h3><p>${data.messages.length} ${data.messages.length===1?'mesaj':'mesaje'}${closed?' · Încheiat':''}</p></div><div class="chat-log-tools">${switcher('thread',id,data.thread.status||'deschis','inchis','deschis','Încheiat','Deschis')}${remove}</div></header>${askingDelete?confirmBar('delete-thread',id,{title:'Ștergi conversația?',detail:'Mesajele dispar și nu se pot recupera.',confirmLabel:'Șterge'}):''}${asking?confirmBar('thread',id,closed?{title:'Redeschizi conversația?',confirmLabel:'Redeschide'}:{title:'Închizi conversația?',confirmLabel:'Încheie chatul'}):''}<div class="chat-log-stream">`+data.messages.map(m=>renderMessage(m,data.thread.name,data.thread.order_id)).join('')+`</div>${reply}`;
  const stream=box.querySelector('.chat-log-stream');
  if(stream){
    if(keepScroll&&!nearBottom)stream.scrollTop=prevTop;
    else stream.scrollTop=stream.scrollHeight;
  }
  box.querySelector('.chat-close-note')?.focus();
  const form=box.querySelector('#chat-reply');
  if(form)form.onsubmit=async e=>{
    e.preventDefault();
    const body=e.target.body.value;
    await api('/api/admin/contact/chat/'+id+'/reply',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({body})});
    await openThread(id);
    await load();
  };
}
async function load(){
  const data=await api('/api/admin/contact');
  calls=data.calls||[];
  threads=data.threads||[];
  paintSettings(data.settings);
  paintCalls(calls);
  paintThreads(threads);
}
$('#chat-settings')?.addEventListener('submit',async e=>{
  e.preventDefault();
  const form=e.target;
  const status=$('#chat-settings-status');
  try{
    await api('/api/admin/contact/settings',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({phone:form.phone.value,telegram:form.telegram.checked,whatsapp:form.whatsapp.checked,viber:form.viber.checked})});
    status.textContent='Salvat.';
  }catch(err){status.textContent=err.message;}
});
function showTab(name){
  document.querySelectorAll('[data-chat-tab]').forEach(btn=>btn.classList.toggle('is-active',btn.dataset.chatTab===name));
  document.querySelectorAll('[data-chat-panel]').forEach(panel=>{
    const on=panel.dataset.chatPanel===name;
    panel.hidden=!on;
    if(on){panel.classList.remove('is-in');void panel.offsetWidth;panel.classList.add('is-in');}
  });
  hideOrderAsk();
  const order=$('#chat-order');
  if(order)order.hidden=true;
  closeProductPicker();
}
async function applyStatus(kind,id){
  const note=document.querySelector('.chat-close-note')?.value.trim()||'';
  if(kind==='call'&&(confirm.status==='sunat'||confirm.status==='procesare')&&note.length<2){
    const error=document.querySelector('.chat-close-error');
    if(error)error.hidden=false;
    return;
  }
  if(kind==='call')await api('/api/admin/contact/calls/'+id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({status:confirm.status,note})});
  else await api('/api/admin/contact/chat/'+id+'/status',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({status:confirm.status})});
  confirm=null;
  await load();
  if(kind==='thread'&&current===id)await openThread(id);
}
function orderFormBody(){return '[[form:fizica]]';}
function renderMessage(m,clientName,orderId){
  const body=String(m.body||'');
  const who=esc(m.sender==='shop'?(m.actor||'DMS'):(m.actor||clientName));
  const time=m.created?new Date(m.created).toLocaleTimeString('ro-RO',{hour:'2-digit',minute:'2-digit'}):'';
  const meta=`${who}${time?' · '+esc(time):''}`;
  if(body.startsWith('[[form:')){
    return `<div class="chat-note"><span>Formular trimis</span>${time?`<time>${esc(time)}</time>`:''}</div>`;
  }
  if(body.startsWith('[[pay]]')){
    let data={};
    try{data=JSON.parse(body.slice(7));}catch{}
    const items=Array.isArray(data.items)?data.items:[];
    const list=items.length
      ?items.map(item=>{
        const qty=Math.max(1,Number(item.quantity)||1);
        const unit=(Number(item.unitBani)||0)/100;
        return `<li><strong>${esc(item.name)}</strong><span>${qty} buc × ${money(unit)} MDL</span><b>${money(unit*qty)} MDL</b></li>`;
      }).join('')
      :'<li><strong>Fără produse</strong></li>';
    const href=data.token?`/pay.html?t=${encodeURIComponent(data.token)}`:'#';
    return `<article class="chat-pay-card"><header><div><span>Comandă</span><strong>${esc(data.orderId||'')}</strong></div><b>${money(data.total)} MDL</b></header><ul class="chat-pay-lines">${list}</ul><footer><a class="chat-pay-link" href="${href}" target="_blank" rel="noopener">Deschide linkul de plată</a></footer></article>`;
  }
  if(body.startsWith('[[order]]')){
    let data={};
    try{data=JSON.parse(body.slice(9));}catch{}
    const rows=[['Nume',data.name],['Telefon',data.phone],['Email',data.email],['Firmă',data.company],['IDNO',data.idno],['Adresă',data.billingAddress],['Bancă',data.bank],['IBAN',data.iban],['Cod bancă',data.bankCode],['Cod TVA',data.vatCode],['Plată',data.type==='juridica'||data.payment==='efactura'?'Efactura':data.payment==='mia'?'MIA':data.payment==='cash'||data.payment==='la_primire'?'Cash la primire':'']].filter(([,v])=>v);
    const payload=encodeURIComponent(body.slice(9));
    const action=orderId
      ?`<div class="chat-sheet-actions"><a class="chat-order-link" href="#orders">Comanda ${esc(orderId)}</a><button type="button" class="chat-from-form is-update" data-update-order="${esc(orderId)}" data-from-order="${payload}">Actualizează datele</button><button type="button" class="chat-from-form is-new" data-from-order="${payload}">Comandă nouă</button></div>`
      :`<button type="button" class="chat-from-form" data-from-order="${payload}">Creează comanda din aceste date</button>`;
    return `<article class="chat-sheet"><header><div><strong>Date primite de la ${esc(clientName)}</strong></div>${time?`<time>${esc(time)}</time>`:''}</header><dl>${rows.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><footer class="chat-sheet-foot">${action}</footer></article>`;
  }
  if(m.sender==='shop')return `<div class="chat-msg is-shop"><p class="is-shop">${esc(body)}</p>${time?`<small>${esc(time)}</small>`:''}</div>`;
  return `<div class="chat-msg is-visitor"><small>${meta}</small><p class="is-visitor">${esc(body)}</p></div>`;
}
function setOrderType(){
  orderType='fizica';
  const form=$('#chat-order');
  const lock=form.querySelector('[data-order-lock]');
  if(lock){lock.textContent='Clientul alege plata';lock.hidden=false;}
  const payWrap=form.querySelector('[data-order-payment]');
  if(payWrap)payWrap.hidden=true;
  const hint=form.querySelector('[data-email-hint]');
  if(hint)hint.textContent='opțional';
  if(form.email)form.email.required=false;
}
function payCardBody(result){
  const payload={
    orderId:result.id,
    token:result.payToken,
    total:result.total,
    items:(result.items||[]).map(item=>({name:item.name,code:item.code||'',quantity:item.quantity,unitBani:item.unitBani}))
  };
  return '[[pay]]'+JSON.stringify(payload);
}
async function ensureProducts(){
  if(catalogProducts)return;
  const state=await api('/api/admin/state');
  catalogProducts=(state.products||[]).filter(p=>p.published!==false);
}
function money(value){return Number(value||0).toLocaleString('ro-RO',{minimumFractionDigits:2,maximumFractionDigits:2});}
function siteUnit(product){const n=Number(product.sale??product.price);return Number.isFinite(n)?n:0;}
function productCost(product){
  const own=Number.isSafeInteger(product.stockOwn)?product.stockOwn:(product.stockSource==='accent'?0:product.stock);
  const cost=own>0?(Number.isFinite(product.costOwn)?product.costOwn:product.cost):(Number.isFinite(product.costAccent)?product.costAccent:product.cost);
  return Number.isFinite(cost)?cost:null;
}
function gainOf(sell,cost){
  if(cost==null||!Number.isFinite(sell))return{text:'—',cls:'is-empty'};
  const amount=sell-cost;
  const pct=sell>0?Math.round((amount/sell)*100):null;
  return{text:money(amount)+(pct==null?'':' · marjă '+pct+'%'),cls:amount<0?'is-loss':amount===0?'is-empty':''};
}
function paintOrderLines(){
  const list=$('#chat-order-lines');
  const count=$('#chat-order-count');
  const total=orderLines.reduce((sum,line)=>sum+line.client*line.quantity,0);
  if(count)count.textContent=orderLines.length?orderLines.length+(orderLines.length===1?' produs':' produse'):'Niciun produs adăugat.';
  const head='<li class="chat-line chat-line-head" aria-hidden="true"><span>Produs</span><span>Cant.</span><span>Pe site</span><span>Pentru client</span><span>Sinecost</span><span>Câștig</span><span></span></li>';
  list.innerHTML=orderLines.length?head+orderLines.map(line=>{
    const gain=gainOf(line.client,line.cost);
    return `<li class="chat-line"><div class="chat-line-name"><strong>${esc(line.code)}</strong><span>${esc(line.name)}</span></div><input type="number" min="1" max="${line.stock}" value="${line.quantity}" data-line-qty="${line.id}" aria-label="Cantitate"><input value="${money(line.site)}" readonly tabindex="-1" aria-label="Pe site"><input type="number" min="0" max="${line.site}" step="0.01" value="${line.client}" data-line-price="${line.id}" aria-label="Pentru client"><div class="chat-col">${line.cost==null?'—':money(line.cost)}</div><div class="chat-col chat-line-gain ${gain.cls}" data-gain>${gain.text}</div><button type="button" data-line-remove="${line.id}" aria-label="Scoate">×</button></li>`;
  }).join('')+'<li class="chat-line-total"><span>Total pentru client</span><strong>'+money(total)+' MDL</strong></li>':'<li class="chat-empty">Apasă + și alege produsele.</li>';
}
function fillProductPicker(){
  const list=$('#chat-product-list');
  if(!list)return;
  const q=($('#chat-product-search')?.value||'').trim().toLocaleLowerCase('ro');
  const added=new Set(orderLines.map(line=>line.id));
  const rows=(catalogProducts||[]).filter(p=>!added.has(p.id)&&(!q||(p.name+' '+(p.code||'')).toLocaleLowerCase('ro').includes(q))).slice(0,40);
  if(!rows.length){list.innerHTML=`<p class="muted">${q?'Niciun produs găsit.':'Toate produsele sunt deja adăugate.'}</p>`;return;}
  list.innerHTML=rows.map(p=>{
    const cost=productCost(p);
    const gain=gainOf(siteUnit(p),cost);
    return `<div class="spec-picker-row chat-product-row"><span><strong>${esc(p.name)}</strong><small>${esc(p.code||'')} · ${p.stock} în stoc</small></span><b>${money(siteUnit(p))}</b><b class="is-cost">${cost==null?'—':money(cost)}</b><b class="chat-line-gain ${gain.cls}">${gain.text}</b><button type="button" class="spec-row-add" data-add-product="${p.id}" aria-label="Adaugă ${esc(p.name)}">+</button></div>`;
  }).join('');
}
function openProductPicker(){
  const picker=$('#chat-product-picker');
  const btn=$('#chat-product-add');
  if(!picker)return;
  picker.hidden=false;
  if(btn)btn.setAttribute('aria-expanded','true');
  const search=$('#chat-product-search');
  if(search)search.value='';
  fillProductPicker();
  search?.focus();
}
function closeProductPicker(){
  const picker=$('#chat-product-picker');
  const btn=$('#chat-product-add');
  if(picker)picker.hidden=true;
  if(btn)btn.setAttribute('aria-expanded','false');
}
async function openOrderForm(kind,id,prefill){
  const row=kind==='call'?calls.find(item=>item.id===id):opened;
  if(!row)return;
  const src=prefill||{};
  orderSource={kind,id};
  orderPayment=src.payment==='mia'?'mia':'la_primire';
  orderLines=[];
  const form=$('#chat-order');
  const title=form.querySelector('[data-order-title]');
  if(title)title.textContent=kind==='call'?'Comandă din apel':'Comandă din contact';
  form.hidden=false;
  setOrderType();
  form.name.value=src.name||row.name||'';
  form.phone.value=src.phone||row.phone||'';
  form.email.value=src.email||'';
  $('#chat-order-error').hidden=true;
  paintOrderLines();
  form.scrollIntoView({block:'nearest'});
  try{await ensureProducts();}catch(err){$('#chat-order-error').hidden=false;$('#chat-order-error').textContent=err.message;}
}
$('#chat-order')?.addEventListener('input',e=>{
  const qty=e.target.closest('[data-line-qty]');
  const price=e.target.closest('[data-line-price]');
  const line=orderLines.find(item=>item.id===Number((qty||price)?.dataset.lineQty||(qty||price)?.dataset.linePrice));
  if(qty&&line)line.quantity=Math.max(1,Math.min(line.stock,Number(qty.value)||1));
  if(price&&line){const next=Number(price.value);line.client=Number.isFinite(next)?Math.min(line.site,Math.max(0,next)):line.site;const row=price.closest('.chat-line');const meta=row?.querySelector('[data-gain]');if(meta){const gain=gainOf(line.client,line.cost);meta.textContent=gain.text;meta.className='chat-col chat-line-gain '+(gain.cls||'');}}
  const totalEl=document.querySelector('.chat-line-total strong');
  if(totalEl)totalEl.textContent=money(orderLines.reduce((sum,item)=>sum+item.client*item.quantity,0))+' MDL';
});
$('#chat-product-search')?.addEventListener('input',fillProductPicker);
$('#chat-product-add')?.addEventListener('click',async()=>{try{await ensureProducts();openProductPicker();}catch(err){$('#chat-order-error').hidden=false;$('#chat-order-error').textContent=err.message;}});
$('#chat-product-close')?.addEventListener('click',closeProductPicker);
$('#chat-product-picker')?.addEventListener('click',e=>{if(e.target.id==='chat-product-picker')closeProductPicker();});
let orderReady=false;
function hideOrderAsk(){orderReady=false;const ask=$('#chat-order-ask');if(ask)ask.hidden=true;const row=$('#chat-order-submit-row');if(row)row.hidden=false;}
$('#chat-order')?.addEventListener('submit',async e=>{
  e.preventDefault();
  const form=e.target;
  const error=$('#chat-order-error');
  error.hidden=true;
  if(!orderLines.length){error.hidden=false;error.textContent='Adaugă cel puțin un produs.';return;}
  if(!orderReady){
    const total=orderLines.reduce((sum,line)=>sum+line.client*line.quantity,0);
    const ask=$('#chat-order-ask');
    const text=$('#chat-order-ask-text');
    if(text)text.textContent=`${orderLines.length} ${orderLines.length===1?'produs':'produse'} · ${money(total)} MDL pentru client.`;
    if(ask)ask.hidden=false;
    const row=$('#chat-order-submit-row');
    if(row)row.hidden=true;
    orderReady=true;
    return;
  }
  const customer={type:'fizica',name:form.name.value.trim(),phone:form.phone.value.trim(),email:form.email.value.trim()};
  try{
    const response=await fetch('/api/admin/orders',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':crypto.randomUUID()},body:JSON.stringify({customer,items:orderLines.map(line=>({id:line.id,quantity:line.quantity,unitBani:Math.round(line.client*100)})),source:orderSource,awaitPayment:true})});
    const data=await response.json().catch(()=>({}));
    if(response.status===401){location.replace('login.html');return;}
    if(!response.ok)throw Error(data.error||'Comanda nu a putut fi creată.');
    if(orderSource?.kind==='chat'&&current&&data.payToken){
      await api('/api/admin/contact/chat/'+current+'/reply',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({body:payCardBody(data)})});
    }
    hideOrderAsk();
    form.hidden=true;
    await load();
    if(orderSource?.kind==='chat'&&current)await openThread(current);
  }catch(err){error.hidden=false;error.textContent=err.message;}
});
$('#chat-panel')?.addEventListener('click',async e=>{
  const tab=e.target.closest('[data-chat-tab]');
  if(tab){showTab(tab.dataset.chatTab);return;}
  if(e.target.closest('[data-order-close]')){hideOrderAsk();$('#chat-order').hidden=true;return;}
  if(e.target.closest('[data-order-ask-cancel]')){hideOrderAsk();return;}
  if(e.target.closest('[data-order-go]')){$('#chat-order')?.requestSubmit();return;}
  const orderTypeBtn=e.target.closest('[data-order-type]');
  if(orderTypeBtn)return;
  const add=e.target.closest('[data-add-product]');
  if(add){
    const product=catalogProducts.find(item=>item.id===Number(add.dataset.addProduct));
    if(!product)return;
    const line=orderLines.find(item=>item.id===product.id);
    if(line)line.quantity=Math.min(product.stock,line.quantity+1);
    else orderLines.push({id:product.id,code:product.code||'',name:product.name,stock:product.stock,quantity:1,site:siteUnit(product),client:siteUnit(product),cost:productCost(product)});
    fillProductPicker();
    paintOrderLines();
    return;
  }
  const remove=e.target.closest('[data-line-remove]');
  if(remove){orderLines=orderLines.filter(item=>item.id!==Number(remove.dataset.lineRemove));paintOrderLines();return;}
  const fromForm=e.target.closest('[data-from-order]');
  if(fromForm&&!fromForm.dataset.updateOrder){
    let filled={};
    try{filled=JSON.parse(decodeURIComponent(fromForm.dataset.fromOrder));}catch{}
    await openOrderForm('chat',current,filled);
    return;
  }
  const updateOrder=e.target.closest('[data-update-order]');
  if(updateOrder){
    const orderId=updateOrder.dataset.updateOrder;
    let filled={};
    try{filled=JSON.parse(decodeURIComponent(updateOrder.dataset.fromOrder||''));}catch{}
    const phone=String(filled.phone||'').trim();
    const name=String(filled.name||'').trim();
    if(!orderId||!name||!phone){window.alert('Datele din formular sunt incomplete.');return;}
    if(phone.length<6){window.alert('Telefonul trebuie să aibă cel puțin 6 cifre.');return;}
    if(!window.confirm(`Actualizezi datele pe ${orderId}?\nTelefon nou: ${phone}`))return;
    updateOrder.disabled=true;
    try{
      const customer={
        type:filled.type==='juridica'?'juridica':'fizica',
        name,
        phone,
        email:String(filled.email||'').trim(),
        company:String(filled.company||'').trim(),
        idno:String(filled.idno||'').trim(),
        billingAddress:String(filled.billingAddress||'').trim(),
        bank:String(filled.bank||'').trim(),
        iban:String(filled.iban||'').trim(),
        bankCode:String(filled.bankCode||'').trim(),
        vatCode:String(filled.vatCode||'').trim()
      };
      await api('/api/admin/orders/'+encodeURIComponent(orderId),{
        method:'PUT',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({customerOnly:true,customer})
      });
      const list=await api('/api/admin/orders');
      const order=(list.orders||[]).find(o=>o.id===orderId);
      if(current&&order){
        await api('/api/admin/contact/chat/'+current+'/reply',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({body:payCardBody({
            id:order.id,
            payToken:order.payToken||null,
            total:order.total,
            items:(order.items||[]).map(item=>({name:item.name,code:item.code||'',quantity:item.quantity,unitBani:item.unitBani}))
          })})
        });
      }
      updateOrder.textContent='Actualizat';
      updateOrder.classList.add('is-done');
      if(current)await openThread(current);
      await load();
    }catch(err){
      updateOrder.disabled=false;
      window.alert(err.message);
    }
    return;
  }
  const create=e.target.closest('[data-create-order]');
  if(create){await openOrderForm(create.dataset.createOrder,Number(create.dataset.sourceId));return;}
  if(e.target.closest('[data-order-template]')){
    if(!current)return;
    await api('/api/admin/contact/chat/'+current+'/reply',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({body:orderFormBody()})});
    showTemplate=false;
    await openThread(current);
    await load();
    return;
  }
  const sendTemplate=e.target.closest('[data-send-template]');
  if(sendTemplate)return;
  if(e.target.closest('[data-confirm-cancel]')){confirm=null;paintCalls(calls);paintThreads(threads);if(current)openThread(current);return;}
  const yes=e.target.closest('[data-confirm]');
  if(yes&&confirm&&(confirm.kind==='delete-thread'||confirm.kind==='delete-call')){await removeContact(confirm.kind,Number(yes.dataset.id));return;}
  if(yes&&confirm){await applyStatus(yes.dataset.confirm,Number(yes.dataset.id));return;}
  const call=e.target.closest('[data-call]');
  if(call){
    const id=Number(call.dataset.call);
    const status=call.dataset.status;
    const row=calls.find(item=>item.id===id);
    if(!row||row.status===status)return;
    confirm={kind:'call',id,status};
    paintCalls(calls);
    return;
  }
  const setThread=e.target.closest('[data-thread][data-status]');
  if(setThread){
    const id=Number(setThread.dataset.thread);
    const status=setThread.dataset.status;
    const row=threads.find(item=>item.id===id);
    if(row&&(row.status||'deschis')===status)return;
    confirm={kind:'thread',id,status};
    openThread(id);
    return;
  }
  const thread=e.target.closest('[data-thread]');
  if(thread)openThread(Number(thread.dataset.thread)).catch(err=>{$('#chat-log').hidden=false;$('#chat-log').textContent=err.message;});
  const delThread=e.target.closest('[data-delete-thread]');
  if(delThread){
    confirm={kind:'delete-thread',id:Number(delThread.dataset.deleteThread)};
    paintThreads(threads);
    if(current===confirm.id)openThread(current);
    return;
  }
  const delCall=e.target.closest('[data-delete-call]');
  if(delCall){
    confirm={kind:'delete-call',id:Number(delCall.dataset.deleteCall)};
    paintCalls(calls);
  }
});
async function removeContact(kind,id){
  const path=kind==='delete-call'?'/api/admin/contact/calls/'+id:'/api/admin/contact/chat/'+id;
  await api(path,{method:'DELETE'});
  confirm=null;
  if(kind==='delete-thread'&&current===id){
    current=null;
    opened=null;
    const box=$('#chat-log');
    if(box){box.hidden=true;box.innerHTML='';}
  }
  if(orderSource&&((kind==='delete-thread'&&orderSource.kind==='chat')||(kind==='delete-call'&&orderSource.kind==='call'))&&orderSource.id===id){
    hideOrderAsk();
    const form=$('#chat-order');
    if(form)form.hidden=true;
    orderSource=null;
  }
  await load();
}
window.addEventListener('admin-session',()=>{paintCalls(calls);paintThreads(threads);if(current)openThread(current);});
window.AdminChat={load(){load().catch(err=>{const box=$('#chat-calls');if(box)box.textContent=err.message;});}};
let liveBusy=false;
function chatVisible(){const panel=$('#chat-panel');return !!(panel&&!panel.hidden&&!document.hidden);}
function operatorBusy(){
  const el=document.activeElement;
  return !!(confirm||el&&el.closest&&el.closest('#chat-order,#chat-settings,.chat-confirm,#chat-product-picker'));
}
async function refreshOpenThread(){
  if(!current)return;
  const fresh=await api('/api/admin/contact/chat/'+current);
  const stream=$('#chat-log .chat-log-stream');
  const shown=stream?stream.querySelectorAll('.chat-msg,.chat-sheet,.chat-note,.chat-pay-card').length:-1;
  const sameStatus=(fresh.thread.status||'deschis')===(opened&&opened.status||'deschis');
  const sameOrder=(fresh.thread.order_id||'')===(opened&&opened.order_id||'');
  if(stream&&fresh.messages.length===shown&&sameStatus&&sameOrder)return;
  const reply=$('#chat-reply textarea');
  const draft=reply?reply.value:'';
  const focused=document.activeElement===reply;
  await openThread(current,{keepScroll:true});
  const again=$('#chat-reply textarea');
  if(again){again.value=draft;if(focused)again.focus();}
}
async function liveTick(){
  if(!chatVisible()||liveBusy||operatorBusy())return;
  liveBusy=true;
  try{
    const data=await api('/api/admin/contact');
    const nextCalls=data.calls||[],nextThreads=data.threads||[];
    const same=JSON.stringify(calls.map(c=>[c.id,c.status,c.order_id,c.close_note]))===JSON.stringify(nextCalls.map(c=>[c.id,c.status,c.order_id,c.close_note]))&&JSON.stringify(threads.map(t=>[t.id,t.status,t.updated,t.last_sender,t.order_id]))===JSON.stringify(nextThreads.map(t=>[t.id,t.status,t.updated,t.last_sender,t.order_id]));
    if(!same){calls=nextCalls;threads=nextThreads;paintCalls(calls);paintThreads(threads);}
    if(current)await refreshOpenThread();
  }catch{}
  finally{liveBusy=false;}
}
setInterval(liveTick,2000);
})();
