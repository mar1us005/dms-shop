(async function(){
if(location.protocol==='file:'){location.href='http://127.0.0.1:3000/login.html';return;}
const $=s=>document.querySelector(s), KEY='demotrade-admin-v1';
const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>new Intl.NumberFormat('ro-MD',{maximumFractionDigits:2}).format(n);
const initial=()=>{const base={revision:0,products:window.DEMOTRADE_SEED.map(p=>({...p,code:`PI-${String(p.id).padStart(4,'0')}`,sale:null,published:true})),history:[]};return window.AdminNomenclator?window.AdminNomenclator.ensure(base):base;};
let state=initial(), storageBroken=false;
try{if(location.protocol!=='file:'){const response=await fetch('/api/admin/state');if(response.status===401){location.replace('/login.html');return;}if(!response.ok)throw Error('Server indisponibil');state=await response.json();}const raw=location.protocol==='file:'?localStorage.getItem(KEY):null;if(raw){const parsed=JSON.parse(raw);if(!parsed||!Array.isArray(parsed.products)||!Array.isArray(parsed.history)||!Number.isInteger(parsed.revision))throw Error('Date locale invalide');state=parsed;}}catch{if(location.protocol!=='file:'){document.querySelector('.admin-main').textContent='Catalogul nu poate fi încărcat. Reîncarcă pagina.';return;}storageBroken=true;}
if(window.AdminNomenclator)state=window.AdminNomenclator.ensure(state);
async function commit(next){if(window.AdminNomenclator)next=window.AdminNomenclator.ensure(next);if(location.protocol!=='file:'){const response=await fetch('/api/admin/state',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(next)});const result=await response.json();if(response.status===401){location.replace('/login.html');throw Error('Sesiune expirată.');}if(!response.ok)throw Error(result.error);state=window.AdminNomenclator?window.AdminNomenclator.ensure(result):result;render();return;}if(storageBroken)throw Error('Stocarea locală nu poate fi citită. Folosește un browser cu stocare locală disponibilă.');const current=localStorage.getItem(KEY);if(current&&JSON.parse(current).revision!==state.revision)throw Error('Datele au fost modificate într-o altă filă. Reîncarcă pagina înainte de salvare.');next.revision=state.revision+1;localStorage.setItem(KEY,JSON.stringify(next));state=next;render();}
function log(next,title,changes=[]){next.history.unshift({time:new Date().toISOString(),title,changes});}
let toastTimer;function toast(message){$('#toast').textContent=message;$('#toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),3500);}
window.AdminNomenclator?.bind({getState:()=>state,commit,toast,log,saveCatalogTemplate:async(subId,template,revision)=>{const response=await fetch('/api/admin/catalog-templates/'+subId,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision,template})});const result=await response.json();if(!response.ok)throw Error(result.error||'Șablonul nu a putut fi salvat.');state=window.AdminNomenclator.ensure(result);render();}});
window.AdminConfigurator?.bind({getState:()=>state,commit,toast,log});
window.AdminDesign?.bind({getState:()=>state,commit,toast,log});
window.AdminCatalog={product:id=>state.products.find(p=>p.id===id)||null,edit:editor};
window.AdminCompetitors?.bind({product:id=>state.products.find(p=>p.id===id),render:()=>{
 const drafts=[...document.querySelectorAll('#prices-table .price-row')].filter(row=>row.querySelector('.price-save:not(:disabled)')).map(row=>({id:Number(row.dataset.priceId),values:[...row.querySelectorAll('[data-field]')].map(input=>({field:input.dataset.field,value:input.value}))}));
 renderPrices();for(const draft of drafts){const row=document.querySelector('#prices-table [data-price-id="'+draft.id+'"]');if(!row)continue;for(const value of draft.values){const input=row.querySelector('[data-field="'+value.field+'"]');if(input)input.value=value.value;}syncPriceRow(row,state.products.find(p=>p.id===draft.id));}
}});
window.AdminPCs?.bind({getState:()=>state,reload:async()=>{const r=await fetch('/api/admin/state');if(!r.ok)throw Error('Catalogul nu poate fi actualizat.');state=await r.json();render();}});
window.addEventListener('admin-product-media',e=>{
  const p=state.products.find(item=>item.id===e.detail.id);
  if(!p)return;
  p.image=e.detail.image;
  p.images=e.detail.images;
  render();
});
window.addEventListener('admin-product-technical',e=>{
  const p=state.products.find(item=>item.id===e.detail.id);
  if(!p)return;
  p.technical=e.detail.values||{};
  render();
});
let currentTab='orders';
const PAGE={
  orders:{eyebrow:'',title:'Comenzi',desc:'',group:null,actions:'orders'},
  prices:{eyebrow:'',title:'Prețuri',desc:'',group:null,actions:null},
  catalog:{eyebrow:'',title:'Produse',desc:'',group:null,actions:'catalog'},
  pcs:{eyebrow:'',title:'PC-uri asamblate',desc:'',group:null,actions:null},
  categories:{eyebrow:'',title:'Categorii',desc:'',group:null,actions:'categories'},
  specifications:{eyebrow:'',title:'Specificații',desc:'',group:null,actions:'specifications'},
  bundles:{eyebrow:'',title:'Pachete și cadouri',desc:'',group:null,actions:'bundles'},
  import:{eyebrow:'',title:'Import stoc',desc:'',group:null,actions:null},
  history:{eyebrow:'',title:'Istoric operațiuni',desc:'',group:null,actions:null},
  chat:{eyebrow:'',title:'Chat',desc:'',group:null,actions:null},
  settings:{eyebrow:'',title:'Setări',desc:'',group:null,actions:null}
};
function setNavOpen(open){
  document.querySelector('.admin-shell')?.classList.toggle('is-nav-open',open);
  const backdrop=$('#admin-backdrop');
  if(backdrop)backdrop.hidden=!open;
}
function paintChrome(tab){
  const meta=PAGE[tab]||PAGE.orders;
  const eyebrow=$('#admin-eyebrow');
  if(eyebrow){
    eyebrow.textContent=meta.eyebrow||'';
    eyebrow.hidden=!meta.eyebrow;
  }
  $('#admin-page-title').textContent=meta.title;
  const desc=$('#admin-page-desc');
  if(desc){
    desc.textContent=meta.desc||'';
    desc.hidden=!meta.desc;
  }
  const metrics=$('#metrics');
  if(metrics)metrics.hidden=tab==='orders'||tab==='prices'||!meta.desc;
  document.querySelectorAll('.admin-action').forEach(btn=>{
    btn.hidden=btn.dataset.for!==tab;
  });
}
let pricePage=1,priceFilterKey='';
const pricePreferenceKey='dms-price-columns-v1';
try{const prefs=JSON.parse(localStorage.getItem(pricePreferenceKey)||'{}');
 if(typeof prefs.cost==='boolean')$('#prices-show-cost').checked=prefs.cost;
 if(typeof prefs.competitors==='boolean')$('#prices-show-competitors').checked=prefs.competitors;
}catch{}
function applyPriceColumns(){
 const wrap=document.querySelector('.prices-table-wrap');
 wrap.classList.toggle('hide-cost',!$('#prices-show-cost').checked);
 wrap.classList.toggle('hide-competitors',!$('#prices-show-competitors').checked);
}
applyPriceColumns();
document.querySelectorAll('#prices-show-cost,#prices-show-competitors').forEach(control=>{
  control.addEventListener('change',()=>{
    const wrap=document.querySelector('.prices-table-wrap');
    wrap.classList.toggle('hide-cost',!document.getElementById('prices-show-cost').checked);
    wrap.classList.toggle('hide-competitors',!document.getElementById('prices-show-competitors').checked);
    try{localStorage.setItem(pricePreferenceKey,JSON.stringify({cost:$('#prices-show-cost').checked,competitors:$('#prices-show-competitors').checked}));}catch{}
  });
});
document.querySelectorAll('[data-price-page]').forEach(button=>button.addEventListener('click',()=>{
 if(document.querySelector('#prices-table .price-save:not(:disabled)')&&!confirm('Există prețuri nesalvate. Schimbi pagina și renunți la ele?'))return;
 pricePage+=Number(button.dataset.pricePage);renderPrices();
}));
const TAB_KEY='demotrade-admin-tab';
function rememberedTab(){
  const fromHash=(location.hash||'').replace(/^#/,'').trim();
  if(fromHash==='promotions'||fromHash==='purchases')return 'prices';
  if(PAGE[fromHash])return fromHash;
  try{
    const saved=sessionStorage.getItem(TAB_KEY);
    if(saved==='promotions'||saved==='purchases')return 'prices';
    if(PAGE[saved])return saved;
  }catch{}
  return 'orders';
}
function showTab(tab,{closeNav=true}={}){
  if(tab==='promotions'||tab==='purchases')tab='prices';
  if(!PAGE[tab])tab='orders';
  currentTab=tab;
  try{sessionStorage.setItem(TAB_KEY,tab);}catch{}
  if(location.hash!=='#'+tab)history.replaceState(null,'',location.pathname+location.search+'#'+tab);
  for(const section of Object.keys(PAGE)){
    const panel=$('#'+section+'-panel');
    if(panel)panel.hidden=section!==tab;
  }
  document.querySelectorAll('.admin-nav-item').forEach(btn=>{
    btn.classList.toggle('is-active',btn.dataset.tab===tab);
  });
  paintChrome(tab);
  window.AdminNavigation?.sync(tab);
  renderMetrics();
  if(tab==='prices')renderPrices();
  if(tab==='pcs')window.AdminPCs?.paint();
  if(tab==='orders')window.AdminOrders?.load?.();
  if(tab==='history')refreshHistory();
  window.AdminChat?.load?.();
  if(tab==='settings'){
    window.AdminNomenclator?.paintSpecSettings?.();
    window.AdminConfigurator?.paint?.();
    window.AdminDesign?.paint?.();
  }
  if(closeNav)setNavOpen(false);
}
async function refreshHistory(){
  try{
    const response=await fetch('/api/admin/state');
    if(response.status===401){location.replace('/login.html');return;}
    if(!response.ok)throw Error('Istoricul nu poate fi încărcat.');
    const next=await response.json();
    state=window.AdminNomenclator?window.AdminNomenclator.ensure(next):next;
    renderHistory();
  }catch(error){
    const list=$('#history-list');
    if(list)list.innerHTML=`<li class="history-empty">${escapeHTML(error.message)}</li>`;
  }
}
function renderMetrics(){
  const metrics=$('#metrics');
  if(!metrics||metrics.hidden)return;
  const published=state.products.filter(p=>p.published).length;
  const onSale=state.products.filter(p=>p.sale!==null&&p.sale<p.price).length;
  const out=state.products.filter(p=>p.stock===0).length;
  const stock=state.products.reduce((s,p)=>s+p.stock,0);
  metrics.innerHTML=`<div class="metric"><span>Produse în catalog</span><strong>${state.products.length}</strong><span>${published} publicate</span></div><div class="metric"><span>Bucăți în stoc propriu</span><strong>${money(stock)}</strong><span>Actualizat prin import sau editare</span></div><div class="metric"><span>Produse fără stoc</span><strong>${out}</strong><span>${onSale} cu preț redus</span></div>`;
}
function moneyInput(value){return value==null||value===''?'':value;}
function parseMoney(raw){
  const text=String(raw??'').trim();
  if(text==='')return null;
  const n=Number(text);
  return Number.isFinite(n)?n:NaN;
}
function hasDiscount(p){return p.sale!=null&&Number.isFinite(p.sale)&&p.sale<p.price;}
function effectPct(price,sale){
  if(sale==null||!Number.isFinite(sale)||!Number.isFinite(price)||price<=0||sale>=price)return '—';
  return `−${Math.round((1-sale/price)*100)}%`;
}
function sellingOf(price,sale){
  if(sale!=null&&Number.isFinite(sale)&&Number.isFinite(price)&&sale<price)return sale;
  return price;
}
function gainView(price,sale,cost){
  if(!Number.isFinite(cost))return{html:'—',cls:'is-empty'};
  const sell=sellingOf(price,sale);
  if(!Number.isFinite(sell))return{html:'—',cls:'is-empty'};
  const amount=sell-cost;
  const pct=cost>0?Math.round((amount/cost)*100):null;
  const pctHtml=pct==null?'':`<span class="price-gain-pct">${pct}%</span>`;
  return{
    html:`<span class="price-gain-amt">${money(amount)}</span>${pctHtml}`,
    cls:amount<0?'is-loss':amount===0?'is-empty':''
  };
}
function paintGain(row,price,sale,cost){
  const cell=row.querySelector('[data-gain]');
  if(!cell)return;
  const view=gainView(price,sale,cost);
  cell.innerHTML=view.html;
  cell.classList.toggle('is-empty',view.cls==='is-empty');
  cell.classList.toggle('is-loss',view.cls==='is-loss');
}
function readPriceRow(row){
  return{
    price:parseMoney(row.querySelector('[data-field="price"]')?.value),
    sale:parseMoney(row.querySelector('[data-field="sale"]')?.value)
  };
}
function priceDirty(p,values){
  return p.price!==values.price||(p.sale??null)!==(values.sale??null);
}
function syncPriceRow(row,p){
  const values=readPriceRow(row);
  const effect=row.querySelector('[data-effect]');
  if(effect){
    const text=effectPct(values.price,values.sale);
    effect.textContent=text;
    effect.classList.toggle('is-none',text==='—');
  }
  const cost=Number(row.dataset.cost);
  paintGain(row,values.price,values.sale,Number.isFinite(cost)?cost:NaN);
  const btn=row.querySelector('[data-save-price]');
  if(!btn)return;
  const numbersOk=!Number.isNaN(values.price)&&!Number.isNaN(values.sale);
  const dirty=p&&numbersOk&&priceDirty(p,values);
  btn.disabled=!dirty;
  btn.textContent=dirty?'Salvează':'Salvat';
  btn.classList.toggle('is-dirty',!!dirty);
}
function fillPriceFilters(){
  const catSel=$('#prices-category-filter');
  const subSel=$('#prices-subcategory-filter');
  if(!catSel||!subSel)return;
  const cats=[...(state.categories||[])].sort((a,b)=>a.sort-b.sort);
  const subs=[...(state.subcategories||[])].sort((a,b)=>a.sort-b.sort);
  const keepCat=catSel.value;
  const keepSub=subSel.value;
  catSel.innerHTML='<option value="">Toate</option>'+cats.map(c=>`<option value="${c.id}">${escapeHTML(c.name)}</option>`).join('');
  if([...catSel.options].some(o=>o.value===keepCat))catSel.value=keepCat;
  const catId=catSel.value?Number(catSel.value):null;
  const visible=subs.filter(s=>!catId||s.categoryId===catId);
  subSel.innerHTML='<option value="">Toate</option>'+visible.map(s=>`<option value="${s.id}">${escapeHTML(s.name)}</option>`).join('');
  if([...subSel.options].some(o=>o.value===keepSub))subSel.value=keepSub;
  else subSel.value='';
}
function renderPrices(){
  const box=$('#prices-table');if(!box)return;
  fillPriceFilters();
  const q=($('#prices-search')?.value||'').trim().toLocaleLowerCase('ro');
  const catId=$('#prices-category-filter')?.value||'';
  const subId=$('#prices-subcategory-filter')?.value||'';
  const discount=$('#prices-discount-filter')?.value||'';
  const publishedFilter=$('#prices-published-filter')?.value||'';
  const subById=new Map((state.subcategories||[]).map(s=>[s.id,s]));
  const list=state.products.filter(p=>{
    if(publishedFilter==='yes'&&!p.published)return false;
    if(publishedFilter==='no'&&p.published)return false;
    if(q&&!(p.code+' '+(p.accentCode||'')+' '+p.name).toLocaleLowerCase('ro').includes(q))return false;
    if(subId&&String(p.subcategoryId)!==subId)return false;
    if(catId){
      const sub=subById.get(p.subcategoryId);
      if(!sub||String(sub.categoryId)!==catId)return false;
    }
    if(discount==='with'&&!hasDiscount(p))return false;
    if(discount==='without'&&hasDiscount(p))return false;
    return true;
  });
  const filterKey=JSON.stringify([q,catId,subId,discount,publishedFilter]);
  if(filterKey!==priceFilterKey){pricePage=1;priceFilterKey=filterKey;}
  const pageSize=12,pages=Math.max(1,Math.ceil(list.length/pageSize));
  pricePage=Math.max(1,Math.min(pricePage,pages));
  if($('#prices-count'))$('#prices-count').textContent=`${list.length} produse`;
  if($('#prices-page-status'))$('#prices-page-status').textContent=`Pagina ${pricePage} din ${pages} · ${list.length} produse`;
  document.querySelectorAll('[data-price-page]').forEach(b=>b.disabled=Number(b.dataset.pricePage)<0?pricePage===1:pricePage===pages);
  box.innerHTML=list.length?list.slice((pricePage-1)*pageSize,pricePage*pageSize).map(p=>{
    const pct=effectPct(p.price,p.sale);
    const own=Number.isSafeInteger(p.stockOwn)?p.stockOwn:(p.stockSource==='accent'?0:p.stock);
    const accent=Number.isSafeInteger(p.stockAccent)?p.stockAccent:0;
    const cost=own>0?(Number.isFinite(p.costOwn)?p.costOwn:p.cost):(Number.isFinite(p.costAccent)?p.costAccent:p.cost);
    const costN=Number.isFinite(cost)?cost:null;
    const gain=gainView(p.price,p.sale,costN);
    return `<tr class="price-row${p.published?'':' is-unpublished'}" data-price-id="${p.id}" data-cost="${costN??''}">
      <td class="price-code">${escapeHTML(p.code)}</td>
      <td class="price-name" title="${escapeHTML(p.name)}">${escapeHTML(p.name)}</td>
      <td class="price-publish"><label class="price-switch"><input type="checkbox" data-publish="${p.id}" ${p.published?'checked':''} aria-label="Publicat ${escapeHTML(p.code)}"></label></td>
      <td class="price-publish"><label class="price-switch is-new"><input type="checkbox" data-flag="isNew" data-id="${p.id}" ${p.isNew?'checked':''} aria-label="Produs nou ${escapeHTML(p.code)}"></label></td>
      <td class="price-publish"><label class="price-switch is-pick"><input type="checkbox" data-flag="isRecommended" data-id="${p.id}" ${p.isRecommended?'checked':''} aria-label="PC-uri asamblate ${escapeHTML(p.code)}"></label></td>
      <td class="price-qty${own?'':' is-zero'}">${own}</td>
      <td class="price-qty${accent?'':' is-zero'}">${accent}</td>
      <td class="price-num"><input type="number" min="0" step="0.01" value="${moneyInput(p.price)}" data-field="price" aria-label="Preț ${escapeHTML(p.code)}"></td>
      <td class="price-num"><input type="number" min="0" step="0.01" value="${moneyInput(p.sale)}" placeholder="—" data-field="sale" aria-label="Preț cu reducere ${escapeHTML(p.code)}"></td>
      <td class="price-effect${pct==='—'?' is-none':''}" data-effect>${pct}</td>
      <td class="price-cost${costN==null?' is-empty':''}">${costN==null?'—':money(costN)}</td>
      <td class="price-gain${gain.cls?` ${gain.cls}`:''}" data-gain>${gain.html}</td>
      ${window.AdminCompetitors?.cell(p)||'<td class="price-competitor">—</td>'}
      <td class="price-actions"><button type="button" class="price-save" data-save-price="${p.id}" disabled>Salvat</button></td>
    </tr>`;
  }).join(''):'<tr><td colspan="14">Nu sunt produse pentru această căutare.</td></tr>';
}
function render(){window.refreshInventory?.();window.AdminNomenclator?.fillFilter(state);const q=$('#admin-search').value.trim().toLocaleLowerCase('ro');const catFilter=$('#admin-category-filter')?.value||'';const subFilter=$('#admin-subcategory-filter')?.value||'';const specsFilter=$('#admin-specs-filter')?.value||'';const subById=new Map((state.subcategories||[]).map(s=>[s.id,s]));const catById=new Map((state.categories||[]).map(c=>[c.id,c]));const specIdx=window.AdminNomenclator?.specsIndex(state);const list=state.products.filter(p=>{if(q&&!(p.code+' '+(p.accentCode||'')+' '+p.name).toLocaleLowerCase('ro').includes(q))return false;if(subFilter&&String(p.subcategoryId)!==subFilter)return false;if(catFilter){const sub=subById.get(p.subcategoryId);if(!sub||String(sub.categoryId)!==catFilter)return false;}    if(specsFilter){const specsOk=window.AdminNomenclator?window.AdminNomenclator.specsComplete(state,p,specIdx):!!(p.specValueIds||[]).length;const photosOk=window.AdminNomenclator?window.AdminNomenclator.hasPhotos(p):!!(p.image||p.images?.length);const filled=specsOk&&photosOk;if(specsFilter==='yes'&&!filled)return false;if(specsFilter==='no'&&filled)return false;}return true;});$('#catalog-count').textContent=`${list.length} produse`;
renderMetrics();
$('#admin-products').innerHTML=list.length?list.map(p=>{
      const sub=subById.get(p.subcategoryId);
      const cat=sub?catById.get(sub.categoryId):null;
      const specsOk=window.AdminNomenclator?window.AdminNomenclator.specsComplete(state,p,specIdx):!!(p.specValueIds||[]).length;
      const noPhotos=window.AdminNomenclator?!window.AdminNomenclator.hasPhotos(p):!(p.image||p.images?.length);
      const filled=specsOk&&!noPhotos;
      return `<tr>
      <td class="cat-code">${escapeHTML(p.code)}</td>
      <td class="cat-accent">${p.accentCode?escapeHTML(p.accentCode):'—'}${window.accentProductSummary?.(p)||''}</td>
      <td class="cat-name" title="${escapeHTML(p.name)}">${escapeHTML(p.name)}</td>
      <td class="cat-place">${cat?escapeHTML(cat.name):'—'}</td>
      <td class="cat-place">${sub?escapeHTML(sub.name):'—'}</td>
      <td class="cat-specs">${[
        `<span class="badge ${filled?'':'draft'}">${filled?'Completat':'Necompletat'}</span>`,
        noPhotos?'<span class="badge missing">Fără poze</span>':''
      ].join('')}</td>
      <td class="cat-actions">
        <span class="cat-actions-inner">
          <button type="button" class="edit" data-edit="${p.id}">Editează</button>
          <button type="button" class="cat-delete" data-delete-product="${p.id}">Șterge</button>
        </span>
      </td>
    </tr>`;
    }).join(''):'<tr><td colspan="7">Nu sunt produse pentru această căutare.</td></tr>';
renderHistory();
window.AdminNomenclator?.renderCategories();window.AdminNomenclator?.renderSpecifications();
renderPrices();}
function historyKind(title){
  const t=String(title||'').toLowerCase();
  if(/chat|apel|contact/.test(t))return{label:'Contact',cls:'is-contact'};
  if(/comand[aă]|order/.test(t))return{label:'Comandă',cls:'is-order'};
  if(/import/.test(t))return{label:'Import',cls:'is-import'};
  if(/preț|pret|corecție preț|corectie pret/.test(t))return{label:'Preț',cls:'is-price'};
  if(/stoc scăzut|stoc restituit|stoc scazut/.test(t))return{label:'Stoc',cls:'is-stock'};
  if(/pachet/.test(t))return{label:'Pachet',cls:'is-bundle'};
  if(/configurator|compatibil|reguli/.test(t))return{label:'Config',cls:'is-config'};
  if(/catalog|categorie|subcategorie|specifica/.test(t))return{label:'Catalog',cls:'is-catalog'};
  if(/produs|publicat|nepublicat|activat|dezactivat|creat|actualizat|șters|sters/.test(t))return{label:'Produs',cls:'is-product'};
  return{label:'Operațiune',cls:''};
}
function historyWhen(iso){
  const d=new Date(iso);
  if(Number.isNaN(d.getTime()))return{absolute:'—',relative:''};
  const absolute=d.toLocaleString('ro-MD',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
  const diff=Date.now()-d.getTime();
  const mins=Math.round(diff/60000);
  let relative='';
  if(mins<1)relative='acum';
  else if(mins<60)relative=`acum ${mins} min`;
  else if(mins<1440)relative=`acum ${Math.round(mins/60)} h`;
  else if(mins<10080)relative=`acum ${Math.round(mins/1440)} z`;
  return{absolute,relative};
}
function historyOperator(h){
  if(h.operator)return h.operator;
  const title=String(h.title||'');
  const m=title.match(/^([a-z0-9._@-]+)\s*:/i);
  return m?m[1]:'—';
}
function historyTitle(h){
  const title=String(h.title||'Operațiune');
  return title.replace(/^[a-z0-9._@-]+\s*:\s*/i,'').trim()||title;
}
function historyDayKey(iso){
  const d=new Date(iso);
  if(Number.isNaN(d.getTime()))return '';
  const y=d.getFullYear();
  const m=String(d.getMonth()+1).padStart(2,'0');
  const day=String(d.getDate()).padStart(2,'0');
  return `${y}-${m}-${day}`;
}
function fillHistoryUserFilter(items){
  const menu=$('#history-user-menu');
  const hidden=$('#history-user-filter');
  const label=$('#history-user-label');
  if(!menu||!hidden||!label)return;
  const current=hidden.value;
  const users=[...new Set(items.map(historyOperator).filter(u=>u&&u!=='—'))]
    .sort((a,b)=>a.localeCompare(b,'ro'));
  const options=[{value:'',label:'Toți utilizatorii'},...users.map(u=>({value:u,label:u}))];
  menu.innerHTML=options.map(opt=>`<button type="button" class="history-menu-option${opt.value===current?' is-active':''}" role="option" data-user-value="${escapeHTML(opt.value)}" aria-selected="${opt.value===current?'true':'false'}">${escapeHTML(opt.label)}</button>`).join('');
  const selected=options.find(o=>o.value===current)||options[0];
  label.textContent=selected.label;
  label.toggleAttribute('data-empty',!selected.value);
}
function historyFiltersActive(){
  return !!(
    ($('#history-user-filter')?.value||'')||
    ($('#history-date-from')?.value||'')||
    ($('#history-date-to')?.value||'')
  );
}
function formatHistoryDate(isoDay){
  if(!isoDay)return '';
  const d=new Date(isoDay+'T12:00:00');
  if(Number.isNaN(d.getTime()))return isoDay;
  return d.toLocaleDateString('ro-MD',{day:'2-digit',month:'short',year:'numeric'});
}
function syncHistoryDateLabels(){
  for(const [inputId,textId] of [['history-date-from','history-date-from-text'],['history-date-to','history-date-to-text']]){
    const input=$(`#${inputId}`);
    const text=$(`#${textId}`);
    if(!input||!text)continue;
    const value=input.value||'';
    if(value){
      text.textContent=formatHistoryDate(value);
      text.removeAttribute('data-empty');
    }else{
      text.textContent='Alege data';
      text.setAttribute('data-empty','');
    }
  }
}
function historyDayOffset(days){
  const d=new Date();
  d.setHours(12,0,0,0);
  d.setDate(d.getDate()+days);
  return historyDayKey(d.toISOString());
}
function closeHistoryPopovers(except=null){
  document.querySelectorAll('.history-menu,.history-cal').forEach(el=>{
    if(el===except)return;
    el.hidden=true;
  });
  document.querySelectorAll('.history-combo-btn[aria-expanded="true"]').forEach(btn=>{
    if(except&&(btn.getAttribute('aria-controls')===except.id))return;
    btn.setAttribute('aria-expanded','false');
  });
}
const historyCalView={from:null,to:null};
function parseHistoryDay(value){
  if(!value)return null;
  const d=new Date(value+'T12:00:00');
  return Number.isNaN(d.getTime())?null:d;
}
function paintHistoryCalendar(which){
  const panel=$(`#history-cal-${which}`);
  const input=$(`#history-date-${which}`);
  if(!panel||!input)return;
  const selected=input.value||'';
  let view=historyCalView[which];
  if(!view){
    view=parseHistoryDay(selected)||new Date();
    view=new Date(view.getFullYear(),view.getMonth(),1);
    historyCalView[which]=view;
  }
  const year=view.getFullYear();
  const month=view.getMonth();
  const first=new Date(year,month,1);
  const startOffset=(first.getDay()+6)%7;
  const start=new Date(year,month,1-startOffset);
  const today=historyDayOffset(0);
  const title=first.toLocaleDateString('ro-MD',{month:'long',year:'numeric'});
  let days='';
  for(let i=0;i<42;i++){
    const day=new Date(start);
    day.setDate(start.getDate()+i);
    const key=historyDayKey(day.toISOString());
    const muted=day.getMonth()!==month;
    const classes=['history-cal-day'];
    if(muted)classes.push('is-muted');
    if(key===today)classes.push('is-today');
    if(key===selected)classes.push('is-selected');
    days+=`<button type="button" class="${classes.join(' ')}" data-cal-day="${key}">${day.getDate()}</button>`;
  }
  panel.innerHTML=`<div class="history-cal-head">
      <button type="button" class="history-cal-nav" data-cal-nav="-1" aria-label="Luna anterioară">‹</button>
      <p class="history-cal-title">${escapeHTML(title)}</p>
      <button type="button" class="history-cal-nav" data-cal-nav="1" aria-label="Luna următoare">›</button>
    </div>
    <div class="history-cal-week" aria-hidden="true"><span>Lu</span><span>Ma</span><span>Mi</span><span>Jo</span><span>Vi</span><span>Sâ</span><span>Du</span></div>
    <div class="history-cal-grid">${days}</div>
    <div class="history-cal-foot"><button type="button" class="history-cal-clear" data-cal-clear>Șterge data</button></div>`;
}
function openHistoryCalendar(which){
  const panel=$(`#history-cal-${which}`);
  const btn=$(`#history-date-${which}-btn`);
  const input=$(`#history-date-${which}`);
  if(!panel||!btn)return;
  const opening=panel.hidden;
  closeHistoryPopovers(opening?panel:null);
  if(!opening){panel.hidden=true;btn.setAttribute('aria-expanded','false');return;}
  const selected=input?.value||'';
  historyCalView[which]=parseHistoryDay(selected)||new Date();
  historyCalView[which]=new Date(historyCalView[which].getFullYear(),historyCalView[which].getMonth(),1);
  paintHistoryCalendar(which);
  panel.hidden=false;
  btn.setAttribute('aria-expanded','true');
}
function setHistoryDate(which,value){
  const input=$(`#history-date-${which}`);
  if(!input)return;
  input.value=value||'';
  syncHistoryDateLabels();
  syncHistoryPresets();
  closeHistoryPopovers();
  renderHistory();
}
function setHistoryRange(kind){
  const from=$('#history-date-from');
  const to=$('#history-date-to');
  if(!from||!to)return;
  const today=historyDayOffset(0);
  if(kind==='today'){from.value=today;to.value=today;}
  else if(kind==='7'){from.value=historyDayOffset(-6);to.value=today;}
  else if(kind==='30'){from.value=historyDayOffset(-29);to.value=today;}
  syncHistoryDateLabels();
  syncHistoryPresets();
  closeHistoryPopovers();
  renderHistory();
}
function syncHistoryPresets(){
  const from=$('#history-date-from')?.value||'';
  const to=$('#history-date-to')?.value||'';
  const today=historyDayOffset(0);
  document.querySelectorAll('[data-history-range]').forEach(btn=>{
    const kind=btn.dataset.historyRange;
    let on=false;
    if(kind==='today')on=from===today&&to===today;
    if(kind==='7')on=from===historyDayOffset(-6)&&to===today;
    if(kind==='30')on=from===historyDayOffset(-29)&&to===today;
    btn.classList.toggle('is-active',on);
  });
}
function filteredHistory(items){
  const user=($('#history-user-filter')?.value||'').trim();
  const from=$('#history-date-from')?.value||'';
  const to=$('#history-date-to')?.value||'';
  return items.filter(h=>{
    if(user&&historyOperator(h)!==user)return false;
    const day=historyDayKey(h.time);
    if(!day)return !from&&!to;
    if(from&&day<from)return false;
    if(to&&day>to)return false;
    return true;
  });
}
function isHistoryAdmin(){return window.AdminSession?.role==='admin';}
function renderHistory(){
  const list=$('#history-list');
  const stats=$('#history-stats');
  if(!list)return;
  const items=Array.isArray(state.history)?state.history:[];
  fillHistoryUserFilter(items);
  syncHistoryDateLabels();
  syncHistoryPresets();
  const shown=filteredHistory(items);
  const reset=$('#history-filters-reset');
  if(reset)reset.disabled=!historyFiltersActive();
  const canDelete=isHistoryAdmin();
  const auditExport=$('#history-audit-export');if(auditExport)auditExport.hidden=!canDelete;
  const clearBtn=$('#history-clear-all');
  if(clearBtn){
    clearBtn.hidden=!canDelete;
    clearBtn.disabled=!items.length;
  }
  if(stats){
    const imports=shown.filter(h=>/import/i.test(h.title||'')).length;
    const todayKey=historyDayKey(new Date().toISOString());
    const today=shown.filter(h=>historyDayKey(h.time)===todayKey).length;
    stats.innerHTML=`
      <div class="history-stat"><span>Total</span><strong>${shown.length}</strong></div>
      <div class="history-stat"><span>Azi</span><strong>${today}</strong></div>
      <div class="history-stat"><span>Importuri</span><strong>${imports}</strong></div>`;
  }
  if(!shown.length){
    list.innerHTML=`<li class="history-empty">${items.length?'Nicio operațiune pentru filtrele alese.':'Încă nu există operațiuni înregistrate.'}</li>`;
    return;
  }
  list.innerHTML=shown.map(h=>{
    const kind=historyKind(h.title);
    const when=historyWhen(h.time);
    const operator=historyOperator(h);
    const title=historyTitle(h);
    const changes=Array.isArray(h.changes)?h.changes:[];
    const changeList=changes.length
      ?`<ul class="history-changes">${changes.map(c=>`<li>${escapeHTML(c)}</li>`).join('')}</ul>`
      :'<p class="history-no-details">Fără detalii suplimentare.</p>';
    const del=canDelete
      ?`<button type="button" class="history-delete" data-history-delete title="Șterge din jurnal" aria-label="Șterge din jurnal"
          data-time="${escapeHTML(h.time||'')}" data-title="${escapeHTML(h.title||'')}" data-operator="${escapeHTML(h.operator||'')}">Șterge</button>`
      :'';
    return `<li class="history-item">
      <article class="history-entry">
        <header class="history-entry-head">
          <span class="history-kind ${kind.cls}">${kind.label}</span>
          <div class="history-entry-main">
            <p class="history-entry-title">${escapeHTML(title)}</p>
            <p class="history-entry-meta">
              <span>De <strong>${escapeHTML(operator)}</strong></span>
              <span>${escapeHTML(when.absolute)}</span>
              ${when.relative?`<span>${escapeHTML(when.relative)}</span>`:''}
            </p>
          </div>
          ${del}
        </header>
        <div class="history-entry-body">${changeList}</div>
      </article>
    </li>`;
  }).join('');
}
async function deleteHistoryEntry({time,title,operator,all=false}){
  const response=await fetch('/api/admin/history',{
    method:'DELETE',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify(all?{all:true}:{time,title,operator})
  });
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(data.error||'Ștergerea din jurnal a eșuat.');
  state=data;
  renderHistory();
  toast(all?'Jurnalul a fost golit.':'Înregistrare ștearsă din jurnal.');
}
$('#history-list')?.addEventListener('click',async e=>{
  const btn=e.target.closest('[data-history-delete]');
  if(!btn||!isHistoryAdmin())return;
  const ok=window.AdminNomenclator?.askConfirm
    ?await window.AdminNomenclator.askConfirm({
      kicker:'Istoric',
      title:'Ștergi această înregistrare din jurnal?',
      message:'Acțiunea nu poate fi anulată.',
      confirmLabel:'Șterge',
      tone:'danger'
    })
    :window.confirm('Ștergi această înregistrare din jurnal?');
  if(!ok)return;
  try{
    await deleteHistoryEntry({
      time:btn.dataset.time||'',
      title:btn.dataset.title||'',
      operator:btn.dataset.operator||''
    });
  }catch(error){toast(error.message);}
});
$('#history-clear-all')?.addEventListener('click',async ()=>{
  if(!isHistoryAdmin())return;
  const ok=window.AdminNomenclator?.askConfirm
    ?await window.AdminNomenclator.askConfirm({
      kicker:'Istoric',
      title:'Ștergi tot jurnalul?',
      message:'Istoricul vizibil va fi golit. Arhiva de audit separată păstrează înregistrările.',
      confirmLabel:'Șterge tot',
      tone:'danger'
    })
    :window.confirm('Ștergi tot jurnalul?');
  if(!ok)return;
  try{await deleteHistoryEntry({all:true});}
  catch(error){toast(error.message);}
});
window.addEventListener('admin-session',()=>renderHistory());
$('#history-user-btn')?.addEventListener('click',e=>{
  e.stopPropagation();
  const menu=$('#history-user-menu');
  const btn=$('#history-user-btn');
  if(!menu||!btn)return;
  const opening=menu.hidden;
  closeHistoryPopovers(opening?menu:null);
  menu.hidden=!opening;
  btn.setAttribute('aria-expanded',opening?'true':'false');
});
$('#history-user-menu')?.addEventListener('click',e=>{
  const opt=e.target.closest('[data-user-value]');
  if(!opt)return;
  const hidden=$('#history-user-filter');
  if(hidden)hidden.value=opt.dataset.userValue||'';
  closeHistoryPopovers();
  renderHistory();
});
$('#history-date-from-btn')?.addEventListener('click',e=>{e.stopPropagation();openHistoryCalendar('from');});
$('#history-date-to-btn')?.addEventListener('click',e=>{e.stopPropagation();openHistoryCalendar('to');});
['from','to'].forEach(which=>{
  $(`#history-cal-${which}`)?.addEventListener('click',e=>{
    e.stopPropagation();
    const nav=e.target.closest('[data-cal-nav]');
    if(nav){
      const dir=Number(nav.dataset.calNav)||0;
      const view=historyCalView[which]||new Date();
      historyCalView[which]=new Date(view.getFullYear(),view.getMonth()+dir,1);
      paintHistoryCalendar(which);
      return;
    }
    if(e.target.closest('[data-cal-clear]')){setHistoryDate(which,'');return;}
    const day=e.target.closest('[data-cal-day]');
    if(day)setHistoryDate(which,day.dataset.calDay||'');
  });
});
document.querySelectorAll('[data-history-range]').forEach(btn=>{
  btn.addEventListener('click',()=>setHistoryRange(btn.dataset.historyRange));
});
$('#history-filters-reset')?.addEventListener('click',()=>{
  const user=$('#history-user-filter');
  const from=$('#history-date-from');
  const to=$('#history-date-to');
  if(user)user.value='';
  if(from)from.value='';
  if(to)to.value='';
  syncHistoryDateLabels();
  syncHistoryPresets();
  closeHistoryPopovers();
  renderHistory();
});
document.addEventListener('click',e=>{
  if(e.target.closest('.history-combo'))return;
  closeHistoryPopovers();
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')closeHistoryPopovers();
});
function editorSnapshot(){
  const nom=window.AdminNomenclator?.readProductFields?.()||{};
  return JSON.stringify({
    id:$('#edit-id').value,
    code:$('#edit-code').value,
    name:$('#edit-name').value,
    warranty:$('#edit-warranty').value,
    subcategoryId:nom.subcategoryId||null,
    specValueIds:[...(nom.specValueIds||[])].sort((a,b)=>a-b),
    accentCode:nom.accentCode||'',
    mpn:nom.mpn||'',
    ean:nom.ean||'',
    accentId:nom.accentId??null,
    type:nom.type||$('#edit-type').value
  });
}
let editorClean='';
function syncEditorSave(){
  const btn=$('.product-editor-save');
  if(btn)btn.disabled=editorSnapshot()===editorClean;
}
function markEditorClean(){
  editorClean=editorSnapshot();
  syncEditorSave();
}
function editor(id){const p=state.products.find(p=>p.id===id)||{id:'',code:'',accentCode:'',name:'',type:'gpu',subcategoryId:null,specValueIds:[],isNew:false,isRecommended:false,warrantyMonths:24};$('#editor-title').textContent=id?'Editează produsul':'Produs nou';for(const key of ['id','code','name'])$('#edit-'+key).value=p[key]??'';$('#edit-warranty').value=Number.isSafeInteger(p.warrantyMonths)?p.warrantyMonths:p.warrantyMonths===null?'':'24';$('#edit-type').value=p.type||'gpu';window.AdminNomenclator?.openProductForm(state,p);$('#edit-error').textContent='';$('#edit-dialog').showModal();ProductImages.open(id);markEditorClean();}
$('#product-form').addEventListener('input',e=>{
  if(e.target.closest('.product-image-editor'))return;
  syncEditorSave();
});
$('#product-form').addEventListener('change',e=>{
  if(e.target.closest('.product-image-editor'))return;
  syncEditorSave();
});
$('#product-form').addEventListener('submit',async e=>{e.preventDefault();if(editorSnapshot()===editorClean)return;const saveBtn=$('.product-editor-save');if(saveBtn)saveBtn.disabled=true;try{const id=Number($('#edit-id').value)||null,code=$('#edit-code').value.trim(),name=$('#edit-name').value.trim(),warrantyRaw=$('#edit-warranty').value.trim(),warrantyMonths=warrantyRaw===''?null:Number(warrantyRaw);if(!code||!name)throw Error('Codul și denumirea sunt obligatorii.');if(state.products.some(p=>p.id!==id&&p.code===code))throw Error('Codul există deja. Fiecare produs trebuie să aibă un cod unic.');if(warrantyMonths!==null&&(!Number.isSafeInteger(warrantyMonths)||warrantyMonths<0||warrantyMonths>1200))throw Error('Garanția trebuie să fie un număr întreg de luni (0–1200) sau lăsată goală.');const nom=window.AdminNomenclator?window.AdminNomenclator.readProductFields():{subcategoryId:null,specValueIds:[],isNew:false,isRecommended:false,accentCode:'',type:$('#edit-type').value};if(!nom.subcategoryId)throw Error('Alege o subcategorie.');if(nom.accentCode&&state.products.some(item=>item.id!==id&&(item.accentCode||'')===nom.accentCode))throw Error('Codul Accent există deja.');const next=structuredClone(state),existing=next.products.find(p=>p.id===id);
    const stockOwn=Number.isSafeInteger(existing?.stockOwn)?existing.stockOwn:(existing?.stockSource==='accent'?0:(existing?.stock??0));
    const stockAccent=Number.isSafeInteger(existing?.stockAccent)?existing.stockAccent:0;
    const stockSource=existing?.stockSource==='accent'?'accent':'own';
    const sellable=stockOwn>0?stockOwn:(stockSource==='accent'?stockAccent:0);
    const p={
      ...existing,
      id:id??Math.max(0,...next.products.map(item=>item.id))+1,
      code,
      accentCode:nom.accentCode||'',
      mpn:nom.mpn||'',
      ean:nom.ean||'',
      accentId:nom.accentId??null,
      name,
      brand:existing?.brand||'',
      spec:existing?.spec||'',
      type:nom.type,
      price:existing?.price??0,
      sale:existing?.sale??null,
      stock:sellable,
      stockOwn,
      stockAccent,
      costOwn:Number.isFinite(existing?.costOwn)?existing.costOwn:null,
      costAccent:Number.isFinite(existing?.costAccent)?existing.costAccent:null,
      costAccentUsd:Number.isFinite(existing?.costAccentUsd)?existing.costAccentUsd:null,
      published:!!existing?.published,
      subcategoryId:nom.subcategoryId,
      specValueIds:nom.specValueIds,
      isNew:!!existing?.isNew,
      isRecommended:!!existing?.isRecommended,
      stockSource,
      warrantyMonths
    };
    if(existing)next.products[next.products.indexOf(existing)]=p;else next.products.push(p);
    log(next,(existing?'Produs actualizat: ':'Produs creat: ')+code,[`Denumire: ${name}`,`Garanție: ${warrantyMonths===null?'*':warrantyMonths+' luni'}`]);
    await commit(next);
    invalidatePreview();
    $('#edit-id').value=String(p.id);
    $('#editor-title').textContent='Editează produsul';
    if(!id)ProductImages.open(p.id);
    $('#edit-error').textContent='';
    markEditorClean();
    toast('Produs salvat.');
  }catch(error){$('#edit-error').textContent=error.message;syncEditorSave();}
});
function parseCSV(text){text=text.replace(/^\uFEFF/,'');const first=text.split(/\r?\n/)[0];const counts=[',',';','\t'].map(delimiter=>({delimiter,count:first.split(delimiter).length}));const delimiter=counts.sort((a,b)=>b.count-a.count)[0].delimiter;let rows=[],row=[],field='',quoted=false,closed=false;for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=c;}else if(c==='"'){if(field||closed)throw Error('Ghilimele invalide în CSV.');quoted=true;}else if(c===delimiter){row.push(field);field='';closed=false;}else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(field);if(row.some(v=>v.trim()!==''))rows.push(row);row=[];field='';closed=false;}else{if(closed&&!/\s/.test(c))throw Error('Caractere neașteptate după ghilimele.');if(!closed)field+=c;}}if(quoted)throw Error('Ghilimele neînchise în CSV.');row.push(field);if(row.some(v=>v.trim()!==''))rows.push(row);if(rows.length<2)throw Error('Fișierul trebuie să conțină antet și cel puțin un rând de date.');if(rows.length>20001)throw Error('Maximum 20.000 de rânduri de date.');return rows;}
let importItems=null,csvName='',pending=null,fileVersion=0,previewVersion=0;
function importSource(){return document.querySelector('input[name="import-source"]:checked')?.value==='accent'?'accent':'own';}
function syncImportSource(){
  const accent=importSource()==='accent';
  const rateLabel=$('#usd-rate-label');
  if(rateLabel)rateLabel.hidden=!accent;
  document.querySelectorAll('.import-source-card').forEach(card=>{
    card.classList.toggle('is-on',!!card.querySelector('input:checked'));
  });
}
function setImportFileName(name){
  const el=$('#csv-file-name');
  const upload=$('#csv-upload');
  if(el)el.textContent=name||'Niciun fișier selectat';
  upload?.classList.toggle('is-filled',!!name);
}
function invalidatePreview(){previewVersion++;pending=null;$('#apply-import').disabled=true;$('#import-preview').replaceChildren();$('#import-status').textContent='';$('#import-status').className='import-status status';}
function resetReader(){invalidatePreview();importItems=null;$('#preview-import').disabled=true;}
function readyImport(parsed){
  importItems=parsed.items;
  $('#preview-import').disabled=!importItems.length;
  $('#import-status').className='import-status status success';
  $('#import-status').textContent=importItems.length+' rânduri citite. Verifică previzualizarea înainte de aplicare.';
}
function stockDeltaClass(oldVal,newVal){
  if(newVal>oldVal)return 'is-up';
  if(newVal<oldVal)return 'is-down';
  return 'is-same';
}
function renderImportPreview(plan){
  const skipped=plan.skippedCount
    ?`<p class="import-preview-note">Primele ${Math.min(20,plan.skipped.length)} coduri sărite: ${plan.skipped.slice(0,20).map(s=>escapeHTML(s.code||'—')+' ('+escapeHTML(s.reason)+')').join(', ')}</p>`
    :'';
  const summary=`<div class="import-summary">
    <div class="import-summary-item"><span>Potrivite</span><strong>${plan.updatedProducts}</strong></div>
    <div class="import-summary-item"><span>Ignorate</span><strong>${plan.skippedCount}</strong></div>
    <div class="import-summary-item"><span>În previzualizare</span><strong>${Math.min(200,plan.changes.length)}</strong></div>
  </div>`;
  const rows=plan.changes.slice(0,200).map(c=>`<tr>
      <td><code>${escapeHTML(c.code)}</code></td>
      <td>${c.old}</td>
      <td class="${stockDeltaClass(c.old,c.value)}">${c.value}</td>
      <td>${c.oldCost==null?'—':money(c.oldCost)}</td>
      <td>${c.newCost==null?'—':money(c.newCost)}</td>
    </tr>`).join('')||'<tr><td colspan="5">Niciun produs din nomenclator nu a fost găsit în fișier.</td></tr>';
  $('#import-preview').innerHTML=summary+skipped+`<div class="table-wrap"><table><thead><tr><th>Cod</th><th>Stoc actual</th><th>Stoc nou</th><th>Sinecost actual</th><th>Sinecost nou</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
async function selectSheet(version){
  resetReader();
  $('#import-status').className='import-status status';
  $('#import-status').textContent='Se citește foaia de calcul…';
  try{
    const result=await ExcelImport.grid($('#sheet-select').value);
    if(version!==fileVersion)return;
    readyImport(ExcelImport.parse(result.rows,result.rawRows,importSource()));
  }catch(error){if(version!==fileVersion)return;$('#import-status').className='import-status status error';$('#import-status').textContent=error.message;}
}
$('#sheet-select').addEventListener('change',()=>selectSheet(++fileVersion));
document.querySelectorAll('input[name="import-source"]').forEach(radio=>radio.addEventListener('change',()=>{
  syncImportSource();
  invalidatePreview();
  if($('#sheet-select')?.value)selectSheet(++fileVersion);
}));
syncImportSource();
$('#usd-rate')?.addEventListener('input',invalidatePreview);
$('#csv-file').addEventListener('change',async e=>{const version=++fileVersion;resetReader();ExcelImport.close();$('#sheet-label').hidden=true;const file=e.target.files[0];if(!file){setImportFileName('');return;}try{if(!/\.(csv|xls|xlsx)$/i.test(file.name))throw Error('Alege un fișier CSV, XLS sau XLSX.');if(file.size>5*1024*1024)throw Error('Fișierul depășește 5 MB.');csvName=file.name;setImportFileName(file.name);$('#import-status').className='import-status status';$('#import-status').textContent='Se citește fișierul…';if(/\.csv$/i.test(file.name)){const text=await file.text();if(version!==fileVersion)return;const rows=parseCSV(text);readyImport(ExcelImport.parse(rows,rows,importSource()));}else{const buffer=await file.arrayBuffer();if(version!==fileVersion)return;const result=await ExcelImport.open(buffer);if(version!==fileVersion)return;$('#sheet-select').innerHTML=result.sheets.map(name=>`<option>${escapeHTML(name)}</option>`).join('');$('#sheet-label').hidden=false;await selectSheet(version);}}catch(error){if(version!==fileVersion)return;setImportFileName('');$('#import-status').className='import-status status error';$('#import-status').textContent=error.message;}});
$('#zero-missing').addEventListener('change',invalidatePreview);

$('#preview-import').addEventListener('click',async()=>{invalidatePreview();const requestVersion=previewVersion;$('#preview-import').disabled=true;try{if(!importItems?.length)throw Error('Încarcă un fișier 1C sau Accent.');const source=importSource();const usdRate=Number($('#usd-rate')?.value);if(source==='accent'&&(!Number.isFinite(usdRate)||usdRate<0.01))throw Error('Introdu cursul USD → MDL.');const rows=importItems.map(item=>source==='accent'?{code:item.code,quantity:item.quantity,costUsd:item.costUsd}:{code:item.code,quantity:item.quantity,cost:item.cost});
const response=await fetch('/api/admin/stock-import/preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({source,usdRate:source==='accent'?usdRate:undefined,rows,zeroMissing:$('#zero-missing').checked,fileName:csvName})});const plan=await response.json();if(!response.ok)throw Error(plan.error);if(requestVersion!==previewVersion)return;pending=plan;$('#import-status').className='import-status status success';$('#import-status').textContent=`Potrivite: ${plan.updatedProducts}. Ignorate: ${plan.skippedCount}. Prețul de vânzare nu se schimbă.`;renderImportPreview(plan);$('#apply-import').disabled=!plan.updatedProducts;}catch(error){if(requestVersion===previewVersion){$('#import-status').className='import-status status error';$('#import-status').textContent=error.message;}}finally{if(requestVersion===previewVersion)$('#preview-import').disabled=!importItems?.length;}});
$('#apply-import').addEventListener('click',async()=>{if(!pending)return;$('#apply-import').disabled=true;$('#preview-import').disabled=true;try{const response=await fetch('/api/admin/stock-import/apply',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:pending.token})});const result=await response.json();if(!response.ok)throw Error(result.error);state=window.AdminNomenclator?window.AdminNomenclator.ensure(result.state):result.state;render();invalidatePreview();$('#import-status').className='import-status status success';$('#import-status').textContent='Import aplicat. S-au actualizat stocul și sinecostul sursei alese. Prețurile de vânzare au rămas neschimbate.';}catch(error){invalidatePreview();$('#import-status').className='import-status status error';$('#import-status').textContent=error.message;}finally{$('#preview-import').disabled=!importItems?.length;}});

document.addEventListener('click',e=>{
  const tabBtn=e.target.closest('[data-tab]');
  if(tabBtn){
    showTab(tabBtn.dataset.tab);
    return;
  }
  const editBtn=e.target.closest('[data-edit]');
  if(editBtn){editor(Number(editBtn.dataset.edit));return;}
  const deleteBtn=e.target.closest('[data-delete-product]');
  if(deleteBtn){
    const id=Number(deleteBtn.dataset.deleteProduct);
    const p=state.products.find(item=>item.id===id);
    if(!p)return;
    (async()=>{
      const ok=window.AdminNomenclator?.askConfirm
        ?await window.AdminNomenclator.askConfirm({
          kicker:'Produse',
          title:`Ștergi produsul «${p.name}»?`,
          message:'Cod '+p.code+'. Acțiunea nu poate fi anulată.',
          confirmLabel:'Șterge',
          tone:'danger'
        })
        :window.confirm(`Ștergi produsul «${p.name}»?`);
      if(!ok)return;
      try{
        const next=structuredClone(state);
        next.products=next.products.filter(item=>item.id!==id);
        log(next,'Produs șters: '+p.code,[p.name]);
        await commit(next);
        if(Number($('#edit-id')?.value)===id)$('#edit-dialog')?.close();
        toast('Produs șters.');
      }catch(err){toast(err.message);}
    })();
    return;
  }
  const savePrice=e.target.closest('[data-save-price]');
  if(savePrice){
    if(savePrice.disabled)return;
    const id=Number(savePrice.dataset.savePrice);
    const row=savePrice.closest('tr');
    const values=readPriceRow(row);
    (async()=>{
      try{
        if(!Number.isFinite(values.price)||values.price<0)throw Error('Preț invalid.');
        if(values.sale!==null&&(!Number.isFinite(values.sale)||values.sale<0||values.sale>=values.price))throw Error('Prețul cu reducere trebuie să fie mai mic decât prețul de listă.');
        const next=structuredClone(state);
        const p=next.products.find(item=>item.id===id);
        if(!p)throw Error('Produs inexistent.');
        const changes=[];
        if(p.price!==values.price)changes.push(`Preț: ${p.price} → ${values.price}`);
        if((p.sale??null)!==(values.sale??null))changes.push(`Reducere: ${p.sale??'—'} → ${values.sale??'—'}`);
        p.price=values.price;
        p.sale=values.sale;
        if(!changes.length){syncPriceRow(row,p);return;}
        log(next,'Corecție preț: '+p.code,changes);
        await commit(next);
        toast('Preț salvat.');
      }catch(err){toast(err.message);}
    })();
  }
});
$('#prices-table')?.addEventListener('change',e=>{
  const flag=e.target.closest('[data-flag]');
  if(flag){
    const id=Number(flag.dataset.id);
    const key=flag.dataset.flag;
    const on=flag.checked;
    if(key!=='isNew'&&key!=='isRecommended')return;
    (async()=>{
      try{
        const next=structuredClone(state);
        const p=next.products.find(item=>item.id===id);
        if(!p)throw Error('Produs inexistent.');
        if(!!p[key]===on)return;
        p[key]=on;
        const label=key==='isNew'?'Noutăți':'PC-uri asamblate';
        log(next,(on?'Activat ':'Dezactivat ')+label+': '+p.code,[p.name]);
        await commit(next);
        toast(on?`Produs adăugat în ${label}.`:`Produs scos din ${label}.`);
      }catch(err){
        flag.checked=!on;
        toast(err.message);
      }
    })();
    return;
  }
  const tog=e.target.closest('[data-publish]');
  if(!tog)return;
  const id=Number(tog.dataset.publish);
  const published=tog.checked;
  (async()=>{
    try{
      const next=structuredClone(state);
      const p=next.products.find(item=>item.id===id);
      if(!p)throw Error('Produs inexistent.');
      if(p.published===published)return;
      if(published){
        const blockers=window.AdminNomenclator?window.AdminNomenclator.publishBlockers(state,p,window.AdminNomenclator.specsIndex(state)):[];
        if(blockers.length){
          tog.checked=false;
          throw Error('Nu poate fi publicat pe site. Lipsește: '+blockers.join(', ')+'.');
        }
      }
      p.published=published;
      const own=Number.isSafeInteger(p.stockOwn)?p.stockOwn:0;
      const accent=Number.isSafeInteger(p.stockAccent)?p.stockAccent:0;
      if(published&&own===0&&accent>0)p.stockSource='accent';
      p.stock=own>0?own:(p.stockSource==='accent'?accent:0);
      log(next,(published?'Publicat: ':'Nepublicat: ')+p.code,[p.name]);
      await commit(next);
      toast(published?'Produs publicat pe site.':'Produs scos de pe site.');
    }catch(err){
      tog.checked=!published;
      toast(err.message);
    }
  })();
});
$('#prices-published-filter')?.addEventListener('change',renderPrices);
$('#prices-table')?.addEventListener('input',e=>{
  const field=e.target.closest('[data-field]');
  if(!field)return;
  const row=field.closest('.price-row');
  if(!row)return;
  const p=state.products.find(item=>item.id===Number(row.dataset.priceId));
  syncPriceRow(row,p);
});
$('#logout').addEventListener('click',async()=>{try{const response=await fetch('/api/auth/logout',{method:'POST'});if(!response.ok)throw Error();location.replace('/login.html');}catch{toast('Deconectarea nu a reușit. Încearcă din nou.');}});
$('#admin-menu-toggle')?.addEventListener('click',()=>setNavOpen(!document.querySelector('.admin-shell')?.classList.contains('is-nav-open')));
$('#admin-backdrop')?.addEventListener('click',()=>setNavOpen(false));
$('#new-product').addEventListener('click',()=>editor());
$('#close-editor').addEventListener('click',()=>$('#edit-dialog').close());
$('#admin-search').addEventListener('input',render);
$('#admin-category-filter')?.addEventListener('change',()=>{
  const sub=$('#admin-subcategory-filter');
  if(sub)sub.value='';
  render();
});
$('#admin-subcategory-filter')?.addEventListener('change',render);
$('#admin-specs-filter')?.addEventListener('change',render);
$('#prices-search')?.addEventListener('input',renderPrices);
$('#prices-category-filter')?.addEventListener('change',()=>{
  const sub=$('#prices-subcategory-filter');
  if(sub)sub.value='';
  renderPrices();
});
$('#prices-subcategory-filter')?.addEventListener('change',renderPrices);
$('#prices-discount-filter')?.addEventListener('change',renderPrices);
render();
showTab(rememberedTab(),{closeNav:true});
window.addEventListener('hashchange',()=>showTab(rememberedTab(),{closeNav:false}));
if(storageBroken)toast('Stocarea locală nu este disponibilă. Salvarea este blocată.');

})();
