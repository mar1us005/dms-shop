(async()=>{
document.body.classList.add(new URLSearchParams(location.search).get('profile')||location.hash.startsWith('#build=')?'config-boot-builder':'config-boot-picker');
// Configuratorul are propriul schelet de încărcare: eliberăm imediat ecranul „Se încarcă…” al serverului (traducerea textelor construite ulterior o face observatorul i18n).
window.DMSI18n?.pageReady?.();
// configurator.html loads the single canonical configurator stylesheet.
await window.DMSI18n?.ready;
document.body.classList.add('config-clean');
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>new Intl.NumberFormat((window.DMSI18n?.locale||'ro-MD')).format(n);
const STORE_KEY='demotrade-configuration';
const FALLBACK_STEPS=[
  {id:'cpu',name:'Procesor',typeKey:'cpu',required:true},
  {id:'board',name:'Placă de bază',typeKey:'board',required:true},
  {id:'ram',name:'Kit memorie RAM',typeKey:'ram',required:true},
  {id:'gpu',name:'Placă video (opțională)',typeKey:'gpu',required:false},
  {id:'ssd',name:'Stocare',typeKey:'ssd',required:true},
  {id:'psu',name:'Sursă',typeKey:'psu',required:true},
  {id:'case',name:'Carcasă',typeKey:'case',required:true},
  {id:'cooler',name:'Cooler cu aer',typeKey:'cooler',required:true}
];
let products=[],nom={subcategories:[],specifications:[],specificationValues:[],configurator:{steps:[],matches:[]}};
function profileIcon(id){const paths={office:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',gaming:'<path d="M7 7h10c3 0 6 12 3 12-2 0-4-4-5-4H9c-1 0-3 4-5 4-3 0 0-12 3-12Z"/><path d="M8 9v5M5.5 11.5h5M16 10h.01M18 13h.01"/>',custom:'<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="10" cy="18" r="2"/>'};return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(paths[id]||paths.custom)+'</svg>';}
let steps=[],selection={},result=null,seq=0,profile=null,allSteps=[];
function allows(p){const selected=nom.pcProfiles?.find(x=>x.id===profile);return !p.assembly&&selected&&(profile==='custom'||selected.productIds.includes(p.id));}
try{
  selection=JSON.parse(localStorage.getItem(STORE_KEY)||'{}');
  if(!selection||typeof selection!=='object'||Array.isArray(selection))selection={};
}catch{selection={};}

const cart=()=>{try{return JSON.parse(localStorage.getItem('demotrade-demo-cart')||'{}')||{};}catch{return{};}};

function stepKey(step){return String(step.id);}
function typeOf(step){
  if(step.typeKey)return step.typeKey;
  return nom.subcategories.find(s=>s.id===step.subcategoryId)?.typeKey||'';
}
function imageFor(step){
  const proposed=typeOf(step);
  const type=['cpu','gpu','board','ram','ssd','psu','case','cooler','monitor','peripheral','cable'].includes(proposed)?proposed:'cpu';
  return `assets/real-products/${type}.webp`;
}
function productsFor(step){
  if(step.subcategoryId){
    const list=products.filter(p=>p.subcategoryId===step.subcategoryId&&allows(p));
    if(list.length)return list;
  }
  const type=typeOf(step);
  return type?products.filter(p=>p.type===type&&allows(p)):[];
}
function valuesOf(product,specId){
  const ids=Array.isArray(product?.specValueIds)?product.specValueIds:[];
  const recorded=ids.filter(id=>{
    const v=nom.specificationValues.find(x=>x.id===id);
    return v&&v.specificationId===specId;
  });
  if(recorded.length)return recorded;
  const slug=nom.specifications.find(s=>s.id===specId)?.slug;
  const field={socket:'socket','tip-memorie':'ramType','format-placa':'formFactor','format-sursa':'formFactor'}[slug];
  const value=field&&product?.technical?.[field];
  return value?nom.specificationValues.filter(v=>v.specificationId===specId&&String(v.label).trim().toUpperCase()===String(value).trim().toUpperCase()).map(v=>v.id):[];
}
function compatible(step,product,build=selection){
  const chosen={};
  for(const s of steps){const p=s.id===step.id?product:products.find(p=>p.id===build[stepKey(s)]);if(p)chosen[typeOf(s)]=p;}
  const normal=v=>String(v).trim().toUpperCase();
  const equal=(a,b)=>normal(a)===normal(b),accepts=(a,b)=>Array.isArray(b)&&b.some(x=>equal(a,x));
  const pairs=[
   ['cpu','socket','board','socket',equal],['ram','ramType','board','ramType',equal],
   ['ram','modules','board','ramSlots',(a,b)=>a<=b],['ram','capacity','board','maxRam',(a,b)=>a<=b],
   ['board','formFactor','case','boardFormats',accepts],['gpu','length','case','maxGpuLength',(a,b)=>a<=b],
   ['gpu','recommendedPsu','psu','wattage',(a,b)=>a<=b],['psu','formFactor','case','psuFormats',accepts],
   ['cpu','socket','cooler','sockets',accepts],['cooler','height','case','maxCoolerHeight',(a,b)=>a<=b]
  ];
  for(const [a,af,b,bf,test] of pairs){
   if(typeOf(step)!==a&&typeOf(step)!==b)continue;
   if(!chosen[a]||!chosen[b])continue;
   const av=chosen[a]?.technical?.[af],bv=chosen[b]?.technical?.[bf];
   if(av===undefined||av===null||av===''||bv===undefined||bv===null||bv===''||!test(av,bv))return false;
  }
  if(['cpu','board'].includes(typeOf(step))&&chosen.cpu&&chosen.board){const codes=chosen.board.technical?.cpuCodes;if(codes?.length&&!codes.includes(chosen.cpu.code))return false;}
  if(['ssd','board'].includes(typeOf(step))&&chosen.ssd&&chosen.board){const port={NVMe:'nvmeSlots',SATA:'sataPorts'}[chosen.ssd.technical?.interface];if(port&&chosen.board.technical?.[port]!==undefined&&chosen.board.technical[port]<1)return false;}
  for(const m of nom.configurator?.matches||[]){
    const left=steps.find(s=>s.id===m.leftStepId);
    const right=steps.find(s=>s.id===m.rightStepId);
    if(!left||!right)continue;
    const leftId=build[stepKey(left)];
    const rightId=build[stepKey(right)];
    if(step.id===m.rightStepId&&leftId){
      const other=products.find(p=>p.id===leftId);
      if(!other)continue;
      const need=valuesOf(other,m.specId);
      const have=valuesOf(product,m.specId);
      if(!need.length||!have.length)return false;
      if(m.type==='accepts'){
        if(!have.length||!need.every(id=>have.includes(id)))return false;
      }else if(!have.length||!need.some(id=>have.includes(id)))return false;
    }
    if(step.id===m.leftStepId&&rightId){
      const other=products.find(p=>p.id===rightId);
      if(!other)continue;
      const need=valuesOf(product,m.specId);
      const have=valuesOf(other,m.specId);
      if(!need.length||!have.length)return false;
      if(m.type==='accepts'){
        if(!have.length||!need.every(id=>have.includes(id)))return false;
      }else if(!have.length||!need.some(id=>have.includes(id)))return false;
    }
  }
  return true;
}
let previousRows=null,previousService=null,previousQty=null;
function saveSelection(){
  try{localStorage.setItem(STORE_KEY,JSON.stringify(selection));localStorage.setItem('dms-config-extras',JSON.stringify(extras));localStorage.setItem('dms-config-rows',JSON.stringify(activeRows()));localStorage.setItem('dms-config-service-choice',service);localStorage.setItem('dms-config-qty',JSON.stringify(activeQty()));}catch{}
  if(location.hash.startsWith('#build=')&&profile)history.replaceState(null,'',configurationLink());
}
function migrateSelection(){
  const next={};
  for(const step of steps){
    const key=stepKey(step);
    const type=typeOf(step);
    const id=Number(selection[key]||selection[type]||0);
    if(id&&productsFor(step).some(p=>p.id===id))next[key]=id;
  }
  selection=next;
  saveSelection();
}
function enable(){
 $('#add-config').disabled=changePending||!result?.canAdd||!$('#config-ack').checked;
 const hint=$('#config-purchase-hint');if(hint)hint.textContent=!result?'Se verifică selecția…':result.errors.length?'Rezolvă problemele din rezumat înainte de cumpărare.':result.missing.length?'Mai ai de ales '+result.missing.length+' componente obligatorii.':!$('#config-ack').checked?'Citește și confirmă verificările de mai sus.':'Configurația este pregătită pentru coș.';
}
let previousSelection=null,mobileReturnStep=null;
let changePending=false;
function proposalFor(key,id){
 const proposed=id?{[key]:id}:{};
 // Resolve in dependency order so a replacement can update its downstream parts.
 const order=['cpu','board','ram','gpu','ssd','hdd','psu','case','cooler'];
 const ordered=[...steps].sort((a,b)=>(order.indexOf(typeOf(a))<0?99:order.indexOf(typeOf(a)))-(order.indexOf(typeOf(b))<0?99:order.indexOf(typeOf(b))));
 for(const step of ordered){const k=stepKey(step);if(k===key||!selection[k])continue;
  const before=products.find(p=>p.id===selection[k]);
  if(before&&compatible(step,before,proposed)){proposed[k]=before.id;continue;}
  const candidates=productsFor(step).filter(p=>p.stock>(cart()[p.id]||0)&&!p.requestPrice&&!p.b2b&&compatible(step,p,proposed));
  candidates.sort((a,b)=>Math.abs((a.sale??a.price)-(before?.sale??before?.price??0))-Math.abs((b.sale??b.price)-(before?.sale??before?.price??0)));
  if(candidates[0])proposed[k]=candidates[0].id;
 }
 return proposed;
}
async function evaluateBuild(build){
 const response=await fetch('/api/configuration/validate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({selection:build,extras,rows:activeRows(),quantities:Object.fromEntries(Object.entries(activeQty()).filter(([k])=>build[k])),cart:cart(),profile:profile||'custom'})});
 const data=await response.json();if(!response.ok)throw Error(data.error||'Verificarea configurației nu este disponibilă.');return data;
}
function commitBuild(build,message){rememberSelection();selection={...build};saveSelection();$('#config-ack').checked=false;paintSelects();validate();$('#config-feedback').textContent=message;}
async function requestComponent(key,id){
 if(changePending){paintChoices();return;}
 const step=steps.find(s=>stepKey(s)===key),product=products.find(p=>p.id===id);
 if(!step||(id&&(!product||!productsFor(step).some(p=>p.id===id)||product.stock<1||product.requestPrice)))return;
 if((selection[key]||0)===id)return;
 changePending=true;
 enable();
 try{
  const proposed=proposalFor(key,id);
  const changed=steps.filter(s=>stepKey(s)!==key&&(selection[stepKey(s)]||0)!==(proposed[stepKey(s)]||0));
  const needsConfirmation=changed.length>0||(id&&!compatible(step,product));
  if(needsConfirmation){
   const [before,after]=await Promise.all([evaluateBuild(selection),evaluateBuild(proposed)]);
   const dialog=document.createElement('dialog');dialog.className='config-product-preview config-change-dialog';dialog.setAttribute('aria-labelledby','config-change-title');
   dialog.innerHTML='<h2 id="config-change-title">'+(changed.length?'Schimbarea afectează alte componente':'Compatibilitate neconfirmată')+'</h2><p>'+(changed.length?'Verifică înlocuirile propuse înainte de aplicare.':'Compatibilitatea acestei componente nu poate fi confirmată. Verifică avertismentele înainte de a continua.')+'</p><ul>'+changed.map(s=>{const k=stepKey(s),old=products.find(p=>p.id===selection[k]),next=products.find(p=>p.id===proposed[k]);return '<li><strong>'+esc(s.name)+'</strong><p>'+esc(old?.name||'Neselectat')+' → <b>'+esc(next?.name||'De ales — nicio înlocuire cu compatibilitate confirmată')+'</b></p></li>';}).join('')+'</ul><p class="config-preview-price">'+money(before.total)+' → '+money(after.total)+' MDL <small>('+(after.total-before.total>=0?'+':'')+money(Math.round((after.total-before.total)*100)/100)+')</small></p>'+[...after.errors,...after.missing.map(x=>'De ales: '+x),...after.warnings].map(x=>'<p class="config-proposal-warning">'+esc(x)+'</p>').join('')+'<div class="config-dialog-actions"><button type="button" data-cancel>Anulează</button><button type="button" data-confirm>Aplică modificările</button></div>';
   document.body.append(dialog);
   const accepted=await new Promise(resolve=>{dialog.querySelector('[data-cancel]').onclick=()=>dialog.close();dialog.querySelector('[data-confirm]').onclick=()=>dialog.close('apply');dialog.addEventListener('close',()=>resolve(dialog.returnValue==='apply'),{once:true});window.DMSI18n?.prepareOverlay?.(dialog);dialog.showModal();dialog.querySelector('[data-cancel]').focus();});
   dialog.remove();if(!accepted){paintChoices();return;}
  }
  commitBuild(proposed,changed.length?'Modificările confirmate au fost aplicate. Poți anula ultima modificare.':'Componenta a fost actualizată.');
 }catch(error){$('#config-feedback').textContent=error.message;paintChoices();}
 finally{changePending=false;enable();}
}
function rememberSelection(){previousExtras={...extras};previousSelection={...selection};previousRows=JSON.parse(JSON.stringify(rows));previousService=service;previousQty={...quantities};const button=$('#config-undo');if(button)button.disabled=false;}

function paintSelects(){
  for(const step of steps){
    const key=stepKey(step);
    const select=$(`#config-${CSS.escape(key)}`);
    if(!select)continue;
    const current=selection[key]||'';
    const list=productsFor(step);
    const preferred=list.filter(p=>compatible(step,p));
    const rest=list.filter(p=>!preferred.includes(p));
    const options=[...preferred,...rest];
    const soft=preferred.length&&rest.length;
    select.innerHTML=`<option value="">Alege o componentă</option>`+options.map(p=>{
      const ok=compatible(step,p);
      const mark=!ok&&soft?' · poate nu se potrivește':'';
      return `<option value="${p.id}" ${p.stock===0||p.requestPrice?'disabled':''} ${!ok&&soft?'data-soft="1"':''}>${esc(p.name)} — ${p.requestPrice?"Solicită preț":p.b2b?money(p.usdCents/100)+" USD":money(p.sale??p.price)+" MDL"}${p.stock===0?' · Epuizat':''}${mark}</option>`;
    }).join('');
    if(current&&[...select.options].some(o=>o.value===String(current)))select.value=String(current);
    else{select.value='';delete selection[key];}
    const selected=products.find(p=>p.id===Number(select.value));
    const row=select.closest('.config-slot');
    row.querySelector('.config-choice-name').textContent=selected?selected.name:'Nicio componentă selectată';
    row.querySelector('.config-choice-price').textContent=selected?(selected.requestPrice?'Solicită preț':selected.b2b?money(selected.usdCents/100)+' USD':money(selected.sale??selected.price)+' MDL'):'';
    row.querySelector('[data-choose]').textContent=selected?'Schimbă':'Alege';
    row.querySelector('.config-slot-image').src=selected?.image||imageFor(step);
  }
  const progress=$('#config-design-steps');
  if(progress&&profile){paintNavigation();paintChoices();}
}

async function validate(){
  const version=++seq;
  result=null;
  enable();
  try{
    const response=await fetch('/api/configuration/validate',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({selection,extras,rows:activeRows(),quantities:activeQty(),cart:cart(),profile:profile||'custom'})
    });
    const data=await response.json();
    if(version!==seq)return;
    if(!response.ok)throw Error(data.error);
    result=data;
    paintStudio();
    paintTotal();
    paintExtrasSummary(data);
    $('#config-progress').textContent='';
    $('#config-result').innerHTML=(data.errors.length
      ?'<h3 class="errors">Incompatibilități / disponibilitate</h3><ul class="errors">'+data.errors.map(e=>'<li>'+esc(e)+'</li>').join('')+'</ul>'
      :data.missing.length?'':'<h3 class="config-status-ok">Compatibilă conform datelor disponibile</h3>')
      +'<details class="config-validation-details"><summary>Verificări suplimentare ('+data.warnings.length+')</summary><ul class="warnings">'+data.warnings.map(w=>'<li>'+esc(w)+'</li>').join('')+'</ul></details>';
    enable();
  }catch(error){
    if(version===seq)$('#config-result').textContent=error.message;
  }
}

function renderSlots(){
  $('#config-slots').innerHTML=steps.map((step,i)=>{
    const key=stepKey(step);
    const optional=step.required===false?' (opțională)':'';
    const hint=typeOf(step)==='cooler'
      ?'Această versiune verifică coolere cu aer.'
      :'O bucată per selecție; RAM se selectează ca un singur kit.';
    return `<div class="config-slot" id="config-stage-${esc(key)}">
      <img class="config-slot-image" src="${esc(imageFor(step))}" alt="" loading="lazy" width="120" height="100">
      <label for="config-${esc(key)}">${String(i+1).padStart(2,'0')} / ${esc(window.DMSI18n?.entity('configurator','steps.'+step.id,'name',step.name)||step.name)}${optional}</label>
      <select id="config-${esc(key)}" data-step="${esc(key)}" class="config-native-select" tabindex="-1" aria-hidden="true"></select>
      <div class="config-choice"><div><p class="config-choice-name"></p><strong class="config-choice-price"></strong></div><button type="button" data-choose="${esc(key)}" aria-label="Alege: ${esc(window.DMSI18n?.entity('configurator','steps.'+step.id,'name',step.name)||step.name)}">Alege</button></div>
      <small>${hint}</small>
    </div>`;
  }).join('');
  paintSelects();
}
const Extra=window.ConfigExtras;
let extras={};try{extras=Extra.quantities(JSON.parse(localStorage.getItem('dms-config-extras')||'{}'));}catch{}
let extraSections=[],previousExtras=null;
// G1: „Încă un rând” (validat pe server) și serviciul de asamblare (taxa vine din setările publice ale firmei).
let rows={};try{rows=Extra.rows(JSON.parse(localStorage.getItem('dms-config-rows')||'{}'));}catch{rows={};}
let quantities={};try{quantities=Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem('dms-config-qty')||'{}')).filter(([k,v])=>/^[a-zA-Z0-9_-]{1,60}$/.test(k)&&Number.isSafeInteger(v)&&v>1&&v<=10));}catch{quantities={};}
const qtyOf=key=>{const v=quantities[key];return Number.isSafeInteger(v)&&v>=1&&v<=10?v:1;};
const activeQty=()=>Object.fromEntries(Object.entries(quantities).filter(([k,v])=>selection[k]&&v>1));
// prețul unui rând: cu reducere ca pe pagina principală (preț vechi tăiat și procentul)
function priceHtml(p,qty=1){if(p.requestPrice||p.b2b)return '<span class="config-slot-price"><strong>'+esc(displayPrice(p))+'</strong></span>';const now=(p.sale??p.price)*qty,old=p.sale!=null&&p.sale<p.price?p.price*qty:0;return '<span class="config-slot-price'+(old?' has-discount':'')+'">'+(old?'<span class="config-price-was"><del>'+money(old)+' MDL</del><em>−'+Math.round((1-p.sale/p.price)*100)+'%</em></span>':'')+'<strong>'+money(now)+' MDL</strong></span>';}
let service='none';try{service=localStorage.getItem('dms-config-service-choice')==='assembly'?'assembly':'none';}catch{}
let assemblyFeeBani=0;fetch('/api/business').then(r=>r.ok?r.json():{}).then(b=>{assemblyFeeBani=Number(b.assemblyFeeBani)||0;paintSlots();paintTotal();}).catch(()=>{});
const activeRows=()=>Object.fromEntries(Object.entries(rows).filter(([key,ids])=>selection[key]&&Array.isArray(ids)&&ids.length).map(([key,ids])=>[key,ids.slice(0,3)]));
const navOpen=new Set(['components']);
// Inline workspace shares the select/change validation path.
const chooser=document.createElement('section');chooser.className='config-workspace';
chooser.setAttribute('aria-labelledby','config-chooser-title');
chooser.innerHTML='<div class="config-workspace-head"><div><span class="config-workspace-kicker">COMPONENTELE TALE</span><h2 id="config-chooser-title">Alege componenta</h2></div><span id="config-choice-count"></span></div><div class="config-chooser-list"></div>';
$('.config-layout').insertBefore(chooser,$('.config-summary'));
let choosing=null;
function componentSpecs(p){
 const values=(p.specValueIds||[]).map(id=>nom.specificationValues.find(v=>v.id===id)).filter(Boolean);
 const labels=values.map(v=>{const s=nom.specifications.find(s=>s.id===v.specificationId);return s?s.name+': '+v.label:v.label;});
 if(p.technical?.socket&&!labels.some(x=>x.toLowerCase().includes('socket')))labels.unshift('Socket: '+p.technical.socket);
 if(typeof p.technical?.integratedGraphics==='boolean')labels.push(p.technical.integratedGraphics?'Grafică integrată':'Fără grafică integrată');
 const display=x=>{const split=x.indexOf(': ');return split<0?(window.DMSI18n?.t(x)||x):(window.DMSI18n?.spec(x.slice(0,split),nom)||x.slice(0,split))+': '+(window.DMSI18n?.value(x.slice(split+2),nom)||x.slice(split+2));};
 return labels.length?'<ul class="config-spec-chips">'+labels.map(x=>'<li data-config-spec-source="'+esc(x)+'">'+esc(display(x))+'</li>').join('')+'</ul>':'<p>'+esc(window.DMSI18n?.entity('products',p.id,'spec',p.spec)||p.spec||'Specificații în pagina produsului')+'</p>';
}
function displayPrice(p){return p.requestPrice?'Solicită preț':p.b2b?money(p.usdCents/100)+' USD':money(p.sale??p.price)+' MDL';}
const brandFilters={},expandedLists=new Set();let optionLayout='grid',justPicked='';
const listFilters={query:'',stock:true,matching:false,sort:'recommended',min:0,max:0};
let languageDraft;
const comparison=new Map();
const toolsPanel=document.createElement('details');toolsPanel.className='config-tools-panel';
toolsPanel.innerHTML='<summary>Filtre și comparație</summary><div class="config-tools-fields"><label>Caută componente<input type="search" placeholder="Denumire sau cod" data-config-search></label><label>Ordonează<select data-config-sort><option value="recommended">Selectate și compatibile</option><option value="price-up">Preț crescător</option><option value="price-down">Preț descrescător</option></select></label><label><input type="checkbox" data-config-stock> Doar în stoc</label><label><input type="checkbox" data-config-matching> Doar compatibile</label><button type="button" data-config-compare>Compară (0)</button></div>';
chooser.querySelector('.config-chooser-list').before(toolsPanel);
toolsPanel.querySelector('[data-config-search]').oninput=e=>{listFilters.query=e.target.value.trim().toLocaleLowerCase('ro');paintChoices();};
toolsPanel.querySelector('[data-config-sort]').onchange=e=>{listFilters.sort=e.target.value;paintChoices();};
toolsPanel.querySelector('[data-config-stock]').onchange=e=>{listFilters.stock=e.target.checked;paintChoices();};
toolsPanel.querySelector('[data-config-stock]').checked=listFilters.stock;
toolsPanel.querySelector('[data-config-matching]').onchange=e=>{listFilters.matching=e.target.checked;paintChoices();};
function showBuildDialog(title,html){const d=document.createElement('dialog');d.className='config-product-preview';d.setAttribute('aria-label',title);d.innerHTML='<button type="button" class="config-preview-close" aria-label="Închide">'+DMSIcons.svg('x')+'</button><h2>'+esc(title)+'</h2>'+html;document.body.append(d);d.querySelector('.config-preview-close').onclick=()=>d.close();d.addEventListener('close',()=>d.remove(),{once:true});window.DMSI18n?.prepareOverlay?.(d);d.showModal();return d;}
toolsPanel.querySelector('[data-config-compare]').onclick=()=>{
 if(!comparison.size){showBuildDialog('Compară componente','<p>Deschide previzualizarea unui produs și apasă „Adaugă la comparație”. Poți compara până la 3 produse din aceeași subcategorie.</p>');return;}
 const d=showBuildDialog('Compară componente','<div class="config-comparison-grid">'+[...comparison.values()].map(({p,key})=>'<article><img class="config-detail-preview-image" src="'+esc(p.image||imageFor(steps.find(s=>stepKey(s)===key)))+'" alt="'+esc(p.name)+'"><h3>'+esc(p.name)+'</h3><strong>'+esc(displayPrice(p))+'</strong><p>'+esc(p.stock>0?'În stoc':'Stoc epuizat')+'</p>'+componentSpecs(p)+'<button type="button" data-remove-compare="'+p.id+'">Elimină</button></article>').join('')+'</div>');
 d.onclick=e=>{const b=e.target.closest('[data-remove-compare]');if(b){comparison.delete(Number(b.dataset.removeCompare));toolsPanel.querySelector('[data-config-compare]').textContent='Compară ('+comparison.size+')';b.closest('article').remove();if(!comparison.size)d.close();}};
};
chooser.dataset.view='list';
function filterGroup(step,p){
 const type=typeOf(step),technical=p.technical||{};
 const spec=slug=>{const definition=nom.specifications.find(s=>s.slug===slug);return definition?nom.specificationValues.find(v=>v.specificationId===definition.id&&(p.specValueIds||[]).includes(v.id))?.label:'';};
 const capacity=value=>{const match=String(value||'').match(/(\d+(?:[.,]\d+)?)\s*(TB|GB|GO)?/i);if(!match)return 'Nespecificată';const gb=Number(match[1].replace(',','.'))*(match[2]?.toUpperCase()==='TB'?1000:1);return gb>=1000&&gb%1000===0?gb/1000+' TB':gb+' GB';};
 if(type==='board')return String(technical.socket||spec('socket')||'Nespecificat').trim().toUpperCase();
 if(type==='ram')return capacity(spec('capacitate-ram')||technical.capacity);
 if(['ssd','hdd','storage'].includes(type))return capacity(spec('capacitate')||technical.capacity);
 if(type==='psu'){const watts=Number(technical.wattage)||Number(String(spec('putere')||'').match(/\d+/)?.[0]);return watts?watts+' W':'Nespecificată';}
 if(type==='cpu'){const text=(p.brand+' '+p.name).toUpperCase();return text.includes('AMD')?'AMD':text.includes('INTEL')?'Intel':p.brand||spec('producator')||'Altele';}
 if(type==='gpu'){
  const name=p.name.toUpperCase();
  if(/RTX\s*(?:PRO|A\d)/.test(name))return 'NVIDIA RTX PRO';
  const rtx=name.match(/RTX\s*(\d{4})/);if(rtx)return 'RTX '+rtx[1];
  const rx=name.match(/RX\s*(\d{4})/);if(rx)return 'Radeon RX '+rx[1];
  const gtx=name.match(/GTX\s*(\d{3,4})/);if(gtx)return 'GTX '+gtx[1];
  const arc=name.match(/ARC\s*([AB]\d{3})/);if(arc)return 'Intel Arc '+arc[1];
  return 'Alte serii';
 }
 return p.brand||spec('producator')||'Altele';
}
const componentPreview=document.createElement('dialog');
componentPreview.className='config-product-preview is-component-preview';
componentPreview.setAttribute('aria-labelledby','config-preview-title');
componentPreview.innerHTML='<button type="button" class="config-preview-close" aria-label="Închide previzualizarea">'+DMSIcons.svg('x')+'</button><div class="config-preview-layout"><div class="config-preview-media"></div><div class="config-preview-info"><h2 id="config-preview-title"></h2><div class="config-preview-content"></div></div></div>';
document.body.append(componentPreview);
componentPreview.querySelector('.config-preview-close').onclick=()=>componentPreview.close();
componentPreview.addEventListener('click',e=>{if(e.target!==componentPreview)return;const r=componentPreview.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)componentPreview.close();});
function previewMeta(product){const p=document.createElement('p');p.className='config-preview-meta';p.textContent=(product.code?'Cod produs: '+product.code+' · ':'')+(window.DMSStock?window.DMSStock.label(product.stock):(product.stock>0?'În stoc':'Stoc epuizat'));return p;}
function setPreviewPhoto(image,src){
 if(!image||image.getAttribute('src')===src)return;
 image.src=src;
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&!document.body.classList.contains('cms-no-motion'))image.animate([{opacity:.3},{opacity:1}],{duration:180,easing:'cubic-bezier(.2,.7,.2,1)'});
}
chooser.addEventListener('click',e=>{
 const trigger=e.target.closest('.config-option-details>summary');
 if(!trigger)return;
 e.preventDefault();
 const row=trigger.closest('.config-option');
 const product=products.find(p=>p.id===Number(row.querySelector('[data-pick]').dataset.pick));
 if(!product)return;
 componentPreview.querySelector('h2').textContent=product.name;
 const content=componentPreview.querySelector('.config-preview-content');
 const media=componentPreview.querySelector('.config-preview-media'),details=trigger.nextElementSibling.cloneNode(true),image=details.querySelector('.config-detail-preview-image');
 media.replaceChildren();if(image)media.append(image);
 content.replaceChildren(details);
 const price=document.createElement('p');price.className='config-preview-price';price.textContent=displayPrice(product);
 content.prepend(previewMeta(product),price);
 const key=row.querySelector('[data-pick]').dataset.forStep;
 const photos=[...new Set([product.image,...(product.images||[]).map(x=>typeof x==='string'?x:x.url)].filter(Boolean))];
 if(photos.length>1){const gallery=document.createElement('div');gallery.className='config-preview-gallery';gallery.setAttribute('role','group');gallery.setAttribute('aria-label','Fotografii produs');photos.forEach((src,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-label','Fotografia '+(i+1));b.setAttribute('aria-pressed',String(i===0));const img=document.createElement('img');img.src=src;img.alt='';b.append(img);b.onclick=()=>{setPreviewPhoto(image,src);gallery.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));};gallery.append(b);});media.append(gallery);}
 const actions=document.createElement('div');actions.className='config-dialog-actions';
 const choose=document.createElement('button');choose.type='button';choose.textContent=selection[key]===product.id?'Componentă selectată':'Selectează componenta';choose.disabled=selection[key]===product.id||product.stock<1||product.requestPrice;choose.onclick=()=>{componentPreview.close();requestComponent(key,product.id);};
 const compare=document.createElement('button');compare.type='button';compare.textContent=comparison.has(product.id)?'Elimină din comparație':'Adaugă la comparație';
 const feedback=document.createElement('p');feedback.setAttribute('role','status');
 compare.onclick=()=>{if(comparison.has(product.id)){comparison.delete(product.id);compare.textContent='Adaugă la comparație';}else{if(comparison.size>=3){feedback.textContent='Poți compara maximum 3 produse.';return;}if([...comparison.values()].some(x=>x.key!==key||CatalogTemplate.comparisonKey(x.p)!==CatalogTemplate.comparisonKey(product))){feedback.textContent='Compară produse din aceeași subcategorie. Golește comparația curentă din „Filtre și comparație”.';return;}comparison.set(product.id,{p:product,key});compare.textContent='Elimină din comparație';}toolsPanel.querySelector('[data-config-compare]').textContent='Compară ('+comparison.size+')';feedback.textContent=comparison.size+' produse în comparație.';};
 actions.append(choose,compare);content.append(actions,feedback);
 window.DMSI18n?.prepareOverlay?.(componentPreview);
 componentPreview.showModal();
});
function paintChoices(){
 if(!choosing)return;
 chooser.querySelector('h2').textContent='Alege componentele';
 let count=0;
 chooser.querySelector('.config-chooser-list').innerHTML=steps.map(step=>{
  const key=stepKey(step),current=products.find(p=>p.id===Number(selection[key]));
  const all=productsFor(step).filter(p=>!listFilters.matching||compatible(step,p)),brands=[...new Set(all.map(p=>filterGroup(step,p)))].sort((a,b)=>{
   const size=x=>{const n=parseFloat(x);return /TB$/.test(x)?n*1000:n;};
   return ['ram','ssd','hdd','storage','psu'].includes(typeOf(step))&&(Number.isFinite(size(a))||Number.isFinite(size(b)))?(Number.isFinite(size(a))?size(a):Infinity)-(Number.isFinite(size(b))?size(b):Infinity):a.localeCompare(b,'ro',{numeric:true});
  });
  if(brandFilters[key]&&!brands.includes(brandFilters[key]))delete brandFilters[key];
  const list=all.filter(p=>(!brandFilters[key]||filterGroup(step,p)===brandFilters[key])&&(!listFilters.stock||p.stock>0)&&(!listFilters.min||(p.sale??p.price)>=listFilters.min)&&(!listFilters.max||(p.sale??p.price)<=listFilters.max)&&(!listFilters.query||(p.name+' '+(p.code||'')).toLocaleLowerCase('ro').includes(listFilters.query)));
  list.sort((a,b)=>listFilters.sort==='price-up'?(a.sale??a.price)-(b.sale??b.price):listFilters.sort==='price-down'?(b.sale??b.price)-(a.sale??a.price):Number(b.id===current?.id)-Number(a.id===current?.id)||Number(compatible(step,b))-Number(compatible(step,a))||Number(b.stock>0)-Number(a.stock>0));
  count+=list.length;
  const preview=current||list[0];
  return '<section class="config-list-section" id="config-list-'+esc(key)+'" data-section="'+esc(key)+'" aria-labelledby="config-list-title-'+esc(key)+'"><h3 id="config-list-title-'+esc(key)+'">'+esc(window.DMSI18n?.entity('configurator','steps.'+step.id,'name',step.name)||step.name)+'<small>'+(step.required===false?'Opțional':'Obligatoriu')+'</small></h3><div class="config-brand-tabs" aria-label="Filtre '+esc(window.DMSI18n?.entity('configurator','steps.'+step.id,'name',step.name)||step.name)+'">'+['',...brands].map(b=>'<button type="button" data-brand="'+esc(b)+'" data-for-step="'+esc(key)+'" aria-pressed="'+(b===(brandFilters[key]||''))+'">'+esc(b||'Toate')+'</button>').join('')+'</div><div class="config-list-body"><div class="config-list-preview"><img loading="lazy" src="'+esc(preview?.image||imageFor(step))+'" alt="'+esc(preview?.name||step.name)+'"><small>'+(current?'Componenta selectată':'Imagine orientativă')+'</small></div><div class="config-option-list" role="radiogroup" aria-label="'+esc(window.DMSI18n?.entity('configurator','steps.'+step.id,'name',step.name)||step.name)+'">'+list.map(p=>{
   const selected=current?.id===p.id,disabled=p.stock===0||p.requestPrice;
   const delta=current&&!current.b2b&&!p.b2b&&!current.requestPrice&&!p.requestPrice?Math.round(((p.sale??p.price)-(current.sale??current.price))*100)/100:null;
   return '<div class="config-option'+(selected?' is-selected':'')+'"><label><input type="radio" name="pick-'+esc(key)+'" data-pick="'+p.id+'" data-for-step="'+esc(key)+'" '+(selected?'checked ':'')+(disabled?'disabled ':'')+'><img class="config-card-image" src="'+esc(p.image||imageFor(step))+'" alt="" loading="lazy"><span class="config-stock-dot '+(p.stock>0?'in-stock':'')+'" title="'+(p.stock>0?'În stoc':'Stoc epuizat')+'"></span><span class="config-option-name">'+esc(p.name)+(!compatible(step,p)?'<small class="config-fit-warning">Verifică compatibilitatea</small>':'')+'</span><span class="config-option-price" title="'+esc('Preț integral: '+displayPrice(p))+'"><strong>'+esc(displayPrice(p))+'</strong>'+(selected?'<small class="config-selected-label">Selectat</small>':delta!==null?'<small aria-label="'+esc('Diferență: '+(delta>0?'+':'')+money(delta)+' MDL')+'">'+(delta>0?'+':'')+money(delta)+'</small>':'')+'</span></label><details class="config-option-details"><summary aria-label="Previzualizează '+esc(p.name)+'" title="Previzualizare"><svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg></summary><div><img class="config-detail-preview-image" src="'+esc(p.image||imageFor(step))+'" alt="'+esc(p.name)+'" loading="lazy">'+componentSpecs(p)+'<a href="product.html?id='+p.id+'" target="_blank" rel="noopener">Pagina produsului ↗</a></div></details></div>';
  }).join('')+(list.length?'':'<p class="config-empty">Nu sunt produse cu compatibilitate confirmată pentru selecția curentă. Pot lipsi specificațiile tehnice; schimbă selecția sau solicită ajutor.</p>')+'<button type="button" data-pick="" data-for-step="'+esc(key)+'" class="config-choice-clear">Elimină selecția</button></div></div></section>';
 }).join('');
 chooser.querySelectorAll('.config-list-section').forEach((section,index)=>{
  const guides={cpu:['Ce procesor să aleg?','Pornește de la aplicațiile și jocurile folosite. Verifică socketul și compatibilitatea cu placa de bază.'],board:['Ce placă de bază să aleg?','Verifică socketul procesorului, tipul memoriei, conectorii și formatul acceptat de carcasă.'],ram:['Câtă memorie îmi trebuie?','Alege capacitatea după aplicațiile folosite și verifică tipul DDR, numărul de module și limita plăcii de bază.'],gpu:['Ce placă video să aleg?','Alege în funcție de jocuri, aplicații și rezoluția monitorului. Compară memoria video și performanța; verifică puterea sursei și spațiul din carcasă.'],ssd:['Ce stocare să aleg?','Alege capacitatea după fișierele și jocurile tale. Verifică interfața SATA sau NVMe și sloturile disponibile.'],psu:['Ce sursă să aleg?','Verifică puterea recomandată pentru componente, conectorii necesari și formatul acceptat de carcasă.'],case:['Ce carcasă să aleg?','Verifică formatul plăcii de bază, lungimea plăcii video, înălțimea coolerului și ventilația.'],cooler:['Ce cooler să aleg?','Verifică socketul procesorului, necesarul de răcire și spațiul disponibil în carcasă.']};
  const guide=guides[typeOf(steps[index])]||['Cum aleg componenta?','Compară specificațiile, prețul și compatibilitatea cu restul configurației.'];
  const head=document.createElement('div');head.className='config-category-heading';const heading=section.querySelector('h3');heading.before(head);head.append(heading);const catIcon=document.createElement('i');catIcon.className='config-cat-icon';catIcon.setAttribute('aria-hidden','true');catIcon.innerHTML=DMSIcons.svg({cpu:'cpu',board:'board',ram:'ram',gpu:'chip',ssd:'drive',psu:'bolt',case:'pc',cooler:'fan'}[typeOf(steps[index])]||'spark',22);head.prepend(catIcon);
  const helper=document.createElement('details');helper.className='config-category-guide';helper.innerHTML='<summary>'+esc(guide[0])+'</summary><p>'+esc(guide[1])+'</p>';head.append(helper);
  section.querySelectorAll('.config-option').forEach(row=>{const all=[...row.querySelectorAll('.config-spec-chips li')],useful=all.filter(c=>!/^Producător:|^Cod producător:/i.test(c.dataset.configSpecSource||c.textContent)),chips=(useful.length?useful:all).slice(0,3);if(chips.length){const line=document.createElement('small');line.className='config-row-spec';line.textContent=chips.map(c=>c.textContent).join(' · ');row.querySelector('.config-option-name').append(line);}});
 });
 chooser.querySelector('#config-choice-count').hidden=true;
 chooser.querySelectorAll('.config-list-section').forEach(section=>{
  const key=section.dataset.section,count=section.querySelectorAll('.config-option').length;
  const views=document.createElement('div');views.className='config-view-toggle';views.setAttribute('role','group');views.setAttribute('aria-label','Mod de afișare');views.innerHTML=[['list','Listă'],['grid','Grilă']].map(([v,l])=>'<button type="button" data-layout="'+v+'" aria-pressed="'+(optionLayout===v)+'" aria-label="'+l+'" title="'+l+'">'+DMSIcons.svg(v,18)+'</button>').join('');const tabs=section.querySelector('.config-brand-tabs');if(tabs)tabs.append(views);else section.querySelector('.config-list-body').before(views);
  section.querySelector('h3 small').textContent+=' · '+count+(count===1?' opțiune':' opțiuni');
  if(!selection[key])section.querySelector('.config-choice-clear')?.remove();
  const resetFilters=()=>{listFilters.query='';listFilters.stock=false;listFilters.matching=false;delete brandFilters[key];chooser.querySelector('[data-config-search]').value='';toolsPanel.querySelector('[data-config-stock]').checked=false;toolsPanel.querySelector('[data-config-matching]').checked=false;paintChoices();};
  const empty=section.querySelector('.config-empty');
  if(empty){empty.textContent='Nicio componentă nu corespunde filtrelor curente. Compatibilitatea poate fi neconfirmată din cauza specificațiilor lipsă.';const actions=document.createElement('div');actions.className='config-empty-actions';const show=document.createElement('button');show.type='button';show.textContent='Vezi toate opțiunile';show.onclick=resetFilters;const help=document.createElement('button');help.type='button';help.dataset.openChat='';help.textContent='Cere ajutor';actions.append(show,help);empty.after(actions);}
  if(selection[key]&&!section.querySelector('input:checked')){const note=document.createElement('button');note.type='button';note.className='config-filtered-selection';note.textContent='Componenta selectată este ascunsă de filtre. Arată toate opțiunile';note.onclick=resetFilters;section.querySelector('.config-brand-tabs').after(note);}
 });
 // Rândul tocmai ales primește o confirmare scurtă (restul listei se redesenează fără animație).
 if(justPicked){const row=chooser.querySelector('.config-option.is-selected input[data-pick="'+CSS.escape(justPicked)+'"]')?.closest('.config-option');if(row){row.classList.add('just-picked');justPicked='';}}
 // B1: listele lungi arată primele 6 opțiuni (plus cea aleasă); restul la cerere.
 chooser.querySelectorAll('.config-list-section').forEach(section=>{const key=section.dataset.section,rows=section.querySelectorAll('.config-option');if(rows.length<=24||expandedLists.has(key)||listFilters.query)return;section.classList.add('is-folded');const more=document.createElement('button');more.type='button';more.className='config-show-all';more.textContent='Arată toate opțiunile ('+rows.length+')';more.onclick=()=>{expandedLists.add(key);section.classList.remove('is-folded');more.remove();};section.querySelector('.config-option-list').append(more);});
 paintStudio();
}
let studioExtra=null;
function setupStudio(){
 document.body.classList.add('config-studio');
 const layout=$('.config-layout'),summary=$('.config-summary'),visual=$('.config-build-visual');
 const sidebar=document.createElement('div');sidebar.className='config-studio-sidebar';layout.append(sidebar);
 // bonul nu are derulare proprie: dacă încape, stă sub antet; dacă e mai înalt decât ecranul, se fixează de capătul lui de jos
 const fitSidebar=()=>{const head=Math.max(0,document.getElementById('shop-header')?.getBoundingClientRect().bottom||0);sidebar.style.setProperty('--studio-sidebar-top',Math.min(head+16,innerHeight-16-sidebar.getBoundingClientRect().height)+'px');};let fitQueued=false;addEventListener('scroll',()=>{if(fitQueued)return;fitQueued=true;requestAnimationFrame(()=>{fitQueued=false;fitSidebar();});},{passive:true});
 new ResizeObserver(fitSidebar).observe(sidebar);addEventListener('resize',fitSidebar);
 const scene=document.createElement('section');scene.className='config-studio-scene';scene.setAttribute('aria-label','Vizualizarea configurației');
 scene.innerHTML='<details class="studio-visual-toggle"'+(innerWidth>900?' open':'')+'><summary id="studio-case-title">Vizualizare sistem</summary><div class="studio-case-stage"></div><p class="studio-scene-note">Punctele indică categoriile, nu poziția exactă a pieselor.</p></details><details class="studio-performance-toggle"><summary>Consum estimat</summary><div id="studio-metrics"></div></details>';
 const stage=scene.querySelector('.studio-case-stage');stage.append($('#config-build-image'));
 const hotspots=document.createElement('div');hotspots.id='studio-hotspots';stage.append(hotspots);
 visual.hidden=true;
 sidebar.append(summary,scene);
 // Reuse the original controls and handlers; only their presentation is reorganized.
 const content=summary.querySelector('.config-summary-content'),parts=summary.querySelector('.config-build-details'),purchase=summary.querySelector('.config-purchase'),save=summary.querySelector('.config-save-panel');
 const head=document.createElement('header');head.className='studio-summary-head';head.append(summary.querySelector('h2'),$('#config-total'));
 const progress=document.createElement('div');progress.id='studio-summary-progress';
 const next=document.createElement('button');next.type='button';next.className='studio-next-component';next.textContent='Alege următoarea componentă →';next.onclick=()=>{const missing=steps.find(s=>s.required!==false&&!selection[stepKey(s)]);if(missing){activateStep(stepKey(missing));requestAnimationFrame(()=>document.getElementById('config-list-'+stepKey(missing))?.scrollIntoView({block:'start',behavior:studioScrollBehavior()}));}};
 const checks=document.createElement('details');checks.className='studio-build-options';checks.innerHTML='<summary>Verificări și opțiuni <span id="studio-fit-status" role="status"></span></summary>';
 const actions=document.createElement('div');actions.className='studio-summary-actions';
 const saveButton=document.createElement('button');saveButton.type='button';saveButton.textContent='Salvează';saveButton.setAttribute('aria-expanded','false');saveButton.setAttribute('aria-controls','studio-save-options');save.id='studio-save-options';save.hidden=true;saveButton.onclick=()=>{const open=save.hidden||!save.open;save.hidden=!open;save.open=open;saveButton.setAttribute('aria-expanded',String(open));if(open)save.querySelector('input').focus();};save.addEventListener('toggle',()=>saveButton.setAttribute('aria-expanded',String(!save.hidden&&save.open)));
 const compare=document.createElement('button');compare.type='button';compare.textContent='Compară';compare.onclick=()=>toolsPanel.querySelector('[data-config-compare]').click();// Încarcă și Trimite refolosesc acțiunile din panoul de salvare (cont, dispozitiv, cod sau fișier, link, e-mail).
 const loadButton=document.createElement('button');loadButton.type='button';loadButton.textContent='Încarcă';loadButton.onclick=()=>{const d=showBuildDialog('Încarcă o configurație','<p>Alege de unde. Prețurile, stocul și compatibilitatea se reverifică la deschidere.</p><div class="config-dialog-options"><button type="button" data-load="account">Din contul meu</button><button type="button" data-load="local">De pe acest dispozitiv</button><button type="button" data-load="code">Din cod, link sau fișier</button></div>');d.addEventListener('click',e=>{const o=e.target.closest('[data-load]');if(!o)return;d.close();if(o.dataset.load==='local')save.querySelector('[data-local-load]').click();else if(o.dataset.load==='code')save.querySelector('[data-build-import]').click();else{save.hidden=false;save.open=true;saveButton.setAttribute('aria-expanded','true');save.querySelector('[data-build-action=load]').click();save.scrollIntoView({block:'nearest',behavior:studioScrollBehavior()});}});};
 const sendButton=document.createElement('button');sendButton.type='button';sendButton.textContent='Trimite';sendButton.onclick=()=>{const url=configurationLink(),d=showBuildDialog('Trimite configurația','<p>Linkul conține doar piesele alese, fără date personale.</p><label>Linkul configurației<input readonly data-send-link></label><div class="config-dialog-options"><button type="button" data-send="copy">Copiază linkul</button><a data-send="mail">Trimite pe e-mail</a>'+(navigator.share?'<button type="button" data-send="share">Alte aplicații</button>':'')+'</div><p role="status"></p>');const input=d.querySelector('[data-send-link]'),message=d.querySelector('[role=status]');input.value=url;input.onclick=()=>input.select();d.querySelector('[data-send=mail]').href='mailto:?subject='+encodeURIComponent('Configurația mea DMS')+'&body='+encodeURIComponent(url+'\nPrețurile și stocurile se verifică la deschidere.');d.addEventListener('click',async e=>{const o=e.target.closest('button[data-send]');if(!o)return;if(o.dataset.send==='copy'){try{await navigator.clipboard.writeText(url);message.textContent='Link copiat.';}catch{input.focus();input.select();message.textContent='Copierea automată nu este disponibilă. Copiază linkul selectat.';}}else{try{await navigator.share({title:'Configurația mea DMS',url});}catch{}}});};
 const resetButton=document.createElement('button');resetButton.type='button';resetButton.onclick=()=>$('#reset-config').click();
 [[saveButton,'save','Salvează'],[resetButton,'reset','Resetează'],[loadButton,'upload','Încarcă'],[sendButton,'send','Trimite']].forEach(([b,icon,label])=>{b.innerHTML=DMSIcons.svg(icon,18)+'<span>'+label+'</span>';});
 actions.append(saveButton,resetButton,loadButton,sendButton);
 const caseCard=document.createElement('figure');caseCard.className='config-case-card';caseCard.innerHTML='<img alt="" width="240" height="240" decoding="async"><figcaption id="config-case-caption"></figcaption>';sidebar.prepend(caseCard);
 const stockSwitch=document.createElement('label');stockSwitch.className='config-stock-switch';stockSwitch.innerHTML='<span>Toate pozițiile</span><input type="checkbox" role="switch" data-stock-switch><span>Doar în stoc</span>';stockSwitch.querySelector('input').onchange=e=>{const box=toolsPanel.querySelector('[data-config-stock]');box.checked=e.target.checked;box.onchange?.({target:box});};
 Array.from(content.children).filter(node=>node!==parts&&node!==save&&node!==visual).forEach(node=>checks.append(node));
 checks.append(visual,purchase.querySelector('.check-label'),$('#config-purchase-hint'));
 parts.open=true;content.replaceChildren(head,progress,parts,next,actions,save,checks);sidebar.prepend(scene);summary.append(purchase,purchase.querySelector('.config-return-parts'));
 summary.querySelector('.config-return-parts').onclick=()=>chooser.scrollIntoView({block:'start',behavior:studioScrollBehavior()});
 scene.addEventListener('click',e=>{if(e.target.closest('[data-studio-power]'))showStudioPower();});
 chooser.prepend($('#config-design-steps'));
 const hero=$('.config-design-hero');
 hero.querySelector('h1').textContent='Construiește-ți PC-ul';
 hero.querySelector('p').remove();hero.querySelector('.config-hero-tags')?.remove();
 const indicator=hero.querySelector('.eyebrow');indicator.dataset.currentProfile=profile;indicator.textContent=nom.pcProfiles.find(p=>p.id===profile)?.name||profile;hero.querySelector('h1').after(indicator);
 const stats=document.createElement('div');stats.id='studio-hero-stats';hero.append(stats);hero.append(stockSwitch);
 const controls=document.createElement('div');controls.className='studio-step-controls';controls.innerHTML='<button type="button" data-studio-prev aria-label="Etapa anterioară">Înapoi</button><span id="studio-step-label"></span><button type="button" data-studio-next aria-label="Etapa următoare">Înainte</button>';
 const toolbar=document.createElement('div');toolbar.className='studio-toolbar';toolsPanel.before(toolbar);toolbar.append(controls,toolsPanel);
 const quick=document.createElement('div');quick.className='studio-quick-filters';quick.append(toolsPanel.querySelector('label:has([data-config-search])'),toolsPanel.querySelector('label:has([data-config-sort])'));
 quick.querySelectorAll('label').forEach(label=>{const text=label.firstChild;if(text?.nodeType===Node.TEXT_NODE){const caption=document.createElement('span');caption.className='sr-only';caption.textContent=text.textContent;text.replaceWith(caption);}});
 const listHead=chooser.querySelector('.config-workspace-head');toolbar.after(listHead);listHead.append(quick);listHead.prepend(toolbar);
 controls.onclick=e=>{const button=e.target.closest('button');if(!button||!choosing)return;const index=steps.indexOf(choosing),next=index+(button.hasAttribute('data-studio-next')?1:-1);if(steps[next])activateStep(stepKey(steps[next]));};
 document.addEventListener('click',e=>{const b=e.target.closest('[data-extra-stage]');if(!b)return;studioExtra=b.dataset.extraStage;paintStudio();});
 setupSlots();
}
// G1 / C1: ansamblul e o listă completă (Componente, Suplimente, Servicii) cu meniu lateral pe subgrupe și stare;
// fiecare rând are acțiuni mici (Schimbă, Încă un rând, Compară, Favorite). „Alege” deschide pagina de alegere (?pick=...)
// cu cardurile și filtrele din catalog; „Ce să aleg?” deschide un ghid. Bonul e compact: coș, 1 clic, cont, PDF, resetare.
const stepIcons={cpu:'cpu',board:'board',ram:'ram',gpu:'chip',ssd:'drive',hdd:'drive',storage:'drive',psu:'bolt',case:'pc',cooler:'fan'};
const groupIcons={software:'spark',peripherals:'pc',furniture:'store',accessories:'bag'};
let slotTab='components',navTarget='',pickSpecs={},pickSpecStep='',navLock=0;
// linia de citire: puțin sub antet (dacă e vizibil) sau sub bara de secțiuni de pe telefon
function readingLine(panel){const nav=panel.querySelector('.config-tabs'),horizontal=getComputedStyle(nav).flexDirection!=='column';if(horizontal)return nav.getBoundingClientRect().bottom+24;const header=document.getElementById('shop-header')?.getBoundingClientRect().bottom||0;return Math.max(0,header)+40;}
// după un clic în meniu, evidențierea rămâne pe categoria aleasă până când utilizatorul derulează el însuși
function lockNav(){navLock=Infinity;const release=e=>{if(e.type==='keydown'&&!['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(e.key))return;navLock=0;['wheel','touchstart','keydown'].forEach(t=>removeEventListener(t,release));};['wheel','touchstart','keydown'].forEach(t=>addEventListener(t,release,{passive:true}));}
const stocked=()=>extraSections.filter(x=>products.some(p=>!p.assembly&&x.subcategoryIds.includes(p.subcategoryId)));
function currentPick(){
 const q=new URLSearchParams(location.search),value=q.get('pick');if(!value||!profile)return null;
 if(value.startsWith('extra:')){const id=value.slice(6);return extraSections.some(x=>x.id===id)?{extra:id}:null;}
 const step=steps.find(x=>stepKey(x)===value);if(!step)return null;
 const row=q.get('row');return {key:value,step,row:row!==null&&/^[0-2]$/.test(row)?Number(row):null};
}
function pickUrl(value,row){const url=new URL(location.href);url.searchParams.set('pick',value);if(row===undefined||row===null)url.searchParams.delete('row');else url.searchParams.set('row',row);return url.pathname+url.search+url.hash;}
function builderUrl(){const url=new URL(location.href);url.searchParams.delete('pick');url.searchParams.delete('row');return url.pathname+url.search+url.hash;}
function openPick(value,row){history.pushState({dmsPick:true},'',pickUrl(value,row));renderMode();scrollTo({top:0,behavior:'instant'});}
function closePick(){if(history.state?.dmsPick)history.back();else{history.replaceState(null,'',builderUrl());renderMode();}}
function afterPick(control){const pick=currentPick(),id=Number(control?.dataset.pick);if(pick&&pick.key&&pick.row===null&&id&&Number(selection[pick.key])===id)closePick();}
function stepName(step){return window.DMSI18n?.entity('configurator','steps.'+step.id,'name',step.name)||step.name;}
function extraName(section){return window.DMSI18n?.entity('configurator','extras.'+section.id,'name',section.name)||section.name;}
function qtyControl(key,p){const n=qtyOf(key),max=Math.max(1,Math.min(10,Number(p.stock)||1));return '<span class="config-qty" data-qty-key="'+esc(key)+'"><button type="button" data-qty-step="-1" aria-label="Mai puțin"'+(n<=1?' disabled':'')+'>'+DMSIcons.svg('minus',15)+'</button><input type="number" inputmode="numeric" min="1" max="'+max+'" value="'+n+'" aria-label="Cantitate: '+esc(p.name)+'"><button type="button" data-qty-step="1" aria-label="Mai mult"'+(n>=max?' disabled':'')+'>'+DMSIcons.svg('plus',15)+'</button></span>';}
function partLine(p,step,key){return '<span class="config-slot-thumb"><img src="'+esc(p.image||(step?imageFor(step):''))+'" alt="" loading="lazy"></span><span class="config-slot-text"><strong>'+esc(p.name)+'</strong><small>'+window.DMSStock.html(p.stock)+'</small></span>'+(key?qtyControl(key,p):'<span class="config-qty is-fixed">1 buc.</span>')+priceHtml(p,key?qtyOf(key):1);}
function tools(key,step,p,rowIndex){
 const name=esc(p.name),extraCount=(rows[key]||[]).length;
 return '<div class="config-slot-tools"><div class="config-tools-main">'
  +'<a class="config-tool-change" href="'+esc(pickUrl(key,rowIndex))+'" data-open-pick="'+esc(key)+'"'+(rowIndex!==undefined?' data-row="'+rowIndex+'"':'')+' aria-label="Schimbă: '+name+'">'+DMSIcons.svg('swap',16)+'<span>Schimbă</span></a>'
  +(rowIndex===undefined?(extraCount<3?'<a class="config-tool-add" href="'+esc(pickUrl(key,extraCount))+'" data-open-pick="'+esc(key)+'" data-row="'+extraCount+'" aria-label="Adaugă încă un rând: '+esc(stepName(step))+'">'+DMSIcons.svg('plus',16)+'<span>Adaugă</span></a>':'<span class="config-tool-add is-full" title="Maximum 3 rânduri suplimentare">'+DMSIcons.svg('check',16)+'<span>Maxim</span></span>')
   :'<button type="button" class="config-tool-add" data-remove-row="'+esc(key)+'" data-index="'+rowIndex+'" aria-label="Elimină: '+name+'">'+DMSIcons.svg('x',16)+'<span>Elimină</span></button>')
  +'</div><div class="config-tools-icons">'
  +'<button type="button" class="config-tool" data-preview-product="'+p.id+'" data-for-step="'+esc(key)+'" title="Vizualizează" aria-label="Vizualizează: '+name+'">'+DMSIcons.svg('eye',17)+'</button>'
  +'<button type="button" class="config-tool" data-compare="'+p.id+'" title="Compară" aria-label="Compară: '+name+'" aria-pressed="false">'+DMSIcons.svg('compare',17)+'<span class="sr-only">Compară</span></button>'
  +'<button type="button" class="config-tool" data-favorite="'+p.id+'" title="Favorite" aria-label="Favorite: '+name+'">'+DMSIcons.svg('heart',17)+'</button>'
  +'</div></div>';
}
function navItem(target,label,state,note=''){return '<a class="config-nav-item" href="#'+esc(target)+'" data-nav-target="'+esc(target)+'"><span class="config-nav-dot is-'+state+'" aria-hidden="true">'+(state==='ok'?DMSIcons.svg('check',11):'')+'</span><span>'+esc(label)+'</span>'+(note?'<small>'+esc(note)+'</small>':'')+'<span class="sr-only">'+(state==='ok'?' (aleasă)':state==='miss'?' (lipsește)':' (opțională)')+'</span></a>';}
function extrasIn(group){return Object.keys(extras).filter(id=>{const sec=Extra.sectionFor(products.find(p=>p.id===Number(id))||{},extraSections);return sec&&(group==='software'?sec.group==='software':sec.group!=='software');}).length;}
function paintNavTree(){
 const navRoot=document.querySelector('.config-slots-panel .config-tabs');if(!navRoot)return;let nav=navRoot.querySelector('.config-nav-body');if(!nav){nav=document.createElement('div');nav.className='config-nav-body';navRoot.prepend(nav);}
 const comps=steps.filter(s=>selection[stepKey(s)]).length+Object.values(rows).reduce((n,l)=>n+(l||[]).filter(Boolean).length,0);
 nav.innerHTML=[['components','Componente',comps,'cpu'],['software','Soft',extrasIn('software'),'spark'],['extras','Accesorii',extrasIn('accessories'),'bag'],['services','Servicii',service==='assembly'?1:0,'pc']].map(([id,label,n,icon])=>'<div class="config-nav-group"><a href="#config-panel-'+id+'" data-tab="'+id+'"><span class="config-nav-icon" aria-hidden="true">'+DMSIcons.svg(icon,18)+'</span><span>'+label+'</span>'+(n?'<b>'+n+'</b>':'')+'</a></div>').join('');
 markTab();
}
function paintSlots(){
 const panel=document.querySelector('.config-slots-panel');if(!panel||!profile)return;
 const extrasShown=stocked();
 panel.querySelector('.config-slot-list').innerHTML=steps.map(step=>{
  const key=stepKey(step),p=products.find(x=>x.id===Number(selection[key])),extra=(rows[key]||[]).map(id=>products.find(x=>x.id===id)).filter(Boolean),icon=DMSIcons.svg(stepIcons[typeOf(step)]||'spark',22);
  return '<div class="config-slot-row" id="config-slot-'+esc(key)+'" data-slot="'+esc(key)+'"><span class="config-cat-icon" aria-hidden="true">'+icon+'</span><span class="config-slot-name">'+esc(stepName(step))+'<button type="button" class="config-slot-help" data-guide="'+esc(key)+'">Ce să aleg?</button></span>'
   +(p?'<div class="config-slot-part">'+partLine(p,step,key)+'</div>'+tools(key,step,p)
     :'<div class="config-slot-empty"><i aria-hidden="true">'+icon+'</i><span>Nu e aleasă</span></div><a class="config-slot-action is-primary" href="'+esc(pickUrl(key))+'" data-open-pick="'+esc(key)+'">'+DMSIcons.svg('plus',16)+'<span>Alege</span></a>')
   +extra.map((x,i)=>'<div class="config-slot-part is-extra">'+partLine(x,step)+'</div>'+tools(key,step,x,i)).join('')
   +'</div>';
 }).join('');
 const extraRow=section=>{
  const chosen=Object.entries(extras).map(([id,qty])=>({p:products.find(x=>x.id===Number(id)),qty})).filter(x=>x.p&&Extra.sectionFor(x.p,extraSections)?.id===section.id),icon=DMSIcons.svg(groupIcons[section.group]||'spark',22);
  return '<div class="config-slot-row" id="config-extra-slot-'+esc(section.id)+'"><span class="config-cat-icon" aria-hidden="true">'+icon+'</span><span class="config-slot-name">'+esc(extraName(section))+'</span>'
   +(chosen.length?'<div class="config-slot-part is-list">'+chosen.map(x=>'<span class="config-slot-text"><strong>'+esc(x.p.name)+(x.qty>1?' × '+x.qty:'')+'</strong></span>').join('')+'</div><a class="config-slot-action" href="'+esc(pickUrl('extra:'+section.id))+'" data-open-pick="extra:'+esc(section.id)+'">'+DMSIcons.svg('swap',16)+'<span>Schimbă</span></a>'
     :'<div class="config-slot-empty"><i aria-hidden="true">'+icon+'</i><span>Nu e ales nimic</span></div><a class="config-slot-action is-primary" href="'+esc(pickUrl('extra:'+section.id))+'" data-open-pick="extra:'+esc(section.id)+'">'+DMSIcons.svg('plus',16)+'<span>Alege</span></a>')+'</div>';
 };
 const soft=extrasShown.filter(x=>x.group==='software'),acc=extrasShown.filter(x=>x.group!=='software');
 panel.querySelector('.config-soft-slots').innerHTML=soft.length?soft.map(extraRow).join(''):'<p class="config-slot-note">Programele (Windows, Office) apar aici imediat ce sunt în catalog.</p>';
 panel.querySelector('.config-extra-slots').innerHTML=acc.length?acc.map(extraRow).join(''):'<p class="config-slot-note">Nu sunt accesorii disponibile acum.</p>';
 const fee=assemblyFeeBani?money(assemblyFeeBani/100)+' MDL':'';
 panel.querySelector('.config-service-options').innerHTML=[['none','Fără asamblare','Primești componentele în cutii, gata de montat.',''],['assembly','Asamblare și testare','Montăm componentele, pornim și testăm PC-ul înainte de predare.',fee]].map(([value,title,text,price])=>'<label class="config-service'+(service===value?' is-on':'')+'"><input type="radio" name="config-service" value="'+value+'"'+(service===value?' checked':'')+'><span class="config-service-mark" aria-hidden="true"></span><span><strong>'+title+'</strong><small>'+text+'</small></span>'+(price?'<b>'+price+'</b>':'<b>Gratuit</b>')+'</label>').join('');
 const list=panel.querySelector('.config-slot-list');if(typeof Shop!=='undefined'){Shop.bindCards(list,products);Shop.refreshCompare?.();}
 window.CustomerTools?.refresh?.();
 paintNavTree();
}
function paintTotal(){queueMicrotask(paintReceipt);
 const fee=service==='assembly'?assemblyFeeBani/100:0,total=result?Math.round((result.total+fee)*100)/100:null;
 if(total!==null){const box=$('#config-total');if(box)box.innerHTML='<span>Total</span><strong>'+money(total)+' MDL</strong>';if($('#config-mobile-total'))$('#config-mobile-total').textContent=money(total)+' MDL';}
 const line=$('#config-service-line');if(line){line.hidden=!fee;line.innerHTML='<span>Asamblare și testare</span><b>'+money(fee)+' MDL</b>';}
 const quick=document.querySelector('.config-one-click');if(quick){quick.disabled=!result?.canAdd;quick.dataset.oneClickConfig=JSON.stringify({profile,selection,extras,rows:activeRows(),quantities:activeQty(),service});quick.dataset.oneClickTitle='Configurație PC '+(nom.pcProfiles?.find(p=>p.id===profile)?.name||'');quick.dataset.oneClickPrice=total!==null?money(total)+' MDL':'';quick.dataset.oneClickImage=document.querySelector('.config-case-card img')?.src||'';}
 paintNavTree();
}
// Pagina de alegere: aceleași carduri și filtre de specificații ca în catalog; „Selectează” în loc de cumpărare.
const cardContext=()=>({esc:Shop.esc,visual:Shop.visual,categories:Shop.categories,accentTag:Shop.accentTag,stockLabel:Shop.stockLabel,money:Shop.money,price:Shop.price});
function paintPickSpecs(step,base){
 const box=document.querySelector('.config-pick-specs');if(!box)return;
 if(pickSpecStep!==stepKey(step)){pickSpecStep=stepKey(step);pickSpecs={};}
 const facets=(window.DMSComponents?.catalogSpecFacets(base,nom)||[]).map(f=>({...f,options:f.options.filter(o=>o.count)})).filter(f=>f.options.length>1);
 box.innerHTML=facets.map(f=>{const active=new Set(window.DMSComponents.catalogSpecSelection(pickSpecs['s_'+f.id]));return '<fieldset><legend>'+esc(window.DMSI18n?.spec?.(f.name,nom)||f.name)+'</legend>'+f.options.map(o=>'<label class="config-check"><input type="checkbox" data-spec="'+f.id+'" value="'+o.id+'"'+(active.has(o.id)?' checked':'')+'><span>'+esc(window.DMSI18n?.value?.(o.label,nom)||o.label)+'</span><small>'+o.count+'</small></label>').join('')+'</fieldset>';}).join('');
}
function paintPickGrid(pick){
 let grid=chooser.querySelector('.config-pick-grid');if(!grid){grid=document.createElement('div');grid.className='config-pick-grid shop-grid';chooser.querySelector('.config-chooser-list').before(grid);}
 if(!window.DMSComponents?.catalogHomeCard||typeof Shop==='undefined'){chooser.classList.remove('has-pick-grid');return;}
 chooser.classList.add('has-pick-grid');
 const step=pick.step,key=pick.key,current=Number(pick.row!==null?(rows[key]||[])[pick.row]:selection[key])||0,base=productsFor(step);
 paintPickSpecs(step,base);
 const matches=window.DMSComponents.catalogSpecPredicate(pickSpecs,nom),priceOf=p=>p.sale??p.price;
 const list=base.filter(p=>matches(p)&&(!listFilters.stock||p.stock>0)&&(!listFilters.min||priceOf(p)>=listFilters.min)&&(!listFilters.max||priceOf(p)<=listFilters.max)&&(!listFilters.query||(p.name+' '+(p.code||'')).toLocaleLowerCase('ro').includes(listFilters.query))&&(!listFilters.matching||compatible(step,p)));
 list.sort((a,b)=>listFilters.sort==='price-up'?priceOf(a)-priceOf(b):listFilters.sort==='price-down'?priceOf(b)-priceOf(a):Number(b.id===current)-Number(a.id===current)||Number(compatible(step,b))-Number(compatible(step,a))||Number(b.stock>0)-Number(a.stock>0));
 grid.innerHTML=list.length?list.map(p=>window.DMSComponents.catalogHomeCard(p,cardContext())).join(''):'<p class="config-slot-note">Niciun produs nu corespunde filtrelor. Resetează filtrele ca să vezi toate opțiunile.</p>';
 [...grid.children].forEach((card,i)=>{const p=list[i];if(!p)return;const ok=compatible(step,p),on=p.id===current,acts=card.querySelector('.rail-actions');if(!acts)return;
  acts.innerHTML='<button type="button" class="config-select'+(on?' is-on':'')+'" data-pick="'+p.id+'" data-for-step="'+esc(key)+'"'+(p.stock<1||p.requestPrice?' disabled':'')+'>'+(on?DMSIcons.svg('check',18)+'<span>Selectat</span>':'<span>Selectează</span>')+'</button>';
  if(on)card.classList.add('is-config-current');
  if(!ok){const note=document.createElement('p');note.className='config-card-fit';note.textContent='Nu se potrivește cu configurația; la selectare îți propunem înlocuirile.';acts.before(note);}
 });
 Shop.bindCards(grid,list);window.DMSI18n?.apply?.(grid);
 $('#config-pick-count').textContent=list.length+' din '+base.length+' produse';
}
function renderMode(){
 const pick=currentPick();document.body.classList.toggle('config-mode-pick',!!pick);document.body.classList.toggle('config-mode-build',!pick);
 if(pick){
  if(pick.extra){studioExtra=pick.extra;paintStudio();chooser.classList.remove('has-pick-grid');}else activateStep(pick.key);
  const section=pick.extra?extraSections.find(x=>x.id===pick.extra):null,name=pick.extra?extraName(section):stepName(pick.step);
  $('#config-pick-title').textContent='Alege: '+name+(pick.row!==null&&pick.row!==undefined?' (rândul '+(pick.row+2)+')':'');
  const help=document.querySelector('.config-pick-head .config-slot-help');if(help){help.hidden=!!pick.extra;help.dataset.guide=pick.key||'';help.textContent=guideFor(pick.step).question;}
  document.querySelector('.config-pick-filters').hidden=!!pick.extra;
  if(pick.extra){$('#config-pick-count').textContent=new Set([...chooser.querySelectorAll('.config-extra-section:not([hidden]) [data-extra-id]')].map(x=>x.dataset.extraId)).size+' produse';}else paintPickGrid(pick);
 }else{studioExtra=null;paintStudio();paintSlots();}
}
function markTab(){
 document.querySelectorAll('.config-tabs [data-tab]').forEach(tab=>{if(tab.dataset.tab===slotTab)tab.setAttribute('aria-current','true');else tab.removeAttribute('aria-current');});
 document.querySelectorAll('.config-tabs [data-nav-target]').forEach(a=>{if(a.dataset.navTarget===navTarget)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');});
}
// Ghidul „Ce să aleg?”: repere generale, corecte tehnic, fără produse sau prețuri.
const GUIDES={
 cpu:{q:'Ce procesor să aleg?',title:'Cum alegi procesorul',icon:'cpu',crit:[['board','Socketul','Trebuie să fie același cu al plăcii de bază (de exemplu AM5 sau LGA1851). Configuratorul îl verifică automat.'],['cpu','Nuclee și fire','Pentru office ajung 6 nuclee; jocurile și montajul câștigă de la 8 nuclee în sus.'],['pc','Grafică integrată','Utilă dacă nu iei placă video. Modelele Intel cu „F” în nume nu au grafică integrată.'],['fan','Consum și răcire','Un consum (TDP) mai mare cere un cooler mai bun și o sursă cu rezervă de putere.']],tips:{office:'Un procesor cu 6 nuclee și grafică integrată e suficient; diferența de preț merge mai bine într-un SSD rapid.',gaming:'Contează frecvența și memoria cache; un procesor de 6–8 nuclee, potrivit cu placa video, e echilibrat.',work:'Montajul, randarea și compilarea folosesc multe nuclee: alege 8 sau mai multe și o răcire pe măsură.'},mistake:'Procesor fără grafică integrată și fără placă video.'},
 board:{q:'Ce placă de bază să aleg?',title:'Cum alegi placa de bază',icon:'board',crit:[['cpu','Socket și chipset','Socketul vine de la procesor; chipsetul stabilește funcțiile (de exemplu overclocking, numărul de porturi).'],['ram','Tipul memoriei','DDR4 și DDR5 nu sunt interschimbabile. Verifică și numărul de sloturi RAM.'],['pc','Formatul','ATX, Micro-ATX sau Mini-ITX trebuie să încapă în carcasa aleasă.'],['drive','Porturi M.2 și SATA','Câte SSD-uri M.2 și unități SATA poți monta în total.']],tips:{office:'Un model Micro-ATX simplu, cu două sloturi M.2 și Wi-Fi dacă nu ai cablu de rețea, e suficient.',gaming:'Caută un slot PCIe pentru placa video, două sloturi M.2 și o alimentare stabilă a procesorului.',work:'Patru sloturi RAM, mai multe porturi M.2 și o alimentare robustă pentru procesoare cu multe nuclee.'},mistake:'Placă DDR4 cu memorie DDR5 (sau invers).'},
 ram:{q:'Câtă memorie îmi trebuie?',title:'Cum alegi memoria RAM',icon:'ram',crit:[['ram','Capacitate','16 GB pentru office, 32 GB pentru jocuri moderne și montaj ușor, 64 GB pentru lucru profesional.'],['board','Tip și frecvență','Tipul (DDR4 sau DDR5) trebuie să fie cel acceptat de placa de bază.'],['ram','Kit de două module','Două module lucrează în dual-channel și sunt mai rapide decât unul singur.'],['board','Sloturi libere','Kitul nu trebuie să depășească numărul de sloturi al plăcii.']],tips:{office:'16 GB în două module sunt suficiente pentru browser, documente și apeluri video.',gaming:'32 GB DDR5 în două module sunt alegerea echilibrată pentru jocurile actuale.',work:'Pentru montaj video și mașini virtuale, 64 GB sau mai mult.'},mistake:'Un singur modul în loc de un kit de două.'},
 gpu:{q:'Ce placă video să aleg?',title:'Cum alegi placa video',icon:'chip',crit:[['chip','Memoria video','8 GB pentru 1080p, 12–16 GB pentru 1440p și texturi mari.'],['bolt','Consum și sursă','Fiecare placă cere o anumită putere și conectori; sursa trebuie să aibă rezervă.'],['pc','Lungimea','Placa trebuie să încapă în carcasă; configuratorul compară lungimea cu limita carcasei.'],['spark','Rezoluția monitorului','Alege placa după rezoluția și frecvența la care joci.']],tips:{office:'Pentru office nu e nevoie de placă video dacă procesorul are grafică integrată.',gaming:'Potrivește placa cu rezoluția: 1080p cere mai puțin decât 1440p sau 4K.',work:'Pentru randare și AI contează memoria video și suportul aplicațiilor folosite.'},mistake:'Placă video puternică cu o sursă fără rezervă de putere.'},
 ssd:{q:'Ce stocare să aleg?',title:'Cum alegi stocarea',icon:'drive',crit:[['drive','Tipul','SSD-urile M.2 NVMe sunt cele mai rapide; SATA sunt mai ieftine; HDD-urile pentru arhive mari.'],['spark','Capacitatea','500 GB pentru sistem și aplicații, 1–2 TB pentru jocuri și proiecte.'],['board','Porturi libere','Verifică câte sloturi M.2 și porturi SATA are placa de bază.'],['plus','Încă un rând','Poți adăuga o a doua unitate pentru date, separată de sistem.']],tips:{office:'Un SSD NVMe de 500 GB – 1 TB face sistemul să pornească și să răspundă repede.',gaming:'1–2 TB NVMe, pentru că jocurile moderne ocupă mult spațiu.',work:'Un SSD rapid pentru sistem și proiecte plus o unitate mare pentru arhivă.'},mistake:'Prea puțin spațiu pentru sistem și aplicații.'},
 psu:{q:'Ce sursă să aleg?',title:'Cum alegi sursa',icon:'bolt',crit:[['bolt','Putere cu rezervă','Adună consumul pieselor și lasă o rezervă de aproximativ 30%.'],['spark','Eficiență','Certificarea 80 PLUS arată cât de eficient transformă energia.'],['chip','Conectori','Plăcile video noi pot cere conectori speciali; verifică dacă sursa îi are.'],['pc','Formatul','Formatul sursei (de exemplu ATX) trebuie să fie acceptat de carcasă.']],tips:{office:'O sursă de calitate de 450–550 W e suficientă fără placă video dedicată.',gaming:'Alege puterea după placa video, cu rezervă; o sursă bună protejează celelalte piese.',work:'Pentru procesoare și plăci video puternice, putere mare și eficiență ridicată.'},mistake:'Sursă la limită de putere pentru placa video aleasă.'},
 case:{q:'Ce carcasă să aleg?',title:'Cum alegi carcasa',icon:'pc',crit:[['board','Formatul plăcii','Carcasa trebuie să accepte formatul plăcii de bază (ATX, Micro-ATX, Mini-ITX).'],['chip','Lungimea plăcii video','Limita carcasei trebuie să fie mai mare decât lungimea plăcii video.'],['fan','Înălțimea coolerului','Coolerul cu aer trebuie să încapă sub panoul lateral.'],['fan','Flux de aer','Panourile frontale perforate și ventilatoarele incluse țin piesele răcoroase.']],tips:{office:'O carcasă compactă și silențioasă e suficientă.',gaming:'Un flux de aer bun și loc pentru placa video lungă contează mai mult decât aspectul.',work:'Spațiu pentru mai multe unități și răcire puternică pentru sarcini lungi.'},mistake:'Placă video mai lungă decât limita carcasei.'},
 cooler:{q:'Ce cooler să aleg?',title:'Cum alegi coolerul',icon:'fan',crit:[['cpu','Socketul','Coolerul trebuie să aibă montaj pentru socketul procesorului.'],['bolt','Puterea de răcire','Trebuie să facă față consumului (TDP) procesorului, cu rezervă.'],['pc','Înălțimea','Trebuie să încapă în carcasă; configuratorul compară înălțimea cu limita carcasei.'],['spark','Zgomotul','Ventilatoarele mai mari se rotesc mai încet și sunt mai silențioase.']],tips:{office:'Un cooler simplu, silențios, e suficient pentru procesoarele eficiente.',gaming:'Un cooler tower cu unul sau două ventilatoare ține procesorul rece în jocuri.',work:'Pentru sarcini lungi la consum mare, alege un cooler cu rezervă mare de răcire.'},mistake:'Cooler mai înalt decât permite carcasa.'}
};
const GENERIC={q:'Cum aleg componenta?',title:'Cum alegi componenta',icon:'spark',crit:[['spark','Specificațiile','Compară specificațiile principale în fișa produsului.'],['check','Compatibilitatea','Configuratorul verifică potrivirea cu restul pieselor, pe baza datelor disponibile.'],['tag','Prețul','Diferența de preț față de piesa aleasă apare la fiecare produs.'],['heart','Favorite și comparare','Salvează opțiunile și compară-le înainte de a decide.']],tips:{office:'Alege după nevoile reale; nu plăti pentru performanță pe care nu o folosești.',gaming:'Echilibrează piesele între ele, ca niciuna să nu frâneze restul.',work:'Investește în piesele care contează pentru aplicațiile tale.'},mistake:'Alegerea fără a verifica compatibilitatea.'};
function guideFor(step){const t=step?typeOf(step):'';return GUIDES[t==='hdd'||t==='storage'?'ssd':t]?{...GUIDES[t==='hdd'||t==='storage'?'ssd':t],question:(GUIDES[t==='hdd'||t==='storage'?'ssd':t]).q}:{...GENERIC,question:GENERIC.q};}
function openGuide(key){
 const step=steps.find(s=>stepKey(s)===key),g=guideFor(step),modes=[['office','Office și studiu'],['gaming','Gaming'],['work','Montaj și lucru']];let mode=profile==='gaming'?'gaming':'office';
 const d=document.createElement('dialog');d.className='config-guide';d.setAttribute('aria-labelledby','config-guide-title');
 const tip=()=>'<div class="config-guide-tip">'+DMSIcons.svg('bulb',22)+'<div><strong>'+esc(modes.find(m=>m[0]===mode)[1])+'</strong><span>'+esc(g.tips[mode])+'</span></div></div>';
 d.innerHTML='<div class="config-guide-head"><span class="config-cat-icon" aria-hidden="true">'+DMSIcons.svg(g.icon,26)+'</span><div><h2 id="config-guide-title">'+esc(g.title)+'</h2><p>Câteva repere înainte să compari modelele.</p></div><button type="button" class="config-guide-close" aria-label="Închide">'+DMSIcons.svg('x',20)+'</button></div>'
  +'<div class="config-guide-modes" role="group" aria-label="Utilizare">'+modes.map(([id,label])=>'<button type="button" data-mode="'+id+'" aria-pressed="'+(id===mode)+'">'+label+'</button>').join('')+'</div>'
  +'<div class="config-guide-grid">'+g.crit.map(([icon,title,text])=>'<div class="config-guide-card"><span class="config-cat-icon" aria-hidden="true">'+DMSIcons.svg(icon,20)+'</span><div><strong>'+esc(title)+'</strong><span>'+esc(text)+'</span></div></div>').join('')+'</div>'
  +'<div class="config-guide-tip-box">'+tip()+'</div>'
  +'<div class="config-guide-foot"><span class="config-guide-mistake">'+DMSIcons.svg('warn',16)+'<span><b>Greșeală frecventă:</b> <span>'+esc(g.mistake)+'</span></span></span>'+(step?'<button type="button" class="config-guide-go">'+(currentPick()?'Înapoi la produse':'Vezi opțiunile')+'</button>':'')+'</div>';
 document.body.append(d);window.DMSI18n?.prepareOverlay?.(d);
 d.addEventListener('click',e=>{
  if(e.target===d||e.target.closest('.config-guide-close')){d.close();return;}
  const m=e.target.closest('[data-mode]');if(m){mode=m.dataset.mode;d.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b===m)));d.querySelector('.config-guide-tip-box').innerHTML=tip();window.DMSI18n?.apply?.(d);return;}
  if(e.target.closest('.config-guide-go')){d.close();if(!currentPick()&&step)openPick(key);}
 });
 d.addEventListener('close',()=>d.remove(),{once:true});
 d.showModal();
}
function jumpTo(target,panel){lockNav();const nav=panel.querySelector('.config-tabs'),bar=getComputedStyle(nav).flexDirection!=='column'?nav.offsetHeight:0,behavior=studioScrollBehavior();scrollTo({top:Math.max(0,target.getBoundingClientRect().top+scrollY-bar-16),behavior});
 // după oprire: dacă antetul site-ului a reapărut peste rând, mai coboară exact cât e nevoie (poziția reală, nu presupusă)
 const settle=()=>{const head=Math.max(0,document.getElementById('shop-header')?.getBoundingClientRect().bottom||0),top=target.getBoundingClientRect().top;if(head>top-8)scrollBy({top:top-head-16,behavior:'instant'});};if(behavior==='smooth'&&'onscrollend' in window)addEventListener('scrollend',settle,{once:true});else setTimeout(settle,behavior==='smooth'?700:0);}
// Numele PC-ului (pentru bon, salvarea în cont și tipărire)
function pcName(){try{return localStorage.getItem('dms-config-name')||'';}catch{return '';}}
function defaultPcName(){return 'PC '+(nom.pcProfiles?.find(p=>p.id===profile)?.name||'personalizat');}
function renamePc(receipt){
 const holder=receipt.querySelector('.config-receipt-name'),current=pcName()||defaultPcName(),input=document.createElement('input');
 input.type='text';input.maxLength=80;input.value=current;input.className='config-rename-input';input.setAttribute('aria-label','Denumirea PC-ului');
 holder.replaceChildren(input);input.focus();input.select();
 let done=false;const finish=save=>{if(done)return;done=true;const value=input.value.trim().slice(0,80);if(save){try{if(value)localStorage.setItem('dms-config-name',value);else localStorage.removeItem('dms-config-name');}catch{}}holder.innerHTML='<strong id="config-pc-name"></strong><button type="button" class="config-rename" aria-label="Schimbă denumirea PC-ului" title="Schimbă denumirea">'+DMSIcons.svg('edit',15)+'</button>';holder.querySelector('.config-rename').onclick=()=>renamePc(receipt);paintReceipt();holder.querySelector('.config-rename').focus();};
 input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();finish(true);}if(e.key==='Escape'){e.preventDefault();finish(false);}});
 input.addEventListener('blur',()=>finish(true));
}
// Liniile bonului: piesele alese (și rândurile suplimentare), suplimentele, serviciul
function receiptLines(){
 const lines=[];
 for(const step of steps){const key=stepKey(step),p=products.find(x=>x.id===Number(selection[key]));
  if(p){const q=qtyOf(key);lines.push({cat:stepName(step),name:p.name,code:p.code||'',qty:q,price:(p.sale??p.price)*q,old:p.sale!=null&&p.sale<p.price?p.price*q:0,p});}
  (rows[key]||[]).forEach((id,i)=>{const x=products.find(q=>q.id===id);if(x)lines.push({cat:stepName(step)+' '+(i+2),name:x.name,code:x.code||'',qty:1,price:x.sale??x.price,old:x.sale!=null&&x.sale<x.price?x.price:0,p:x});});}
 for(const [id,qty] of Object.entries(extras)){const x=products.find(q=>q.id===Number(id));if(!x)continue;const section=Extra.sectionFor(x,extraSections);lines.push({cat:section?extraName(section):'Supliment',name:x.name,code:x.code||'',qty,price:(x.sale??x.price)*qty,old:x.sale!=null&&x.sale<x.price?x.price*qty:0,p:x});}
 if(service==='assembly'&&assemblyFeeBani)lines.push({cat:'Serviciu',name:'Asamblare și testare',qty:1,price:assemblyFeeBani/100,service:true});
 return lines;
}
function paintReceipt(){
 const box=document.querySelector('.config-receipt');if(!box)return;
 const name=pcName()||defaultPcName(),nameEl=box.querySelector('#config-pc-name');if(nameEl)nameEl.textContent=name;
 const lines=receiptLines(),pieces=lines.filter(l=>!l.missing&&!l.service).reduce((n,l)=>n+l.qty,0);
 box.querySelector('#config-receipt-meta').textContent=pieces+(pieces===1?' piesă':' piese')+'';
 const caseStep=steps.find(st=>typeOf(st)==='case'),caseItem=caseStep&&products.find(p=>p.id===Number(selection[stepKey(caseStep)])),img=box.querySelector('.config-receipt-head img'),src=caseItem?.image||'assets/real-products/case.webp';if(img.getAttribute('src')!==src)img.src=src;
 box.querySelector('.config-receipt-lines').innerHTML=lines.map(l=>'<li class="'+(l.missing?'is-missing':l.service?'is-service':'')+'"><span class="config-receipt-cat">'+esc(l.cat)+'</span><span class="config-receipt-item">'+(l.missing?'De ales':esc(l.name)+(l.qty>1?' × '+l.qty:''))+'</span><b'+(l.old?' class="has-discount"':'')+'>'+(l.missing?'':(l.old?'<del>'+money(l.old)+'</del>':'')+money(l.price)+' MDL')+'</b></li>').join('');
 const fee=service==='assembly'?assemblyFeeBani/100:0;box.querySelector('#config-receipt-sum').textContent=result?money(Math.round((result.total+fee)*100)/100)+' MDL':'—';
 const saved=Math.round(lines.reduce((n,l)=>n+(l.old?l.old-l.price:0),0)*100)/100,was=box.querySelector('#config-receipt-was');if(was){was.hidden=!(result&&saved>0);if(result&&saved>0)was.innerHTML='<del>'+money(Math.round((result.total+fee+saved)*100)/100)+' MDL</del><em>−'+money(saved)+' MDL</em>';}
 const alert=box.querySelector('#config-receipt-alert');if(alert){const errs=result?.errors||[];alert.hidden=!errs.length;alert.innerHTML=errs.length?DMSIcons.svg('warn',18)+'<div><strong>De verificat</strong><ul>'+errs.map(e=>'<li>'+esc(e)+'</li>').join('')+'</ul></div>':'';}
}
// Confirmarea resetării: ce se golește, cu numărul de piese; Esc sau „Renunț” păstrează configurația
function confirmReset(){
 return new Promise(resolve=>{
  const comps=steps.filter(st=>selection[stepKey(st)]).length,more=Object.values(rows).reduce((n,l)=>n+(l||[]).filter(Boolean).length,0),adds=Object.keys(extras).length;
  const chips=[[comps,'componentă','componente'],[more,'piesă în plus','piese în plus'],[adds,'supliment','suplimente']].filter(([n])=>n).map(([n,one,many])=>'<li><b>'+n+'</b> '+(n===1?one:many)+'</li>').join('')+(service==='assembly'?'<li>asamblare și testare</li>':'')+(pcName()?'<li>denumirea „'+esc(pcName())+'”</li>':'');
  const d=document.createElement('dialog');d.className='config-confirm';d.setAttribute('aria-labelledby','config-confirm-title');d.setAttribute('aria-describedby','config-confirm-text');
  d.innerHTML='<span class="config-confirm-icon" aria-hidden="true">'+DMSIcons.svg('reset',30)+'</span><h2 id="config-confirm-title">Resetezi configurația?</h2><p id="config-confirm-text">'+(chips?'Se golește tot ce ai ales până acum:':'Configurația e deja goală.')+'</p>'+(chips?'<ul class="config-confirm-list">'+chips+'</ul>':'')+'<div class="config-confirm-actions"><button type="button" class="config-confirm-no">Renunț</button><button type="button" class="config-confirm-yes">'+DMSIcons.svg('reset',18)+'<span>Da, resetează</span></button></div>';
  document.body.append(d);window.DMSI18n?.apply?.(d);
  let answer=false;const close=v=>{answer=v;d.classList.add('is-closing');setTimeout(()=>d.close(),matchMedia('(prefers-reduced-motion: reduce)').matches?0:160);};
  d.querySelector('.config-confirm-no').onclick=()=>close(false);d.querySelector('.config-confirm-yes').onclick=()=>close(true);
  d.addEventListener('cancel',e=>{e.preventDefault();close(false);});d.addEventListener('click',e=>{if(e.target===d)close(false);});
  d.addEventListener('close',()=>{d.remove();resolve(answer);});
  d.showModal();d.querySelector('.config-confirm-no').focus();
 });
}
// Răspunsul vizibil al butoanelor din bon/meniu: iconiță și text noi câteva clipe, apoi revin
function bonFlash(btn,icon,label,state,ms=1700){
 clearTimeout(btn._bonTimer);if(btn._bonHtml===undefined)btn._bonHtml=btn.innerHTML;
 btn.innerHTML=DMSIcons.svg(icon,16)+'<span>'+esc(label)+'</span>';btn.removeAttribute('data-state');void btn.offsetWidth;btn.dataset.state=state;window.DMSI18n?.apply?.(btn);
 if(ms)btn._bonTimer=setTimeout(()=>bonRestore(btn),ms);
}
function bonRestore(btn){clearTimeout(btn._bonTimer);if(btn._bonHtml!==undefined){btn.innerHTML=btn._bonHtml;delete btn._bonHtml;}btn.removeAttribute('data-state');}
// Autentificarea: fereastra obișnuită a site-ului, cu o notă despre salvare
function openLogin(){
 const link=document.querySelector('.header-account');if(link)link.click();else{location.assign('account.html');return;}
 let tries=0;const note=()=>{const dialog=document.getElementById('dms-auth-dialog');if(dialog?.open){if(!dialog.querySelector('.config-login-note')){const p=document.createElement('p');p.className='config-login-note';p.textContent='Salvarea configurației în cont e disponibilă după autentificare. După ce intri în cont, apasă din nou „Salvează în cont”.';dialog.querySelector('#dms-auth-content')?.after(p)||dialog.append(p);window.DMSI18n?.apply?.(p);}return;}if(++tries<40)setTimeout(note,100);};note();
}
// Tipărirea: foaie în stilul DMS — în stânga carcasa, denumirea, data și totalul; în dreapta piesele cu poză, cod, specificații, cantitate și preț
function printChips(p){const name=String(p?.name||'').toLocaleLowerCase('ro');return [...new Set(String(p?.spec||'').split(/[;,·|]/).map(x=>x.includes(':')?x.split(':').slice(1).join(':').trim():x.trim()).filter(x=>x&&x.length<=28&&!name.includes(x.toLocaleLowerCase('ro'))))].slice(0,5);}
async function printConfiguration(){
 document.getElementById('config-print')?.remove();
 const lines=receiptLines(),fee=service==='assembly'?assemblyFeeBani/100:0,total=result?Math.round((result.total+fee)*100)/100:null,profileName=nom.pcProfiles?.find(p=>p.id===profile)?.name||profile;
 const caseStep=steps.find(st=>typeOf(st)==='case'),caseItem=caseStep&&products.find(p=>p.id===Number(selection[stepKey(caseStep)])),pieces=lines.filter(l=>!l.missing&&!l.service).reduce((n,l)=>n+(l.qty||1),0);
 const sheet=document.createElement('section');sheet.id='config-print';sheet.setAttribute('aria-hidden','true');
 sheet.innerHTML='<aside class="cp-side"><img class="cp-logo" src="assets/brand/dms-logo-black-v1.svg" alt="DMS" width="88" height="40"><div class="cp-case"><img src="'+esc(caseItem?.image||'assets/real-products/case.webp')+'" alt=""></div><h1>'+esc(pcName()||defaultPcName())+'</h1><p class="cp-meta"><span>'+esc(new Date().toLocaleDateString(window.DMSI18n?.locale||'ro-MD'))+'</span><span>'+pieces+(pieces===1?' piesă':' piese')+'</span><span>'+esc(profileName)+'</span></p><div class="cp-total"><span>Total</span><strong>'+(total!==null?money(total)+' MDL':'—')+'</strong></div><p class="cp-note">Prețurile, stocul și compatibilitatea se reconfirmă la plasarea comenzii.</p><p class="cp-link">'+esc(configurationLink())+'</p></aside>'
  +'<ol class="cp-lines">'+lines.map(l=>'<li class="'+(l.missing?'is-missing':l.service?'is-service':'')+'"><span class="cp-thumb">'+(l.p?.image?'<img src="'+esc(l.p.image)+'" alt="">':DMSIcons.svg(l.service?'pc':l.missing?'plus':'chip',26))+'</span><span class="cp-info"><small><span>'+esc(l.cat)+'</span>'+(l.code?'<span class="cp-code">'+esc(l.code)+'</span>':'')+'</small><strong>'+(l.missing?'De ales':esc(l.name))+'</strong>'+(printChips(l.p).length?'<span class="cp-chips">'+printChips(l.p).map(c=>'<span>'+esc(c)+'</span>').join('')+'</span>':'')+'</span>'+(l.missing?'':'<span class="cp-qty">'+(l.qty||1)+' buc.</span><b class="cp-price">'+money(l.price)+' MDL</b>')+'</li>').join('')+'</ol>';
 document.body.append(sheet);window.DMSI18n?.apply?.(sheet);
 // pozele trebuie încărcate înainte de dialogul de tipar
 await Promise.race([Promise.all([...sheet.querySelectorAll('img')].map(i=>i.decode?.().catch(()=>{}))),new Promise(r=>setTimeout(r,1500))]);
 document.body.classList.add('config-printing');
 const done=()=>{document.body.classList.remove('config-printing');sheet.remove();};addEventListener('afterprint',done,{once:true});
 window.print();
}
function setupSlots(){
 const layout=$('.config-layout');
 const panel=document.createElement('section');panel.className='config-slots-panel';panel.setAttribute('aria-label','Configurația PC');
 panel.innerHTML='<nav class="config-tabs" aria-label="Părțile configurației"></nav>'
  +'<section class="config-tab-panel" id="config-panel-components" data-tab-panel="components" aria-labelledby="config-panel-components-title"><h2 id="config-panel-components-title">Componente</h2><div class="config-slot-list"></div></section>'
  +'<section class="config-tab-panel" id="config-panel-software" data-tab-panel="software" aria-labelledby="config-panel-software-title"><h2 id="config-panel-software-title">Soft</h2><div class="config-soft-slots"></div></section>'
  +'<section class="config-tab-panel" id="config-panel-extras" data-tab-panel="extras" aria-labelledby="config-panel-extras-title"><h2 id="config-panel-extras-title">Accesorii</h2><div class="config-extra-slots"></div></section>'
  +'<section class="config-tab-panel" id="config-panel-services" data-tab-panel="services" aria-labelledby="config-panel-services-title"><h2 id="config-panel-services-title">Servicii</h2><div class="config-service-options"></div></section>';
 layout.insertBefore(panel,chooser);
 const head=document.createElement('div');head.className='config-pick-head';head.innerHTML='<a class="config-pick-back" href="'+esc(builderUrl())+'">'+DMSIcons.svg('left',18)+'<span>Înapoi la ansamblu</span></a><h1 id="config-pick-title"></h1><button type="button" class="config-slot-help" data-guide=""></button><span id="config-pick-count"></span>';
 const filters=document.createElement('details');filters.className='config-pick-filters';filters.open=innerWidth>860;
 filters.innerHTML='<summary>Filtre</summary><div class="config-pick-filter-body"><label>Caută<input type="search" placeholder="Denumire sau cod" data-pick-search></label><label>Sortare<select data-pick-sort>'+document.querySelector('[data-config-sort]').innerHTML+'</select></label><fieldset><legend>Afișare</legend><label class="config-check"><input type="checkbox" data-pick-matching><span>Doar compatibile cu configurația</span></label><label class="config-check"><input type="checkbox" data-pick-stock><span>Doar în stoc</span></label></fieldset><fieldset><legend>Preț, MDL</legend><div class="config-price-range"><label><span class="sr-only">Preț minim</span><input type="number" min="0" inputmode="numeric" placeholder="De la" data-pick-min></label><label><span class="sr-only">Preț maxim</span><input type="number" min="0" inputmode="numeric" placeholder="Până la" data-pick-max></label></div></fieldset><div class="config-pick-specs"></div><button type="button" class="config-pick-reset" data-pick-reset>Resetează filtrele</button></div>';
 layout.insertBefore(head,panel);layout.insertBefore(filters,chooser);
 const sync=()=>{filters.querySelector('[data-pick-search]').value=listFilters.query;filters.querySelector('[data-pick-sort]').value=listFilters.sort;filters.querySelector('[data-pick-matching]').checked=listFilters.matching;filters.querySelector('[data-pick-stock]').checked=listFilters.stock;filters.querySelector('[data-pick-min]').value=listFilters.min||'';filters.querySelector('[data-pick-max]').value=listFilters.max||'';};
 const apply=()=>{paintChoices();renderMode();};
 filters.querySelector('[data-pick-search]').oninput=e=>{listFilters.query=e.target.value.trim().toLocaleLowerCase('ro');apply();};
 filters.querySelector('[data-pick-sort]').onchange=e=>{listFilters.sort=e.target.value;apply();};
 filters.querySelector('[data-pick-matching]').onchange=e=>{listFilters.matching=e.target.checked;toolsPanel.querySelector('[data-config-matching]').checked=e.target.checked;apply();};
 filters.querySelector('[data-pick-stock]').onchange=e=>{listFilters.stock=e.target.checked;toolsPanel.querySelector('[data-config-stock]').checked=e.target.checked;apply();};
 const price=(name,e)=>{const v=Math.max(0,Math.round(Number(e.target.value)||0));listFilters[name]=v;apply();};
 filters.querySelector('[data-pick-min]').onchange=e=>price('min',e);filters.querySelector('[data-pick-max]').onchange=e=>price('max',e);
 filters.querySelector('.config-pick-specs').addEventListener('change',e=>{const box=e.target.closest('[data-spec]');if(!box)return;const key='s_'+box.dataset.spec,set=new Set(window.DMSComponents.catalogSpecSelection(pickSpecs[key]));box.checked?set.add(Number(box.value)):set.delete(Number(box.value));if(set.size)pickSpecs[key]=[...set].join(',');else delete pickSpecs[key];const pick=currentPick();if(pick&&!pick.extra)paintPickGrid(pick);});
 filters.querySelector('[data-pick-reset]').onclick=()=>{Object.assign(listFilters,{query:'',stock:true,matching:false,sort:'recommended',min:0,max:0});pickSpecs={};Object.keys(brandFilters).forEach(k=>delete brandFilters[k]);sync();apply();};
 sync();
 head.querySelector('.config-pick-back').onclick=e=>{e.preventDefault();closePick();};
 document.addEventListener('click',e=>{const g=e.target.closest('.config-slot-help[data-guide]');if(!g||!g.dataset.guide)return;e.preventDefault();openGuide(g.dataset.guide);});
 panel.addEventListener('click',e=>{
  const tab=e.target.closest('[data-tab]');if(tab){e.preventDefault();slotTab=tab.dataset.tab;navTarget='';markTab();const target=document.getElementById('config-panel-'+slotTab);if(target)jumpTo(target,panel);return;}
  const item=e.target.closest('[data-nav-target]');if(item){e.preventDefault();navTarget=item.dataset.navTarget;const target=document.getElementById(navTarget);if(target){slotTab=target.closest('[data-tab-panel]')?.dataset.tabPanel||slotTab;markTab();jumpTo(target,panel);}return;}
  const open=e.target.closest('[data-open-pick]');if(open&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&e.button===0){e.preventDefault();openPick(open.dataset.openPick,open.dataset.row);return;}
  const preview=e.target.closest('[data-preview-product]');if(preview){const id=preview.dataset.previewProduct,trigger=chooser.querySelector('.config-option [data-pick="'+CSS.escape(id)+'"][data-for-step="'+CSS.escape(preview.dataset.forStep)+'"]')?.closest('.config-option')?.querySelector('.config-option-details>summary');if(trigger)trigger.click();else window.open('product.html?id='+encodeURIComponent(id),'_blank','noopener');return;}
  const step=e.target.closest('[data-qty-step]');if(step){const box=step.closest('[data-qty-key]'),input=box.querySelector('input');setQty(box.dataset.qtyKey,Number(input.value)+Number(step.dataset.qtyStep),Number(input.max));return;}
  const remove=e.target.closest('[data-remove-row]');if(remove){const key=remove.dataset.removeRow,list=[...(rows[key]||[])];list.splice(Number(remove.dataset.index),1);rows[key]=list;saveSelection();paintSlots();validate();}
 });
 // la derulare: secțiunea și subgrupa curentă se evidențiază în meniu
 let tabQueued=false;addEventListener('scroll',()=>{if(tabQueued||!document.body.classList.contains('config-mode-build')||Date.now()<navLock)return;tabQueued=true;requestAnimationFrame(()=>{tabQueued=false;const bar=readingLine(panel),hit=list=>list.find(x=>{const b=x.getBoundingClientRect();return b.top<=bar&&b.bottom>bar;})||list.filter(x=>x.getBoundingClientRect().top<=bar).pop();const current=hit([...panel.querySelectorAll('[data-tab-panel]')]);const row=hit([...panel.querySelectorAll('.config-slot-row[id],#config-panel-services')]);let next=current?.dataset.tabPanel||'components';if(innerHeight+scrollY>=document.documentElement.scrollHeight-4){const chosen=document.getElementById('config-panel-'+slotTab);if(chosen&&chosen.getBoundingClientRect().top<innerHeight)next=slotTab;}const nextTarget=row?.id||'';if(next!==slotTab||nextTarget!==navTarget){slotTab=next;navTarget=nextTarget;markTab();}});},{passive:true});
 const setQty=(key,value,max)=>{const n=Math.max(1,Math.min(max||10,10,Math.round(Number(value)||1)));if(n===qtyOf(key)){paintSlots();return;}rememberSelection();if(n>1)quantities[key]=n;else delete quantities[key];saveSelection();paintSlots();validate();const box=document.querySelector('.config-qty[data-qty-key="'+CSS.escape(key)+'"]');if(box){box.classList.add('is-bump');setTimeout(()=>box.classList.remove('is-bump'),300);}};
 panel.addEventListener('change',e=>{const q=e.target.closest('.config-qty input');if(q){setQty(q.closest('[data-qty-key]').dataset.qtyKey,q.value,Number(q.max));}});
 panel.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.closest('.config-qty input'))e.target.blur();});
 panel.addEventListener('change',e=>{if(e.target.name!=='config-service')return;service=e.target.value==='assembly'?'assembly':'none';saveSelection();paintSlots();paintTotal();});
 // la un „rând” nou, alegerea nu schimbă componenta principală: se salvează în rows și revine la ansamblu
 const takeRow=e=>{const pick=currentPick();if(!pick||pick.row===null||pick.row===undefined)return;const control=e.target.closest('button[data-pick],input[data-pick]');if(!control)return;e.preventDefault();e.stopPropagation();const id=Number(control.dataset.pick);if(!id)return;const list=[...(rows[pick.key]||[])];list[pick.row]=id;rows[pick.key]=list.filter(Boolean).slice(0,3);saveSelection();validate();closePick();};
 chooser.addEventListener('click',takeRow,true);chooser.addEventListener('change',takeRow,true);
 document.addEventListener('click',e=>{if(!document.body.classList.contains('config-mode-build'))return;const control=e.target.closest('.config-studio-sidebar [data-stage],.config-studio-sidebar [data-open-pick]');if(!control)return;e.preventDefault();e.stopPropagation();openPick(control.dataset.openPick||control.dataset.stage,control.dataset.row);},true);
 addEventListener('popstate',renderMode);
 // bonul compact: carcasa și numele PC-ului (editabil), lista tip bon, suma, coș + 1 clic, apoi cont / tipărire / resetare
 const summary=$('.config-summary-content');if(summary){
  const receipt=document.createElement('div');receipt.className='config-receipt';
  receipt.innerHTML='<div class="config-receipt-head"><img alt="" width="56" height="56" decoding="async"><div><div class="config-receipt-name"><strong id="config-pc-name"></strong><button type="button" class="config-rename" aria-label="Schimbă denumirea PC-ului" title="Schimbă denumirea">'+DMSIcons.svg('edit',15)+'</button></div><small id="config-receipt-meta"></small></div></div><ol class="config-receipt-lines" aria-label="Componentele configurației"></ol><div class="config-receipt-alert" id="config-receipt-alert" role="status" hidden></div><div class="config-receipt-total"><span>Total</span><div><span class="config-receipt-was" id="config-receipt-was" hidden></span><strong id="config-receipt-sum">—</strong></div></div>';
  summary.prepend(receipt);
  const buy=document.createElement('div');buy.className='config-bon-buy';
  const ack=document.querySelector('.config-studio-sidebar .check-label');if(ack){const input=ack.querySelector('#config-ack');ack.classList.add('config-ack');ack.replaceChildren(input);ack.insertAdjacentHTML('beforeend','<span class="config-ack-box" aria-hidden="true">'+DMSIcons.svg('check',14)+'</span><span class="config-ack-text">Am citit și accept <a href="termeni-configurator.html" target="_blank" rel="noopener">Termenii configuratorului</a></span>');buy.append(ack);}
  const row=document.createElement('div');row.className='config-bon-row';
  const add=$('#add-config');if(add){add.innerHTML=DMSIcons.svg('cart',18)+'<span>Adaugă în coș</span>';row.append(add);}
  const quick=document.createElement('button');quick.type='button';quick.className='config-one-click';quick.disabled=true;quick.innerHTML=DMSIcons.svg('bolt',18)+'<span>Cumpără într-un clic</span>';row.append(quick);buy.append(row);
  const fx=document.createElement('div');fx.className='config-bon-tools';fx.innerHTML='<button type="button" data-bon="account">'+DMSIcons.svg('save',16)+'<span>Salvează în cont</span></button><button type="button" data-bon="print">'+DMSIcons.svg('print',16)+'<span>Tipărește</span></button><button type="button" data-bon="reset" class="is-reset">'+DMSIcons.svg('reset',16)+'<span>Resetează</span></button>';buy.append(fx);
  const status=document.createElement('p');status.className='config-bon-status';status.setAttribute('role','status');buy.append(status);
  receipt.after(buy);
  // meniul lateral, ca și bonul: lipit sub antet dacă încape, altfel de capătul lui de jos (butoanele rămân vizibile)
  const navBox=document.querySelector('.config-slots-panel .config-tabs'),fitNav=()=>{if(!navBox||getComputedStyle(navBox).flexDirection!=='column')return;const head=Math.max(0,document.getElementById('shop-header')?.getBoundingClientRect().bottom||0);navBox.style.setProperty('--cfg-nav-top',Math.min(head+16,innerHeight-16-navBox.getBoundingClientRect().height)+'px');};if(navBox){new ResizeObserver(fitNav).observe(navBox);let navFitQueued=false;addEventListener('scroll',()=>{if(navFitQueued)return;navFitQueued=true;requestAnimationFrame(()=>{navFitQueued=false;fitNav();});},{passive:true});addEventListener('resize',fitNav);}
  const placeTools=()=>{const wide=matchMedia('(min-width: 861px)').matches,home=wide?document.querySelector('.config-slots-panel .config-tabs'):buy;if(fx.parentElement!==home){home.append(fx,status);}fx.classList.toggle('is-in-nav',wide);};placeTools();matchMedia('(min-width: 861px)').addEventListener('change',placeTools);
  receipt.querySelector('.config-rename').onclick=()=>renamePc(receipt);
  fx.addEventListener('click',async e=>{const btn=e.target.closest('[data-bon]');if(!btn)return;status.textContent='';
   if(btn.dataset.bon==='print'){if(btn.dataset.state==='busy')return;bonFlash(btn,'print','Se pregătește…','busy',0);await printConfiguration();bonFlash(btn,'check','Trimis la tipar','ok');return;}
   if(btn.dataset.bon==='reset'){$('#reset-config')?.click();return;}
   if(btn.dataset.state==='busy')return;bonFlash(btn,'save','Se salvează…','busy',0);try{
    const session=await window.DMSCustomerSessionReady?.catch(()=>null);
    if(!session?.customer){bonRestore(btn);openLogin();return;}
    await configurationApi({name:pcName(),profile,selection,extras,rows:activeRows(),quantities:activeQty()});bonFlash(btn,'check','Salvat în cont','ok',2200);
   }catch(error){if(/autentific/i.test(error.message)){bonRestore(btn);openLogin();}else{bonFlash(btn,'warn','Nu s-a salvat','error',2200);status.textContent=error.message;}}
  });
 }
}
function studioScrollBehavior(){return matchMedia('(prefers-reduced-motion: reduce)').matches||document.body.classList.contains('cms-no-motion')?'instant':'smooth';}
// Power comes only from catalog data. PSU capacity and cooler cooling TDP are not consumption.
function catalogPowerWatts(product){
 if(!product)return null;
 const field=Number(product.technical?.powerWatts??product.technical?.powerDraw??product.technical?.tdp);
 if(Number.isFinite(field)&&field>0&&field<=3000)return field;
 const slug=product.type==='cpu'?'tdp-procesor':'consum';
 const specIds=new Set((nom.specifications||[]).filter(s=>s.slug===slug).map(s=>s.id));
 const labels=(nom.specificationValues||[]).filter(v=>specIds.has(v.specificationId)&&(product.specValueIds||[]).includes(v.id)).map(v=>v.label);
 const values=labels.flatMap(label=>[...String(label).matchAll(/(\d+(?:[.,]\d+)?)\s*W\b/gi)].map(m=>Number(m[1].replace(',','.')))).filter(n=>n>0&&n<=3000);
 return values.length?Math.max(...values):null;
}
function studioPowerData(selected){
 const cpu=selected.find(x=>typeOf(x.step)==='cpu')?.p,gpu=selected.find(x=>typeOf(x.step)==='gpu')?.p,psu=selected.find(x=>typeOf(x.step)==='psu')?.p,caseProduct=selected.find(x=>typeOf(x.step)==='case')?.p;
 const cpuWatts=catalogPowerWatts(cpu),gpuWatts=gpu?catalogPowerWatts(gpu):cpu?.technical?.integratedGraphics===true?0:null;
 const missing=[];if(cpuWatts===null)missing.push(cpu?'consumul procesorului':'procesorul');if(gpuWatts===null)missing.push(gpu?'consumul plăcii video':'placa video / grafica integrată confirmată');
 const gpuLength=Number(gpu?.technical?.length),maxGpu=Number(caseProduct?.technical?.maxGpuLength);
 return {cpuWatts,gpuWatts,auxiliaryWatts:60,total:missing.length?null:Math.ceil(cpuWatts+gpuWatts+60),missing,psuWatts:Number(psu?.technical?.wattage)||null,gpuLength,maxGpu};
}
function studioSelected(){return steps.map(step=>({step,p:products.find(p=>p.id===Number(selection[stepKey(step)]))}));}
function showStudioPower(){
 const data=studioPowerData(studioSelected()),watts=value=>value===null?'Date lipsă':value+' W';
 showBuildDialog('Consum estimat','<div class="studio-power-total"><small>Buget orientativ al componentelor</small><strong>'+(data.total===null?'— W':'≈ '+data.total+' W')+'</strong></div><dl class="studio-power-breakdown"><div><dt>Procesor · valoare din catalog</dt><dd>'+watts(data.cpuWatts)+'</dd></div><div><dt>Placă video dedicată'+(data.gpuWatts===0?' · nealeasă (grafică în CPU)':'')+'</dt><dd>'+watts(data.gpuWatts)+'</dd></div><div><dt>Rezervă orientativă · restul componentelor</dt><dd>60 W</dd></div><div><dt>Puterea nominală a sursei selectate</dt><dd>'+watts(data.psuWatts)+'</dd></div></dl>'+(data.missing.length?'<p class="config-proposal-warning">Lipsesc date pentru: '+esc(data.missing.join(', '))+'. Nu calculăm un total incomplet.</p>':'')+(data.gpuLength>0&&data.maxGpu>0?'<p class="muted">Spațiu placă video: '+data.gpuLength+' / '+data.maxGpu+' mm.</p>':'')+'<p class="studio-performance-note">Estimare bazată pe valorile TDP / consum din catalog și o rezervă fixă de 60 W pentru placă de bază, memorie, stocare și ventilatoare. Nu reprezintă consum măsurat la priză și nu înlocuiește verificarea conectorilor sau a vârfurilor de putere.</p>');
}
function paintStudio(){
 if(!document.body.classList.contains('config-studio'))return;
 const selected=steps.map(step=>({step,p:products.find(p=>p.id===Number(selection[stepKey(step)]))}));
 const current=selected.find(x=>x.step===choosing),caseEntry=selected.find(x=>typeOf(x.step)==='case');
 const caseProduct=caseEntry?.p|| (caseEntry&&productsFor(caseEntry.step).find(p=>p.image&&p.stock>0));
 const image=$('#config-build-image');image.hidden=false;const nextImage=caseProduct?.image||'assets/real-products/case.webp';
 if(image.getAttribute('src')!==nextImage){image.src=nextImage;if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&!document.body.classList.contains('cms-no-motion'))image.animate([{opacity:.35,transform:'scale(.97)'},{opacity:.9,transform:'scale(1)'}],{duration:240,easing:'ease-out'});}
 image.alt=caseProduct?.name||'Carcasă orientativă';
 $('#studio-case-title').textContent='Vizualizare sistem';
 const fit=result?(result.errors.length?'Necesită ajustări':result.missing.length?'Configurație incompletă':result.warnings.length?'Verificări de confirmat':'Compatibilă'):'Se verifică…';
 const badge=$('#studio-fit-status');badge.textContent=fit;badge.dataset.state=result?.canAdd?'ready':'pending';
 // Coordinates belong to the centered case canvas, not the full sidebar width.
 const positions={cpu:[43,38],cooler:[60,16],board:[22,57],ram:[77,37],gpu:[55,65],ssd:[80,66],case:[30,17],psu:[37,86]};
 $('#studio-hotspots').innerHTML=selected.map(({step},i)=>{const pos=positions[typeOf(step)]||[22+(i%3)*28,20+Math.floor(i/3)*20];return '<button type="button" data-stage="'+esc(stepKey(step))+'" data-component="'+esc(typeOf(step))+'" style="--spot-x:'+pos[0]+'%;--spot-y:'+pos[1]+'%" aria-label="'+esc(String(i+1).padStart(2,'0')+' '+step.name)+'" title="'+esc(window.DMSI18n?.entity('configurator','steps.'+step.id,'name',step.name)||step.name)+'" aria-pressed="'+(step===choosing)+'">'+(i+1)+'</button>';}).join('');
 const required=steps.filter(s=>s.required!==false),done=required.filter(s=>selection[stepKey(s)]).length;
 const power=studioPowerData(selected);
 {const chosenN=steps.filter(s=>selection[stepKey(s)]).length;$('#studio-hero-stats').textContent=chosenN+(chosenN===1?' componentă aleasă':' componente alese');}
 const missing=required.filter(s=>!selection[stepKey(s)]);
 $('#studio-summary-progress').innerHTML='<span>'+esc(missing.length?'Mai ai de ales: '+missing.map(s=>s.name.toLocaleLowerCase('ro')).join(', '):fit)+'</span><b>'+done+' / '+required.length+'</b><progress max="'+(required.length||1)+'" value="'+done+'" aria-label="Progres configurație"></progress>';
 $('.studio-next-component').hidden=!missing.length;
 $('.config-purchase').hidden=!!missing.length;
 $('#studio-metrics').innerHTML='<button type="button" data-studio-power><span>Consum estimat <b>'+(power.total===null?'— W':'≈ '+power.total+' W')+'</b></span><small>'+(power.total===null?'Date de consum incomplete':'Din catalog + rezervă 60 W')+' · detalii →</small></button>';
 const checks=$('.studio-build-options');
 if(result?.errors.length||(!missing.length&&checks.dataset.complete!=='true'))checks.open=true;
 checks.dataset.complete=String(!missing.length);
 // B1 „Pagină continuă”: toate categoriile rămân afișate una sub alta (suplimentele se deschid separat).
 const pickKey=currentPick()?.key;chooser.querySelectorAll('.config-list-section').forEach(section=>{section.hidden=!!studioExtra||!pickKey||section.dataset.section!==pickKey;});
 const boonCaseStep=steps.find(st=>typeOf(st)==='case'),caseChoice=boonCaseStep&&products.find(p=>p.id===selection[stepKey(boonCaseStep)]),caseImage=document.querySelector('.config-case-card img');if(caseImage){const src=caseChoice?.image||'assets/real-products/case.webp';if(caseImage.getAttribute('src')!==src)caseImage.src=src;caseImage.alt=caseChoice?caseChoice.name:'';$('#config-case-caption').textContent=caseChoice?caseChoice.name:'Carcasa: de ales';}
 const switchInput=document.querySelector('[data-stock-switch]');if(switchInput)switchInput.checked=!!listFilters.stock;
 const active=chooser.querySelector('.config-list-section:not([hidden])'),guide=active?.querySelector('.config-category-guide');
 chooser.querySelector('.studio-toolbar>.config-category-guide')?.remove();
 const activeGuide=chooser.querySelector('.studio-toolbar>.config-category-guide');if(activeGuide)activeGuide.hidden=!!studioExtra;
 chooser.querySelector('.studio-quick-filters').hidden=!!studioExtra;
 chooser.querySelector('#config-chooser-title').textContent=studioExtra?extraSections.find(s=>s.id===studioExtra)?.name||'Suplimente':'Alege componentele';
 
 chooser.querySelectorAll('.config-extra-group').forEach(group=>{let visible=false;group.querySelectorAll('.config-extra-section').forEach(section=>{section.hidden=section.dataset.extraSection!==studioExtra;if(!section.hidden)visible=true;});group.hidden=!visible;});
 const extraSearch=chooser.querySelector('.config-extra-search');if(extraSearch)extraSearch.hidden=!studioExtra;
 const index=steps.indexOf(choosing);$('#studio-step-label').textContent=studioExtra?'Software și suplimente':'ETAPA '+String(index+1).padStart(2,'0')+' / '+steps.length;
 chooser.querySelector('[data-studio-prev]').disabled=!!studioExtra||index<=0;chooser.querySelector('[data-studio-next]').disabled=!!studioExtra||index===steps.length-1;
 chooser.querySelectorAll('.config-option').forEach(row=>{
   const radio=row.querySelector('[data-pick]'),p=products.find(p=>p.id===Number(radio.dataset.pick));if(!p)return;
   let action=row.querySelector('.studio-select');if(!action){action=document.createElement('button');action.type='button';action.className='studio-select';action.dataset.pick=radio.dataset.pick;action.dataset.forStep=radio.dataset.forStep;row.append(action);}
   action.textContent=radio.checked?'Selectat':'Selectează';action.disabled=radio.disabled||radio.checked;action.setAttribute('aria-label',(radio.checked?'Selectat: ':'Selectează ')+p.name);
   if(!row.querySelector('.studio-stock')){const stock=document.createElement('small');stock.className='studio-stock';if(window.DMSStock)stock.innerHTML=window.DMSStock.html(p.stock);else stock.textContent=p.stock>0?'În stoc':'Stoc epuizat';row.querySelector('.config-option-name').append(stock);}
 });
 $('#config-design-steps').querySelectorAll('[data-stage]').forEach(b=>{if(b.dataset.stage===stepKey(choosing||steps[0])&&!studioExtra)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});
 $('#config-design-steps').querySelectorAll('[data-extra-stage]').forEach(b=>{if(b.dataset.extraStage===studioExtra)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});
}
function activateStep(key){
 choosing=steps.find(s=>stepKey(s)===key);if(!choosing)return;
 studioExtra=null;
 if(!chooser.querySelector('.config-list-section'))paintChoices();
 paintNavigation();
 paintStudio();
}
function paintNavigation(){
 const progress=$('#config-design-steps');if(!profile)return;
 progress.innerHTML=steps.map((step,i)=>{const p=products.find(p=>p.id===Number(selection[stepKey(step)]));return '<button type="button" data-stage="'+esc(stepKey(step))+'" '+(choosing===step?'aria-current="step"':'')+' class="'+(p?'is-selected':'')+'"><img class="config-step-image" src="'+esc(p?.image||imageFor(step))+'" alt=""><span><strong>'+esc(window.DMSI18n?.entity('configurator','steps.'+step.id,'name',step.name)||step.name)+'</strong><small>'+esc(p?p.name:step.required===false?'Opțional':'De ales')+'</small></span>'+(p?'<em class="config-step-price">'+esc(displayPrice(p))+'</em>':'')+'</button>';}).join('');
 const selected=steps.map(step=>({step,p:products.find(p=>p.id===Number(selection[stepKey(step)]))})).filter(x=>x.p);
 groupNavigation(progress);
 // Studio owns the case image; step navigation must not reset it and replay its animation.
 const image=$('#config-build-image'),selectedCase=selected.find(x=>typeOf(x.step)==='case')?.p;if(image&&!document.body.classList.contains('config-studio')){image.hidden=!selectedCase;image.src=selectedCase?.image||'assets/real-products/case.webp';image.alt=selectedCase?.name||'';}
 $('#config-build-parts').innerHTML=steps.map(step=>{const p=selected.find(x=>x.step===step)?.p;return '<li data-step-key="'+esc(stepKey(step))+'"'+(p?'':' class="is-empty"')+(!p&&step.required===false?' hidden':'')+'><button type="button" data-stage="'+esc(stepKey(step))+'"><small>'+esc(window.DMSI18n?.entity('configurator','steps.'+step.id,'name',step.name)||step.name)+'</small><span>'+esc(p?p.name:step.required===false?'Opțional — neales':'De ales')+'</span><em>'+(p?'Schimbă':'Alege')+' '+DMSIcons.svg('arrow',16)+'</em></button></li>'+(rows[stepKey(step)]||[]).map((id,i)=>{const x=products.find(q=>q.id===id);return x?'<li data-step-key="'+esc(stepKey(step))+'" class="is-row"><button type="button" data-open-pick="'+esc(stepKey(step))+'" data-row="'+i+'"><small>'+esc(window.DMSI18n?.entity('configurator','steps.'+step.id,'name',step.name)||step.name)+' (rândul '+(i+2)+')</small><span>'+esc(x.name)+'</span></button></li>':'';}).join('');}).join('');
 const required=steps.filter(s=>s.required!==false),done=required.filter(s=>selection[stepKey(s)]).length,optional=selected.filter(x=>x.step.required===false).length;
 $('#config-build-progress').textContent=done+' / '+required.length+' obligatorii'+(optional?' · '+optional+' opționale':'');
 const meter=$('#config-clean-progress');if(meter){meter.max=required.length||1;meter.value=done;}
 $('#config-build-parts').querySelectorAll('li').forEach((li,index)=>{const image=progress.querySelectorAll('.config-step-image')[index]?.cloneNode(true);if(image){image.className='config-part-image';li.prepend(image);}const p=selected.find(x=>x.step===steps[index])?.p;if(p){const price=document.createElement('b');price.className='config-part-price';price.textContent=displayPrice(p);li.append(price);}});
 paintStudio();
}
function closeSetupNavigation(){const nav=$('#config-design-steps');nav.classList.remove('is-open');nav.querySelector('.config-nav-toggle')?.setAttribute('aria-expanded','false');}
function groupNavigation(progress){
 const buttons=[...progress.children];progress.replaceChildren();
 const mobile=document.createElement('button');mobile.type='button';mobile.className='config-nav-toggle';mobile.textContent='Categorii configurator';mobile.setAttribute('aria-expanded',progress.classList.contains('is-open'));mobile.onclick=()=>{progress.classList.toggle('is-open');mobile.setAttribute('aria-expanded',progress.classList.contains('is-open'));};progress.append(mobile);
 for(const group of [{id:'components',name:'Componente PC'},...Extra.groups]){
  const entries=extraSections.filter(s=>s.group===group.id);if(group.id!=='components'&&!entries.length)continue;
  const details=document.createElement('details');details.className='config-nav-group';details.open=navOpen.has(group.id);details.dataset.group=group.id;
  const summary=document.createElement('summary');summary.textContent=group.name;details.append(summary);details.ontoggle=()=>{if(details.open)navOpen.add(group.id);else navOpen.delete(group.id);};
  const tree=document.createElement('div');tree.className='config-nav-tree';details.append(tree);
  if(group.id==='components')tree.append(...buttons);
  else for(const section of entries){const count=products.filter(p=>section.subcategoryIds.includes(p.subcategoryId)).reduce((n,p)=>n+(extras[p.id]||0),0);const b=document.createElement('button');b.type='button';b.dataset.extraStage=section.id;b.innerHTML='<span class="config-nav-dot" aria-hidden="true"></span><span>'+esc(section.name)+'</span><b>'+ (count||'')+'</b>';b.classList.toggle('is-selected',count>0);tree.append(b);}
  progress.append(details);
 }
}
function extraProducts(section){return products.filter(p=>!p.assembly&&section.subcategoryIds.includes(p.subcategoryId));}
function changeExtra(id,qty){
 const p=products.find(p=>p.id===id);if(qty!==0&&(!p||!Extra.sectionFor(p,extraSections)))return;
 const core=Object.values(selection).filter(value=>value===id).length;
 if(!Number.isSafeInteger(qty)||qty<0||qty>99||(qty>0&&(p.requestPrice||p.b2b||qty+core+(cart()[id]||0)>p.stock))){$('#config-feedback').textContent='Cantitatea solicitată depășește stocul disponibil.';paintExtras();return;}
 rememberSelection();if(qty)extras[id]=qty;else delete extras[id];saveSelection();$('#config-ack').checked=false;paintExtras();paintNavigation();validate();
 $('#config-feedback').textContent=qty?p.name+' · '+qty+' buc. în configurație.':(p?.name||'Produsul')+' a fost eliminat din configurație.';
}
function previewExtra(id){
 const p=products.find(p=>p.id===id);if(!p)return;
 const d=showBuildDialog(p.name,'<div class="config-preview-layout"><div class="config-preview-media"><img class="config-detail-preview-image" src="'+esc(p.image||'assets/real-products/peripheral.webp')+'" alt="'+esc(p.name)+'"></div><div class="config-preview-info"><p class="config-preview-price">'+esc(displayPrice(p))+'</p>'+componentSpecs(p)+'<p class="config-preview-note">Verifică conexiunile, dimensiunile și condițiile licenței în descrierea produsului.</p><div class="config-dialog-actions"><button type="button" data-extra-add>Adaugă în configurație</button><a href="product.html?id='+p.id+'">Detalii produs →</a></div></div></div>');
 d.classList.add('is-component-preview');const info=d.querySelector('.config-preview-info');info.prepend(d.querySelector('h2'),previewMeta(p));
 const b=d.querySelector('[data-extra-add]');b.disabled=p.requestPrice||p.b2b||p.stock<=(extras[id]||0)+(cart()[id]||0);b.onclick=()=>{d.close();changeExtra(id,(extras[id]||0)+1);};
}
function paintExtras(){
 const host=$('#config-extras');if(!host)return;
 const focusId=document.activeElement?.dataset.extraQty;
 host.innerHTML=Extra.groups.map(group=>{const sections=extraSections.filter(s=>s.group===group.id);if(!sections.length)return '';return '<div class="config-extra-group"><h2>'+esc(group.name)+'</h2><p class="config-extra-note">Opțional · poți adăuga mai multe produse și cantități.</p>'+sections.map(section=>{
  const list=extraProducts(section),query=host.dataset.query||'',filtered=list.filter(p=>(p.name+' '+p.code).toLocaleLowerCase('ro').includes(query));
  return '<section class="config-extra-section" id="config-extra-'+section.id+'" data-extra-section="'+section.id+'"><header><h3>'+esc(section.name)+'</h3><span>'+list.length+' produse</span></header>'+(!list.length?'<p class="config-extra-empty">Momentan nu sunt produse disponibile în această secțiune.</p>':!filtered.length?'<p class="config-extra-empty">Niciun produs găsit.</p>':filtered.map(p=>'<article class="config-extra-row '+(extras[p.id]?'is-selected':'')+'"><img src="'+esc(p.image||'assets/real-products/peripheral.webp')+'" alt="" loading="lazy"><div class="config-extra-copy"><strong>'+esc(p.name)+'</strong><small>'+esc(p.stock?'În stoc':'Stoc epuizat')+'</small></div><strong class="config-extra-price">'+esc(displayPrice(p))+'</strong><button type="button" class="config-extra-preview" data-extra-preview="'+p.id+'" aria-label="Previzualizează '+esc(p.name)+'"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg></button><div class="config-extra-stepper"><button type="button" data-extra-delta="-1" data-extra-id="'+p.id+'" aria-label="Scade cantitatea '+esc(p.name)+'" '+(!extras[p.id]?'disabled':'')+'>−</button><label class="config-extra-quantity"><span class="sr-only">Cantitate '+esc(p.name)+'</span><input type="number" min="0" max="99" value="'+(extras[p.id]||0)+'" data-extra-qty="'+p.id+'" '+(p.requestPrice||p.b2b||!p.stock?'disabled':'')+'></label><button type="button" data-extra-delta="1" data-extra-id="'+p.id+'" aria-label="Adaugă '+esc(p.name)+'" '+(p.requestPrice||p.b2b||(extras[p.id]||0)>=99||p.stock<=(extras[p.id]||0)+(cart()[p.id]||0)?'disabled':'')+'>+</button></div></article>').join(''))+'</section>';
 }).join('')+'</div>';}).join('');
 if(focusId)host.querySelector('[data-extra-qty="'+focusId+'"]')?.focus({preventScroll:true});
 paintStudio();
}
function paintExtrasSummary(data){
 const host=$('#config-extra-summary');if(!host)return;
 host.hidden=!Object.keys(extras).length;
 host.innerHTML='<h3>Suplimente selectate</h3>'+ (Object.keys(extras).length?Object.entries(extras).map(([id,qty])=>{const p=products.find(p=>p.id===Number(id));return '<div class="config-extra-summary-row"><span>'+qty+' × '+esc(p?.name||'Produs indisponibil #'+id)+'</span><button type="button" data-extra-remove="'+id+'" aria-label="Elimină '+esc(p?.name||id)+'">'+DMSIcons.svg('x',18)+'</button></div>';}).join(''):'<p class="muted">Niciun supliment selectat.</p>')+'<div class="config-subtotals">'+[{id:'pc',name:'PC'},...Extra.groups].map(g=>'<p><span>'+g.name+'</span><b>'+money(data.totals?.[g.id]??(g.id==='pc'?data.total:0))+' MDL</b></p>').join('')+'</div>';
}
function extraSpecRows(){return Object.entries(extras).map(([id,qty])=>{const p=products.find(p=>p.id===Number(id)),section=p&&Extra.sectionFor(p,extraSections);return '<tr><th>'+esc(section?.name||'Supliment')+'</th><td>'+qty+' × '+esc(p?.name||'Indisponibil')+'</td><td>'+esc(p?money((p.sale??p.price)*qty)+' MDL':'—')+'</td></tr>';}).join('');}
function setupExtras(){
 const label=document.createElement('label');label.className='config-extra-search';label.textContent='Caută în software și suplimente';const input=document.createElement('input');input.type='search';input.placeholder='Denumire sau cod';label.append(input);
 const host=document.createElement('div');host.id='config-extras';chooser.append(label,host);input.oninput=()=>{host.dataset.query=input.value.trim().toLocaleLowerCase('ro');paintExtras();};
 host.addEventListener('change',e=>{if(e.target.matches('[data-extra-qty]'))changeExtra(Number(e.target.dataset.extraQty),Number(e.target.value));});
 host.addEventListener('click',e=>{const b=e.target.closest('[data-extra-preview]');if(b)previewExtra(Number(b.dataset.extraPreview));const delta=e.target.closest('[data-extra-delta]');if(delta){const id=Number(delta.dataset.extraId),direction=Number(delta.dataset.extraDelta);changeExtra(id,(extras[id]||0)+direction);host.querySelector('[data-extra-id="'+id+'"][data-extra-delta="'+direction+'"]')?.focus({preventScroll:true});}});
 const summary=document.createElement('section');summary.id='config-extra-summary';$('#config-build-parts').closest('details').after(summary);summary.onclick=e=>{const b=e.target.closest('[data-extra-remove]');if(b)changeExtra(Number(b.dataset.extraRemove),0);};
 document.addEventListener('click',e=>{const b=e.target.closest('[data-extra-stage]');if(b){if(!document.body.classList.contains('config-studio'))document.getElementById('config-extra-'+b.dataset.extraStage)?.scrollIntoView({block:'start',behavior:studioScrollBehavior()});closeSetupNavigation();}});
 paintExtras();
}
function configurationLink(entry={profile,selection,extras,rows:activeRows()}){const url=new URL('configurator.html',location.href);url.searchParams.set('profile',entry.profile);url.hash='build='+encodeURIComponent(JSON.stringify(entry.selection));url.searchParams.set('extras',JSON.stringify(entry.extras||{}));if(entry.rows&&Object.keys(entry.rows).length)url.searchParams.set('rows',JSON.stringify(entry.rows));return url.href;}
function readBuild(value){
 if(typeof value==='string'){
  const text=value.trim();
  try{
   if(text.startsWith('DMS-'))value=JSON.parse(atob(text.slice(4)));
   else if(text.startsWith('{'))value=JSON.parse(text);
   else{const url=new URL(text);if(!['http:','https:'].includes(url.protocol)||!url.hash.startsWith('#build='))throw Error('Link de configurație invalid.');value={profile:url.searchParams.get('profile'),selection:JSON.parse(decodeURIComponent(url.hash.slice(7))),extras:JSON.parse(url.searchParams.get('extras')||'{}'),rows:JSON.parse(url.searchParams.get('rows')||'{}')};}
  }catch{throw Error('Codul sau fișierul configurației nu este valid. Folosește un cod DMS, un link de configurație sau un fișier JSON exportat din configurator.');}
 }
 if(!value||typeof value!=='object'||!nom.pcProfiles?.some(p=>p.id===value.profile)||!value.selection||Array.isArray(value.selection)||typeof value.selection!=='object')throw Error('Configurație invalidă.');
 const entries=Object.entries(value.selection);if(entries.length>30||entries.some(([key,id])=>!/^[a-zA-Z0-9_-]{1,60}$/.test(key)||!Number.isSafeInteger(id)||id<=0))throw Error('Componente invalide în configurație.');
 return {profile:value.profile,selection:Object.fromEntries(entries),extras:Extra.quantities(value.extras||{}),rows:Extra.rows(value.rows||{})};
}
function configCode(){return 'DMS-'+btoa(JSON.stringify({profile,selection,extras,rows:activeRows()}));}
function setupAdvancedActions(panel){
 const actions=document.createElement('div');actions.className='config-local-actions';actions.innerHTML='<button type="button" data-local-save>Salvează pe acest dispozitiv</button><button type="button" data-local-load>Salvări locale</button><button type="button" data-build-import>Încarcă din cod / fișier</button><button type="button" data-build-export>Exportă fișierul</button><button type="button" data-full-spec>Specificație completă / PDF</button><label>Cod portabil<input readonly aria-label="Codul configurației" data-build-code></label>';
 panel.append(actions);panel.addEventListener('toggle',()=>{actions.querySelector('[data-build-code]').value=configCode();});
 actions.querySelector('[data-build-code]').onclick=e=>{e.target.value=configCode();e.target.select();};
 const status=panel.querySelector('[role=status]');
 const localKey='dms-local-builds';
 const localBuilds=()=>{try{const data=JSON.parse(localStorage.getItem(localKey)||'[]');return Array.isArray(data)?data.slice(0,20):[];}catch{return[];}};
 actions.querySelector('[data-local-save]').onclick=()=>{try{const builds=localBuilds();if(builds.length>=20)throw Error('Ai deja 20 de salvări locale. Șterge una înainte de a salva.');builds.unshift({id:crypto.randomUUID(),name:panel.querySelector('#config-save-name').value.trim()||'Configurația mea',profile,selection:{...selection},extras:{...extras},rows:activeRows(),created:new Date().toISOString()});localStorage.setItem(localKey,JSON.stringify(builds));status.textContent='Salvată pe acest dispozitiv. Exportă un fișier pentru o copie de siguranță.';}catch(error){status.textContent=error.message;}};
 actions.querySelector('[data-local-load]').onclick=()=>{const builds=localBuilds(),d=showBuildDialog('Configurații salvate local',builds.length?'<div class="config-local-list"></div>':'<p>Nu există salvări locale.</p>');for(const build of builds){const row=document.createElement('p'),a=document.createElement('a'),remove=document.createElement('button');try{a.href=configurationLink(readBuild(build));}catch{continue;}a.textContent=build.name;remove.type='button';remove.textContent='Șterge';remove.onclick=()=>{if(!confirm(window.DMSI18n?.t('Ștergi această salvare locală?')||'Ștergi această salvare locală?'))return;try{localStorage.setItem(localKey,JSON.stringify(localBuilds().filter(x=>x.id!==build.id)));row.remove();}catch(error){status.textContent=error.message;}};row.append(a,remove);d.querySelector('.config-local-list').append(row);}};
 actions.querySelector('[data-build-import]').onclick=()=>{
  const d=showBuildDialog('Încarcă o configurație','<p>Introdu codul DMS, linkul partajat sau un fișier exportat. Prețurile, stocul și compatibilitatea vor fi reverificate.</p><label>Cod sau link<textarea rows="4" maxlength="12000" data-build-input></textarea></label><label>Fișier JSON<input type="file" accept=".json,application/json" data-build-file></label><p role="status"></p><button type="button" data-build-open>Deschide configurația</button>');
  let imported=null;const message=d.querySelector('[role=status]');d.querySelector('[data-build-file]').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>64000)throw Error('Fișierul este prea mare.');imported=readBuild(await file.text());message.textContent='Fișier verificat. Apasă „Deschide configurația”.';}catch(error){imported=null;message.textContent=error.message;}};
  d.querySelector('[data-build-input]').oninput=()=>{imported=null;};d.querySelector('[data-build-open]').onclick=()=>{try{const build=imported||readBuild(d.querySelector('textarea').value);if(!confirm(window.DMSI18n?.t('Încarci această configurație? Salvează alegerile curente dacă vrei să le păstrezi.')||'Încarci această configurație? Salvează alegerile curente dacă vrei să le păstrezi.'))return;const url=configurationLink(build);if(location.href===url)location.reload();else location.href=url;}catch(error){message.textContent=error.message;}};
 };
 actions.querySelector('[data-build-export]').onclick=()=>{const blob=new Blob([JSON.stringify({version:2,profile,selection,extras,rows:activeRows(),exported:new Date().toISOString()},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='DMS-configuratie.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status.textContent='Fișierul configurației a fost pregătit pentru descărcare.';};
 actions.querySelector('[data-full-spec]').onclick=async()=>{try{const data=await evaluateBuild(selection);const d=showBuildDialog('Specificația configurației DMS','<p>'+esc(new Date().toLocaleDateString((window.DMSI18n?.locale||'ro-MD')))+' · Profil '+esc(profile)+'</p><table class="config-spec-table"><thead><tr><th>Componentă</th><th>Produs</th><th>Preț</th></tr></thead><tbody>'+steps.map(step=>{const p=products.find(p=>p.id===selection[stepKey(step)]);return '<tr><th>'+esc(window.DMSI18n?.entity('configurator','steps.'+step.id,'name',step.name)||step.name)+'</th><td>'+esc(p?.name||'Neselectat')+'</td><td>'+esc(p?displayPrice(p):'—')+'</td></tr>';}).join('')+extraSpecRows()+'</tbody></table><p class="config-preview-price">Total: '+money(data.total)+' MDL</p><p>Prețurile și disponibilitatea se reverifică la comandă.</p>'+[...data.errors,...data.missing.map(x=>'Lipsește: '+x),...data.warnings].map(x=>'<p>'+esc(x)+'</p>').join('')+'<button type="button" data-print>Tipărește / Salvează PDF</button>');d.classList.add('config-print-preview');d.querySelector('[data-print]').onclick=()=>window.print();}catch(error){status.textContent=error.message;}};
}
addEventListener('hashchange',()=>{if(location.hash.startsWith('#build='))location.reload();});
async function configurationApi(data){const response=await fetch('/api/customer/configurations',data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{});const body=await response.json();if(!response.ok)throw Error(body.error||'Salvarea nu este disponibilă.');return body;}
function setupConfigurationActions(summary){
 const panel=document.createElement('details');panel.className='config-save-panel';panel.innerHTML='<summary>Salvează și distribuie</summary><label>Numele configurației<input id="config-save-name" maxlength="80" value="PC '+esc(profile)+'"></label><div><button type="button" data-build-action="save">Salvează în cont</button><button type="button" data-build-action="load">Configurații salvate</button><button type="button" data-build-action="share">Copiază linkul</button><a id="config-email-link">Deschide în e-mail</a></div><p role="status" id="config-save-status"></p><div id="config-saved-list"></div>';
 summary.querySelector('.config-summary-content').append(panel);
 panel.querySelector('#config-email-link').onclick=e=>{e.currentTarget.href='mailto:?subject='+encodeURIComponent('Configurația mea DMS')+'&body='+encodeURIComponent(configurationLink()+'\nPrețurile și stocurile se verifică la deschidere.');};
 panel.addEventListener('click',async e=>{const b=e.target.closest('[data-build-action]');if(!b)return;b.disabled=true;const status=panel.querySelector('[role=status]');status.textContent='';try{
  if(b.dataset.buildAction==='share'){try{await navigator.clipboard.writeText(configurationLink());status.textContent='Link copiat. Include piesele, nu datele personale.';}catch{const input=panel.querySelector('[data-build-code]');input.value=configurationLink();input.focus();input.select();status.textContent='Copierea automată nu este disponibilă. Copiază linkul selectat.';}}
  if(b.dataset.buildAction==='save'){await configurationApi({name:panel.querySelector('input').value.trim(),profile,selection,extras,rows:activeRows()});status.textContent='Configurație salvată în cont.';}
  if(b.dataset.buildAction==='load'){const data=await configurationApi();const list=panel.querySelector('#config-saved-list');list.replaceChildren();for(const entry of data.configurations){const row=document.createElement('p'),link=document.createElement('a');link.href=configurationLink(entry);link.textContent=entry.name;link.onclick=()=>{if(link.href===location.href)location.reload();};row.append(link);const remove=document.createElement('button');remove.type='button';remove.textContent='Șterge';remove.onclick=async()=>{if(!confirm(window.DMSI18n?.t('Ștergi această configurație salvată?')||'Ștergi această configurație salvată?'))return;try{await configurationApi({remove:entry.id});row.remove();}catch(error){status.textContent=error.message;}};row.append(remove);list.append(row);}if(!data.configurations.length)status.textContent='Nu ai configurații salvate.';}
 }catch(error){status.textContent=error.message;}finally{b.disabled=false;}});
 setupAdvancedActions(panel);
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-stage]');if(b){const fromNavigation=!!b.closest('#config-design-steps');closeSetupNavigation();activateStep(b.dataset.stage);if(document.body.classList.contains('config-studio')){requestAnimationFrame(()=>document.getElementById('config-list-'+b.dataset.stage)?.scrollIntoView({block:'start',behavior:studioScrollBehavior()}));}else document.getElementById('config-list-'+b.dataset.stage)?.scrollIntoView({block:'start',behavior:studioScrollBehavior()});}});
async function pickComponent(control){if(control.disabled)return;const key=control.dataset.forStep;choosing=steps.find(s=>stepKey(s)===key);await requestComponent(key,Number(control.dataset.pick)||0);requestAnimationFrame(()=>chooser.querySelector('input[data-for-step="'+CSS.escape(key)+'"]:checked')?.focus({preventScroll:true}));}
chooser.addEventListener('change',e=>{if(e.target.matches('input[data-pick]')){justPicked=e.target.dataset.pick;pickComponent(e.target).then(()=>afterPick(e.target));}});
chooser.addEventListener('click',e=>{const view=e.target.closest('[data-layout]');if(!view)return;optionLayout=view.dataset.layout;chooser.dataset.layout=optionLayout;chooser.querySelectorAll('[data-layout]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.layout===optionLayout)));});
let scrollQueued=false;
addEventListener('scroll',()=>{if(scrollQueued||!profile)return;scrollQueued=true;requestAnimationFrame(()=>{scrollQueued=false;const sections=[...chooser.querySelectorAll('[data-section],[data-extra-section]')],offset=innerWidth<=900?230:120;const visible=sections.find(s=>s.getBoundingClientRect().bottom>offset);if(!visible)return;const activeKey=visible.dataset.section||visible.dataset.extraSection;$('#config-design-steps').querySelectorAll('[data-extra-stage]').forEach(b=>{if(b.dataset.extraStage===activeKey)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});const activeButton=$('#config-design-steps').querySelector('[data-extra-stage="'+activeKey+'"],[data-stage="'+activeKey+'"]');$('#config-design-steps').querySelectorAll('.config-nav-group').forEach(group=>group.classList.toggle('is-current',group===activeButton?.closest('details')));choosing=steps.find(s=>stepKey(s)===visible.dataset.section);$('#config-design-steps').querySelectorAll('[data-stage]').forEach(b=>{if(b.dataset.stage===visible.dataset.section)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});});},{passive:true});
chooser.addEventListener('click',e=>{const brand=e.target.closest('[data-brand]');if(brand){brandFilters[brand.dataset.forStep]=brand.dataset.brand;paintChoices();return;}const button=e.target.closest('button[data-pick]');if(button)pickComponent(button).then(()=>afterPick(button));});
try{
  // The transfer script is deferred; wait for it before registering page-owned state.
  if(document.readyState==='loading')await new Promise(resolve=>document.addEventListener('DOMContentLoaded',resolve,{once:true}));
  languageDraft=window.DMSI18n?.registerLanguageState?.('configurator',()=>({step:choosing&&stepKey(choosing),extra:studioExtra,filters:{...listFilters},brands:{...brandFilters}}));
  const response=await fetch('/api/products');
  if(!response.ok)throw Error('Catalogul nu poate fi încărcat.');
  const data=await response.json();
  products=data.products||[];
  nom=data.nomenclator||nom;
  extraSections=Extra.sections(nom.configurator?.extras,nom.subcategories).filter(s=>s.active);
  if(location.hash.startsWith('#build=')){try{rows=Extra.rows(JSON.parse(new URLSearchParams(location.search).get('rows')||'{}'));}catch{rows={};}try{extras=Extra.quantities(JSON.parse(new URLSearchParams(location.search).get('extras')||'{}'));}catch{extras={};$('#config-feedback').textContent='Suplimentele din link sunt invalide.';}}
  const configured=(nom.configurator?.steps||[]).filter(s=>s&&s.subcategoryId);
  allSteps=configured.length?configured.map(s=>({...s})).sort((a,b)=>a.sort-b.sort||a.id-b.id):FALLBACK_STEPS;
  const picker=document.createElement('section');picker.className='pc-profile-picker';picker.innerHTML='<h2>Alege tipul configuratorului</h2><div class="pc-profile-grid">'+(nom.pcProfiles||[]).map(p=>'<a href="configurator.html?profile='+encodeURIComponent(p.id)+'" class="pc-profile-card" data-profile="'+esc(p.id)+'"><i class="profile-icon" aria-hidden="true">'+profileIcon(p.id)+'</i><strong>'+esc(p.name)+'</strong><span>'+esc(p.description)+'</span></a>').join('')+'</div><p role="status" id="config-profile-status"></p>';
  $('.config-design-progress').before(picker);picker.addEventListener('click',e=>{const card=e.target.closest('.pc-profile-card');if(card&&e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey)card.classList.add('is-leaving');});addEventListener('pageshow',()=>picker.querySelectorAll('.is-leaving').forEach(c=>c.classList.remove('is-leaving')));$('.config-layout').hidden=true;
  document.body.classList.add('configurator-page');
  picker.querySelectorAll('[data-profile]').forEach(card=>{
   if(card.dataset.profile==='custom')card.querySelector('span').textContent='Alege liber din toate componentele disponibile.';
   // P1: lista cu ce include fiecare tip de configurator.
   const includes={office:['Procesoare eficiente','Grafică integrată sau simplă','SSD rapid, consum mic'],gaming:['Plăci video dedicate','Procesoare pentru jocuri','Răcire și surse pe măsură'],custom:['Toate componentele','Fără limite de profil','Verificare de compatibilitate']}[card.dataset.profile];
   if(includes){const list=document.createElement('ul');list.className='profile-includes';list.innerHTML=includes.map(x=>'<li>'+DMSIcons.svg('check',14)+'<span>'+esc(x)+'</span></li>').join('');card.append(list);}
   const action=document.createElement('span');action.className='profile-start';action.innerHTML='<span>Începe configurarea</span>'+DMSIcons.svg('right',16);card.append(action);
  });
  const requestedProfile=new URLSearchParams(location.search).get('profile');
  const intro=$('.config-design-hero');intro.querySelector('h1').innerHTML='<span>Un PC</span> pe măsura ta.';
  intro.querySelector('p').textContent='Alege cum îl vei folosi. Construiește-l pas cu pas.';
  const benefits=document.createElement('div');benefits.className='config-clean-benefits';benefits.innerHTML='<span>'+DMSIcons.svg('check',16)+'Verificare de compatibilitate</span><span>'+DMSIcons.svg('tag',16)+'Prețul se actualizează la fiecare alegere</span><span>'+DMSIcons.svg('store',16)+'Ridicare din showroom</span>';intro.firstElementChild.append(benefits);
  const guide=document.createElement('ol');guide.className='config-clean-guide';guide.innerHTML='<li><b>1</b><div><strong>Alege componentele</strong><p>Explorează produsele disponibile.</p></div></li><li><b>2</b><div><strong>Compară opțiunile</strong><p>Vezi diferențele și alege ce ți se potrivește.</p></div></li><li><b>3</b><div><strong>Salvează configurația</strong><p>Revino oricând la alegerile tale.</p></div></li>';picker.after(guide);
  const next=(nom.pcProfiles||[]).find(p=>p.id===requestedProfile);
  document.body.classList.toggle('config-picker',!next);
  if(!next){
   const custom=picker.querySelector('[data-profile="custom"]');
   if(custom){const badge=document.createElement('span');badge.className='profile-badge';badge.textContent='Alegere liberă';custom.prepend(badge);}
  }
  if(next){
   document.body.classList.add('configurator-building');
   guide.hidden=true;benefits.hidden=true;
   picker.hidden=true;
   const back=document.createElement('a');back.className='config-profile-back';back.href='configurator.html';back.textContent='← Alege alt tip de configurator';picker.before(back);
   const topbar=document.createElement('section');topbar.className='config-builder-top';intro.before(topbar);topbar.append(back,intro);
   const hero=$('.config-design-hero');
   const heroCopy={
    office:{label:'CONFIGURATOR OFFICE',title:'Mai mult spor, în fiecare zi.',text:'Construiește un PC pentru lucru, studiu și activitățile de zi cu zi. Alege componentele potrivite pentru aplicațiile tale și bugetul disponibil.',tags:['Lucru și studiu','Utilizare zilnică','Bugetul tău']},
    gaming:{label:'CONFIGURATOR GAMING',title:'Pregătește-ți următorul nivel.',text:'Alege procesorul, placa video și componentele pentru jocurile tale preferate. Construiește un sistem echilibrat, pe care îl poți adapta pas cu pas.',tags:['Jocurile tale','Performanță echilibrată','Upgrade în timp']},
    custom:{label:'CONFIGURATOR CUSTOM',title:'Ideea ta. Configurația ta.',text:'Explorează toate componentele disponibile în configurator. Combină-le pentru proiectele, aplicațiile și stilul tău de utilizare, cu verificări de compatibilitate pe parcurs.',tags:['Toate componentele','Alegere flexibilă','Control pas cu pas']}
   };
   const copy=heroCopy[next.id]||{label:'CONFIGURATOR '+next.name,title:'Un PC construit în jurul tău.',text:next.description,tags:[]};
   hero.dataset.profile=next.id;
   hero.querySelector('.eyebrow').textContent=copy.label;
   hero.querySelector('h1').textContent='Configurator '+next.name;
   hero.querySelector('p').textContent='Alege componentele și construiește PC-ul potrivit pentru tine.';
   const tags=document.createElement('div');tags.className='config-hero-tags';copy.tags.forEach(text=>{const tag=document.createElement('span');tag.textContent=text;tags.append(tag);});hero.firstElementChild.append(tags);
   document.title='Configurator '+next.name+' — DMS';
   profile=next.id;steps=allSteps.map(s=>({...s,required:false}));
   $('.config-layout').prepend($('#config-design-steps'));
   $('#config-slots').hidden=true;
   const summary=$('.config-summary');summary.id='config-build-summary';summary.tabIndex=-1;
   const visual=document.createElement('div');visual.className='config-build-visual';visual.innerHTML='<img id="config-build-image" src="assets/real-products/case.webp" alt="Carcasa configurației"><p id="config-build-progress"></p><progress id="config-clean-progress" max="7" value="0" aria-label="Componente obligatorii selectate"></progress>';summary.querySelector('h2').after(visual);
   const parts=document.createElement('details');parts.className='config-build-details';parts.innerHTML='<summary>Componente selectate</summary><ul id="config-build-parts"></ul>';$('#config-progress').after(parts);
   const purchase=document.createElement('div');purchase.className='config-purchase';summary.append(purchase);purchase.append($('#config-total'),summary.querySelector('.check-label'),$('#add-config'));
   const summaryContent=document.createElement('div');summaryContent.className='config-summary-content';Array.from(summary.children).filter(node=>node!==purchase).forEach(node=>summaryContent.append(node));summary.prepend(summaryContent);
   const hint=document.createElement('p');hint.id='config-purchase-hint';hint.setAttribute('role','status');purchase.insertBefore(hint,$('#add-config'));$('#add-config').setAttribute('aria-describedby',hint.id);
   const undo=document.createElement('button');undo.id='config-undo';undo.type='button';undo.textContent='Anulează ultima modificare';undo.disabled=true;$('#reset-config').before(undo);undo.onclick=()=>{if(!previousSelection)return;selection={...previousSelection};extras={...previousExtras};if(previousRows)rows=previousRows;if(previousService)service=previousService;if(previousQty)quantities=previousQty;previousSelection=null;paintExtras();undo.disabled=true;saveSelection();$('#config-ack').checked=false;paintSelects();validate();$('#config-feedback').textContent='Ultima modificare a fost anulată.';};
   const backToParts=document.createElement('button');backToParts.type='button';backToParts.className='config-return-parts';backToParts.textContent='← Înapoi la componente';purchase.append(backToParts);backToParts.onclick=()=>document.getElementById('config-list-'+(mobileReturnStep||stepKey(choosing||steps[0])))?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
   parts.open=true;summaryContent.prepend(parts);visual.after(parts);setupConfigurationActions(summary);
   const mobile=document.createElement('div');mobile.className='config-mobile-summary';mobile.innerHTML='<div><small>Total configurație</small><strong id="config-mobile-total">— MDL</strong></div><button type="button">Vezi rezumatul ↑</button>';document.body.append(mobile);mobile.querySelector('button').onclick=()=>{mobileReturnStep=stepKey(choosing||steps[0]);summary.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});summary.focus({preventScroll:true});};
   for(const [key,id] of Object.entries(selection))if(profile!=='custom'&&!next.productIds.includes(Number(id)))delete selection[key];
   const freshBuild=!Object.keys(selection).length&&!location.hash.startsWith('#build=');
   if(freshBuild){
    selection={};
    for(const step of steps){
     const candidates=productsFor(step).filter(p=>p.stock>0&&!p.requestPrice&&compatible(step,p));
     const recommended=Number(next.recommended?.[stepKey(step)]||next.recommended?.[typeOf(step)]);
     // Prefer a starting component that leaves compatible choices in other categories.
     const ranked=candidates.map(p=>{
      selection[stepKey(step)]=p.id;
      const coverage=steps.filter(other=>other!==step&&!selection[stepKey(other)]).reduce((score,other)=>score+(productsFor(other).some(candidate=>candidate.stock>0&&!candidate.requestPrice&&compatible(other,candidate))?1:0),0);
      delete selection[stepKey(step)];
      return {p,coverage};
     }).sort((a,b)=>b.coverage-a.coverage||Number(b.p.id===recommended)-Number(a.p.id===recommended)||(a.p.sale??a.p.price)-(b.p.sale??b.p.price));
     const chosen=ranked[0]?.p;
     if(chosen)selection[stepKey(step)]=chosen.id;
    }
   }
   if(location.hash.startsWith('#build=')){try{const imported=JSON.parse(decodeURIComponent(location.hash.slice(7)));if(!imported||Array.isArray(imported)||typeof imported!=='object'||Object.keys(imported).length>30)throw Error();selection=Object.fromEntries(Object.entries(imported).filter(([key,id])=>/^[a-zA-Z0-9_-]{1,60}$/.test(key)&&Number.isSafeInteger(id)&&id>0));}catch{$('#config-feedback').textContent='Linkul configurației este invalid.';}}
   if(languageDraft){
    const f=languageDraft.filters||{};
    listFilters.query=typeof f.query==='string'?f.query.slice(0,300):'';
    listFilters.stock=f.stock===true;listFilters.matching=f.matching===true;
    listFilters.sort=['recommended','price-up','price-down'].includes(f.sort)?f.sort:'recommended';
    for(const step of steps){const key=stepKey(step),brand=languageDraft.brands?.[key];if(typeof brand==='string')brandFilters[key]=brand.slice(0,200);}
   }
   setupExtras();setupStudio();migrateSelection();renderSlots();activateStep(steps.some(s=>stepKey(s)===languageDraft?.step)?languageDraft.step:stepKey(steps[0]));
   if(languageDraft){
    chooser.querySelector('[data-config-search]').value=listFilters.query;
    chooser.querySelector('[data-config-sort]').value=listFilters.sort;
    toolsPanel.querySelector('[data-config-stock]').checked=listFilters.stock;
    toolsPanel.querySelector('[data-config-matching]').checked=listFilters.matching;
    if(extraSections.some(s=>s.id===languageDraft.extra)){studioExtra=languageDraft.extra;paintStudio();}
   }
   $('#config-ack').checked=false;$('.config-layout').hidden=false;renderMode();await validate();
  }else if(requestedProfile){$('#config-profile-status').textContent='Alege un tip de configurator din lista de mai sus.';}
}catch(error){
  $('#config-result').textContent=error.message;
}finally{document.body.classList.remove('config-booting');}

$('#config-slots').addEventListener('change',async e=>{
  const select=e.target.closest('[data-step]');
  if(!select)return;
  const key=select.dataset.step;
  await requestComponent(key,Number(select.value)||0);
  select.value=String(selection[key]||'');
});
$('#config-ack').addEventListener('change',enable);
$('#reset-config').addEventListener('click',async()=>{
  if(!await confirmReset())return;
  rememberSelection();
  selection={};extras={};rows={};quantities={};service='none';try{localStorage.removeItem('dms-config-name');}catch{}paintExtras();
  saveSelection();
  document.querySelectorAll('[data-step]').forEach(s=>s.value='');
  $('#config-ack').checked=false;
  paintSelects();
  validate();paintSlots();paintTotal();
  document.querySelectorAll('input[name=config-service]').forEach(i=>{i.checked=i.value==='none';});
  const flashAll=[document.querySelector('.config-slots-panel'),document.querySelector('.config-receipt')].filter(Boolean);flashAll.forEach(x=>{x.classList.remove('is-reset-flash');void x.offsetWidth;x.classList.add('is-reset-flash');});setTimeout(()=>flashAll.forEach(x=>x.classList.remove('is-reset-flash')),700);
  const rb=document.querySelector('.config-bon-tools [data-bon=reset]');if(rb)bonFlash(rb,'check','Resetat','reset');
});
$('#add-config').addEventListener('click',async()=>{
  const acknowledged=$('#config-ack').checked;
  await validate();
  if(!acknowledged||!result?.canAdd)return;
  try{
    const current=cart();
    for(const item of result.items)current[item.id]=(current[item.id]||0)+item.quantity;
    localStorage.setItem('demotrade-demo-cart',JSON.stringify(current));localStorage.setItem('dms-config-service',service);
    location.href='/checkout.html';
  }catch{
    $('#config-feedback').textContent='Coșul nu poate fi salvat în acest browser.';
  }
});
})().finally(()=>window.DMSI18n?.pageReady());
