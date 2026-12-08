(()=>{
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>new Intl.NumberFormat('ro-MD',{maximumFractionDigits:2}).format(n);
let products=[],bundles=[],revision=0,busy=false;

function productOf(id){return products.find(p=>p.id===Number(id))||null;}
function sitePrice(p){
  if(!p)return null;
  if(Number.isFinite(p.sale)&&p.sale>=0&&p.sale<p.price)return p.sale;
  return Number.isFinite(p.price)?p.price:null;
}
function productCost(p){
  if(!p)return null;
  const own=Number.isSafeInteger(p.stockOwn)?p.stockOwn:0;
  const cost=own>0?(Number.isFinite(p.costOwn)?p.costOwn:p.cost):(Number.isFinite(p.costAccent)?p.costAccent:p.cost);
  return Number.isFinite(cost)?cost:null;
}
function gainText(amount,cost){
  if(!Number.isFinite(amount))return '—';
  const pct=Number.isFinite(cost)&&cost>0?` <span class="price-gain-pct">${Math.round(amount/cost*100)}%</span>`:'';
  return `<span class="price-gain-amt">${money(amount)}</span>${pct}`;
}
function assignedIds(){
  return [...document.querySelectorAll('#bundle-parts .bundle-assigned')].map(row=>Number(row.dataset.productId));
}
function paintPartsCount(){
  const n=assignedIds().length;
  const el=$('#bundle-parts-count');
  if(!el)return;
  el.textContent=n?(n===1?'1 produs':n+' produse'):'Niciun produs adăugat';
  const add=$('#bundle-product-add');
  if(add)add.disabled=!products.length||n>=20||busy;
}

function add(part={quantity:1,gift:false,priceBani:null}){
  const id=Number(part.productId);
  if(!Number.isSafeInteger(id)||id<1)return;
  if(assignedIds().includes(id))return;
  if($('#bundle-parts').children.length>=20)return;
  const p=productOf(id);
  const site=sitePrice(p);
  const defaultPrice=part.gift?0:(Number.isSafeInteger(part.priceBani)?part.priceBani/100:(site??''));
  const row=document.createElement('article');
  row.className='bundle-assigned'+(part.gift?' is-gift':'');
  row.dataset.productId=String(id);
  row.innerHTML=`<span class="bundle-assigned-info">
      <strong>${esc(p?p.name:'Produs indisponibil')}</strong>
      <small>${p?esc(p.code):'—'}</small>
    </span>
    <div class="bundle-assigned-meta">
      <span><em>Sinecost</em><strong data-cost>—</strong></span>
      <span><em>Pe site</em><strong data-site>—</strong></span>
      <span><em>Câștig</em><strong data-gain class="price-gain">—</strong></span>
    </div>
    <div class="bundle-assigned-actions">
      <label class="bundle-qty-field">Buc<input class="bundle-quantity" type="number" required min="1" max="100" step="1" value="${part.quantity||1}" aria-label="Cantitate"></label>
      <label class="price-switch bundle-gift-switch" title="Cadou">
        <input class="bundle-gift" type="checkbox"${part.gift?' checked':''} aria-label="Cadou">
        <span>Cadou</span>
      </label>
      <label class="bundle-price-field">Preț<input class="bundle-line-price" type="number" min="0" step="0.01" value="${defaultPrice}" ${part.gift?'disabled':''} aria-label="Preț în pachet"></label>
      ${p?.assembly?'<label><input type="checkbox" class="bundle-pc-custom" '+(part.customizable?'checked':'')+'> Permite upgrade-uri PC</label>':''}
      <button type="button" class="spec-assigned-remove" data-remove-part aria-label="Șterge produsul">Șterge</button>
    </div>`;
  const empty=$('#bundle-parts .spec-empty');
  if(empty)empty.remove();
  $('#bundle-parts').append(row);
  paintRow(row);
  paintPartsCount();
}

function paintAssignedEmpty(){
  const root=$('#bundle-parts');
  if(!root)return;
  if(root.querySelector('.bundle-assigned'))return;
  root.innerHTML='<p class="spec-empty">Apasă <b>+</b> ca să adaugi produsele din pachet.</p>';
}

function paintRow(row){
  const p=productOf(row.dataset.productId);
  const qty=Number(row.querySelector('.bundle-quantity').value)||0;
  const gift=row.querySelector('.bundle-gift').checked;
  const priceInput=row.querySelector('.bundle-line-price');
  priceInput.disabled=gift;
  if(gift)priceInput.value='0';
  row.classList.toggle('is-gift',gift);
  const cost=productCost(p);
  const site=sitePrice(p);
  const unit=gift?0:Number(priceInput.value);
  row.querySelector('[data-cost]').textContent=cost==null?'—':money(cost);
  row.querySelector('[data-site]').textContent=site==null?'—':money(site);
  const gainEl=row.querySelector('[data-gain]');
  if(!p||!qty||(gift?cost==null:!Number.isFinite(unit))){
    gainEl.innerHTML='—';
    gainEl.classList.remove('is-loss');
  }else{
    const lineCost=cost==null?null:cost*qty;
    const linePrice=gift?0:unit*qty;
    const amount=lineCost==null?null:linePrice-lineCost;
    gainEl.innerHTML=gainText(amount,lineCost);
    gainEl.classList.toggle('is-loss',Number.isFinite(amount)&&amount<0);
  }
}

function paintTotals(){
  let cost=0,hasCost=false,missingCost=false,price=0,site=0;
  for(const row of document.querySelectorAll('.bundle-assigned')){
    const p=productOf(row.dataset.productId);
    const qty=Number(row.querySelector('.bundle-quantity').value)||0;
    if(!p||qty<1)continue;
    const gift=row.querySelector('.bundle-gift').checked;
    const c=productCost(p);
    const s=sitePrice(p);
    const unit=gift?0:Number(row.querySelector('.bundle-line-price').value);
    if(c==null)missingCost=true;
    else{cost+=c*qty;hasCost=true;}
    if(s!=null)site+=s*qty;
    if(Number.isFinite(unit))price+=unit*qty;
  }
  const gain=hasCost&&!missingCost?price-cost:null;
  const set=(id,value,loss)=>{
    const el=$(id);
    if(!el)return;
    el.textContent=value==null?'—':money(value)+' MDL';
    el.classList.toggle('is-loss',!!loss);
  };
  set('#bundle-total-cost',hasCost||missingCost?(missingCost?null:cost):null);
  set('#bundle-total-gain',gain,Number.isFinite(gain)&&gain<0);
  set('#bundle-total-price',price||null);
}

function readParts(){
  return [...document.querySelectorAll('.bundle-assigned')].map(row=>{
    const gift=row.querySelector('.bundle-gift').checked;
    const unit=gift?0:Math.round(Number(row.querySelector('.bundle-line-price').value)*100);
    return{
      productId:Number(row.dataset.productId),
      quantity:Number(row.querySelector('.bundle-quantity').value),
      gift,
      priceBani:gift?0:unit,
      customizable:!gift&&!!row.querySelector('.bundle-pc-custom')?.checked
    };
  });
}

function fillBundlePicker(){
  const list=$('#bundle-picker-list');
  const search=$('#bundle-picker-search');
  if(!list)return;
  const taken=new Set(assignedIds());
  const q=(search?.value||'').trim().toLocaleLowerCase('ro');
  const available=products.filter(p=>{
    if(taken.has(p.id))return false;
    if(!q)return true;
    return (p.code+' '+p.name).toLocaleLowerCase('ro').includes(q);
  }).sort((a,b)=>a.name.localeCompare(b.name,'ro'));
  if(!available.length){
    list.innerHTML=`<p class="muted">${q?'Niciun produs găsit.':(taken.size?'Toate produsele filtrate sunt deja în pachet.':'Nu există produse.')}</p>`;
    return;
  }
  list.innerHTML=available.map(p=>{
    const site=sitePrice(p);
    return `<div class="spec-picker-row">
      <span><strong>${esc(p.name)}</strong><small>${esc(p.code)}${site!=null?' · '+money(site)+' MDL':''}</small></span>
      <button type="button" class="spec-row-add" data-bundle-add="${p.id}" aria-label="Adaugă ${esc(p.name)}">+</button>
    </div>`;
  }).join('');
}

function bundlePickerOpen(){return !$('#bundle-picker')?.hidden;}
function closeBundlePicker(){
  const picker=$('#bundle-picker');
  const btn=$('#bundle-product-add');
  if(picker)picker.hidden=true;
  if(btn)btn.setAttribute('aria-expanded','false');
}
function openBundlePicker(){
  const picker=$('#bundle-picker');
  const btn=$('#bundle-product-add');
  if(!picker||btn?.disabled)return;
  picker.hidden=false;
  if(btn)btn.setAttribute('aria-expanded','true');
  fillBundlePicker();
  const search=$('#bundle-picker-search');
  if(search){search.value='';search.focus();}
}

function bundleStats(b){
  let cost=0,missing=false,hasCost=false,price=0,priced=false;
  for(const part of b.parts){
    const p=productOf(part.productId);
    const qty=part.quantity||0;
    const c=productCost(p);
    if(c==null)missing=true;
    else{cost+=c*qty;hasCost=true;}
    if(part.gift)continue;
    if(Number.isSafeInteger(part.priceBani)){price+=part.priceBani*qty/100;priced=true;}
  }
  if(!priced)price=b.priceBani/100;
  return{cost:hasCost&&!missing?cost:null,price,gain:hasCost&&!missing?price-cost:null};
}

function paint(){
  const root=$('#admin-bundles');
  if(!root)return;
  const q=($('#bundles-search')?.value||'').trim().toLocaleLowerCase('ro');
  const shown=bundles.filter(b=>{
    if(!q)return true;
    if(b.name.toLocaleLowerCase('ro').includes(q))return true;
    return b.parts.some(part=>{
      const p=productOf(part.productId);
      return p&&((p.code+' '+p.name).toLocaleLowerCase('ro').includes(q));
    });
  });
  if($('#bundles-count'))$('#bundles-count').textContent=shown.length?(shown.length===1?'1 pachet':shown.length+' pachete'):'';
  if(!shown.length){
    root.innerHTML=`<p class="cat-cards-empty">${q?'Nu sunt pachete pentru această căutare.':'Nu există pachete.'}</p>`;
    return;
  }
  root.innerHTML=shown.map(b=>{
    const stats=bundleStats(b);
    const partCards=b.parts.map(part=>{
      const p=productOf(part.productId);
      const unit=part.gift?0:(Number.isSafeInteger(part.priceBani)?part.priceBani/100:sitePrice(p));
      return `<article class="cat-sub-card">
        <div>
          <strong>${esc(p?p.name:'Produs indisponibil')}</strong>
          <small>${p?esc(p.code)+' · ':''}${part.quantity===1?'1 buc':part.quantity+' buc'}${part.gift?' · cadou':unit!=null?' · '+money(unit)+' MDL':''}</small>
        </div>
        ${part.gift?'<span class="bundle-gift-chip">Cadou</span>':''}
      </article>`;
    }).join('');
    return `<article class="cat-card bundle-admin-card">
      <header class="bundle-admin-head">
        <p class="cat-card-kicker">Pachet</p>
        <h3 class="bundle-admin-title">${esc(b.name)}</h3>
        <div class="cat-card-tools">
          <label class="price-switch">
            <input type="checkbox" data-enable-bundle="${esc(b.id)}" ${b.enabled?'checked':''} aria-label="Publicat ${esc(b.name)}">
            Publicat
          </label>
          <button type="button" class="edit" data-edit-bundle="${esc(b.id)}">Editează</button>
          <button type="button" class="cat-delete" data-delete-bundle="${esc(b.id)}">Șterge</button>
        </div>
      </header>
      <div class="cat-card-subs">${partCards||'<p class="cat-sub-empty">Niciun produs.</p>'}</div>
      <p class="bundle-card-price">${money(stats.price)} <span>MDL</span></p>
    </article>`;
  }).join('');
}

function edit(id){
  const b=bundles.find(item=>item.id===id);
  revision=b?.revision??0;
  closeBundlePicker();
  $('#bundle-id').value=b?.id??'';
  $('#bundle-name').value=b?.name??'';
  $('#bundle-title').textContent=b?'Editează pachetul':'Pachet nou';
  $('#bundle-parts').replaceChildren();
  if(b)b.parts.forEach(add);
  else paintAssignedEmpty();
  paintPartsCount();
  paintTotals();
  const err=$('#bundle-error');
  err.textContent='';
  err.classList.remove('is-ok');
  $('#save-bundle').disabled=!products.length||busy;
  const dialog=$('#bundle-dialog');
  if(dialog&&!dialog.open)dialog.showModal();
  $('#bundle-name')?.focus();
}

async function load(){
  try{
    const [a,b]=await Promise.all([fetch('/api/admin/state'),fetch('/api/admin/bundles')]);
    if(a.status===401||b.status===401){location.replace('/login.html');return;}
    if(!a.ok||!b.ok)throw Error('Pachetele nu pot fi încărcate.');
    products=(await a.json()).products||[];
    bundles=(await b.json()).bundles||[];
    paint();
    if($('#bundle-dialog')?.open){
      for(const row of document.querySelectorAll('.bundle-assigned'))paintRow(row);
      paintPartsCount();
      paintTotals();
      if(bundlePickerOpen())fillBundlePicker();
    }
    $('#save-bundle').disabled=!products.length||busy;
  }catch(error){
    const root=$('#admin-bundles');
    if(root)root.innerHTML=`<p class="cat-cards-empty">${esc(error.message)}</p>`;
  }
}

$('#bundles-tab')?.addEventListener('click',load);
$('#bundles-search')?.addEventListener('input',paint);
$('#new-bundle')?.addEventListener('click',()=>edit());
$('#close-bundle')?.addEventListener('click',()=>{closeBundlePicker();$('#bundle-dialog')?.close();});
$('#bundle-dialog')?.addEventListener('close',closeBundlePicker);
$('#bundle-dialog')?.addEventListener('cancel',e=>{
  if(!bundlePickerOpen())return;
  e.preventDefault();
  closeBundlePicker();
});

$('#bundle-product-add')?.addEventListener('click',e=>{
  e.stopPropagation();
  if(bundlePickerOpen())closeBundlePicker();else openBundlePicker();
});
$('#bundle-picker-search')?.addEventListener('input',fillBundlePicker);
$('#bundle-picker-close')?.addEventListener('click',closeBundlePicker);
$('#bundle-picker')?.addEventListener('click',e=>{
  if(e.target===$('#bundle-picker')){closeBundlePicker();return;}
  const btn=e.target.closest('[data-bundle-add]');
  if(!btn)return;
  e.stopPropagation();
  add({productId:Number(btn.dataset.bundleAdd),quantity:1,gift:false,priceBani:null});
  paintTotals();
  fillBundlePicker();
  if(assignedIds().length>=20)closeBundlePicker();
});

$('#bundle-parts')?.addEventListener('click',e=>{
  if(!e.target.closest('[data-remove-part]'))return;
  e.target.closest('.bundle-assigned')?.remove();
  paintAssignedEmpty();
  paintPartsCount();
  paintTotals();
  if(bundlePickerOpen())fillBundlePicker();
});
$('#bundle-parts')?.addEventListener('change',e=>{
  const row=e.target.closest('.bundle-assigned');
  if(!row)return;
  if(e.target.classList.contains('bundle-gift')&&!e.target.checked){
    const site=sitePrice(productOf(row.dataset.productId));
    if(site!=null)row.querySelector('.bundle-line-price').value=String(site);
  }
  paintRow(row);
  paintTotals();
});
$('#bundle-parts')?.addEventListener('input',e=>{
  const row=e.target.closest('.bundle-assigned');
  if(!row)return;
  paintRow(row);
  paintTotals();
});

document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&bundlePickerOpen()){
    e.preventDefault();
    e.stopPropagation();
    closeBundlePicker();
  }
});

async function putBundle(data){
  const response=await fetch('/api/admin/bundles',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const result=await response.json();
  if(!response.ok)throw Error(result.error);
  return result;
}
async function deleteBundle(id,revision){
  const response=await fetch('/api/admin/bundles',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,revision})});
  const result=await response.json();
  if(!response.ok)throw Error(result.error);
  return result;
}
function applyBundle(record,{isNew=false}={}){
  const i=bundles.findIndex(item=>item.id===record.id);
  if(i>=0)bundles[i]=record;
  else if(isNew)bundles.push(record);
  paint();
}
function removeBundleLocal(id){
  bundles=bundles.filter(item=>item.id!==id);
  paint();
}
function toast(message){
  const t=$('#toast');
  if(!t)return;
  t.textContent=message;
  t.classList.add('visible');
  clearTimeout(toast.timer);
  toast.timer=setTimeout(()=>t.classList.remove('visible'),3500);
}
async function askDelete(name){
  if(window.AdminNomenclator?.askConfirm){
    return window.AdminNomenclator.askConfirm({
      kicker:'Pachete',
      title:`Ștergi pachetul «${name}»?`,
      message:'Acțiunea nu poate fi anulată.',
      confirmLabel:'Șterge',
      tone:'danger'
    });
  }
  return window.confirm(`Ștergi pachetul «${name}»?`);
}

$('#admin-bundles')?.addEventListener('click',async e=>{
  const editBtn=e.target.closest('[data-edit-bundle]');
  if(editBtn){edit(editBtn.dataset.editBundle);return;}
  const delBtn=e.target.closest('[data-delete-bundle]');
  if(!delBtn||busy)return;
  const b=bundles.find(item=>item.id===delBtn.dataset.deleteBundle);
  if(!b)return;
  if(!await askDelete(b.name))return;
  busy=true;
  try{
    await deleteBundle(b.id,b.revision);
    if($('#bundle-id')?.value===b.id)$('#bundle-dialog')?.close();
    removeBundleLocal(b.id);
    toast('Pachet șters.');
  }catch(error){
    toast(error.message);
  }finally{busy=false;}
});
$('#admin-bundles')?.addEventListener('change',async e=>{
  const tog=e.target.closest('[data-enable-bundle]');
  if(!tog||busy){if(tog&&busy)tog.checked=!tog.checked;return;}
  const enabled=tog.checked;
  const b=bundles.find(item=>item.id===tog.dataset.enableBundle);
  if(!b){tog.checked=!enabled;return;}
  busy=true;
  try{
    const record=await putBundle({id:b.id,revision:b.revision,name:b.name,enabled,priceBani:b.priceBani,parts:b.parts});
    applyBundle(record);
    toast(enabled?'Pachet publicat pe site.':'Pachet scos de pe site.');
  }catch(error){
    tog.checked=!enabled;
    toast(error.message);
  }finally{busy=false;}
});
$('#bundle-form')?.addEventListener('submit',async e=>{
  e.preventDefault();
  if(busy)return;
  busy=true;
  $('#save-bundle').disabled=true;
  const err=$('#bundle-error');
  err.classList.remove('is-ok');
  try{
    const id=$('#bundle-id').value||null;
    const existing=id?bundles.find(item=>item.id===id):null;
    const parts=readParts();
    const result=await putBundle({
      id,
      revision:existing?existing.revision:revision,
      name:$('#bundle-name').value,
      enabled:existing?!!existing.enabled:false,
      parts
    });
    $('#bundle-id').value=result.id;
    revision=result.revision;
    $('#bundle-title').textContent='Editează pachetul';
    err.textContent='Pachet salvat.';
    err.classList.add('is-ok');
    applyBundle(result,{isNew:!existing});
  }catch(error){
    err.textContent=error.message;
  }finally{
    busy=false;
    $('#save-bundle').disabled=!products.length;
  }
});

if(location.hash.replace(/^#/,'')==='bundles')load();
window.addEventListener('hashchange',()=>{if(location.hash.replace(/^#/,'')==='bundles')load();});
})();
