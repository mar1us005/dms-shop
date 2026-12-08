window.Shop=(()=>{
const tr=(s,p)=>window.DMSI18n?.t(s,p)||s;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const categories={pc:'PC-uri asamblate',gpu:'Plăci video',cpu:'Procesoare',board:'Plăci de bază',ram:'Memorii RAM',ssd:'SSD și HDD',psu:'Surse',case:'Carcase',cooler:'Răcire',monitor:'Monitoare',peripheral:'Periferice',cable:'Cabluri și adaptoare'};
const components=['gpu','cpu','board','ram','ssd','psu','case','cooler'];
const money=n=>new Intl.NumberFormat(window.DMSI18n?.locale||'ro-MD',{minimumFractionDigits:Number.isInteger(Math.round(n*100)/100)?0:2,maximumFractionDigits:2}).format(n)+' MDL',price=p=>p.sale??p.price;
const normalize=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
function readCart(){try{const raw=JSON.parse(localStorage.getItem('demotrade-demo-cart')||'{}');return Object.fromEntries(Object.entries(raw).filter(([id,n])=>/^\d+$/.test(id)&&Number.isSafeInteger(n)&&n>0));}catch{return{};}}
function notify(message,o={}){const box=document.getElementById('shop-feedback');if(box)box.textContent=tr(message);window.CustomerTools?.toast?.({kind:/nu |imposibil|maximum|aceeași|insuficient|eroare|Introdu|Solicită/i.test(message)?'error':'info',...o,title:message,silent:true});}
function add(p,quantity=1){try{if(p.assembly){if(!window.PCCart?.addBase){location.href='product.html?id='+p.id;return false;}window.PCCart.addBase(p.id).then(()=>{count();notify('Adăugat în coș',{kind:'cart',product:p,sub:p.name+', '+tr('configurație standard'),action:{label:'Personalizează',href:'product.html?id='+p.id}});}).catch(e=>notify(e.message||'PC-ul nu a putut fi adăugat în coș.',{kind:'error',product:p}));return true;}if(p.requestPrice)throw Error(tr("Solicită preț înainte de a adăuga acest produs."));if(!Number.isSafeInteger(quantity)||quantity<1)throw Error(tr("Introdu o cantitate întreagă, de cel puțin 1."));const cart=readCart();if((cart[p.id]||0)+quantity>p.stock)throw Error(tr("Cantitatea cerută depășește stocul disponibil, inclusiv produsele din coș."));cart[p.id]=(cart[p.id]||0)+quantity;localStorage.setItem('demotrade-demo-cart',JSON.stringify(cart));count();notify('Adăugat în coș',{kind:'cart',product:p,action:{label:'Vezi coșul',href:'cart.html'}});return true;}catch(e){notify(e.message,{kind:'error'});return false;}}
function count(){let bundles=0;try{const raw=JSON.parse(localStorage.getItem('dms-cart-bundles')||'[]');if(Array.isArray(raw))bundles=new Set(raw.filter(id=>typeof id==='string'&&id.length<100)).size;else bundles=Object.values(raw||{}).filter(n=>Number.isSafeInteger(n)&&n>0&&n<=100).reduce((s,n)=>s+n,0);}catch{}const el=(document.getElementById('shop-cart-count')||document.getElementById('cart-count'));if(el)el.textContent=Object.values(readCart()).reduce((s,n)=>s+n,0)+bundles+(window.PCCart?.count()||0);}
function compareSelection(){try{const v=JSON.parse(localStorage.getItem('demotrade-compare')||'[]');return Array.isArray(v)?v.filter(p=>Number.isSafeInteger(p.id)&&categories[p.type]).slice(0,4):[];}catch{return[];}}
let comparing=false;const comparisonCatalog=new Map();
async function compare(p){if(comparing)return;comparing=true;try{let list=compareSelection();if(list.some(v=>v.id===p.id))list=list.filter(v=>v.id!==p.id);else{
 list=CatalogTemplate.hydrateComparison(list,[...comparisonCatalog.values()]);
 if(list.some(v=>!Number.isSafeInteger(v.subcategoryId))){const data=await get('/api/products');list=CatalogTemplate.hydrateComparison(compareSelection(),data.products);}
 if(list.some(v=>CatalogTemplate.comparisonKey(v)!==CatalogTemplate.comparisonKey(p)))throw Error('Compară produse din aceeași subcategorie. Deschide comparația pentru a revizui selecția existentă.');
 if(list.length>=4)throw Error('Poți compara maximum 4 produse.');list.push(CatalogTemplate.comparisonRecord(p));
 }localStorage.setItem('demotrade-compare',JSON.stringify(list));refreshCompare();const added=list.some(v=>v.id===p.id);notify(added?'Adăugat la comparare':'Scos din comparare',{kind:'compare',product:p,sub:p.name+', '+list.length+' '+tr('din 4'),action:added&&list.length>=2?{label:'Vezi comparația',href:'compare.html'}:null});}catch(e){notify(e.message,{kind:'error'});}finally{comparing=false;}}
globalThis.window?.addEventListener?.('dms-compare-change',()=>refreshCompare());function refreshCompare(){window.DMSHeaderSync?.();const list=compareSelection();document.querySelectorAll('[data-compare]').forEach(b=>{const selected=list.some(v=>v.id===Number(b.dataset.compare));b.setAttribute('aria-pressed',String(selected));const label=b.querySelector(':scope>span');if(label)label.textContent=tr(selected?'În comparare':'Compară');else if(!b.classList.contains('shop-icon-compare'))b.textContent=tr(selected?'✓ Selectat pentru comparare':'Compară');b.title=tr(selected?'Elimină din comparare':'Adaugă la comparare');});const bar=document.getElementById('compare-bar');if(bar){bar.hidden=!list.length;bar.innerHTML=window.CustomerTools?.compareBarHtml?window.CustomerTools.compareBarHtml(list,'clear-compare'):`<span>${list.length}/4 produse selectate</span><a href="compare.html">${list.length<2?'Vezi selecția':'Compară produsele'} ↗</a><button type="button" id="clear-compare">Golește selecția</button>`;bar.classList.add('dms-cbar');bar.querySelector('#clear-compare').onclick=()=>{try{localStorage.removeItem('demotrade-compare');refreshCompare();}catch{notify('Selecția nu poate fi eliminată.');}};}}
function visual(p){return p.image?`<img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">`:ProductArt(p.type);}
function isAccent(p){return p&&p.stockSource==='accent';}
function accentTag(p){return isAccent(p)?'<span class="accent-tag" title="Produs din stocul partenerului Accent">Accent</span>':'';}
function stockLabel(p){return window.DMSStock?window.DMSStock.label(p.stock):tr(p.stock?'În stoc':'Stoc epuizat');}
function stockBadge(p,extra){return window.DMSStock?window.DMSStock.html(p.stock,extra):esc(stockLabel(p));}
function card(p){const render=document.querySelector('#catalog-grid,#favorites-page-grid,#related-products')?window.DMSComponents.catalogHomeCard:window.DMSComponents.catalogCard;return render(p,{esc,visual,categories,accentTag,stockLabel,money,price});}
function bindCards(container,products){window.CustomerTools?.register(products);container.onclick=e=>{const b=e.target.closest('button');if(!b)return;const p=products.find(p=>p.id===Number(b.dataset.buy||b.dataset.compare));if(!p)return;if(b.dataset.buy)add(p);else compare(p);};refreshCompare();}
function technical(p,nom={},surface='detail'){
 const configured=window.CatalogTemplate?.rows(p,nom,surface),rows=configured?configured.map(f=>[f.name,f.value,f.group]):[];
 const ids=new Set(p.specValueIds||[]),sub=(nom.subcategories||[]).find(s=>s.id===p.subcategoryId);
 for(const spec of configured?[]:nom.specifications||[]){if(sub&&!sub.specificationIds.includes(spec.id))continue;const values=(nom.specificationValues||[]).filter(v=>v.specificationId===spec.id&&ids.has(v.id));if(values.length)rows.push([spec.name,values.map(v=>v.label).join(', ')]);}
 const aliases={'sloturi ram':'Sloturi memorie','capacitate ram maxima (gb)':'Capacitate maximă RAM','sloturi m.2 nvme':'Conectori M.2','porturi sata':'Conectori SATA III','lungime placa video (mm)':'Lungime placă video','formate placi acceptate (ex.: atx, micro-atx)':'Format placă','lungime gpu maxima (mm)':'Lungime maximă placă video','inaltime cooler maxima (mm)':'Înălțime maximă cooler CPU','socket-uri acceptate (ex.: am5, am4)':'Socket','capacitate stocare (gb)':'Capacitate'};
 const names=new Set(rows.map(r=>normalize(r[0])));
 // Hide legacy counterparts only when explicitly hidden, not merely because an empty field exists.
 if(configured)for(const field of window.CatalogTemplate.template(nom,sub).fields){const spec=(nom.specifications||[]).find(s=>s.id===field.specId);if(spec&&!field[surface])names.add(normalize(spec.name));}
 for(const [key,[label]] of Object.entries(window.ConfigSchema?.[p.type]||{})){if(key==='cpuCodes'||p.technical?.[key]===undefined||names.has(normalize(aliases[normalize(label)]||label)))continue;const value=p.technical[key];rows.push([label,Array.isArray(value)?value.join(', '):typeof value==='boolean'?(value?'Da':'Nu'):String(value)]);}
 if(p.warrantyMonths)rows.push(['Garanție',p.warrantyMonths+' luni']);return rows;
}
function matchCategory(p,key,nom){
 if(!key)return true;
 if(/^sub-\d+$/.test(key)){const sub=(nom?.subcategories||[]).find(s=>'sub-'+s.id===key);return sub?window.DMSComponents.catalogMatchesLeaf(p,sub,nom):false;}
 if(key==='pc')return !!p.assembly;
 const cats=nom?.categories||[],subs=nom?.subcategories||[];
 if(key==='components'){
  const cat=cats.find(c=>c.slug==='componente-pc');
  if(cat){
   const ofCat=subs.filter(s=>s.categoryId===cat.id);
   const ids=new Set(ofCat.map(s=>s.id));
   if(ids.size)return p.subcategoryId?ids.has(p.subcategoryId):components.includes(p.type);
  }
  return components.includes(p.type);
 }
 const byType=subs.find(s=>s.typeKey===key);
 if(byType)return p.subcategoryId?p.subcategoryId===byType.id:p.type===byType.typeKey;
 const cat=cats.find(c=>c.slug===key||String(c.id)===key);
 if(cat){
  const ofCat=subs.filter(s=>s.categoryId===cat.id);
  if(!ofCat.length)return false;
  const ids=new Set(ofCat.map(s=>s.id));
  return p.subcategoryId?ids.has(p.subcategoryId):ofCat.some(s=>s.typeKey&&s.typeKey===p.type);
 }
 const sub=subs.find(s=>s.slug===key||String(s.id)===key);
 if(sub)return p.subcategoryId?p.subcategoryId===sub.id:!!(sub.typeKey&&p.type===sub.typeKey);
 return p.type===key;
}
function categoryLabel(key,nom){
 if(!key)return '';
 if(/^sub-\d+$/.test(key))return (nom?.subcategories||[]).find(s=>'sub-'+s.id===key)?.name||'';
 if(key==='components')return (nom?.categories||[]).find(c=>c.slug==='componente-pc')?.name||'Componente PC';
 const byType=(nom?.subcategories||[]).find(s=>s.typeKey===key);
 if(byType)return byType.name;
 const cat=(nom?.categories||[]).find(c=>c.slug===key||String(c.id)===key);
 if(cat)return cat.name;
 const sub=(nom?.subcategories||[]).find(s=>s.slug===key||String(s.id)===key);
 if(sub)return sub.name;
 return categories[key]||key;
}
async function get(url){const r=await fetch(url);const data=await r.json();if(!r.ok)throw Error(data.error||'Datele nu pot fi încărcate.');if(Array.isArray(data.products))data.products.forEach(p=>comparisonCatalog.set(p.id,p));if(data.product)comparisonCatalog.set(data.product.id,data.product);return data;}
window.DMSSharedHeader?.();window.DMSHeaderSync?.();count();window.addEventListener('storage',()=>{count();refreshCompare();});
return{esc,categories,components,money,price,normalize,readCart,add,compare,compareSelection,refreshCompare,visual,isAccent,accentTag,stockLabel,stockBadge,card,bindCards,technical,matchCategory,categoryLabel,get,notify};
})();
