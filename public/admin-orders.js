/**
 * admin-orders.js — UI panou Comenzi: listă, status, redactare, cumulare, serii, talon, PDF, email, SMTP.
 * Depinde de window.AdminSession (rol admin pentru Șterge pe comenzi active, dezactivat până la anulare).
 * Vezi DOCUMENTATIE.md §6–7.
 */
(()=>{
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>new Intl.NumberFormat('ro-MD').format(n);
const STATUS={nou:'Nou',asteapta_plata:'Așteaptă plata',procesare:'Procesare',finalizat:'Finalizat',anulat:'Anulat'};
const PAY={la_primire:'Cash la primire',mia:'MIA',efactura:'Efactura',pending:'Alege plata'};
function payBadge(o){
  if(o.customer?.type==='juridica')return{cls:'is-invoice',text:PAY.efactura};
  if(o.status==='anulat'&&(o.payment==='pending'||!o.payment))return{cls:'is-void',text:'Neconfirmată'};
  if(o.payment==='pending')return{cls:'is-wait',text:PAY.pending};
  if(o.payment==='mia')return{cls:'is-mia',text:PAY.mia};
  if(o.payment==='efactura')return{cls:'is-invoice',text:PAY.efactura};
  return{cls:'is-cod',text:PAY.la_primire};
}
let orders=[],busyId=null,selectedMerge=new Set(),serialsOrderId=null,serialsMode='edit',serialsBaseline='';
let activeOrderId=null;

function askConfirm({title,message,confirmLabel='Confirmă',cancelLabel='Renunță',tone='warn',kicker='Comandă'}){
  const dialog=$('#confirm-dialog');
  if(!dialog)return Promise.resolve(window.confirm([title,message].filter(Boolean).join('\n')));
  $('#confirm-dialog-kicker').textContent=kicker;
  $('#confirm-dialog-title').textContent=title;
  $('#confirm-dialog-message').textContent=message||'';
  $('#confirm-dialog-message').hidden=!message;
  const okBtn=$('#confirm-dialog-ok');
  const cancelBtn=$('#confirm-dialog-cancel');
  okBtn.textContent=confirmLabel;
  cancelBtn.textContent=cancelLabel;
  dialog.dataset.tone=tone;
  return new Promise(resolve=>{
    let settled=false;
    const finish=ok=>{
      if(settled)return;
      settled=true;
      dialog.removeEventListener('cancel',onCancelEvent);
      dialog.removeEventListener('close',onClose);
      okBtn.removeEventListener('click',onOk);
      cancelBtn.removeEventListener('click',onCancelClick);
      if(dialog.open)dialog.close();
      resolve(ok);
    };
    const onOk=e=>{e.preventDefault();finish(true);};
    const onCancelClick=e=>{e.preventDefault();finish(false);};
    const onCancelEvent=e=>{e.preventDefault();finish(false);};
    const onClose=()=>finish(false);
    okBtn.addEventListener('click',onOk);
    cancelBtn.addEventListener('click',onCancelClick);
    dialog.addEventListener('cancel',onCancelEvent);
    dialog.addEventListener('close',onClose);
    dialog.showModal();
    okBtn.focus();
  });
}

function partyName(order){
  const c=order?.customer||{};
  if(c.type==='juridica'){
    const company=String(c.company||'').trim();
    if(company)return company;
  }
  return String(c.name||'').trim();
}

function matches(o){
  const q=($('#orders-search')?.value||'').trim().toLocaleLowerCase('ro');
  const status=$('#orders-status-filter')?.value||'';
  if(status&&o.status!==status)return false;
  const from=$('#orders-date-from')?.value||'';
  const to=$('#orders-date-to')?.value||'';
  if(from||to){
    if(from&&to&&from>to)return false;
    const date=new Date(o.created);
    if(!Number.isFinite(date.getTime()))return false;
    // Use the same local calendar as the dates displayed in the order list.
    const day=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
    if((from&&day<from)||(to&&day>to))return false;
  }
  if(!q)return true;
  const hay=[o.id,partyName(o),o.customer?.name||'',o.customer?.company||'',o.customer?.phone||'',o.customer?.email||''].join(' ').toLocaleLowerCase('ro');
  return hay.includes(q);
}

function toggles(o){
  const locked=busyId===o.id;
  if(o.status==='anulat'){
    return `<span class="order-cancelled-badge">Anulat</span>`;
  }
  if(o.status==='asteapta_plata'){
    return `<span class="order-wait-badge" title="Clientul alege plata pe link">Așteaptă plata</span>`;
  }
  return `<div class="order-toggles" role="group" aria-label="Status comandă ${esc(o.id)}">${['nou','procesare','finalizat'].map(s=>`
    <button type="button" class="order-toggle${o.status===s?' is-active':''}${o.status===s&&s==='finalizat'?' is-done':''}${o.status===s&&s==='procesare'?' is-busy':''}" data-order="${esc(o.id)}" data-expected="${esc(o.status)}" data-status="${s}" title="${s==='procesare'?'În procesare':STATUS[s]}" ${locked?'disabled':''}>${STATUS[s]}</button>`).join('')}</div>`;
}

function fact(label,value,wide=false){
  const raw=String(value??'').trim();
  const empty=!raw||raw==='—';
  return `<div class="order-fact${wide?' order-fact-wide':''}">
    <dt>${esc(label)}</dt>
    <dd>
      <span class="order-fact-value">${esc(empty?'—':raw)}</span>
      ${empty?'':`<button type="button" class="order-copy" data-copy="${esc(raw)}" title="Copiază ${esc(label)}" aria-label="Copiază ${esc(label)}"><svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><rect x="5.5" y="5.5" width="8" height="8" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M3.5 10.5v-7A1.5 1.5 0 0 1 5 2h7" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg></button>`}
    </dd>
  </div>`;
}

function warrantyLuni(item){
  if(Number.isSafeInteger(item.warrantyMonths)&&item.warrantyMonths>0)return item.warrantyMonths;
  const catalog=window.AdminCatalog?.product?.(item.id);
  if(catalog&&Number.isSafeInteger(catalog.warrantyMonths)&&catalog.warrantyMonths>0)return catalog.warrantyMonths;
  return '*';
}

function isAccentItem(item){
  if(item?.stockSource==='accent')return true;
  return window.AdminCatalog?.product?.(item?.id)?.stockSource==='accent';
}

function orderHasAccent(order){
  return (order.items||[]).some(isAccentItem);
}

function accentBadge(title){
  return `<span class="order-accent" title="${esc(title)}">Accent</span>`;
}

const MONTHS_RO=['Ianuarie','Februarie','Martie','Aprilie','Mai','Iunie','Iulie','August','Septembrie','Octombrie','Noiembrie','Decembrie'];

function safeFilePart(value,fallback='Comanda'){
  const cleaned=String(value??'').replace(/[\u0000-\u001f<>:"/\\|?*]+/g,' ').replace(/\s+/g,' ').trim().replace(/[. ]+$/g,'');
  return cleaned||fallback;
}

/** Ex: DMS.000001 - DemoTrade - Iunie 03 2026 - Vanea.xls */
function orderExportName(order,ext='xls'){
  const created=new Date(order.created||Date.now());
  const date=`${MONTHS_RO[created.getMonth()]} ${String(created.getDate()).padStart(2,'0')} ${created.getFullYear()}`;
  const party=partyName(order)||'Comanda';
  return `${safeFilePart(order.id,'DMS')} - DemoTrade - ${date} - ${safeFilePart(party)}.${ext}`;
}

function fileNameFromDisposition(header){
  if(!header)return '';
  const star=header.match(/filename\*\s*=\s*UTF-8''([^;]+)/i);
  if(star){try{return decodeURIComponent(star[1].trim().replace(/^"|"$/g,''));}catch{}}
  const plain=header.match(/filename\s*=\s*"((?:\\.|[^"])*)"|filename\s*=\s*([^;]+)/i);
  return (plain?.[1]||plain?.[2]||'').trim().replace(/^"|"$/g,'');
}

async function downloadBlob(url,suggested,types){
  let handle=null;
  if(typeof window.showSaveFilePicker==='function'){
    try{
      handle=await window.showSaveFilePicker({suggestedName:suggested,types:types||[{description:'Fișier',accept:{'*/*':[]}}]});
    }catch(err){
      if(err?.name==='AbortError')return;
      throw err;
    }
  }
  const res=await fetch(url,{credentials:'same-origin'});
  if(!res.ok){
    let msg='Descărcarea a eșuat.';
    try{const j=await res.json();if(j.error)msg=j.error;}catch{}
    throw Error(msg);
  }
  const blob=await res.blob();
  const fileName=fileNameFromDisposition(res.headers.get('Content-Disposition'))||suggested;
  if(handle){
    const writable=await handle.createWritable();
    await writable.write(blob);
    await writable.close();
    return;
  }
  const objectUrl=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=objectUrl;a.download=fileName;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(objectUrl),2000);
}
async function downloadTalon(order){
  await downloadBlob(
    `/api/admin/orders/${encodeURIComponent(order.id)}/talon?format=pdf`,
    orderExportName(order,'pdf'),
    [{description:'PDF',accept:{'application/pdf':['.pdf']}}]
  );
}
async function downloadConfirmPdf(order){
  await downloadBlob(
    `/api/admin/orders/${encodeURIComponent(order.id)}/confirmare?format=pdf`,
    orderExportName(order,'pdf'),
    [{description:'PDF',accept:{'application/pdf':['.pdf']}}]
  );
}
function clientKey(o){
  return `${String(o?.customer?.phone||'').trim()}|${o?.customer?.type==='juridica'?'juridica':'fizica'}`;
}
function canMerge(o){
  return (o.status==='nou'||o.status==='procesare')&&!o.bundle&&!o.cartLines?.some(l=>(l.kind==='bundle'||l.kind==='pc'))&&String(o.customer?.phone||'').trim();
}
function isOrdersAdmin(){return window.AdminSession?.role==='admin';}
function deleteButtonHtml(o){
  const cancelled=o.status==='anulat';
  if(!cancelled&&!isOrdersAdmin())return '';
  const disabled=busyId===o.id||!cancelled;
  const title=cancelled?'Șterge definitiv comanda':'Anulează comanda ca să o poți șterge';
  return `<button type="button" class="button button-delete-order" data-delete="${esc(o.id)}" ${disabled?'disabled':''} title="${esc(title)}">Șterge</button>`;
}
function serialCount(item){
  return (Array.isArray(item.serials)?item.serials:[]).filter(Boolean).length;
}
function syncMergeButton(){
  const btn=$('#orders-merge');
  const hint=$('#orders-merge-hint');
  const hintText=$('#orders-merge-hint-text');
  const n=selectedMerge.size;
  if(btn){
    btn.disabled=n<2;
    btn.hidden=n<1;
    btn.textContent=n>1?`Cumulă (${n})`:'Cumulă selectate';
  }
  if(hint){
    hint.hidden=n<1;
    if(hintText){
      hintText.textContent=n===1
        ?'1 comandă selectată — bifează încă una a aceluiași client pentru a cumula.'
        :`${n} comenzi selectate. Apasă Cumulă și alege comanda țintă.`;
    }
  }
}
let ordersNoticeTimer;
function setOrdersNotice(message,kind='ok'){
  const status=$('#orders-status');
  const error=$('#orders-error');
  clearTimeout(ordersNoticeTimer);
  if(status){status.hidden=true;status.textContent='';}
  if(error){error.hidden=true;error.textContent='';}
  const popup=$('#orders-notification');
  if(!popup)return;
  popup.hidden=!message;
  if(!message)return;
  popup.dataset.kind=kind;
  const target=kind==='error'?error:status;
  if(target){target.hidden=false;target.textContent=message;}
  ordersNoticeTimer=setTimeout(()=>setOrdersNotice(''),kind==='error'?9000:4500);
}
$('#orders-notification-close')?.addEventListener('click',()=>setOrdersNotice(''));

function orderWhen(o){
  const d=new Date(o.created);
  if(!Number.isFinite(d.getTime()))return '—';
  return d.toLocaleString('ro-MD',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
}
function itemCount(o){
  return (o.cartLines||o.items||[]).reduce((s,p)=>s+(Number(p.quantity)||0),0);
}
function statusBadge(o){return `<span class="order-status-badge is-${esc(o.status)}">${esc(STATUS[o.status]||o.status)}</span>`;}
function orderDetail(o){
 const locked=busyId!==null||['anulat','asteapta_plata'].includes(o.status);
 return `<header class="order-inspector-head"><div><span class="order-inspector-kicker">Detalii comandă</span><h2>Comanda ${esc(o.id)}</h2></div>${statusBadge(o)}</header>
 <div class="order-status-editor"><label>Status<select id="order-detail-status" data-status-order="${esc(o.id)}" ${locked?'disabled':''}>${['nou','procesare','finalizat'].includes(o.status)?['nou','procesare','finalizat'].map(status=>`<option value="${status}" ${status===o.status?'selected':''}>${STATUS[status]}</option>`).join(''):`<option>${esc(STATUS[o.status]||o.status)}</option>`}</select></label>
 <button type="button" class="button order-status-save" data-order="${esc(o.id)}" data-expected="${esc(o.status)}" data-status="${esc(o.status)}" disabled>Salvează statusul</button></div>
    <div class="order-body">
      <h3>Client și contact</h3><dl class="order-facts">
        ${o.customer?.type==='juridica'?fact('Denumirea companiei',o.customer?.company):fact('Nume și prenume',o.customer?.name)}
        ${o.customer?.type==='juridica'&&o.customer?.name?fact('Persoană de contact',o.customer.name):''}
        ${fact('Nr. de telefon',o.customer?.phone)}
        ${fact('Poștă',o.customer?.email)}
        ${fact('Plasată',new Date(o.created).toLocaleString('ro-MD'))}
        ${o.origin?.kind==='chat'?'<div class="order-fact"><dt>Sursă</dt><dd><span class="order-fact-value">Chat</span></dd></div>':''}
        ${o.origin?.kind==='call'?'<div class="order-fact"><dt>Sursă</dt><dd><span class="order-fact-value">Apel</span></dd></div>':''}
        ${fact('Livrare',o.delivery==='curier'?(o.address||'Curier'):'Ridicare de la oficiu')}
        ${o.bundle?fact('Pachet',o.bundle.name):''}
        ${o.customer?.type==='juridica'?`
        ${fact('Cod fiscal',o.customer.idno)}
        ${fact('Bancă',o.customer.bank)}
        ${fact('Cont bancar IBAN',o.customer.iban)}
        ${fact('Codul băncii',o.customer.bankCode)}
        ${fact('Cod TVA',o.customer.vatCode)}
        ${fact('Adresă',o.customer.billingAddress,true)}`:''}
      </dl>
      ${o.cartLines?.some(l=>(l.kind==='bundle'||l.kind==='pc'))?'<h3>Pozițiile comenzii</h3><ul class="order-products">'+o.cartLines.map(l=>'<li><span>'+l.quantity+' × '+esc(l.name)+((l.kind==='bundle'||l.kind==='pc')?(l.kind==='pc'?' · PC asamblat':' · Pachet'):'')+'</span><strong>'+money((l.lineTotalBani??l.unitBani*l.quantity)/100)+' MDL</strong></li>').join('')+'</ul><h3>Componente pentru pregătire și garanție</h3>':''}
      <h3>Produse și garanție</h3><ul class="order-products">${(o.items||[]).map(p=>{
        const count=Number(p.quantity)||0;
        const price=p.gift?'Cadou':(p.bundleId?money((p.lineTotalBani||0)/100):money((p.unitBani||0)/100))+' MDL';
        const luni=warrantyLuni(p);
        const sn=serialCount(p);
        const snDone=count>0&&sn>=count;
        const snPartial=sn>0&&sn<count;
        const meta=[p.code,luni==='*'?'Garanție *':`Garanție ${luni} luni`].filter(Boolean).join(' · ');
        const snBadge=p.gift||!count?'':`<button type="button" class="order-sn-badge${snDone?' is-done':snPartial?' is-partial':''}" data-serials="${esc(o.id)}" data-serials-next="edit" title="Numere de serie">${snDone?'SN complete':sn?`SN ${sn}/${count}`:'Adaugă SN'}</button>`;
        return `<li>
          <span class="order-product-qty" title="Cantitate de pregătit"><b>${count}</b><small>${p.gift?'cadou':'buc'}</small></span>
          <div class="order-product-main">
            <span class="order-product-name">${esc(p.name)}${isAccentItem(p)?accentBadge('Stoc partener Accent'):''}</span>
            <span class="order-product-meta">${esc(meta)}${snBadge}</span>
          </div>
          <span class="order-product-price">${esc(price)}</span>
        </li>`;
      }).join('')||'<li class="muted">Niciun produs.</li>'}</ul>
      <div class="order-payment-summary"><span>Plată</span><strong>${esc(payBadge(o).text)}</strong><span>Total comandă</span><strong>${money(o.total)} MDL</strong></div><h3>Documente și acțiuni</h3><div class="order-actions">
        ${o.status==='anulat'
          ?`<details class="order-more"><summary aria-label="Mai multe acțiuni">•••</summary><div class="order-more-menu">${deleteButtonHtml(o)}</div></details>`
          :`<div class="order-actions-docs" role="group" aria-label="Documente">
          <button type="button" class="button button-talon" data-serials="${esc(o.id)}" data-serials-next="talon" title="Completează seriile, apoi generează talonul">Talon</button>
          <button type="button" class="button button-doc" data-confirm-pdf="${esc(o.id)}">Confirmare</button>
          <button type="button" class="button button-doc" data-send-mail="${esc(o.id)}">Email</button>
        </div>
        <div class="order-actions-manage">
          <button type="button" class="button button-edit-order" data-order-edit="${esc(o.id)}" ${o.status==='nou'||o.status==='procesare'||o.status==='asteapta_plata'?'':'disabled'}>Redactează</button>
          ${o.payToken&&o.status==='asteapta_plata'?`<a class="button button-edit-order" href="/pay.html?t=${encodeURIComponent(o.payToken)}" target="_blank" rel="noopener">Link plată</a>`:''}
        </div>
        <details class="order-more"><summary aria-label="Mai multe acțiuni">•••</summary><div class="order-more-menu">
          <button type="button" class="button button-cancel-order" data-cancel="${esc(o.id)}" data-expected="${esc(o.status)}" ${busyId===o.id||o.status==='asteapta_plata'?'disabled':''} title="${o.status==='asteapta_plata'?'Se anulează la ștergerea chatului sau când creezi o comandă nouă din conversație':''}">Anulează</button>
          ${deleteButtonHtml(o)}
        </div></details>`}
      </div>
    </div>
 `;
}
function render(){
 const list=orders.filter(matches),box=$('#orders-list'),inspector=$('#order-inspector');
 if(!box||!inspector)return;
 if(!list.some(o=>o.id===activeOrderId))activeOrderId=list[0]?.id||null;
 selectedMerge=new Set([...selectedMerge].filter(id=>{const o=orders.find(x=>x.id===id);return o&&canMerge(o);}));
 syncMergeButton();
 const selected=list.find(o=>o.id===activeOrderId);
 inspector.innerHTML=selected?orderDetail(selected):'<div class="order-inspector-empty"><h2>Nicio comandă selectată</h2><p>Alege o comandă din listă pentru a vedea detaliile.</p></div>';
 if(!list.length){box.innerHTML=`<p class="orders-empty">${orders.length?'Nicio comandă pentru filtrul curent.':'Nu există comenzi.'}</p>`;return;}
 box.innerHTML='<div class="orders-head" aria-hidden="true"><span></span><span>Comandă / client</span><span>Data</span><span>Buc</span><span>Total</span><span>Plată</span><span>Status</span></div>'+list.map(o=>`
 <div class="order-card order-list-row${o.id===activeOrderId?' is-current':''}" data-order-id="${esc(o.id)}">
 <span class="order-select">${canMerge(o)?`<label class="order-merge-pick" title="Selectează pentru cumulare"><input type="checkbox" data-merge-pick="${esc(o.id)}" ${selectedMerge.has(o.id)?'checked':''}><span class="sr-only">Selectează ${esc(o.id)}</span></label>`:''}</span>
 <button type="button" class="order-open" data-open-order="${esc(o.id)}" aria-pressed="${o.id===activeOrderId}" aria-controls="order-inspector"><strong>${esc(o.id)}</strong><span>${esc(partyName(o)||'—')}</span><small>${o.customer?.type==='juridica'?'<span class="order-srl">SRL</span>':''}${orderHasAccent(o)?accentBadge('Stoc partener Accent'):''}</small></button>
 <span class="order-when">${esc(orderWhen(o))}</span><span class="order-count">${itemCount(o)}</span>
 <span class="order-total">${money(o.total)} <small>MDL</small></span><span class="order-pay ${payBadge(o).cls}">${esc(payBadge(o).text)}</span>${statusBadge(o)}
 </div>`).join('');
}

let ordersLoadVersion=0;
async function load({notify=false}={}){
  const version=++ordersLoadVersion;
  const button=$('#refresh-orders');
  if(button){button.disabled=true;button.textContent='Se actualizează…';button.setAttribute('aria-busy','true');}
  try{
    const response=await fetch('/api/admin/orders',{cache:'no-store'});
    if(version!==ordersLoadVersion)return;
    if(response.status===401){location.replace('/login.html');return;}
    if(!response.ok)throw Error('Comenzile nu pot fi încărcate.');
    const data=await response.json();
    if(version!==ordersLoadVersion)return;
    orders=data.orders||[];
    editorProducts=null;
    setOrdersNotice(notify?'Datele comenzilor au fost actualizate.':'');
    render();
  }catch(e){if(version===ordersLoadVersion)setOrdersNotice(e.message,'error');}
  finally{if(version===ordersLoadVersion&&button){button.disabled=false;button.textContent='Actualizează ↻';button.removeAttribute('aria-busy');}}
}

$('#refresh-orders')?.addEventListener('click',()=>load({notify:true}));
$('#orders-search')?.addEventListener('input',render);
$('#orders-status-filter')?.addEventListener('change',render);
function updateDateFilters(){
  const from=$('#orders-date-from'),to=$('#orders-date-to');
  const invalid=!!(from?.value&&to?.value&&from.value>to.value);
  $('#orders-date-error').hidden=!invalid;
  from?.setAttribute('aria-invalid',String(invalid));
  to?.setAttribute('aria-invalid',String(invalid));
  $('#orders-date-reset').hidden=!(from?.value||to?.value);
  render();
}
$('#orders-date-from')?.addEventListener('change',updateDateFilters);
$('#orders-date-to')?.addEventListener('change',updateDateFilters);
$('#orders-date-reset')?.addEventListener('click',()=>{
  $('#orders-date-from').value='';$('#orders-date-to').value='';
  updateDateFilters();$('#orders-date-from').focus();
});
window.addEventListener('admin-session',()=>render());

$('#orders-workspace')?.addEventListener('change',e=>{
  const status=e.target.closest('[data-status-order]');
  if(status){
    const order=orders.find(o=>o.id===status.dataset.statusOrder),save=$('.order-status-save');
    if(order&&save){save.dataset.status=status.value;save.disabled=!!busyId||status.value===order.status;}
    return;
  }
  const mergePick=e.target.closest('[data-merge-pick]');
  if(!mergePick)return;
  const id=mergePick.dataset.mergePick;
  const order=orders.find(o=>o.id===id);
  if(!order||!canMerge(order)){mergePick.checked=false;return;}
  if(mergePick.checked){
    const key=clientKey(order);
    const conflict=[...selectedMerge].some(sid=>{
      const other=orders.find(o=>o.id===sid);
      return other&&clientKey(other)!==key;
    });
    if(conflict){
      mergePick.checked=false;
      setOrdersNotice('Poți cumula doar comenzi ale aceluiași client (telefon + tip).','error');
      return;
    }
    selectedMerge.add(id);
  }else selectedMerge.delete(id);
  setOrdersNotice('');
  syncMergeButton();
});
$('#orders-workspace')?.addEventListener('click',async e=>{
  const open=e.target.closest('[data-open-order]');
  if(open){activeOrderId=open.dataset.openOrder;render();$('[data-open-order="'+CSS.escape(activeOrderId)+'"]')?.focus({preventScroll:true});return;}
  const row=e.target.closest('.order-list-row');
  if(row&&!e.target.closest('input,label,button,a')){activeOrderId=row.dataset.orderId;render();return;}
  const mergePick=e.target.closest('.order-merge-pick, [data-merge-pick]');
  if(mergePick){
    e.stopPropagation();
    return;
  }
  const copyBtn=e.target.closest('[data-copy]');
  if(copyBtn){
    e.preventDefault();
    e.stopPropagation();
    const text=copyBtn.getAttribute('data-copy')||'';
    try{
      await navigator.clipboard.writeText(text);
      copyBtn.classList.add('is-copied');
      copyBtn.title='Copiat';
      setTimeout(()=>{copyBtn.classList.remove('is-copied');copyBtn.title=copyBtn.getAttribute('aria-label')||'Copiază';},1200);
    }catch{
      setOrdersNotice('Nu s-a putut copia textul.','error');
    }
    return;
  }
  const editBtn=e.target.closest('[data-order-edit]');
  if(editBtn){
    e.preventDefault();
    e.stopPropagation();
    if(editBtn.disabled)return;
    openEditor(orders.find(o=>o.id===editBtn.dataset.orderEdit));
    return;
  }
  const serialsBtn=e.target.closest('[data-serials]');
  if(serialsBtn){
    e.preventDefault();
    e.stopPropagation();
    const order=orders.find(o=>o.id===serialsBtn.dataset.serials);
    if(!order){setOrdersNotice('Comanda nu a fost găsită.','error');return;}
    openSerialsDialog(order,serialsBtn.dataset.serialsNext==='talon'?'talon':'edit');
    return;
  }
  const confirmBtn=e.target.closest('[data-confirm-pdf]');
  if(confirmBtn){
    e.preventDefault();
    e.stopPropagation();
    const order=orders.find(o=>o.id===confirmBtn.dataset.confirmPdf);
    if(!order){setOrdersNotice('Comanda nu a fost găsită.','error');return;}
    try{
      confirmBtn.disabled=true;
      await downloadConfirmPdf(order);
      setOrdersNotice('Confirmarea PDF a fost descărcată.');
    }catch(error){
      setOrdersNotice(error.message,'error');
    }finally{
      confirmBtn.disabled=false;
    }
    return;
  }
  const mailBtn=e.target.closest('[data-send-mail]');
  if(mailBtn){
    e.preventDefault();
    e.stopPropagation();
    const order=orders.find(o=>o.id===mailBtn.dataset.sendMail);
    if(!order){setOrdersNotice('Comanda nu a fost găsită.','error');return;}
    openMailDialog(order);
    return;
  }
  const cancelBtn=e.target.closest('[data-cancel]');
  if(cancelBtn){
    e.preventDefault();
    e.stopPropagation();
    if(cancelBtn.disabled||busyId)return;
    const id=cancelBtn.dataset.cancel;
    const order=orders.find(o=>o.id===id);
    if(!order){setOrdersNotice('Comanda nu a fost găsită.','error');return;}
    const nextStatus=order.status==='anulat'?'nou':'anulat';
    if(order.status==='anulat'){setOrdersNotice('Comanda anulată nu poate fi reactivată. O poți doar șterge.','error');return;}
    const ok=await askConfirm({title:`Anulezi comanda ${order.id}?`,message:'Comanda trece în Anulat. După asta o poți doar șterge.',confirmLabel:'Anulează',tone:'warn'});
    if(!ok)return;
    busyId=id;
    render();
    setOrdersNotice('');
    try{
      const response=await fetch('/api/admin/orders/'+encodeURIComponent(id),{
        method:'PATCH',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({status:nextStatus,expectedStatus:order.status})
      });
      const result=await response.json();
      if(!response.ok)throw Error(result.error);
      const idx=orders.findIndex(o=>o.id===result.id);
      if(idx>=0)orders[idx]={...orders[idx],...result,status:result.status,payment:result.payment||orders[idx].payment};
      else await load();
      window.refreshInventory?.();
    }catch(error){
      setOrdersNotice(error.message,'error');
    }finally{
      busyId=null;
      render();
    }
    return;
  }
  const deleteBtn=e.target.closest('[data-delete]');
  if(deleteBtn){
    e.preventDefault();
    e.stopPropagation();
    if(deleteBtn.disabled||busyId)return;
    const id=deleteBtn.dataset.delete;
    const order=orders.find(o=>o.id===id);
    if(!order){setOrdersNotice('Comanda nu a fost găsită.','error');return;}
    if(order.status!=='anulat'){setOrdersNotice('Anulează comanda înainte de a o șterge.','error');return;}
    if(!await askConfirm({title:`Ștergi comanda ${order.id}?`,message:'Comanda se șterge definitiv. Acțiunea nu poate fi anulată.',confirmLabel:'Șterge',tone:'danger'}))return;
    busyId=id;
    render();
    setOrdersNotice('');
    try{
      const response=await fetch('/api/admin/orders/'+encodeURIComponent(id),{method:'DELETE'});
      const result=await response.json();
      if(!response.ok)throw Error(result.error||'Comanda nu a putut fi ștearsă.');
      orders=orders.filter(o=>o.id!==id);
      window.refreshInventory?.();
    }catch(error){
      setOrdersNotice(error.message,'error');
    }finally{
      busyId=null;
      render();
    }
    return;
  }
  const b=e.target.closest('[data-order][data-status]');
  if(!b)return;
  e.preventDefault();
  e.stopPropagation();
  if(busyId||b.classList.contains('is-active'))return;
  const id=b.dataset.order;
  const order=orders.find(o=>o.id===id);
  const from=b.dataset.expected||order?.status||'';
  const to=b.dataset.status;
  if(!await askConfirm({
    title:`Schimbi statutul comenzii ${id}?`,
    message:`Din ${STATUS[from]||from} în ${STATUS[to]||to}.`,
    confirmLabel:'Da',
    cancelLabel:'Nu',
    tone:to==='finalizat'?'restore':'warn'
  }))return;
  busyId=id;
  render();
  setOrdersNotice('');
  try{
    const response=await fetch('/api/admin/orders/'+encodeURIComponent(id),{
      method:'PATCH',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({status:to,expectedStatus:from})
    });
    const result=await response.json();
    if(!response.ok)throw Error(result.error);
    const idx=orders.findIndex(o=>o.id===result.id);
    if(idx>=0)orders[idx]={...orders[idx],...result,status:result.status,payment:result.payment||orders[idx].payment};
    else await load();
    window.refreshInventory?.();
  }catch(error){
    setOrdersNotice(error.message,'error');
  }finally{
    busyId=null;
    render();
  }
});

window.AdminOrders={load,render};

function closeSerialsDialog(){
  const dialog=$('#order-serials-dialog');
  if(dialog){
    dialog.classList.remove('is-open');
    dialog.querySelectorAll('.sn-sheet').forEach(sheet=>sheet.classList.remove('is-in'));
    if(dialog.open)dialog.close();
  }
  serialsOrderId=null;
  serialsMode='edit';
  serialsBaseline='';
}
function serialsSnapshot(){
  return JSON.stringify(collectSerialsPayload().map(item=>({id:item.id,serials:item.serials})));
}
function serialsCompleteInDialog(){
  const lines=[...document.querySelectorAll('#order-serials-body [data-sn-line]')];
  if(!lines.length)return false;
  return lines.every(line=>{
    const qty=Number(line.dataset.snQty)||0;
    if(qty<1)return true;
    const filled=[...line.querySelectorAll('.sn-sheet-input')].filter(input=>input.value.trim()).length;
    return filled>=qty;
  });
}
function syncSerialsActions(){
  const saveBtn=$('#order-serials-save');
  const talonBtn=$('#order-serials-talon');
  const dirty=serialsBaseline!==''&&serialsSnapshot()!==serialsBaseline;
  const complete=serialsCompleteInDialog();
  if(saveBtn){
    saveBtn.disabled=!dirty;
    saveBtn.title=dirty?'Salvează modificările':'Nicio modificare de salvat';
  }
  if(talonBtn){
    talonBtn.disabled=!complete;
    talonBtn.title=complete?'Salvează (dacă e nevoie) și descarcă talonul':'Completează toate numerele de serie înainte de talon';
  }
}
function paintSerialsBody(order){
  const body=$('#order-serials-body');
  if(!body)return;
  const items=(order.items||[]).filter(item=>!item.gift&&(Number(item.quantity)||0)>0);
  if(!items.length){body.innerHTML='<p class="muted">Niciun produs pe această comandă.</p>';serialsBaseline='[]';syncSerialsActions();return;}
  body.innerHTML=items.map(item=>{
    const qty=Number(item.quantity)||0;
    const serials=Array.isArray(item.serials)?item.serials.map(s=>String(s||'').trim()).filter(Boolean):[];
    while(serials.length<qty)serials.push('');
    const filled=serials.slice(0,qty).filter(Boolean).length;
    const rows=serials.slice(0,qty).map((sn,idx)=>`<tr class="sn-sheet-row" data-sn-slot="${idx}">
      <td class="sn-sheet-nr">${idx+1}</td>
      <td class="sn-sheet-cell">
        <input type="text" class="sn-sheet-input" data-sn-input="${item.id}" data-sn-idx="${idx}" value="${esc(sn)}" maxlength="80" placeholder="Scanează sau tastează SN" autocomplete="off" spellcheck="false">
      </td>
      <td class="sn-sheet-actions">
        <button type="button" class="sn-sheet-clear" data-sn-clear="${item.id}" data-sn-idx="${idx}" ${sn?'':'hidden'} title="Șterge SN" aria-label="Șterge">×</button>
      </td>
    </tr>`).join('');
    return `<section class="sn-sheet" data-sn-line="${item.id}" data-sn-qty="${qty}">
      <header class="sn-sheet-head">
        <div>
          <strong>${esc(item.name)}</strong>
          <span class="muted">${esc(item.code||'')} · ${qty} buc</span>
        </div>
        <span class="sn-sheet-progress${filled>=qty?' is-done':filled?' is-partial':''}" data-sn-count>${filled}/${qty} SN</span>
      </header>
      <table class="sn-sheet-table">
        <thead><tr><th class="sn-sheet-nr">#</th><th>Nr. serie</th><th class="sn-sheet-actions"></th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </section>`;
  }).join('');
  serialsBaseline=serialsSnapshot();
  syncSerialsActions();
}
function refreshSerialsCount(sheet){
  if(!sheet)return;
  const count=sheet.querySelector('[data-sn-count]');
  const qty=Number(sheet.dataset.snQty)||0;
  const filled=[...sheet.querySelectorAll('.sn-sheet-input')].filter(input=>input.value.trim()).length;
  if(count){
    count.textContent=`${filled}/${qty} SN`;
    count.classList.toggle('is-done',filled>=qty&&qty>0);
    count.classList.toggle('is-partial',filled>0&&filled<qty);
  }
  sheet.querySelectorAll('.sn-sheet-row').forEach(row=>{
    const input=row.querySelector('.sn-sheet-input');
    const clear=row.querySelector('[data-sn-clear]');
    if(clear)clear.hidden=!String(input?.value||'').trim();
  });
  syncSerialsActions();
}
function collectSerialsPayload(){
  const lines=[...document.querySelectorAll('#order-serials-body [data-sn-line]')];
  return lines.map(line=>{
    const id=Number(line.dataset.snLine);
    const qty=Number(line.dataset.snQty)||0;
    const serials=[...line.querySelectorAll('.sn-sheet-input')]
      .map(input=>input.value.trim())
      .filter(Boolean);
    return{id,serials:serials.slice(0,qty)};
  });
}
function openSerialsDialog(order,mode='edit'){
  const dialog=$('#order-serials-dialog');
  if(!dialog||!order)return;
  serialsOrderId=order.id;
  serialsMode=mode;
  $('#order-serials-title').textContent=`Serii — ${order.id}`;
  const kicker=dialog.querySelector('.sn-dialog-kicker');
  if(kicker)kicker.textContent=mode==='talon'?'Talon de garanție':'Numere de serie';
  const err=$('#order-serials-error');
  if(err){err.hidden=true;err.textContent='';}
  const talonBtn=$('#order-serials-talon');
  if(talonBtn)talonBtn.hidden=false;
  paintSerialsBody(order);
  dialog.classList.remove('is-open');
  if(!dialog.open)dialog.showModal();
  requestAnimationFrame(()=>{
    dialog.classList.add('is-open');
    dialog.querySelectorAll('.sn-sheet').forEach((sheet,i)=>{
      sheet.style.setProperty('--sn-delay',`${40+i*55}ms`);
      sheet.classList.add('is-in');
    });
  });
  const firstEmpty=[...dialog.querySelectorAll('.sn-sheet-input')].find(input=>!input.value.trim());
  (firstEmpty||dialog.querySelector('.sn-sheet-input'))?.focus();
}
async function saveSerials(){
  if(!serialsOrderId)return null;
  const payload={items:collectSerialsPayload()};
  const response=await fetch(`/api/admin/orders/${encodeURIComponent(serialsOrderId)}/serials`,{
    method:'PUT',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify(payload)
  });
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(result.error||'Seriile nu au putut fi salvate.');
  const idx=orders.findIndex(o=>o.id===result.id);
  if(idx>=0)orders[idx]={...orders[idx],...result};
  serialsBaseline=serialsSnapshot();
  syncSerialsActions();
  return result;
}
async function runSerialsSave(thenTalon){
  const err=$('#order-serials-error');
  const saveBtn=$('#order-serials-save');
  const talonBtn=$('#order-serials-talon');
  const dirty=serialsBaseline!==''&&serialsSnapshot()!==serialsBaseline;
  if(thenTalon&&!serialsCompleteInDialog()){
    if(err){err.hidden=false;err.textContent='Completează toate numerele de serie înainte de a descărca talonul.';}
    syncSerialsActions();
    return;
  }
  if(!thenTalon&&!dirty)return;
  if(saveBtn)saveBtn.disabled=true;
  if(talonBtn)talonBtn.disabled=true;
  try{
    let order=orders.find(o=>o.id===serialsOrderId)||null;
    if(dirty)order=await saveSerials();
    if(err){err.hidden=true;err.textContent='';}
    if(thenTalon){
      if(order)await downloadTalon(order);
    }else{
      const statusEl=document.createElement('p');
      statusEl.className='sn-save-flash';
      statusEl.textContent='Salvat';
      const actions=$('.sn-dialog-actions');
      actions?.querySelector('.sn-save-flash')?.remove();
      if(actions){
        actions.insertAdjacentElement('afterbegin',statusEl);
        setTimeout(()=>statusEl.remove(),1600);
      }
      render();
    }
  }catch(ex){
    if(err){err.hidden=false;err.textContent=ex.message;}
  }finally{
    syncSerialsActions();
  }
}
$('#order-serials-dialog')?.addEventListener('click',e=>{
  if(e.target.closest('[data-serials-close]')){closeSerialsDialog();return;}
  const clear=e.target.closest('[data-sn-clear]');
  if(clear){
    const row=clear.closest('.sn-sheet-row');
    const input=row?.querySelector('.sn-sheet-input');
    if(input){input.value='';input.focus();}
    refreshSerialsCount(clear.closest('[data-sn-line]'));
    row?.classList.add('is-flash');
    setTimeout(()=>row?.classList.remove('is-flash'),280);
  }
});
$('#order-serials-body')?.addEventListener('input',e=>{
  const input=e.target.closest('.sn-sheet-input');
  if(!input)return;
  refreshSerialsCount(input.closest('[data-sn-line]'));
});
$('#order-serials-body')?.addEventListener('keydown',e=>{
  const input=e.target.closest('.sn-sheet-input');
  if(!input)return;
  if(e.key!=='Enter')return;
  e.preventDefault();
  const value=input.value.trim();
  if(value){
    input.value=value;
    input.closest('.sn-sheet-row')?.classList.add('is-filled-pop');
    setTimeout(()=>input.closest('.sn-sheet-row')?.classList.remove('is-filled-pop'),320);
  }
  refreshSerialsCount(input.closest('[data-sn-line]'));
  const inputs=[...document.querySelectorAll('#order-serials-body .sn-sheet-input')];
  const idx=inputs.indexOf(input);
  const nextEmpty=inputs.slice(idx+1).find(el=>!el.value.trim())||inputs[idx+1];
  if(nextEmpty)nextEmpty.focus();
  else input.blur();
});
$('#order-serials-form')?.addEventListener('submit',async e=>{
  e.preventDefault();
  await runSerialsSave(false);
});
$('#order-serials-talon')?.addEventListener('click',async()=>{
  await runSerialsSave(true);
});

function openMailDialog(order){
  const dialog=$('#order-mail-dialog');
  const form=$('#order-mail-form');
  if(!dialog||!form||!order)return;
  form.orderId.value=order.id;
  form.to.value=order.customer?.email||'';
  form.confirmare.checked=true;
  form.talon.checked=false;
  const err=$('#order-mail-error');
  if(err){err.hidden=true;err.textContent='';}
  if(!dialog.open)dialog.showModal();
  form.to.focus();
}
function closeMailDialog(){const d=$('#order-mail-dialog');if(d?.open)d.close();}
$('#order-mail-dialog')?.addEventListener('click',e=>{if(e.target.closest('[data-mail-close]'))closeMailDialog();});
$('#order-mail-form')?.addEventListener('submit',async e=>{
  e.preventDefault();
  const form=e.target;
  const err=$('#order-mail-error');
  const types=[];
  if(form.confirmare.checked)types.push('confirmare');
  if(form.talon.checked)types.push('talon');
  if(!types.length){if(err){err.hidden=false;err.textContent='Alege cel puțin un document.';}return;}
  try{
    const response=await fetch(`/api/admin/orders/${encodeURIComponent(form.orderId.value)}/send-docs`,{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({to:form.to.value.trim(),types})
    });
    const result=await response.json().catch(()=>({}));
    if(!response.ok)throw Error(result.error||'Trimiterea a eșuat.');
    closeMailDialog();
    setOrdersNotice(`Trimis către ${result.to||form.to.value}.`);
  }catch(ex){if(err){err.hidden=false;err.textContent=ex.message;}}
});

async function openMailSettings(){
  const dialog=$('#mail-settings-dialog');
  const form=$('#mail-settings-form');
  if(!dialog||!form)return;
  const status=$('#mail-settings-status');
  if(status)status.textContent='';
  try{
    const response=await fetch('/api/admin/mail',{credentials:'same-origin'});
    if(response.status===401){location.replace('/login.html');return;}
    const data=await response.json();
    if(!response.ok)throw Error(data.error||'Nu pot încărca setările.');
    form.host.value=data.host||'';
    form.port.value=data.port||587;
    form.user.value=data.user||'';
    form.pass.value='';
    form.pass.placeholder=data.hasPass?'•••••••• (lasă gol ca să păstrezi)':'parolă SMTP';
    form.fromEmail.value=data.fromEmail||'';
    form.fromName.value=data.fromName||'DMS DemoTrade';
    form.secure.checked=!!data.secure;
  }catch(ex){if(status)status.textContent=ex.message;}
  if(!dialog.open)dialog.showModal();
}
function closeMailSettings(){const d=$('#mail-settings-dialog');if(d?.open)d.close();}
$('#orders-mail-settings')?.addEventListener('click',openMailSettings);
$('#mail-settings-dialog')?.addEventListener('click',e=>{if(e.target.closest('[data-mail-settings-close]'))closeMailSettings();});
$('#mail-settings-form')?.addEventListener('submit',async e=>{
  e.preventDefault();
  const form=e.target;
  const status=$('#mail-settings-status');
  try{
    const payload={
      host:form.host.value.trim(),
      port:Number(form.port.value)||587,
      user:form.user.value.trim(),
      fromEmail:form.fromEmail.value.trim(),
      fromName:form.fromName.value.trim(),
      secure:!!form.secure.checked
    };
    if(form.pass.value)payload.pass=form.pass.value;
    const response=await fetch('/api/admin/mail',{
      method:'PUT',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify(payload)
    });
    const result=await response.json().catch(()=>({}));
    if(!response.ok)throw Error(result.error||'Salvarea a eșuat.');
    form.pass.value='';
    form.pass.placeholder=result.hasPass?'•••••••• (lasă gol ca să păstrezi)':'parolă SMTP';
    if(status)status.textContent=result.configured?'SMTP salvat.':'Salvat — completează host și email expeditor pentru trimitere.';
  }catch(ex){if(status)status.textContent=ex.message;}
});

function openMergeDialog(){
  const ids=[...selectedMerge];
  if(ids.length<2)return;
  const selected=ids.map(id=>orders.find(o=>o.id===id)).filter(Boolean);
  if(selected.length<2){setOrdersNotice('Selectează cel puțin două comenzi.','error');return;}
  const key=clientKey(selected[0]);
  if(selected.some(o=>clientKey(o)!==key||!canMerge(o))){
    setOrdersNotice('Selectează doar comenzi Nou/Procesare ale aceluiași client.','error');
    return;
  }
  const dialog=$('#orders-merge-dialog');
  const choices=$('#orders-merge-choices');
  const msg=$('#orders-merge-message');
  if(!dialog||!choices)return;
  if(msg)msg.textContent=`${selected.length} comenzi pentru ${partyName(selected[0])||selected[0].customer?.phone}. Sursele vor fi anulate.`;
  choices.innerHTML=selected.map((o,i)=>`<label class="orders-merge-choice"><input type="radio" name="merge-target" value="${esc(o.id)}" ${i===0?'checked':''}><span><strong>${esc(o.id)}</strong> · ${money(o.total)} MDL · ${itemCount(o)} buc</span></label>`).join('');
  if(!dialog.open)dialog.showModal();
}
function closeMergeDialog(){const d=$('#orders-merge-dialog');if(d?.open)d.close();}
$('#orders-merge-clear')?.addEventListener('click',()=>{
  selectedMerge.clear();
  render();
});
$('#orders-merge')?.addEventListener('click',openMergeDialog);
$('#orders-merge-cancel')?.addEventListener('click',closeMergeDialog);
$('#orders-merge-ok')?.addEventListener('click',async()=>{
  const targetId=$('#orders-merge-choices input[name="merge-target"]:checked')?.value;
  if(!targetId){setOrdersNotice('Alege comanda țintă.','error');return;}
  const sourceIds=[...selectedMerge].filter(id=>id!==targetId);
  const ok=await askConfirm({title:`Cumulă în ${targetId}?`,message:`${sourceIds.length} comandă(comenzi) vor fi anulate.`,confirmLabel:'Cumulă',tone:'warn'});
  if(!ok)return;
  closeMergeDialog();
  try{
    const response=await fetch('/api/admin/orders/merge',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({targetId,sourceIds})
    });
    const result=await response.json().catch(()=>({}));
    if(!response.ok)throw Error(result.error||'Cumularea a eșuat.');
    selectedMerge.clear();
    await load();
    setOrdersNotice(`Cumulat în ${targetId}.`);
  }catch(ex){
    setOrdersNotice(ex.message,'error');
  }
});

let editorId=null,editorLines=[],editorProducts=null,editorBundle=false;
function siteUnit(p){const n=Number(p.sale??p.price);return Number.isFinite(n)?n:0;}
async function ensureEditorProducts(){
  if(editorProducts)return;
  const response=await fetch('/api/admin/state');
  if(!response.ok)throw Error('Produsele nu pot fi încărcate.');
  editorProducts=(await response.json()).products||[];
}
function setEditorType(type){
  const form=$('#order-editor-form');
  const company=type==='juridica';
  form.querySelectorAll('[data-editor-type]').forEach(btn=>btn.classList.toggle('is-active',btn.dataset.editorType===type));
  form.querySelectorAll('[data-editor-company]').forEach(el=>{el.hidden=!company;});
  syncEditorPayment();
}
function syncEditorPayment(){
  const form=$('#order-editor-form');
  if(!form)return;
  const company=form.querySelector('[data-editor-type="juridica"]')?.classList.contains('is-active');
  const payWrap=form.querySelector('[data-editor-payment]');
  const payFixed=form.querySelector('[data-editor-payment-fixed]');
  if(payWrap){payWrap.hidden=!!company;payWrap.style.display=company?'none':'';}
  if(payFixed){payFixed.hidden=!company;payFixed.style.display=company?'':'none';}
  if(!company&&form.payment&&form.payment.value!=='mia'&&form.payment.value!=='la_primire')form.payment.value='la_primire';
  const mia=!company&&form.payment?.value==='mia';
  const lock=form.querySelector('[data-editor-lock]');
  if(lock){lock.textContent=company?'Efactura':mia?'MIA':'Cash la primire';lock.hidden=false;}
  const hint=form.querySelector('[data-editor-email-hint]');
  if(hint)hint.textContent=(company||mia)?'obligatoriu':'opțional';
  if(form.email)form.email.required=!!(company||mia);
}
function setEditorTypeLocked(locked){
  const group=$('#order-editor-form .chat-order-type');
  if(!group)return;
  group.classList.toggle('is-locked',!!locked);
  group.querySelectorAll('[data-editor-type]').forEach(btn=>{btn.disabled=!!locked;btn.tabIndex=locked?-1:0;});
}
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
function paintEditor(){
  const list=$('#order-editor-lines');
  const count=$('#order-editor-count');
  const total=editorLines.reduce((sum,line)=>sum+line.client*line.quantity,0);
  if(count)count.textContent=editorLines.length?editorLines.length+(editorLines.length===1?' produs':' produse'):'Niciun produs adăugat.';
  if(!list)return;
  const head='<li class="chat-line chat-line-head" aria-hidden="true"><span>Produs</span><span>Cant.</span><span>Pe site</span><span>Pentru client</span><span>Sinecost</span><span>Câștig</span><span></span></li>';
  list.innerHTML=editorLines.length?head+editorLines.map(line=>{
    const gain=gainOf(line.client,line.cost);
    return `<li class="chat-line"><div class="chat-line-name"><strong>${esc(line.code)}</strong><span>${esc(line.name)}</span></div><input type="number" min="1" max="${line.stock}" value="${line.quantity}" data-editor-qty="${line.id}" aria-label="Cantitate"><input value="${money(line.site)}" readonly tabindex="-1" aria-label="Pe site"><input type="number" min="0" max="${line.site}" step="0.01" value="${line.client}" data-editor-price="${line.id}" aria-label="Pentru client"><div class="chat-col">${line.cost==null?'—':money(line.cost)}</div><div class="chat-col chat-line-gain ${gain.cls}" data-editor-gain>${gain.text}</div><button type="button" data-editor-remove="${line.id}" aria-label="Scoate">×</button></li>`;
  }).join('')+'<li class="chat-line-total"><span>Total pentru client</span><strong>'+money(total)+' MDL</strong></li>':'<li class="chat-empty">Apasă + și alege produsele.</li>';
}
function fillEditorPicker(){
  const list=$('#order-product-list');
  if(!list)return;
  const q=($('#order-product-search')?.value||'').trim().toLocaleLowerCase('ro');
  const added=new Set(editorLines.map(line=>line.id));
  const rows=(editorProducts||[]).filter(p=>p.published!==false&&!added.has(p.id)&&(!q||(p.name+' '+(p.code||'')).toLocaleLowerCase('ro').includes(q))).slice(0,40);
  if(!rows.length){list.innerHTML=`<p class="muted">${q?'Niciun produs găsit.':'Toate produsele sunt deja adăugate.'}</p>`;return;}
  list.innerHTML=rows.map(p=>{
    const cost=productCost(p);
    const gain=gainOf(siteUnit(p),cost);
    return `<div class="spec-picker-row chat-product-row"><span><strong>${esc(p.name)}</strong><small>${esc(p.code||'')} · ${p.stock} în stoc</small></span><b>${money(siteUnit(p))}</b><b class="is-cost">${cost==null?'—':money(cost)}</b><b class="chat-line-gain ${gain.cls}">${gain.text}</b><button type="button" class="spec-row-add" data-editor-add="${p.id}" aria-label="Adaugă ${esc(p.name)}">+</button></div>`;
  }).join('');
}
function openEditorPicker(){
  const picker=$('#order-product-picker');
  const btn=$('#order-product-add');
  if(!picker)return;
  picker.hidden=false;
  if(btn)btn.setAttribute('aria-expanded','true');
  const search=$('#order-product-search');
  if(search)search.value='';
  fillEditorPicker();
  search?.focus();
}
function closeEditorPicker(){
  const picker=$('#order-product-picker');
  const btn=$('#order-product-add');
  if(picker)picker.hidden=true;
  if(btn)btn.setAttribute('aria-expanded','false');
}
async function openEditor(order){
  const dialog=$('#order-editor');
  const form=$('#order-editor-form');
  if(!dialog||!form)return;
  editorId=order?.id||null;
  editorBundle=!!order?.bundle||!!order?.cartLines?.some(l=>(l.kind==='bundle'||l.kind==='pc'));
  editorLines=[];
  $('#order-editor-title').textContent=order?`Redactează ${order.id}`:'Comandă nouă';
  const submit=$('#order-editor-submit');
  if(submit)submit.textContent=order?'Salvează comanda':'Creează comanda';
  $('#order-editor-error').hidden=true;
  $('#order-editor-products').hidden=editorBundle;
  $('#order-editor-bundle').hidden=!editorBundle;
  form.reset();
  const c=order?.customer||{};
  setEditorTypeLocked(!!order);
  setEditorType(c.type==='juridica'?'juridica':'fizica');
  form.name.value=c.name||'';
  form.phone.value=c.phone||'';
  form.email.value=c.email||'';
  form.payment.value=order?.payment==='mia'?'mia':'la_primire';
  if(c.type==='juridica'){
    form.company.value=c.company||'';
    form.idno.value=c.idno||'';
    form.bank.value=c.bank||'';
    form.iban.value=c.iban||'';
    form.bankCode.value=c.bankCode||'';
    form.vatCode.value=c.vatCode||'';
    form.billingAddress.value=c.billingAddress||'';
  }
  syncEditorPayment();
  try{await ensureEditorProducts();}catch(err){$('#order-editor-error').hidden=false;$('#order-editor-error').textContent=err.message;}
  if(order&&!editorBundle){
    editorLines=(order.items||[]).filter(item=>!item.gift).map(item=>{
      const product=(editorProducts||[]).find(p=>p.id===item.id);
      const site=product?siteUnit(product):Number(item.unitBani||0)/100;
      return {id:item.id,code:item.code||'',name:item.name,stock:Math.max(item.quantity,product?product.stock:item.quantity),quantity:item.quantity,site,client:Math.min(site,Number(item.unitBani||0)/100),cost:product?productCost(product):null};
    });
  }
  closeEditorPicker();
  paintEditor();
  if(!dialog.open)dialog.showModal();
}
function closeEditor(){closeEditorPicker();const dialog=$('#order-editor');if(dialog?.open)dialog.close();}
$('#order-create')?.addEventListener('click',()=>openEditor(null));
$('#order-product-add')?.addEventListener('click',async()=>{try{await ensureEditorProducts();openEditorPicker();}catch(err){const error=$('#order-editor-error');error.hidden=false;error.textContent=err.message;}});
$('#order-product-close')?.addEventListener('click',closeEditorPicker);
$('#order-product-search')?.addEventListener('input',fillEditorPicker);
$('#order-product-picker')?.addEventListener('click',e=>{if(e.target.id==='order-product-picker')closeEditorPicker();});
$('#order-editor')?.addEventListener('click',e=>{
  if(e.target.closest('[data-order-editor-close]')){closeEditor();return;}
  const typeBtn=e.target.closest('[data-editor-type]');
  if(typeBtn){
    if(typeBtn.disabled||typeBtn.closest('.chat-order-type')?.classList.contains('is-locked'))return;
    setEditorType(typeBtn.dataset.editorType);
    return;
  }
  const add=e.target.closest('[data-editor-add]');
  if(add){
    const product=(editorProducts||[]).find(p=>p.id===Number(add.dataset.editorAdd));
    if(!product)return;
    const site=siteUnit(product);
    editorLines.push({id:product.id,code:product.code||'',name:product.name,stock:product.stock,quantity:1,site,client:site,cost:productCost(product)});
    fillEditorPicker();
    paintEditor();
    return;
  }
  const remove=e.target.closest('[data-editor-remove]');
  if(remove){editorLines=editorLines.filter(line=>line.id!==Number(remove.dataset.editorRemove));paintEditor();fillEditorPicker();}
});
$('#order-editor-form')?.addEventListener('change',e=>{
  if(e.target.name==='payment')syncEditorPayment();
});
$('#order-editor-form')?.addEventListener('input',e=>{
  const qty=e.target.closest('[data-editor-qty]');
  const price=e.target.closest('[data-editor-price]');
  const line=editorLines.find(item=>item.id===Number((qty||price)?.dataset.editorQty||(qty||price)?.dataset.editorPrice));
  if(!line)return;
  if(qty)line.quantity=Math.max(1,Math.min(line.stock,Number(qty.value)||1));
  if(price){const next=Number(price.value);line.client=Number.isFinite(next)?Math.min(line.site,Math.max(0,next)):line.site;const row=price.closest('.chat-line');const meta=row?.querySelector('[data-editor-gain]');if(meta){const gain=gainOf(line.client,line.cost);meta.textContent=gain.text;meta.className='chat-col chat-line-gain '+(gain.cls||'');}}
  const totalEl=document.querySelector('#order-editor-lines .chat-line-total strong');
  if(totalEl)totalEl.textContent=money(editorLines.reduce((sum,item)=>sum+item.client*item.quantity,0))+' MDL';
});
$('#order-editor-form')?.addEventListener('submit',async e=>{
  e.preventDefault();
  const form=e.target;
  const error=$('#order-editor-error');
  error.hidden=true;
  if(!editorBundle&&!editorLines.length){error.hidden=false;error.textContent='Adaugă cel puțin un produs.';return;}
  const company=form.querySelector('[data-editor-type="juridica"]').classList.contains('is-active');
  const customer={type:company?'juridica':'fizica',name:form.name.value.trim(),phone:form.phone.value.trim(),email:form.email.value.trim(),company:company?form.company.value.trim():'',idno:company?form.idno.value.trim():'',billingAddress:company?form.billingAddress.value.trim():'',bank:company?form.bank.value.trim():'',iban:company?form.iban.value.trim():'',bankCode:company?form.bankCode.value.trim():'',vatCode:company?form.vatCode.value.trim():''};
  const payment=company?'efactura':(form.payment.value==='mia'?'mia':'la_primire');
  const payload={customer,payment,items:editorLines.map(line=>({id:line.id,quantity:line.quantity,unitBani:Math.round(line.client*100)}))};
  const ok=await askConfirm({title:editorId?`Salvezi modificările la ${editorId}?`:'Creezi comanda?',message:editorBundle?'Se actualizează datele clientului.':`${editorLines.length} produse.`,confirmLabel:editorId?'Salvează':'Creează',tone:'restore'});
  if(!ok)return;
  try{
    const response=await fetch(editorId?'/api/admin/orders/'+encodeURIComponent(editorId):'/api/admin/orders',{
      method:editorId?'PUT':'POST',
      headers:{'Content-Type':'application/json',...(editorId?{}:{'Idempotency-Key':crypto.randomUUID()})},
      body:JSON.stringify(payload)
    });
    const result=await response.json().catch(()=>({}));
    if(!response.ok)throw Error(result.error||'Comanda nu a putut fi salvată.');
    closeEditor();
    await load();
  }catch(err){error.hidden=false;error.textContent=err.message;}
});
load();
})();
