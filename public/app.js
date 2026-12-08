(async function(){
await window.DMSI18n?.ready;
const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const categories = [
  ['pc','PC-uri asamblate','▯'],
  ['all','Toate produsele','▦'],['gpu','Plăci video','▤'],['cpu','Procesoare','▧'],['board','Plăci de bază','▥'],['ram','Memorii RAM','▰'],['ssd','SSD și HDD','▱'],['psu','Surse','▣'],['case','Carcase','▯'],['cooler','Răcire','◎'],['monitor','Monitoare','▭'],['peripheral','Periferice','◉'],['cable','Cabluri și adaptoare','⌁']
];
const products=[];
(function(){const sk=n=>Array.from({length:n},()=>'<div class="rail-skel" aria-hidden="true"></div>').join('');document.querySelectorAll('#popular-cats-track,.home-rails-list .home-rail-track').forEach(t=>{if(!t.children.length){t.innerHTML=sk(t.id==='popular-cats-track'?8:5);t.classList.add('is-loading');}});})();if(!window.__homepageP)window.__homepageP=location.protocol==='file:'?Promise.resolve(null):fetch('/api/homepage').then(r=>r.ok?r.json():null).catch(()=>null);if(location.protocol!=='file:'){try{const response=await fetch('/api/products');if(!response.ok)throw Error('Catalog indisponibil');const data=await response.json();products.splice(0,products.length,...data.products.map(p=>({...p,basePrice:p.price,price:p.sale??p.price})));products.splice(0,products.length,...products.map(p=>window.DMSComponents.assemblyGallery(p,products)));if(data.nomenclator)window.__nomenclator=data.nomenclator;}catch{const grid=document.querySelector('#product-grid');grid.innerHTML='<div class="empty" role="alert">Catalogul nu poate fi încărcat.<button class="button" id="retry-catalog">Încearcă din nou</button></div>';document.getElementById('retry-catalog').onclick=()=>location.reload();return;}}
const $=s=>document.querySelector(s);
const money=n=>new Intl.NumberFormat((globalThis.DMSI18n?.locale||'ro-MD'),{minimumFractionDigits:Number.isInteger(Math.round(n*100)/100)?0:2,maximumFractionDigits:2}).format(n);
const params=new URLSearchParams(location.search),requested=params.get('category');
let selected=categories.some(c=>c[0]===requested)||requested==='components'?requested:'all',onlyOffers=params.get('view')==='offers',query='',cart={},onlyStock=false,visibleLimit=8,homeBundles=[];
const componentTypes=new Set(['gpu','cpu','board','ram','ssd','psu','case','cooler']);
try{const saved=JSON.parse(localStorage.getItem('demotrade-demo-cart')||'{}');if(saved&&typeof saved==='object')for(const p of products){const n=saved[p.id];if(Number.isInteger(n)&&n>0)cart[p.id]=Math.min(n,p.stock);}}catch{}
const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
// Drawer edits and other tabs must not be overwritten by the homepage's cache.
window.addEventListener('storage',event=>{if(event.key&&event.key!=='demotrade-demo-cart')return;try{const saved=JSON.parse(localStorage.getItem('demotrade-demo-cart')||'{}');cart=Object.fromEntries(Object.entries(saved||{}).filter(([id,n])=>/^\d+$/.test(id)&&Number.isSafeInteger(n)&&n>0));}catch{cart={};}});
function productArt(p){return p.image?`<img src="${escapeHTML(p.image)}" alt="${escapeHTML(p.name)}" data-product-kind="${escapeHTML(p.assembly?'pc':p.type)}" loading="lazy" decoding="async" width="320" height="240">`:ProductArt(p.type);}
function categoryName(type){return categories.find(c=>c[0]===type)?.[1]||'Produse';}
function cardTitle(p){const name=String(p.name||'');const code=String(p.code||'').trim();if(code&&name.includes(code)){const cleaned=name.replace(code,'').replace(/[\s|·\-–—]+$/u,'').trim();if(cleaned)return cleaned;}return name.replace(/\s*[|·]\s*[A-Z0-9][A-Z0-9\-\/]{5,}\s*$/i,'').trim()||name;}
function cardSpec(p){if(p.assembly){const components=p.assembly.parts.map(x=>({p:products.find(c=>c.id===x.productId),quantity:x.quantity}));const cpu=components.find(x=>x.p?.type==='cpu')?.p,gpu=components.find(x=>x.p?.type==='gpu')?.p,ram=components.filter(x=>x.p?.type==='ram'),storage=components.filter(x=>x.p?.type==='ssd');const capacity=list=>list.length&&list.every(x=>Number.isFinite(x.p.technical?.capacity))?list.reduce((s,x)=>s+x.p.technical.capacity*x.quantity,0):null;const r=capacity(ram),s=capacity(storage);return [cpu?.name.match(/(?:Ryzen\s+[3579]|Core\s+i[3579]|Core\s+Ultra\s+[579])/i)?.[0],gpu?.name.match(/(?:RTX|GTX|RX)\s*\d+\s*(?:Ti|SUPER|XT)?/i)?.[0]?.trim(),r?'RAM '+r+' GB':null,s?'Stocare '+(s>=1000?s/1000+' TB':s+' GB'):null].filter(Boolean).join(' · ')||'Asamblat la comandă · RAM și stocare personalizabile';}if(window.DMSComponents.productSummary)return window.DMSComponents.productSummary(p,window.__nomenclator);const code=String(p.code||'').trim();const parts=String(p.spec||'').split('·').map(s=>s.trim()).filter(Boolean);if(parts.length>1&&(parts[0]===code||/^[A-Z0-9][A-Z0-9\-\/_.]{7,}$/i.test(parts[0])))parts.shift();const spec=parts.slice(0,3).join(' · ');if(!spec||spec===code||/^[A-Z0-9][A-Z0-9\-\/_.]{8,}$/i.test(spec))return '';return spec;}
function cardTags(p){const sale=p.basePrice>p.price,fresh=!!(p.isNew||p.badge==='new');const tags=[];if(p.stockSource==='accent')tags.push('<span class="card-tag is-accent">Accent</span>');if(sale)tags.push(`<span class="card-tag is-sale">Reducere −${Math.round((1-p.price/p.basePrice)*100)}%</span>`);if(fresh)tags.push('<span class="card-tag is-new">Nou</span>');if(p.stock===0)tags.push('<span class="card-tag is-out">Stoc epuizat</span>');return tags.length?`<div class="card-tags">${tags.join('')}</div>`:'';}
function productCard(p){return window.DMSComponents.productCard(p,{cardTitle,cardSpec,cardTags,productArt,escapeHTML,money});}
function railCard(p,mode){return window.DMSComponents.railCard(p,mode,{cardTitle,cardSpec,productArt,escapeHTML,money});}
function bundleSeparateTotal(items){return items.reduce((sum,item)=>{if(Number.isSafeInteger(item.siteBani))return sum+item.siteBani/100;const p=products.find(x=>x.id===item.id);return sum+(p?(p.sale??p.price)*item.quantity:0);},0);}
function bundleFigures(b){const combo=b.totalBani/100,separate=Number.isSafeInteger(b.siteBani)?b.siteBani/100:bundleSeparateTotal(b.items||[]),save=Math.max(0,separate-combo);return{combo,separate,save,pct:separate>0?Math.round(save/separate*100):0};}
function bundleCard(b){b={...b,name:window.DMSI18n?.entity('bundles',b.id,'name',b.name)||b.name};const items=[...b.items].sort((a,c)=>Number(!!a.gift)-Number(!!c.gift)),{combo,separate,save,pct}=bundleFigures(b),cart=document.querySelector('#open-cart svg').outerHTML,eye='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>',t=(k,v)=>window.DMSI18n?.t?.(k,v)||String(k).replace(/{(w+)}/g,(_,x)=>v?.[x]??''),shown=items.filter(item=>products.some(x=>x.id===item.id)).slice(0,4),visual=shown.map((item,i)=>{const p=products.find(x=>x.id===item.id);return `<div class="bundle-piece f${shown.length}-${i}${item.gift?' is-gift':''}">${item.gift?'<b class="bundle-gift-dot" aria-hidden="true">'+window.DMSIcons.svg('gift',15)+'</b>':''}${productArt(p)}${!item.gift&&item.quantity>1?`<span class="bundle-qty">${item.quantity}×</span>`:''}</div>`;}).join('');return `<article class="home-bundle${save>0?' is-sale':''}"><div class="bundle-stage" data-n="${shown.length}">${save>0?`<span class="bundle-ribbon">${pct>0?'−'+pct+'%':'−'+money(Math.round(save))+' MDL'}</span>`:''}<div class="rail-tools"><button type="button" class="rail-tool" data-bundle-favorite="${escapeHTML(b.id)}" aria-label="Favorite: ${escapeHTML(b.name)}" aria-pressed="false" title="Adaugă la favorite">${quickIcon("heart")}</button><button type="button" class="rail-view bundle-details" data-bundle="${escapeHTML(b.id)}" aria-label="${escapeHTML(window.DMSI18n?.t('Vezi pachetul {name}',{name:b.name})||('Vezi pachetul '+b.name))}" title="Previzualizează pachetul">${eye}</button></div><a class="bundle-visual" href="bundle.html?id=${encodeURIComponent(b.id)}" tabindex="-1" aria-hidden="true">${visual}</a></div><div class="bundle-body"><a class="bundle-open" href="bundle.html?id=${encodeURIComponent(b.id)}"><span class="bundle-badge">${escapeHTML(t('{count} produse',{count:items.length}))}</span><h3>${escapeHTML(b.name)}</h3><p class="bundle-summary">${items.filter(item=>!item.gift).map(item=>escapeHTML(item.name)).join(" + ")}</p>${items.some(item=>item.gift)?`<p class="bundle-gifts">${escapeHTML(window.DMSI18n?.t?.('Cadou')||'Cadou')}: ${items.filter(item=>item.gift).map(item=>escapeHTML(item.name)).join(", ")}</p>`:""}</a><div class="bundle-foot rail-foot"><div class="rail-price-block">${save>0?`<div class="rail-was"><del>${money(separate)} MDL</del><span>−${money(save)} MDL</span>${pct>0?`<em>−${pct}%</em>`:''}</div>`:''}<div class="rail-price"><strong>${money(combo)} <small>MDL</small></strong></div></div><div class="rail-actions"><button class="rail-buy" type="button" data-bundle-checkout="${escapeHTML(b.id)}" aria-label="Adaugă pachetul în coș" title="Adaugă pachetul în coș">${cart}<span class="rail-buy-label">Adaugă în coș</span></button><button class="rail-one" type="button" data-one-click-bundle="${escapeHTML(b.id)}" aria-label="${escapeHTML((window.DMSI18n?.t?.('Cumpără într-un clic: {name}',{name:b.name}))||('Cumpără într-un clic: '+b.name))}"><span class="rail-one-label">${escapeHTML(window.DMSI18n?.t?.('Cumpără')||'Cumpără')}<span class="rail-one-more"> ${escapeHTML(window.DMSI18n?.t?.('într-un clic')||'într-un clic')}</span></span><i aria-hidden="true">${window.DMSIcons.svg('external',16)}</i></button></div></div></div></article>`;}
// Cardul de final al caruselelor: după ultimul element, trimiterea spre lista completă. Apare doar când caruselul se umple (vezi syncRail).
const railEndCopy={sale:['tag','Vezi toate reducerile','Toate ofertele din catalog, cu filtre după categorie și preț.'],new:['spark','Vezi toate produsele noi','Toate noutățile din catalog, cu filtre după categorie și preț.'],pick:['pc','Vezi toate PC-urile','Toate calculatoarele asamblate, cu configurația fiecăruia.'],bundles:['gift','Vezi toate pachetele','Toate pachetele și cadourile, cu produsele incluse în fiecare.']};
function railEnd(rail,id){const copy=railEndCopy[id],href=rail?.querySelector('.home-rail-all')?.getAttribute('href');if(!copy||!href)return '';const icon=(n,s)=>window.DMSIcons?.svg(n,s)||'';return '<a class="rail-end" href="'+escapeHTML(href)+'" hidden><span class="rail-end-icon">'+icon(copy[0],26)+'</span><span class="rail-end-text"><b>'+escapeHTML(copy[1])+'</b><small>'+escapeHTML(copy[2])+'</small></span><span class="rail-end-go" aria-hidden="true"><span>Deschide</span><i>'+icon('external',16)+'</i></span></a>';}
function syncRail(track){
 const rail=track.closest('.home-rail'),nav=rail?.querySelector('.home-rail-nav');if(!nav)return;
 const end=track.querySelector(':scope>.rail-end');if(end){const gap=parseFloat(getComputedStyle(track).columnGap)||0,own=end.hidden?0:end.getBoundingClientRect().width+gap,filled=track.scrollWidth-own-track.clientWidth>2;end.hidden=!filled;rail.classList.toggle('is-filled',filled);}
 const max=Math.max(0,track.scrollWidth-track.clientWidth),position=Math.max(0,Math.min(max,track.scrollLeft));
 nav.hidden=max<3;
 nav.querySelector('[data-rail-dir="-1"]').disabled=position<2;
 nav.querySelector('[data-rail-dir="1"]').disabled=position>=max-2;
 const bar=nav.querySelector('.home-rail-bar'),thumb=bar?.firstElementChild;if(!thumb)return;
 const width=Math.max(12,track.clientWidth/Math.max(track.scrollWidth,1)*100);
 thumb.style.width=width+'%';thumb.style.marginLeft=(max?position/max*(100-width):0)+'%';
 bar.removeAttribute('aria-hidden');bar.tabIndex=0;bar.setAttribute('role','slider');
 bar.setAttribute('aria-label','Derulează '+(track.getAttribute('aria-label')||'lista'));
 bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');
 bar.setAttribute('aria-valuenow',String(Math.round(max?position/max*100:0)));
}
function seekRail(bar,clientX,offset){
 const track=bar.closest('.home-rail').querySelector('.home-rail-track'),rect=bar.getBoundingClientRect(),thumb=bar.firstElementChild.getBoundingClientRect(),max=track.scrollWidth-track.clientWidth;
 if(max<3)return;
 track.scrollTo({left:Math.min(1,Math.max(0,(clientX-rect.left-(offset??thumb.width/2))/Math.max(1,rect.width-thumb.width)))*max,behavior:'instant'});
}
function bindHomeRails(root=document.querySelector('.home-rails-list')){
 if(!root||root.dataset.bound)return;root.dataset.bound='1';let drag=null;
 const move=(track,direction)=>{const card=track.querySelector('.rail-card,.home-bundle,.popular-tile'),gap=parseFloat(getComputedStyle(track).columnGap)||12,step=card?card.getBoundingClientRect().width+gap:track.clientWidth;track.scrollBy({left:direction*step,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches||document.body.classList.contains('cms-no-motion')?'instant':'smooth'});};
 root.addEventListener('click',e=>{const btn=e.target.closest('[data-rail-dir]');if(btn)move(btn.closest('.home-rail').querySelector('.home-rail-track'),Number(btn.dataset.railDir));});
 root.addEventListener('keydown',e=>{const bar=e.target.closest('.home-rail-bar');if(!bar)return;const track=bar.closest('.home-rail').querySelector('.home-rail-track');if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();if(e.key==='Home'||e.key==='End')track.scrollTo({left:e.key==='Home'?0:track.scrollWidth,behavior:'instant'});else move(track,e.key==='ArrowLeft'?-1:1);}});
 root.addEventListener('pointerdown',e=>{const bar=e.target.closest('.home-rail-bar');if(!bar||e.button!==0)return;e.preventDefault();const thumb=bar.firstElementChild.getBoundingClientRect();drag={bar,offset:e.clientX>=thumb.left&&e.clientX<=thumb.right?e.clientX-thumb.left:thumb.width/2};bar.focus({preventScroll:true});bar.setPointerCapture(e.pointerId);seekRail(bar,e.clientX,drag.offset);});
 root.addEventListener('pointermove',e=>{if(drag)seekRail(drag.bar,e.clientX,drag.offset);});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(event,()=>{drag=null;});
 root.querySelectorAll('.home-rail-track').forEach(track=>{let frame=0;const schedule=()=>{if(frame)return;frame=requestAnimationFrame(()=>{frame=0;syncRail(track);});};track.addEventListener('scroll',schedule,{passive:true});new ResizeObserver(schedule).observe(track);});
}
function categoryIcon(type,shortcutIcon){
  const cat=(window.__nomenclator?.categories||[]).find(c=>c.slug===type||String(c.id)===type);
  const id=shortcutIcon||cat?.icon||type;
  return CategoryIcons.html(id,'popular-icon');
}
function popularCategoryList(){
  return CatalogTemplate.homeShortcuts(window.__nomenclator,window.__homeShortcutIds).map(s=>({type:'sub-'+s.id,name:s.name,icon:s.shortcutIcon}));
}
function renderPopularCategories(){
  // Ultima pastilă deschide meniul Catalog; fără JS rămâne linkul spre catalog.html.
  const track=$('#popular-cats-track');
  const rail=$('#rail-cats');
  if(!track||!rail)return;
  const list=popularCategoryList();
  track.classList.remove('is-loading');
  track.innerHTML=list.map(({type,name,icon})=>`<a class="popular-tile" href="catalog.html?category=${encodeURIComponent(type)}">${categoryIcon(type,icon)}<span>${escapeHTML(name)}</span></a>`).join('')+(list.length?`<a class="popular-tile popular-more" href="catalog.html"><span class="popular-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/></svg></span><span>${escapeHTML(window.DMSI18n?.t?.('Toate categoriile')||'Toate categoriile')}</span></a>`:'')||'<p class="shop-empty" role="status">Scurtăturile nu sunt configurate. <a href="catalog.html">Vezi toate categoriile</a></p>';
  track.removeAttribute('role');
  bindHomeRails(rail);
  syncRail(track);
}
let recommendationsExpanded=false;
function renderHomeRails(){
 const rails=document.querySelector('.home-rails-list');if(!rails)return;
 const inStock=products.filter(p=>p.stock>0),shown=new Set();
 const take=(list,max)=>{
  const out=list.filter(p=>!shown.has(p.id)).slice(0,max);
  for(const p of list){if(out.length>=Math.min(4,max))break;if(!out.includes(p))out.push(p);}
  out.forEach(p=>shown.add(p.id));return out;
 };
 const sales=take(inStock.filter(p=>p.basePrice>p.price).sort((a,b)=>(1-b.price/b.basePrice)-(1-a.price/a.basePrice)),12);
 const fresh=take(inStock.filter(p=>p.isNew),12);
 // Prefer variety, but never replace the administrator's recommendation flags.
 const recommended=inStock.filter(p=>p.assembly);
 const picks=[...recommended.filter(p=>!shown.has(p.id)),...recommended.filter(p=>shown.has(p.id))].slice(0,8);
 const fill=(id,list,mode)=>{
  const rail=document.getElementById('rail-'+id);if(!rail)return;
  rail.hidden=!list.length;
  const track=rail.querySelector('.home-rail-track');
  track.style.setProperty('--rail-visible-count',String(Math.max(1,Math.min(4,list.length))));
  track.innerHTML=list.map(p=>railCard(p,mode)).join('')+(list.length?railEnd(rail,id):'');
 };
 fill('sale',sales,'sale');fill('new',fresh,'new');fill('pick',picks,'pick');
 const pickRail=document.getElementById('rail-pick');
 if(pickRail){
  pickRail.classList.toggle('is-expanded',recommendationsExpanded);
  let more=pickRail.querySelector('.recommendations-more');
  if(!more){
   more=document.createElement('button');more.type='button';more.className='recommendations-more';
   more.setAttribute('aria-expanded',String(recommendationsExpanded));
   const track=pickRail.querySelector('.home-rail-track');track.id='recommended-products';
   more.setAttribute('aria-controls',track.id);pickRail.append(more);
   more.addEventListener('click',()=>{
    recommendationsExpanded=true;pickRail.classList.add('is-expanded');
    more.setAttribute('aria-expanded','true');more.hidden=true;
    pickRail.querySelectorAll('.rail-card .rail-open')[4]?.focus();
   });
  }
  more.textContent='Arată încă '+Math.max(0,picks.length-4)+' recomandări';
  more.hidden=picks.length<=4||recommendationsExpanded;
 }
 document.querySelectorAll('.home-rail-track.is-loading').forEach(t=>t.classList.remove('is-loading'));
 bindHomeRails();rails.querySelectorAll('.home-rail-track').forEach(syncRail);
 window.CustomerTools?.register(products);
}
function renderProducts(){
const list=products.filter(p=>(selected==='all'||p.type===selected||selected==='components'&&componentTypes.has(p.type))&&(!onlyOffers||p.basePrice>p.price)&&(!onlyStock||p.stock>0)&&normalize((p.code||'')+' '+p.name+' '+p.spec+' '+(p.brand||'')+' '+categoryName(p.type)).includes(normalize(query)));
const sort=$('#sort').value;if(sort==='asc')list.sort((a,b)=>a.price-b.price);if(sort==='desc')list.sort((a,b)=>b.price-a.price);if(sort==='name')list.sort((a,b)=>a.name.localeCompare(b.name,'ro'));
$('#products-title').textContent=query?'Rezultatele căutării':onlyOffers?'Produse la reducere':selected==='components'?'Componente PC':selected==='all'?'Produse recomandate':categoryName(selected);
$('#filter-summary').hidden=false;$('#reset').hidden=selected==='all'&&!query&&!onlyOffers&&!onlyStock&&sort==='default';$('#result-count').textContent=list.length===1?'1 produs găsit':list.length+' produse găsite';
const browsing=document.body.classList.contains('electronics-home')&&selected==='all'&&!onlyOffers&&!query&&!onlyStock&&sort==='default';
const rails=document.querySelector('.home-rails-list'),results=document.querySelector('.home-results');
if(rails){rails.hidden=!browsing;if(browsing)renderHomeRails();}
if(results)results.hidden=!!rails&&browsing;
// Homepage merchandising already contains the products; do not build a second hidden catalog.
if(rails&&browsing){$('#product-grid').replaceChildren();$('#load-more').hidden=true;return;}
$('#product-grid').innerHTML=list.length?list.slice(0,visibleLimit).map(productCard).join(''):'<div class="empty">Nu am găsit produse. Încearcă altă denumire, un cod de produs sau șterge filtrele.<button type="button" class="button" data-reset-search>Vezi toate produsele</button></div>';
window.CustomerTools?.register(products);$('#load-more').hidden=list.length<=visibleLimit;$('#load-more').textContent='Arată mai multe produse ('+Math.min(visibleLimit,list.length)+' din '+list.length+')';
}
function chooseCategory(id){selected=id;onlyOffers=false;visibleLimit=24;const url=new URL(location.href);url.searchParams.delete('view');url.searchParams.delete('category');if(id!=='all')url.searchParams.set('category',id);url.hash='products';history.replaceState(null,'',url);renderProducts();$('#products').scrollIntoView({behavior:'smooth'});}
function persist(){try{localStorage.setItem('demotrade-demo-cart',JSON.stringify(cart));}catch{}$('#cart-count').textContent=Object.values(cart).reduce((a,b)=>a+b,0);}
window.DMSPopup=window.DMSPopup||{show(el){if(!el?.showPopover)return;if(!el.hasAttribute('popover'))el.setAttribute('popover','manual');try{if(el.matches(':popover-open'))el.hidePopover();el.showPopover();}catch{}},hide(el){try{if(el?.matches?.(':popover-open'))el.hidePopover();}catch{}}};
let toastTimer;function toast(message,o){if(window.CustomerTools?.toast){window.CustomerTools.toast({kind:'info',...o,title:message});return;}const shared=document.getElementById("customer-tools-status");if(shared)shared.textContent="";const el=$('#toast');el.textContent=message;window.DMSPopup?.show(el);el.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>{el.classList.remove('visible');setTimeout(()=>{if(!el.classList.contains('visible'))window.DMSPopup?.hide(el);},220);},3000);}
function add(id){const p=products.find(p=>p.id===id);if(!p)return;if(p.assembly){if(!window.PCCart?.addBase){location.href='product.html?id='+p.id;return false;}window.PCCart.addBase(p.id).then(()=>toast('Adăugat în coș',{kind:'cart',product:p,sub:p.name+', '+(window.DMSI18n?.t?.('configurație standard')||'configurație standard'),action:{label:'Personalizează',href:'product.html?id='+p.id}})).catch(err=>toast(err.message||'PC-ul nu a putut fi adăugat în coș.',{kind:'error',product:p}));return true;}if((cart[id]||0)>=p.stock){toast('Ai atins cantitatea disponibilă.',{kind:'error',product:p});return;}cart[id]=(cart[id]||0)+1;persist();if(!$('#product-dialog').open)toast('Adăugat în coș',{kind:'cart',product:p,action:{label:'Vezi coșul',href:'cart.html'}});else $('#product-detail .cart-feedback')?.remove();if($('#cart-dialog').open)renderCart();return true;}
function closeQuickDialog(dialog){
 if(dialog.id!=='product-dialog'||matchMedia('(prefers-reduced-motion: reduce)').matches||document.body.classList.contains('cms-no-motion')){dialog.close();return;}
 if(dialog.classList.contains('is-closing'))return;
 dialog.classList.add('is-closing');
 setTimeout(()=>{dialog.close();dialog.classList.remove('is-closing');},200);
}
$('#product-dialog').addEventListener('cancel',e=>{e.preventDefault();closeQuickDialog(e.currentTarget);});
$('#product-detail').addEventListener('click',e=>{const arrow=e.target.closest('[data-gallery-scroll]');if(!arrow)return;const thumbs=[...document.querySelectorAll('#product-detail [data-gallery-product]')];if(!thumbs.length)return;const current=Math.max(0,thumbs.findIndex(t=>t.getAttribute('aria-pressed')==='true')),next=thumbs[(current+Number(arrow.dataset.galleryScroll)+thumbs.length)%thumbs.length];next.click();next.scrollIntoView({block:'nearest',inline:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches||document.body.classList.contains('cms-no-motion')?'instant':'smooth'});});
function openQuickPhoto(){const img=$('#product-detail .detail-art img');if(!img)return;const current=img.src;const photos=[...new Set([...document.querySelectorAll('#product-detail .store-gallery img')].map(i=>i.src))];if(!photos.length)photos.push(current);const selected=$('#product-detail .store-gallery [aria-pressed="true"]');window.DMSPhotoViewer.open(photos,Number(selected?.dataset.galleryIndex)||0,$('#product-detail-title').textContent);}
$('#product-detail').addEventListener('click',e=>{if(e.target.closest('.detail-art img'))openQuickPhoto();});
$('#product-detail').addEventListener('keydown',e=>{if(e.target.matches('.detail-art img')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openQuickPhoto();}});
new MutationObserver(()=>{const img=$('#product-detail .detail-art img');if(img){img.tabIndex=0;img.setAttribute('role','button');img.setAttribute('aria-label','Mărește fotografia produsului');}}).observe($('#product-detail'),{childList:true,subtree:true});
function animateCartButton(button){
 const label=button.querySelector(".rail-buy-label,span");
 clearTimeout(button._cartFeedbackTimer);
 button.classList.remove("is-added");
 void button.offsetWidth;
 button.classList.add("is-added");
 if(label)label.textContent="Adăugat";
 button._cartFeedbackTimer=setTimeout(()=>{button.classList.remove("is-added");if(label)label.textContent="Adaugă în coș";},1200);
}
$('#product-detail').addEventListener('click',async e=>{
 const button=e.target.closest('[data-pc-base]');if(!button||button.disabled)return;
 button.disabled=true;button.setAttribute('aria-busy','true');
 try{
  const id=Number(button.dataset.pcBase),offer=await window.PCCart.quote(id,{});
  const existing=window.PCCart.read().filter(x=>x.id===id&&Object.keys(x.choices).length===0).reduce((n,x)=>n+x.quantity,0);
  if(existing+1>offer.available)throw Error('Ai atins cantitatea disponibilă pentru această configurație.');
  window.PCCart.add(id,{},1);$('#product-detail .cart-feedback')?.remove();animateCartButton(button);
 }catch(err){toast(err.message||'PC-ul nu a putut fi adăugat în coș.');}
 finally{button.disabled=false;button.removeAttribute('aria-busy');}
});
function renderCart(){const entries=products.filter(p=>cart[p.id]);$('#cart-checkout').hidden=!entries.length||entries.some(p=>p.requestPrice);$('#cart-items').innerHTML=entries.length?entries.map(p=>`<div class="cart-row">${p.image?`<img class="cart-image" src="${escapeHTML(p.image)}" alt="${escapeHTML(p.name)}">`: ''}<div class="cart-row-info">${escapeHTML(p.name)}<small>${p.requestPrice?"Solicită preț înainte de comandă":p.b2b?(p.usdCents/100).toFixed(2)+" USD / buc.":money(p.price)+" MDL / buc."}</small></div><div class="quantity"><button data-quantity="${p.id}" data-delta="-1" aria-label="Scade cantitatea pentru ${escapeHTML(p.name)}">−</button><span>${cart[p.id]}</span><button data-quantity="${p.id}" data-delta="1" aria-label="Crește cantitatea pentru ${escapeHTML(p.name)}">+</button></div><button class="remove" data-remove="${p.id}" aria-label="Elimină ${escapeHTML(p.name)}">Elimină</button></div>`).join(''):'<p class="empty">Coșul este gol. Adaugă un produs din catalog.</p>';$('#cart-total').textContent=entries.length?`Total produse: ${money(entries.reduce((s,p)=>s+p.price*cart[p.id],0))} MDL`:'';}
/* Quick views share one shell; native details provide keyboard disclosure behavior. */
function quickIcon(kind){return document.querySelector(kind==='heart'?'.header-favorites svg':kind==='compare'?'.header-compare svg':'#open-cart svg')?.outerHTML||'';}
function quickSpecs(p,limit){
 const aliases={'dimensiunile ventilatorului':'Dimensiuni ventilator','viteza ventilatorului':'Viteză ventilator','nivelul zgomotului':'Nivel zgomot','fluxul maxim de aer':'Flux de aer','tipul conectorului ventilatorului':'Conector ventilator','part number':'Cod producător'};
 const rows=[],seen=new Set(),put=(label,value)=>{if(value===undefined||value===null||value==='')return;label=aliases[normalize(String(label).trim())]||label;const key=normalize(String(label).trim());if(seen.has(key))return;seen.add(key);rows.push([label,Array.isArray(value)?value.join(', '):String(value)]);};
 for(const row of p.supplierSpecifications||[])put(row.label,row.value);
 const nom=window.__nomenclator||{},ids=new Set(p.specValueIds||[]);
 for(const spec of nom.specifications||[]){const values=(nom.specificationValues||[]).filter(v=>v.specificationId===spec.id&&ids.has(v.id));if(values.length)put(spec.name,values.map(v=>v.label).join(', '));}
 const labels={capacity:'Capacitate (GB)',speed:'Viteză',socket:'Socket',power:'Putere (W)',formFactor:'Format',memoryType:'Tip memorie'};
 for(const [key,value] of Object.entries(p.technical||{}))put(labels[key]||key,typeof value==='boolean'?(value?'Da':'Nu'):value);
 const shown=limit?rows.filter(([label])=>!/^(tipul dispozitivului|produc[aă]tor|cod produc[aă]tor|model|part number|garan[tț]ie)$/i.test(String(label).trim())).slice(0,limit):rows;
 return rows.length?'<dl class="qv-specs">'+shown.map(([label,value])=>'<div><dt>'+escapeHTML(label)+'</dt><dd>'+escapeHTML(value)+'</dd></div>').join('')+'</dl>':'<p class="qv-empty">Specificațiile tehnice nu sunt completate pentru acest produs.</p>';
}
function quickDetails(label,content){return '<details class="qv-details"><summary>'+escapeHTML(label)+'</summary><div class="qv-details-body" tabindex="0" role="region" aria-label="'+escapeHTML(label)+'">'+content+'</div></details>';}
function quickGallery(p){
 const photos=p.images||[];
 return '<div class="qv-media"><div class="detail-art">'+(p.basePrice>p.price?'<div class="rail-badges"><span class="rail-badge is-sale">−'+Math.round((1-p.price/p.basePrice)*100)+'%</span></div>':'')+productArt(p)+'</div>'+(photos.length>1?'<div class="quick-gallery-slider"><button type="button" class="quick-gallery-arrow" data-gallery-scroll="-1" aria-label="Fotografii precedente">'+DMSIcons.svg('left')+'</button><div class="store-gallery">'+photos.map((image,i)=>'<button type="button" data-gallery-product="'+p.id+'" data-gallery-index="'+i+'" aria-label="Fotografia '+(i+1)+'" aria-pressed="'+(i===0)+'"><img src="'+escapeHTML(image.url)+'" alt="'+escapeHTML(p.name)+' — fotografia '+(i+1)+'" width="64" height="64"></button>').join('')+'</div><button type="button" class="quick-gallery-arrow" data-gallery-scroll="1" aria-label="Fotografii următoare">'+DMSIcons.svg('right')+'</button></div>':'')+'</div>';
}
/* Q1: titlu cu favorite/comparare, etichete (stoc, cod), preț, „Cumpără într-un clic” + „Adaugă în coș”. */
function quickTitle(name,tools){return '<div class="qv-title"><h2 id="product-detail-title">'+escapeHTML(name)+'</h2><span class="qv-tools">'+tools+'</span></div>';}
function quickBuy(p,bundle){
 const values=bundle?bundleFigures(bundle):{combo:p.price,separate:p.basePrice,save:Math.max(0,p.basePrice-p.price)},id=bundle?escapeHTML(bundle.id):p.id,off=bundle?!bundle.available:p.stock===0,t=k=>window.DMSI18n?.t?.(k)||k;
 const price='<div class="qv-price"><strong>'+money(values.combo)+' <small>MDL</small></strong>'+(values.save>0?'<span class="qv-was"><del>'+money(values.separate)+' MDL</del><span class="discount-saving">−'+money(values.save)+' MDL</span></span>':'')+'</div>';
 const one='<button class="qv-one" type="button" '+(bundle?'data-one-click-bundle':'data-one-click')+'="'+id+'" '+(off?'disabled':'')+'><span>'+escapeHTML(t(off?'Stoc epuizat':'Cumpără într-un clic'))+'</span>'+(off?'':'<i aria-hidden="true">'+DMSIcons.svg('external',16)+'</i>')+'</button>';
 const add='<button class="button qv-buy" type="button" '+(bundle?'aria-label="Adaugă pachetul în coș" ':'')+(bundle?'data-bundle-checkout':p.assembly?'data-pc-base':'data-add')+'="'+id+'" '+(off?'disabled':'')+'>'+quickIcon('cart')+'<span class="rail-buy-label">'+escapeHTML(t('Adaugă în coș'))+'</span></button>';
 return price+'<div class="qv-actions">'+one+add+'</div>';
}
function mountQuick(content,heading,identity){
 const root=$('#product-detail'),dialog=$('#product-dialog'),close=dialog.querySelector('[data-close]');
 if(close)dialog.prepend(close);
 root.className='qv-shell';root.dataset.productId=identity.product||'';root.dataset.bundleId=identity.bundle||'';
 root.innerHTML='<header class="qv-heading">'+escapeHTML(heading)+'</header>'+content;
 if(close)root.querySelector('.qv-heading').append(close);
 dialog.classList.remove('is-closing');dialog.classList.add('qv-dialog');
 window.DMSI18n?.prepareOverlay?.(dialog);
 if(!dialog.open)dialog.showModal();
 window.CustomerTools?.refresh();
 // Close always stays reachable when the body scrolls; native dialog restores focus.
}
function showProduct(id){
 const p=products.find(p=>p.id===id);if(!p)return;
 const description=String(p.description||p.supplierDescription||p.spec||'').trim(),t=k=>window.DMSI18n?.t?.(k)||k;
 const tools='<button type="button" class="rail-tool" data-favorite="'+p.id+'" aria-label="Favorite: '+escapeHTML(p.name)+'" aria-pressed="false">'+quickIcon('heart')+'</button><button type="button" class="rail-tool" data-home-compare="'+p.id+'" aria-label="Compară '+escapeHTML(p.name)+'" aria-pressed="false">'+quickIcon('compare')+'</button>';
 const stock=p.requestPrice?'<span class="qv-chip">'+escapeHTML(t('Preț la cerere'))+'</span>':window.DMSStock.html(p.stock,'qv-stock');
 
 const info='<section class="quick-product-info">'+quickTitle(p.name,tools)+'<div class="qv-meta">'+stock+'<span class="qv-chip">'+escapeHTML(t('Cod'))+' '+escapeHTML(p.code||'PI-'+p.id)+'</span></div>'+quickBuy(p)+(description?'<div class="qv-description" tabindex="0" role="region" aria-label="'+escapeHTML(t(p.assembly?'Detalii despre configurație':'Descriere'))+'"><h3>'+escapeHTML(t(p.assembly?'Detalii despre configurație':'Descriere'))+'</h3><p>'+escapeHTML(description)+'</p></div>':'')+'<a class="qv-link" href="product.html?id='+p.id+'"><span>'+escapeHTML(t(p.assembly?'Personalizează și vezi configurația':'Pagina produsului'))+'</span>'+DMSIcons.svg('external',15)+'</a></section>';
 mountQuick('<div class="qv-body">'+quickGallery(p)+info+'</div>',p.assembly?'Previzualizare PC':'Previzualizare produs',{product:p.id});
 $('#product-detail').classList.add('qv-product-preview','qv-q1');
}
function showBundle(id){
 const b=homeBundles.find(x=>String(x.id)===String(id));if(!b)return;
 const items=[...b.items].sort((a,c)=>Number(!!a.gift)-Number(!!c.gift)),t=k=>window.DMSI18n?.t?.(k)||k;
 const shown=items.map(item=>({item,p:products.find(x=>x.id===item.id)})).filter(x=>x.p),{save,pct}=bundleFigures(b);
 // Galeria ca la produse: fotografia mare a primului produs, miniaturi (câte una pe produs) și săgeți.
 const thumbs=shown.map(({item,p},i)=>'<button type="button" data-gallery-product="'+p.id+'" data-gallery-index="0" aria-label="'+escapeHTML(p.name)+'" aria-pressed="'+(i===0)+'">'+productArt(p)+(item.gift?'<span class="qv-thumb-gift" aria-hidden="true">'+DMSIcons.svg('gift',12)+'</span>':'')+'</button>').join('');
 const gallery='<div class="qv-media"><div class="detail-art">'+(save>0&&pct>0?'<div class="rail-badges"><span class="rail-badge is-sale">−'+pct+'%</span></div>':'')+(shown[0]?productArt(shown[0].p):'')+'</div>'+(shown.length>1?'<div class="quick-gallery-slider"><button type="button" class="quick-gallery-arrow" data-gallery-scroll="-1" aria-label="Fotografia precedentă">'+DMSIcons.svg('left')+'</button><div class="store-gallery">'+thumbs+'</div><button type="button" class="quick-gallery-arrow" data-gallery-scroll="1" aria-label="Fotografia următoare">'+DMSIcons.svg('right')+'</button></div>':'')+'</div>';
 const paid=items.filter(x=>!x.gift).length,gifts=items.filter(x=>x.gift).length;
 const tools='<button type="button" class="rail-tool" data-bundle-favorite="'+escapeHTML(b.id)+'" aria-label="Salvează pachetul la favorite" aria-pressed="false">'+quickIcon('heart')+'</button>';
 // Pachetul: nivelul după componenta cu cele mai puține seturi disponibile (stocurile publice sunt deja praguri).
 const bundleSets=b.available?Math.max(1,Math.min(...items.map(item=>Math.floor((products.find(x=>x.id===item.id)?.stock||0)/Math.max(1,item.quantity||1))))):0;
 const meta='<div class="qv-meta">'+(b.available?window.DMSStock.html(bundleSets,'qv-stock'):'<span class="qv-chip is-out">'+escapeHTML(t('Indisponibil momentan.'))+'</span>')+'<span class="qv-chip">'+escapeHTML(t('{count} produse').replace('{count}',paid))+(gifts?' + '+gifts+' '+escapeHTML(t('cadou')):'')+'</span></div>';
 // Produsele incluse: rânduri curate (miniatură, nume pe max. 2 rânduri, cantitate, „Cadou”), fiecare spre pagina produsului.
 const list='<ul class="qv-bundle-items">'+items.map(item=>{const p=products.find(x=>x.id===item.id);return '<li><a class="qv-item" href="product.html?id='+item.id+'"><span class="qv-item-pic">'+(p?productArt(p):'')+'</span><span class="qv-item-name">'+escapeHTML(p?p.name:item.name)+'</span><span class="qv-item-qty">'+item.quantity+' '+escapeHTML(t('buc.'))+'</span>'+(item.gift?'<em class="qv-gift">'+escapeHTML(t('Cadou'))+'</em>':'')+'</a></li>';}).join('')+'</ul>';
 mountQuick('<div class="qv-body">'+gallery+'<section class="quick-product-info">'+quickTitle(b.name,tools)+meta+quickBuy(null,b)+'<div class="qv-included"><h3 class="qv-sub">'+escapeHTML(t('Produse incluse'))+'</h3>'+list+'</div><a class="qv-link" href="bundle.html?id='+encodeURIComponent(b.id)+'"><span>'+escapeHTML(t('Pagina pachetului'))+'</span>'+DMSIcons.svg('external',15)+'</a></section></div>','Previzualizare pachet',{bundle:b.id});
 $('#product-detail').classList.add('qv-q1','qv-bundle-preview');
}

document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-reset-search'))$('#reset').click();if(b.dataset.galleryProduct){const p=products.find(p=>p.id===Number(b.dataset.galleryProduct)),photo=p?.images?.[Number(b.dataset.galleryIndex)]||(p?.image?{url:p.image}:null);if(photo){const img=$('#product-detail .detail-art img');img.src=photo.url;document.querySelectorAll('[data-gallery-product]').forEach(button=>button.setAttribute('aria-pressed',String(button===b)));}}if(b.dataset.category)location.href='category.html?category='+encodeURIComponent(b.dataset.category);if(b.dataset.product)showProduct(Number(b.dataset.product));if(b.dataset.bundle)showBundle(b.dataset.bundle);if(b.dataset.bundleCheckout)location.href='checkout.html?bundle='+encodeURIComponent(b.dataset.bundleCheckout);if(b.dataset.add&&add(Number(b.dataset.add)))animateCartButton(b);if(b.hasAttribute('data-close'))closeQuickDialog(b.closest('dialog'));if(b.dataset.remove){delete cart[b.dataset.remove];persist();renderCart();}if(b.dataset.quantity){const id=Number(b.dataset.quantity),delta=Number(b.dataset.delta);if(delta>0)add(id);else{cart[id]--;if(cart[id]<=0)delete cart[id];persist();}renderCart();}});
// Homepage search stays in the suggestions popup; Enter / submit opens the catalog filtered by q.
$('#search').addEventListener('input',e=>{query=e.target.value.trim();});
$('#search-form').addEventListener('submit',e=>{e.preventDefault();const q=($('#search').value||'').trim();location.href='catalog.html'+(q?'?q='+encodeURIComponent(q):'');});$('#sort').addEventListener('change',()=>{visibleLimit=24;renderProducts();});$('#stock-only').addEventListener('change',e=>{onlyStock=e.target.checked;visibleLimit=24;renderProducts();});$('#load-more').addEventListener('click',()=>{const before=visibleLimit;visibleLimit+=24;renderProducts();$('#product-grid').querySelectorAll('.product-open')[before]?.focus();});
$('#reset').addEventListener('click',()=>{query='';onlyStock=false;$('#stock-only').checked=false;$('#search').value='';$('#sort').value='default';chooseCategory('all');});
$('#open-cart').addEventListener('click',()=>{renderCart();$('#cart-dialog').showModal();});

for(const d of document.querySelectorAll('dialog:not(#catalog-dialog)'))d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeQuickDialog(d);}});
renderProducts();persist();if(params.get('cart')==='1'){renderCart();$('#cart-dialog').showModal();}
function recommendedIds(){const list=products.filter(p=>(selected==='all'||p.type===selected||selected==='components'&&componentTypes.has(p.type))&&(!onlyOffers||p.basePrice>p.price)&&(!onlyStock||p.stock>0)&&normalize((p.code||'')+' '+p.name+' '+p.spec+' '+(p.brand||'')+' '+categoryName(p.type)).includes(normalize(query)));return new Set(list.slice(0,visibleLimit).map(p=>p.id));}
function renderOffers(){const shown=recommendedIds();const discounted=products.filter(p=>p.basePrice>p.price&&p.stock>0);const fresh=discounted.filter(p=>!shown.has(p.id));const offers=(fresh.length?fresh:discounted.length>1?discounted:[]).slice(0,24);const link=$('#home-offers .section-link');if(!offers.length){$('#home-offers').hidden=false;$('#offer-navigation').hidden=true;if(link)link.hidden=true;$('#offer-grid').innerHTML='<p class="empty">Nu sunt oferte acum.</p>';return;}$('#home-offers').hidden=false;if(link)link.hidden=false;$('#offer-grid').innerHTML=offers.map(productCard).join('');}
if(document.getElementById('home-offers')&&getComputedStyle(document.getElementById('home-offers')).display!=='none')renderOffers();
// Homepage merchandising uses the same public catalog and cart as the product grid.
function renderArrivals(){
 const compact=products.slice(-8).reverse();
 $('#arrival-products').innerHTML=compact.length?compact.map(p=>`<a class="arrival-product" href="product.html?id=${p.id}"><span class="arrival-visual">${productArt(p)}</span><span><small>${escapeHTML(window.DMSStock?.label(p.stock)||(p.stock>0?'În stoc':'Stoc epuizat'))}, ${escapeHTML(categoryName(p.type))}</small><h3>${escapeHTML(p.name)}</h3><strong>${money(p.price)} <small>MDL</small></strong></span></a>`).join(''):'<p>Catalogul este în curs de completare.</p>';
}
if(document.body.classList.contains('electronics-home')){
 window.__homeShortcutIds=(await(window.__homepageP||Promise.resolve(null)))?.subcategoryShortcuts??null;
 renderPopularCategories();
 const arrivals=document.querySelector('.new-arrivals');
if(arrivals&&!arrivals.hidden)renderArrivals();
 document.querySelectorAll('[data-art]').forEach(el=>el.innerHTML=ProductArt(el.dataset.art));
 $('#sidebar-components').innerHTML=['cpu','gpu','board','ram','ssd'].map(type=>`<a class="category-btn" href="category.html?category=${type}">${categoryName(type)}<span class="arrow" aria-hidden="true">${DMSIcons.svg('right',16)}</span></a>`).join('');
 const footerCats=$('#footer-categories');if(footerCats&&getComputedStyle(footerCats).display!=='none')footerCats.innerHTML=categories.slice(1).map(([type,name])=>`<a href="category.html?category=${type}">${name}</a>`).join('');
 const slides=[{id:'components',label:'Componente',title:'Tehnologie clară.\nAlegere simplă.',description:'Procesoare, plăci video, memorii și stocare.',link:'category.html?category=components',button:'Vezi componentele',type:'gpu'},{id:'monitors',label:'Monitoare',title:'Monitoare pentru\nlucru și joc.',description:'Ecranul potrivit, fără ocolișuri.',link:'category.html?category=monitor',button:'Vezi monitoarele',type:'monitor'},{id:'peripherals',label:'Periferice',title:'Periferice\npentru gaming.',description:'Tastaturi, mouse-uri și headset-uri pentru setup.',link:'category.html?category=peripheral',button:'Vezi perifericele',type:'peripheral'},{id:'assembled',label:'PC-URI ASAMBLATE',title:'Tehnologie clară.\nAlegere simplă.',description:'',link:'catalog.html?category=pc',button:'Vezi PC-urile',type:'case'},{id:'configurator',label:'Configurator PC',title:'Tehnologie clară.\nAlegere simplă.',description:'',link:'configurator.html',button:'Configurează PC-ul',type:'build'}];
 // Default campaign files must show products, while uploaded admin images stay untouched.
 function heroPresentation(item){
  const text=String([item.id,item.scene,item.title,item.href].filter(Boolean).join(' ')).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const kind=/perifer|peripheral|headset|tastatur/.test(text)?'peripherals':/monit/.test(text)?'monitors':'components';
  const labels={components:'Componente',monitors:'Monitoare',peripherals:'Periferice'};
  const image=item.image;
  const isDefault=!image||/assets\/campaigns\/banner-/.test(image)||/[?&]v=(?:\d{10,}-\d+|file|1da63bb19b49b758|065212b84d09959d)(?:&|$)/.test(image);
  const copy={components:['Mai multă putere.\nPentru setupul tău.','ASUS DUAL GeForce RTX 5060 · 8 GB'],monitors:['Mai mult spațiu.\nPentru ideile tale.','BenQ GW2490 · 23,8″'],peripherals:['Simplu. Practic.\nZi de zi.','Logitech K120 · Tastatură USB']};
  const defaultTitle=['Tehnologie clară. Alegere simplă.','Monitoare pentru lucru și joc.','Periferice pentru gaming.'].includes(String(item.title||'').replace(/\s+/g,' ').trim());
  const defaultDescription=['Procesoare, plăci video, memorii și stocare.','Ecranul potrivit, fără ocolișuri.','Tastaturi, mouse-uri și headset-uri pentru setup.'].includes(item.description);
  return{
   ...item,
   label:!item.label||/^baner\s*\d+$/i.test(item.label.trim())?labels[kind]:item.label,
   campaign:isDefault?kind:'',
   title:isDefault&&defaultTitle?copy[kind][0]:item.title,
   description:isDefault&&defaultTitle&&defaultDescription?copy[kind][1]:item.description,
   image:isDefault?`assets/campaigns/banner-${kind}.png?v=gradient-products-20261015`:image,
   fallbackImage:`assets/campaigns/banner-${kind}.png?v=gradient-products-20261015`
  };
 }
 // Art-directed campaigns replace only the approved legacy/default content.
 // A newly authored CMS title or uploaded image still takes precedence.
 function creativeCampaignPresentation(item,index){
  const base=heroPresentation(item);
  const oldTitle=String(item.title||'').replace(/\s+/g,' ').trim();
  if(!base.campaign||!['Tehnologie clară. Alegere simplă.','Monitoare pentru lucru și joc.','Periferice pentru gaming.'].includes(oldTitle))return base;
  if(item.label&&!/^(COMPONENTE|MONITOARE|PERIFERICE|PC-URI ASAMBLATE|CONFIGURATOR PC|Baner\s*\d+)$/i.test(item.label))return base;
  if(item.description&&!['Procesoare, plăci video, memorii și stocare.','Ecranul potrivit, fără ocolișuri.','Tastaturi, mouse-uri și headset-uri pentru setup.'].includes(item.description))return base;
  const authoredHref=item.href||item.link;
  if(authoredHref&&!['catalog.html','catalog.html?category=components','catalog.html?category=monitor','catalog.html?category=pc','category.html?category=components','category.html?category=monitor','category.html?category=peripheral','configurator.html'].includes(authoredHref))return base;
  const recipes=[
   ['assembled','Descoperă DMS','Setupul tău.\nRegulile tale.','Tot ce ai nevoie, într-un singur loc.','Descoperă produsele','catalog.html','dark'],
   ['new','Produse noi','Produse noi.\nIdei noi.','Descoperă noutățile pentru setupul tău.','Vezi produsele noi','catalog.html?new=1','dark'],
   ['peripherals','Periferice','Confort în\nfiecare zi.','Tastaturi, mouse-uri și căști pentru tine.','Vezi perifericele','catalog.html?category=periferice','dark'],
   ['sale','Reduceri','Mai mult upgrade.\nMai puține cheltuieli.','Oferte selectate pentru următorul tău upgrade.','Vezi reducerile','catalog.html?offers=1','dark'],
   ['configurator','Configurator PC','Un PC.\nExact cum vrei.','Alege componentele. Creează configurația ta.','Configurează PC-ul','configurator.html','dark']
  ];
  const recipe=recipes[index];if(!recipe)return base;
  const [key,label,title,description,button,href,theme]=recipe;
  return{...base,label,title,description,button,href,link:href,type:'campaign-'+key,scene:'campaign-'+key,campaign:'creative',theme,labelHidden:key==='assembled',
   editorial:true,image:'assets/campaigns/dms-editorial-'+key+'-v5.webp',
   mobileImage:'assets/campaigns/dms-editorial-'+key+'-v5.webp'};
 }
 // Text-free editorial artwork keeps responsive copy crisp; the frame is one link.
 function heroCampaignMarkup(s,i){
  return `<picture><source media="(max-width:600px)" srcset="${escapeHTML(s.mobileImage)}"><img ${i===0?'src':'data-src'}="${escapeHTML(s.image)}" data-scene="${escapeHTML(s.type)}" data-slot="hero-${escapeHTML(s.id)}" alt="" width="2640" height="1200" class="${i===0?'is-active':''}" decoding="async" fetchpriority="${i===0?'high':'low'}"></picture>`;
 }
 let heroSlides=slides.map(creativeCampaignPresentation);
 const titleHtml=t=>escapeHTML(String(window.DMSI18n?.t(t)||t||'').replace(/\r\n/g,'\n')).replace(/\n/g,'<br>');
 const heroTitleHtml=p=>p.editorial?String(window.DMSI18n?.t(p.title)||p.title||'').split('\n').map((line,i)=>`<span${i?' class="hero-title-accent"':''}>${escapeHTML(line)}</span>`).join(''):titleHtml(p.title);
function applyLink(el,href){
  if(!el||!href)return;
  el.setAttribute('href',href);
  if(/^https:\/\//i.test(href)){
    el.setAttribute('target','_blank');
    el.setAttribute('rel','noopener noreferrer');
  }else{
    el.removeAttribute('target');
    el.removeAttribute('rel');
  }
}
 const heroAlt=s=>String(s.title||s.label||'').replace(/\s*\n\s*/g,' ').trim();
 const heroAria=s=>[heroAlt(s),s.button].filter(Boolean).join(' ')||'Deschide oferta';
 const slideLabels=['Descoperă DMS','Produse noi','Periferice','Reduceri','Configurator PC','PC-uri asamblate','Componente','Monitoare'],slideLabel=s=>{const t=String(s||'');return slideLabels.find(x=>x.toLowerCase()===t.toLowerCase())||t;};
 let heroDeferredReady=false;
 function loadDeferredHero(){heroDeferredReady=true;document.querySelectorAll('.campaign-layers img[data-src]:not([src])').forEach(img=>{img.src=img.dataset.src;});}
 if(document.readyState==='complete')setTimeout(loadDeferredHero,300);else addEventListener('load',()=>setTimeout(loadDeferredHero,300),{once:true});
 function paintHeroMedia(list){
  queueMicrotask(()=>{if(heroDeferredReady)loadDeferredHero();});
  const layers=document.querySelector('.campaign-layers');
  const dots=document.querySelector('.hero-dots');
  if(layers){
    layers.setAttribute('aria-hidden','true');
    const existing=[...layers.querySelectorAll('img')];
    const same=existing.length===list.length&&list.every((s,i)=>{
      const slot=`hero-${s.id}`;
      return existing[i]?.dataset.slot===slot;
    });
    if(same){
      list.forEach((s,i)=>{
        const img=existing[i];
        const src=s.image||`/media/campaigns/hero-${encodeURIComponent(s.id)}`;
        if(!img.hasAttribute('src'))img.dataset.src=src;
        else if(img.getAttribute('src')!==src){
          const warm=new Image();
          warm.onload=()=>{img.src=src;};
          warm.onerror=()=>{};
          warm.src=src;
        }
        img.classList.toggle('is-active',i===0);
        img.style.opacity=i===0?'1':'0';
        img.dataset.scene=s.type||s.id;
        const mobile=img.closest('picture')?.querySelector('source');
        if(mobile){if(s.mobileImage)mobile.srcset=s.mobileImage;else mobile.remove();}
      });
      layers.classList.add('is-ready');
    }else{
      layers.innerHTML=list.map((s,i)=>{
        const fresh=s.image||`/media/campaigns/hero-${encodeURIComponent(s.id)}`;
        const src=fresh; // Never reuse a cached image with an obsolete admin version.
        const picture=`<img ${i===0?'src':'data-src'}="${escapeHTML(src)}" data-scene="${escapeHTML(s.type||s.id)}" data-slot="hero-${escapeHTML(s.id)}" alt="" width="${s.campaign==='creative'?2800:1800}" height="${s.campaign==='creative'?1000:600}" class="${i===0?'is-active':''}" decoding="async" fetchpriority="${i===0?'high':'low'}">`;
        return s.mobileImage?`<picture><source media="(max-width:600px)" srcset="${escapeHTML(s.mobileImage)}">${picture}</picture>`:picture;
      }).join('');
      const first=layers.querySelector('img.is-active');
      const markReady=()=>layers.classList.add('is-ready');
      if(first?.complete&&first.naturalWidth)markReady();
      else first?.addEventListener('load',markReady,{once:true});
      first?.addEventListener('error',markReady,{once:true});
    }
    layers.querySelectorAll('img').forEach((img,i)=>{
      const fallback=heroPresentation(list[i]||{}).fallbackImage;
      img.onerror=()=>{
        if(img.getAttribute('src')===fallback)return;
        img.src=fallback;
        layers.classList.add('is-ready');
      };
    });
  }
  if(dots){
    dots.innerHTML=list.map((s,i)=>`<button type="button" data-slide="${i}" aria-label="${escapeHTML(`Bannerul ${i+1} din ${list.length}: ${slideLabel(s.label)}`)}" aria-pressed="${i===0?'true':'false'}"></button>`).join('');
    dots.querySelectorAll('[data-slide]').forEach(b=>b.addEventListener('click',e=>showSlide(Number(b.dataset.slide),e)));
  }
 }
 let slide=0;
 // Quiet window after paint: keep slide 0 stable on refresh (autoplay + synthetic clicks blocked).
 const heroQuietUntil=performance.now()+1500;
 window.__heroQuietUntil=heroQuietUntil;
 function heroMayAdvance(ev){return !!(ev&&ev.isTrusted)||performance.now()>=heroQuietUntil;}
 function showSlide(index,ev){
  if(!heroMayAdvance(ev))return;
  loadDeferredHero();
  const list=heroSlides;
  if(!list.length)return;
  const next=(index+list.length)%list.length;const p=list[next];const hero=document.querySelector('.hero');
  const hit=$('#hero-hit');
  const same=slide===next&&hero&&hero.dataset.scene===p.type&&hit&&hit.getAttribute('href')===p.link;
  slide=next;
  if(!same){
    const label=$('#hero-label'),title=$('#hero-title'),desc=$('#hero-description'),btn=$('#hero-link');
    if(label){label.textContent=p.label;label.hidden=!!p.labelHidden;}
    if(title)title.innerHTML=heroTitleHtml(p);
    if(desc)desc.textContent=p.description;
    if(btn){applyLink(btn,p.link);btn.textContent=p.button;}
    if(hit){applyLink(hit,p.link);hit.setAttribute('aria-label',heroAria(p));hit.dataset.cta=p.button||'Vezi selecția';}
    if(hero){hero.dataset.scene=p.type;hero.dataset.campaign=p.campaign||'';hero.dataset.campaignTheme=p.theme||'';hero.dataset.campaignStyle=p.editorial?'editorial':'';}
    if(btn)btn.tabIndex=p.editorial?-1:0;
  }
  document.querySelectorAll('[data-slide]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.slide)===slide)));
 }
 document.querySelectorAll('[data-slide]').forEach(b=>b.addEventListener('click',e=>showSlide(Number(b.dataset.slide),e)));
 $('#hero-prev').onclick=e=>showSlide(slide-1,e);
 $('#hero-next').onclick=e=>showSlide(slide+1,e);
 function normCopy(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/<br\s*\/?>/gi,'\n').replace(/[^\S\n]+/g,' ').replace(/\n+/g,'\n').trim().toLowerCase();}
 function setTxt(el,v){if(!el||v==null||v==='')return;const n=String(window.DMSI18n?.t(v)||v);if(normCopy(el.textContent)===normCopy(n))return;el.textContent=n;}
 function setHtml(el,v){if(!el||v==null||v==='')return;const n=titleHtml(v);if(normCopy(el.innerHTML)===normCopy(n))return;el.innerHTML=n;}
 function setImg(img,src){
  if(!img||!src||img.getAttribute('src')===src)return;
  const cur=img.getAttribute('src')||'';
  // Default /media/...v=file is the same file as the HTML assets paint — skip swap to avoid refresh flash.
  if(/\/media\/campaigns\/[^?]+(?:\?|&)v=file\b/.test(src)&&/assets\/campaigns\//.test(cur))return;
  const warm=new Image();warm.onload=()=>{img.src=src;};warm.onerror=()=>{};warm.src=src;
 }
 function applyHomepage(home){
  if(!home)return;
  const nextSlides=Array.isArray(home.hero?.slides)?home.hero.slides:[];
  if(nextSlides.length){
   heroSlides=nextSlides.map((source,index)=>{
    const item=creativeCampaignPresentation(source,index);
    return{
     id:item.id||`slide-${index+1}`,
     label:window.DMSI18n?.entity('homepage','hero.slides.'+source.id+'.label','text',item.label)||item.label||`Bannerul ${index+1}`,
     title:window.DMSI18n?.entity('homepage','hero.slides.'+source.id+'.title','text',item.title)||item.title||'',
     description:window.DMSI18n?.entity('homepage','hero.slides.'+source.id+'.description','text',item.description)||item.description||'',
     link:item.href||'catalog.html',
     button:window.DMSI18n?.entity('homepage','hero.slides.'+source.id+'.button','text',item.button)||item.button||'',
     type:item.scene||item.id||`slide-${index+1}`,
     image:item.image||null,
     campaign:item.campaign||'',
     mobileImage:item.mobileImage||null,
     theme:item.theme||'',editorial:!!item.editorial,labelHidden:!!item.labelHidden
    };
   });
   slide=0;
   paintHeroMedia(heroSlides);
  }
  const rail=Array.isArray(home.rail)?home.rail:[];
  rail.forEach(tile=>{
   const el=document.querySelector('[data-rail-id="'+CSS.escape(tile.id)+'"]');
   if(!el)return;
   // Text only if meaningfully different (avoids diacritics/whitespace micro-reflow).
   setTxt(el.querySelector('.market-kicker'),tile.kicker);
   const gradientDefault=!tile.image||/[?&]v=(?:\d{10,}-\d+|file|18e0159a52604793|f9d4ad3d01e0dd79)(?:&|$)/.test(tile.image);
   el.dataset.campaign=gradientDefault?tile.id:'';
   el.dataset.railStyle=gradientDefault?'photo':'';
   // Supporting copy belongs to the default photographic banners only.
   let railDescription=el.querySelector('.rail-description');
   if(gradientDefault&&!railDescription){railDescription=document.createElement('span');railDescription.className='rail-description';el.querySelector('.rail-copy')?.append(railDescription);}
   if(railDescription){railDescription.hidden=!gradientDefault;railDescription.textContent=tile.id==='configurator'?'Alege componentele. Creează configurația ta.':'Tastaturi, mouse-uri și căști pentru tine.';}
   const railDefaultTitle=gradientDefault&&tile.id==='peripherals'&&/^Periferice pentru (?:gaming|setupul tău)\.?$/.test(String(tile.title||'').replace(/\s+/g,' ').trim());
   const displayTitle=railDefaultTitle?'Totul pentru\nsetupul tău.':tile.title,displayCta=gradientDefault?(tile.id==='configurator'?'Configurează':'Descoperă'):tile.cta;
   setHtml(el.querySelector('h2'),window.DMSI18n?.entity('homepage','rail.'+tile.id+'.title','text',displayTitle)||displayTitle);
   setTxt(el.querySelector('strong'),window.DMSI18n?.entity('homepage','rail.'+tile.id+'.cta','text',displayCta)||displayCta);
   if(tile.href)applyLink(el,tile.href);
   const iconEl=el.querySelector('.rail-icon');
   if(iconEl&&window.CategoryIcons&&tile.icon){
    const id=CategoryIcons.resolve(tile.icon).id;
    if(iconEl.dataset.icon!==id||!iconEl.classList.contains('is-ready')){
     iconEl.innerHTML=CategoryIcons.svg(id,64);
     iconEl.dataset.icon=id;
     iconEl.classList.add('is-ready');
    }
   }else if(window.__paintRailIcons){
    window.__paintRailIcons(home);
   }
   let picture=el.querySelector('.rail-campaign-image');
   if(!picture&&tile.image){picture=document.createElement('img');picture.className='rail-campaign-image';picture.alt='';picture.width=900;picture.height=300;picture.decoding='async';el.prepend(picture);}
   if(picture){
    const responsive=picture.closest('picture')?.querySelector('source');
    if(responsive)responsive.removeAttribute('srcset');
    if(gradientDefault){picture.width=1000;picture.height=560;}
    setImg(picture,gradientDefault?`assets/campaigns/dms-editorial-mini-${tile.id==='configurator'?'pc':'peripherals'}-v5.webp`:tile.image);
   }
  });
 }
 const homeData=await (window.__homepageP||Promise.resolve(null));
 applyHomepage(homeData);
 const waitSec=Math.round(Number(homeData?.intervalSeconds));
 window.__heroIntervalMs=(Number.isFinite(waitSec)?Math.min(20,Math.max(6,waitSec)):8)*1000;
 // Apply saved content immediately, without advancing the carousel or waiting for autoplay.
 const initial=heroSlides[0]||slides[0];
 const heroEl=document.querySelector('.hero');
 if(heroEl&&!$('#hero-hit')){
  const hit=document.createElement('a');
  hit.id='hero-hit';
  hit.className='hero-hit';
  heroEl.append(hit);
 }
 const labelEl=$('#hero-label'),titleEl=$('#hero-title'),descEl=$('#hero-description'),btnEl=$('#hero-link'),hitEl=$('#hero-hit');
 if(labelEl){labelEl.textContent=initial.label;labelEl.hidden=!!initial.labelHidden;}
 if(titleEl)titleEl.innerHTML=heroTitleHtml(initial);
 if(descEl)descEl.textContent=initial.description;
 if(btnEl){btnEl.textContent=initial.button;applyLink(btnEl,initial.link);btnEl.tabIndex=initial.editorial?-1:0;}
 if(hitEl){applyLink(hitEl,initial.link);hitEl.setAttribute('aria-label',heroAria(initial));hitEl.dataset.cta=initial.button||'Vezi selecția';}
 if(heroEl){heroEl.dataset.scene=initial.type;heroEl.dataset.campaign=initial.campaign||'';heroEl.dataset.campaignTheme=initial.theme||'';heroEl.dataset.campaignStyle=initial.editorial?'editorial':'';}
 document.querySelectorAll('[data-slide]').forEach(b=>{
  const index=Number(b.dataset.slide);
  b.setAttribute('aria-pressed',String(index===0));
  if(heroSlides[index])b.setAttribute('aria-label',`Bannerul ${index+1} din ${heroSlides.length}: ${slideLabel(heroSlides[index].label)}`);
 });
 document.body.classList.add('home-ready');
}

window.CustomerTools?.register(products);window.HomeInteractions?.(products,ProductArt,async()=>{const r=await fetch('/api/products');if(!r.ok)throw Error('Catalog indisponibil');const data=await r.json();products.splice(0,products.length,...data.products.map(p=>({...p,basePrice:p.price,price:p.sale??p.price})));products.splice(0,products.length,...products.map(p=>window.DMSComponents.assemblyGallery(p,products)));renderProducts();if(document.getElementById('home-offers')&&getComputedStyle(document.getElementById('home-offers')).display!=='none')renderOffers();renderArrivals();if($('#cart-dialog').open)renderCart();if($('#product-dialog').open){const id=Number($('#product-detail').dataset.productId);if(products.some(p=>p.id===id))showProduct(id);else $('#product-dialog').close();}window.CustomerTools?.register(products);});
if(params.has('category')||onlyOffers)requestAnimationFrame(()=>$('#products').scrollIntoView());
try{const response=await fetch('/api/bundles');if(response.ok){const data=await response.json(),list=data.bundles.filter(b=>b.available).slice(0,8);homeBundles=list;window.CustomerTools?.registerBundles(list);if(list.length){const section=$('#home-bundle-section'),track=$('#home-bundles');section.hidden=false;track.innerHTML=list.map(bundleCard).join('')+railEnd(document.getElementById('rail-bundles'),'bundles');window.CustomerTools?.refresh();bindHomeRails(section);syncRail(track);}}}catch{}


})();
