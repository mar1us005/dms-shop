'use strict';
// Singurul set de iconițe al magazinului; headerul și footerul static folosesc aceleași desene.
window.DMSIcons=(()=>{const paths={"search":"<circle cx=\"10.5\" cy=\"10.5\" r=\"6.5\"/><path d=\"m16 16 5 5\"/>","menu":"<path d=\"M4 7h16M4 12h16M4 17h16\"/>","user":"<circle cx=\"12\" cy=\"8\" r=\"3.2\"/><path d=\"M5.5 19.2a6.5 6.5 0 0 1 13 0\"/>","heart":"<path d=\"M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z\"/>","compare":"<path d=\"M12 3v17M8 21h8M4 7h16M6 7l-3 7m3-7 3 7M18 7l-3 7m3-7 3 7\"/><path d=\"M3 14a3 3 0 0 0 6 0H3Zm12 0a3 3 0 0 0 6 0h-6Z\"/>","cart":"<path d=\"M3 3h2l3 12h11l2-8H6\"/><circle cx=\"10\" cy=\"20\" r=\"1\"/><circle cx=\"18\" cy=\"20\" r=\"1\"/>","grid":"<rect x=\"3\" y=\"3\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"14\" y=\"14\" width=\"7\" height=\"7\" rx=\"1\"/>","list":"<path d=\"M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01\"/>","chat":"<path d=\"M5.5 6.2h13a1.8 1.8 0 0 1 1.8 1.8v7.2a1.8 1.8 0 0 1-1.8 1.8H10.2L6.4 19.6V15.2H5.5a1.8 1.8 0 0 1-1.8-1.8V8a1.8 1.8 0 0 1 1.8-1.8z\"/>","eye":"<path d=\"M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>","x":"<path d=\"m6 6 12 12M18 6 6 18\"/>","trash":"<path d=\"M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12\"/>","bag":"<path d=\"M5 8h14l-1 12H6z\"/><path d=\"M9 8a3 3 0 0 1 6 0\"/>","store":"<path d=\"M4 9 5.5 4h13L20 9M4 9v11h16V9M4 9h16M9 20v-6h6v6\"/>","left":"<path d=\"m15 6-6 6 6 6\"/>","right":"<path d=\"m9 6 6 6-6 6\"/>","up":"<path d=\"M12 19V5M6 11l6-6 6 6\"/>","arrow":"<path d=\"M5 12h14M13 6l6 6-6 6\"/>","external":"<path d=\"M7 17 17 7M8 7h9v9\"/>","check":"<path d=\"m5 12 5 5 9-10\"/>","reset":"<path d=\"M3 12a9 9 0 1 0 3-6.7L3 8\"/><path d=\"M3 3v5h5\"/>","tag":"<path d=\"M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z\"/><circle cx=\"7.5\" cy=\"7.5\" r=\"1.5\"/>","spark":"<path d=\"M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7Z\"/><path d=\"M19 16c.2 1.6.9 2.3 2.5 2.5-1.6.2-2.3.9-2.5 2.5-.2-1.6-.9-2.3-2.5-2.5 1.6-.2 2.3-.9 2.5-2.5Z\"/>","pc":"<rect x=\"6\" y=\"2.5\" width=\"12\" height=\"19\" rx=\"2\"/><path d=\"M9 6.5h6M9 9.5h6\"/><circle cx=\"12\" cy=\"16\" r=\"2\"/>","gift":"<path d=\"M3 8h18v4H3zM5 12v9h14v-9M12 8v13\"/><path d=\"M12 8C6 8 5 6 6 4c2-3 6 1 6 4Zm0 0c6 0 7-2 6-4-2-3-6 1-6 4Z\"/>","minus":"<path d=\"M5 12h14\"/>","plus":"<path d=\"M12 5v14M5 12h14\"/>","cpu":"<rect x=\"6\" y=\"6\" width=\"12\" height=\"12\" rx=\"2\"/><path d=\"M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4\"/>","chip":"<rect x=\"4\" y=\"4\" width=\"16\" height=\"16\" rx=\"3\"/><rect x=\"9\" y=\"9\" width=\"6\" height=\"6\" rx=\"1\"/>","ram":"<rect x=\"2\" y=\"7\" width=\"20\" height=\"10\" rx=\"1.5\"/><path d=\"M6 17v3M10 17v3M14 17v3M18 17v3M6 10v4M10 10v4M14 10v4M18 10v4\"/>","drive":"<rect x=\"2\" y=\"8\" width=\"20\" height=\"8\" rx=\"1.5\"/><circle cx=\"6\" cy=\"12\" r=\"1\"/><path d=\"M10 12h8\"/>","wifi":"<path d=\"M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0\"/><circle cx=\"12\" cy=\"19\" r=\"1\"/>","board":"<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/><path d=\"M7 7h4v4H7zM15 7h2M15 11h2M7 15h10\"/>","cash":"<rect x=\"3\" y=\"6\" width=\"18\" height=\"12\" rx=\"2\"/><circle cx=\"12\" cy=\"12\" r=\"2.5\"/>","bolt":"<path d=\"M13 3 5 14h6l-1 7 8-11h-6l1-7Z\"/>","bank":"<path d=\"M3 10 12 4l9 6M5 10v8M19 10v8M9 10v8M15 10v8M3 20h18\"/>","lock":"<rect x=\"5\" y=\"11\" width=\"14\" height=\"9\" rx=\"2\"/><path d=\"M8 11V8a4 4 0 0 1 8 0v3\"/>","firm":"<path d=\"M4 20V6l7-3v17M11 9h9v11M7 9h1M7 13h1M7 17h1M15 13h1M15 17h1\"/>","truck":"<path d=\"M3 6h11v10H3zM14 9h4l3 3v4h-7\"/><circle cx=\"7\" cy=\"17.5\" r=\"1.8\"/><circle cx=\"17\" cy=\"17.5\" r=\"1.8\"/>","fan":"<circle cx=\"12\" cy=\"12\" r=\"8.5\"/><circle cx=\"12\" cy=\"12\" r=\"1.6\"/><path d=\"M12 10.4c-.6-2.6.2-4.6 2.6-5.2M13.6 12c2.6-.6 4.6.2 5.2 2.6M12 13.6c.6 2.6-.2 4.6-2.6 5.2M10.4 12c-2.6.6-4.6-.2-5.2-2.6\"/>","save":"<path d=\"M5 4h11l3 3v13H5z\"/><path d=\"M8 4v5h7V4M8 20v-6h8v6\"/>","upload":"<path d=\"M12 15V4M7.5 8.5 12 4l4.5 4.5M5 15v5h14v-5\"/>","send":"<path d=\"M21 3 10 14M21 3l-7 18-4-7-7-4z\"/>","info":"<circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M12 11v5.5M12 7.6v.2\"/>","edit":"<path d=\"M4 20h4L19 9l-4-4L4 16z\"/><path d=\"m13.5 6.5 4 4\"/>","swap":"<path d=\"M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7\"/>","print":"<path d=\"M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z\"/>","bulb":"<path d=\"M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z\"/>","warn":"<path d=\"M12 3 2 20h20L12 3Z\"/><path d=\"M12 10v4M12 17h.01\"/>"};const svg=(name,size=20)=>'<svg class="dms-i" viewBox="0 0 24 24" width="'+size+'" height="'+size+'" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[name]+'</svg>';return{paths,svg};})();
// Canonical card renderers; deliberate grid/carousel variants preserve contracts.
window.DMSComponents=(()=>{
const tr=(s,p)=>window.DMSI18n?.t(s,p)||s;
const entity=(...args)=>window.DMSI18n?.entity(...args)||args[3];
// Presentation only: facts come from the catalog, never guessed from marketing copy.
function productSummary(p,nom={}){
 const configured=window.CatalogTemplate?.rows(p,nom,'card');
 if(configured?.length)return configured.slice(0,3).map(f=>(window.DMSI18n?.spec(f.name,nom)||f.name)+': '+(window.DMSI18n?.value(f.value,nom)||f.value)).join(' · ');
 // Explicitly hidden card fields stay hidden; schema-less legacy products retain their summary.
 const subgroup=(nom.subcategories||[]).find(s=>s.id===p.subcategoryId),subTemplate=window.CatalogTemplate?.template(nom,subgroup);
 if(configured&&subTemplate?.fields?.length&&!subTemplate.fields.some(f=>!f.aliasOf&&f.card))return p.brand||'';
 const hiddenNames=new Set((subTemplate?.fields||[]).filter(f=>!f.card).map(f=>window.CatalogTemplate.key((nom.specifications||[]).find(s=>s.id===f.specId)?.name)));
 const ids=new Set(p.specValueIds||[]),rows=[];
 for(const spec of (configured?[]:nom.specifications||[]).filter(s=>!/^(produc[aă]tor|cod produc[aă]tor|model|tipul dispozitivului)$/i.test(s.name))){
  const values=(nom.specificationValues||[]).filter(v=>v.specificationId===spec.id&&ids.has(v.id));
  if(values.length)rows.push(entity('specifications',spec.id,'name',spec.name)+': '+values.map(v=>entity('specificationValues',v.id,'label',v.label)).join(', '));
  if(rows.length===3)break;
 }
 if(rows.length)return rows.join(' · ');
 const labels={capacity:'Capacitate',interface:'Interfață',socket:'Socket',formFactor:'Format',chipset:'Chipset',wattage:'Putere',power:'Putere',rpm:'Turație',size:'Dimensiune'};
 for(const [key,label] of Object.entries(labels)){
  if(window.CatalogTemplate&&hiddenNames.has(window.CatalogTemplate.key(label)))continue;
  const value=p.technical?.[key];
  if(value!=null&&value!==''&&typeof value!=='object')rows.push(tr(label)+': '+(window.DMSI18n?.value(value,nom)||String(value)));
  if(rows.length===3)break;
 }
 if(rows.length)return rows.join(' · ');
 const raw=String(p.spec||'').trim();
 if(raw.includes('·'))return entity('products',p.id,'spec',raw).split('·').map(s=>tr(s.trim())).filter(Boolean).slice(0,3).join(' · ');
 const sub=(nom.subcategories||[]).find(s=>s.id===p.subcategoryId);
 return [sub?entity('subcategories',sub.id,'name',sub.name):null,p.brand,p.warrantyMonths?tr('Garanție')+': '+p.warrantyMonths+' '+tr('luni'):null].filter(Boolean).join(' · ');
}
function productCard(p,context){const {cardTitle,cardSpec,cardTags,productArt,escapeHTML,money}=context;const title=cardTitle(p),spec=cardSpec(p),sale=p.basePrice>p.price,stockLine=p.stock>3?'<div class="stock is-ok">În stoc</div>':'';return `<article class="product-card ${sale?'has-discount':''}"><div class="product-actions"><button type="button" data-favorite="${p.id}" aria-label="Favorite: ${escapeHTML(p.name)}" aria-pressed="false">${window.DMSIcons.svg('heart',18)}</button><button type="button" data-home-compare="${p.id}" aria-label="Compară ${escapeHTML(p.name)}" aria-pressed="false" title="Compară" data-i18n-title="Compară">${window.DMSIcons.svg('compare',18)}</button></div>${cardTags(p)}<a class="product-open" href="product.html?id=${p.id}" aria-label="${escapeHTML(p.name)}"><div class="product-visual">${productArt(p)}</div><h3>${escapeHTML(title)}</h3><div class="price">${sale?'<del class="previous-price">'+money(p.basePrice)+' MDL</del>':''}${money(p.price)} <small>MDL</small></div>${spec?`<p class="product-spec">${escapeHTML(spec)}</p>`:''}</a><div class="product-bottom"><div>${sale?`<span class="price-saving">Economisești ${money(p.basePrice-p.price)} MDL</span>`:''}${stockLine}</div><div class="product-card-actions"><button class="add-cart" ${p.stock===0?'disabled':''} data-add="${p.id}" aria-label="Adaugă ${escapeHTML(p.name)} în coș"><span data-i18n="Adaugă în coș">Adaugă în coș</span></button></div></div></article>`;}
function compactSummary(value){
 return String(value||'').split('·').map(part=>part.trim()
  .replace(/^(?:Tip memorie|Capacitate RAM|Viteză memorie|Viteză ventilator|Nivel zgomot):\s*/i,'')
  .replace(/^Dimensiuni ventilator:\s*/i,'Ventilator: '))
  .filter(Boolean).slice(0,3).join(' · ');
}
function railCard(p,mode,context){
 const {cardTitle,cardSpec,productArt,escapeHTML:esc,money}=context,grid=!!context.catalog;
 const title=cardTitle(p),spec=compactSummary(cardSpec(p)),sale=p.basePrice>p.price;
 const pct=sale?Math.round((1-p.price/p.basePrice)*100):0,save=sale?p.basePrice-p.price:0;
 const fresh=!!(p.isNew||p.badge==='new'),badges=[];
 if(sale)badges.push('<span class="rail-badge is-sale">−'+pct+'%</span>');
 if(fresh||mode==='new')badges.push('<span class="rail-badge is-new" data-i18n="Nou">Nou</span>');
 if(mode==='pick')badges.push('<span class="rail-badge is-pick">'+esc(tr('PC asamblat'))+'</span>');
 const icon=selector=>document.querySelector(selector).outerHTML;
 const heart=icon('.header-favorites svg'),compare=icon('.header-compare svg'),cart=icon('#open-cart svg');
 const eye='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
 const tag=grid?'h2':'h3',url='product.html?id='+p.id;
 return `<article class="rail-card ${grid?'shop-card catalog-home-card ':''}${sale?'is-sale':''}">
  <div class="rail-tools"><button type="button" class="rail-tool" data-favorite="${p.id}" aria-label="${esc(tr('Favorite: {name}',{name:title}))}" aria-pressed="false" title="Adaugă la favorite" data-i18n-title="Adaugă la favorite">${heart}</button><button type="button" class="rail-tool ${grid?'shop-icon-compare':''}" ${grid?'data-compare':'data-home-compare'}="${p.id}" aria-label="${esc(tr('Compară {name}',{name:title}))}" aria-pressed="false" title="Compară" data-i18n-title="Compară">${compare}</button></div>
  <a class="rail-open ${grid?'shop-product-link':''}" href="${url}"><div class="rail-visual">${badges.length?'<div class="rail-badges">'+badges.join('')+'</div>':''}${productArt(p)}</div><${tag}>${esc(title)}</${tag}><p>${esc(spec)}</p></a>
  ${grid?`<a class="rail-view" href="${url}" title="Vezi produsul" data-i18n-title="Vezi produsul" aria-label="${esc(tr('Vezi produsul: {name}',{name:title}))}">${eye}</a>`:`<button type="button" class="rail-view" data-product="${p.id}" aria-label="Vizualizare rapidă" data-i18n-aria="Vizualizare rapidă" title="Vizualizare rapidă" data-i18n-title="Vizualizare rapidă">${eye}</button>`}
  <div class="rail-foot"><div class="rail-price-block">${sale?`<div class="rail-was"><del>${money(p.basePrice)} MDL</del><span>−${money(save)} MDL</span><em>−${pct}%</em></div>`:''}<div class="rail-price ${grid?'shop-card-price':''}"><strong>${money(p.price)} <small>MDL</small></strong></div></div><div class="rail-actions"><button class="rail-buy" type="button" ${grid?'data-buy':'data-add'}="${p.id}" ${p.stock===0?'disabled':''} aria-label="${esc(tr(grid?'Adaugă în coș: {name}':p.stock?'Adaugă în coș':'Stoc epuizat',{name:title}))}" title="${esc(tr(p.stock?'Adaugă în coș':'Stoc epuizat'))}">${cart}<span class="rail-buy-label">${esc(tr(p.stock?'Adaugă în coș':'Stoc epuizat'))}</span></button><button class="rail-one" type="button" data-one-click="${p.id}" ${p.stock===0?'disabled':''} aria-label="${esc(tr(p.stock?'Cumpără într-un clic: {name}':'Stoc epuizat',{name:title}))}"><span class="rail-one-label">${p.stock?esc(tr('Cumpără'))+'<span class="rail-one-more"> '+esc(tr('într-un clic'))+'</span>':esc(tr('Stoc epuizat'))}</span>${p.stock?'<i aria-hidden="true">'+window.DMSIcons.svg('external',16)+'</i>':''}</button></div></div></article>`;
}
function catalogHomeCard(p,context){
 const base=p.sale!=null&&p.sale<p.price?p.price:0;
 return railCard({...p,basePrice:base,price:context.price(p)},'',{
  catalog:true,cardTitle:p=>entity('products',p.id,'name',p.name),cardSpec:p=>productSummary(p,window.__nomenclator||{}),
  productArt:context.visual,escapeHTML:context.esc,
  money:n=>context.money(n).replace(/\sMDL$/,'')
 });
}
function catalogCard(p,context){const {esc,visual,categories,accentTag,stockLabel,money,price}=context;const title=entity('products',p.id,'name',p.name);const discount=p.sale!=null&&p.sale<p.price;return `<article class="shop-card ${discount?'has-discount':''}"><div class="shop-card-tools">${discount?`<span class="sale-label">−${Math.round((1-p.sale/p.price)*100)}%</span>`:'<span></span>'}<button type="button" class="shop-favorite rail-tool" data-favorite="${p.id}" aria-label="${esc(tr('Favorite: {name}',{name:title}))}" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg></button><button type="button" class="compare-button shop-icon-compare" data-compare="${p.id}" aria-label="${esc(tr('Compară {name}',{name:title}))}" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v17M8 21h8M4 7h16M6 7l-3 7m3-7 3 7M18 7l-3 7m3-7 3 7"/><path d="M3 14a3 3 0 0 0 6 0H3Zm12 0a3 3 0 0 0 6 0h-6Z"/></svg></button></div><a class="shop-product-link" href="product.html?id=${p.id}"><div class="shop-card-art">${visual(p)}</div><span class="shop-brand">${esc(p.brand||categories[p.type])}${accentTag(p)}</span><h2>${esc(p.name)}</h2><p class="shop-card-spec">${esc(productSummary(p,window.__nomenclator||{}))}</p></a><div class="shop-card-buy"><div class="shop-card-bottom"><div class="shop-card-price"><strong>${money(price(p))}</strong><del>${discount?money(p.price):''}</del>${discount?`<span class="discount-saving">−${money(p.price-p.sale)}</span>`:''}</div><button class="button shop-add" type="button" data-buy="${p.id}" title="${esc(tr(p.stock?'Adaugă în coș':'Stoc epuizat'))}" aria-label="Adaugă în coș: ${esc(p.name)}" ${p.stock?'':'disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h2l3 12h11l2-8H6"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></svg></button><a class="shop-preview" href="product.html?id=${p.id}" title="Vezi produsul" data-i18n-title="Vezi produsul" aria-label="${esc(tr('Vezi produsul: {name}',{name:title}))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg></a></div></div></article>`;}
function assemblyGallery(pc,catalog){
 if(!pc.assembly)return pc;
 const parts=pc.assembly.parts.map(part=>catalog.find(p=>p.id===part.productId)).filter(Boolean);
 parts.sort((a,b)=>Number(b.type==='case')-Number(a.type==='case'));
 const images=[],seen=new Set();
 for(const part of parts){
  const photos=part.images?.length?part.images:part.image?[{url:part.image}]:[];
  for(const photo of photos){if(!photo.url||seen.has(photo.url))continue;seen.add(photo.url);images.push({...photo,componentName:part.name});}
 }
 if(!images.length)return pc;
 return {...pc,image:images[0].url,images};
}
// Admin-assigned specifications and their active values are the filter authority.
function catalogSpecFacets(products,nom={},subcategories=nom.subcategories||[]){
 const assigned=new Set(subcategories.flatMap(s=>s.specificationIds||[]));
 const used=new Map();
 for(const p of products)for(const id of new Set(p.specValueIds||[]))used.set(id,(used.get(id)||0)+1);
 const specs=(nom.specifications||[]).filter(s=>s.active!==false&&(assigned.has(s.id)||(nom.specificationValues||[]).some(v=>v.specificationId===s.id&&used.has(v.id))));
 return specs.sort((a,b)=>(a.sort||0)-(b.sort||0)||a.name.localeCompare(b.name,'ro')).map(spec=>({
  id:spec.id,name:spec.name,
  options:(nom.specificationValues||[]).filter(v=>v.active!==false&&v.specificationId===spec.id)
   .sort((a,b)=>(a.sort||0)-(b.sort||0)||a.label.localeCompare(b.label,'ro',{numeric:true}))
   .map(v=>({id:v.id,label:v.label,count:used.get(v.id)||0}))
 }));
}
function catalogSpecSelection(value){return [...new Set(String(value||'').split(',').filter(v=>/^[1-9]\d*$/.test(v)).map(Number))];}
const facetKey=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
const catalogIsManufacturer=name=>/^(producator|brand|marca|manufacturer)$/.test(facetKey(name));
function catalogNavigation(nom={}){
 const categories=(nom.categories||[]).filter(c=>c.active!==false).slice().sort((a,b)=>(a.sort||0)-(b.sort||0));
 const subs=(nom.subcategories||[]).filter(s=>s.active!==false).slice().sort((a,b)=>(a.sort||0)-(b.sort||0));
 return categories.map(c=>({...c,children:subs.filter(s=>s.categoryId===c.id)})).filter(c=>c.children.length);
}
function catalogScope(active={},nom={}){
 const groups=catalogNavigation(nom),leaves=groups.flatMap(g=>g.children),key=String(active.category||'');
 if(active.group){const group=groups.find(g=>g.slug===active.group||String(g.id)===active.group);return {kind:group?'choice':'invalid',group,groups};}
 if(!key)return {kind:active.q||active.offers||active.new||active.recommended?'results':'choice',groups};
 if(/^sub-\d+$/.test(key)){const leaf=leaves.find(s=>'sub-'+s.id===key);return {kind:leaf?'leaf':'invalid',leaf,group:groups.find(g=>g.id===leaf?.categoryId),groups};}
 const groupAliases={components:'componente-pc',peripheral:'periferice',storage:'stocare-si-nas',laptop:'laptopuri'};
 const group=groups.find(g=>g.slug===(groupAliases[key]||key)||String(g.id)===key);
 if(group)return {kind:'choice',group,groups};
 const exact=leaves.find(s=>s.slug===key||String(s.id)===key);
 if(exact)return {kind:'leaf',leaf:exact,group:groups.find(g=>g.id===exact.categoryId),groups};
 const aliases=leaves.filter(s=>s.typeKey===key);
 if(aliases.length===1)return {kind:'leaf',leaf:aliases[0],group:groups.find(g=>g.id===aliases[0].categoryId),groups};
 if(aliases.length>1)return {kind:'choice',group:groups.find(g=>g.id===aliases[0].categoryId),groups};
 return {kind:'invalid',groups};
}
function catalogMatchesLeaf(product,leaf,nom={}){
 if(!leaf)return false;
 if(product.subcategoryId!=null)return product.subcategoryId===leaf.id;
 return !!leaf.typeKey&&product.type===leaf.typeKey&&catalogNavigation(nom).flatMap(g=>g.children).filter(s=>s.typeKey===leaf.typeKey).length===1;
}
function catalogLeafFacets(products,nom,leaf){
 if(!leaf)return [];
 const assigned=new Set(leaf.specificationIds||[]);
 const facets=catalogSpecFacets(products,{...nom,specifications:(nom.specifications||[]).filter(s=>assigned.has(s.id))},[leaf]);
 const t=window.CatalogTemplate?.template(nom,leaf);if(!t)return facets;
 return t.fields.filter(f=>!f.aliasOf).map(f=>{
  const facet=facets.find(x=>x.id===f.specId);if(!facet)return null;
  return {...facet,template:f,options:facet.options.slice().sort((a,b)=>f.kind==='number'?(window.CatalogTemplate.numeric(a.label,f)??Infinity)-(window.CatalogTemplate.numeric(b.label,f)??Infinity):0)};
 }).filter(Boolean);
}
function catalogManufacturerSelection(active={}){
 let list=[];try{if(active.brands)list=JSON.parse(active.brands);}catch{}
 return [...new Set([...(Array.isArray(list)?list.filter(v=>typeof v==='string'):[]),...(active.brand?[active.brand]:[])].map(facetKey).filter(Boolean))];
}
function manufacturerValues(nom){const ids=new Set((nom.specifications||[]).filter(s=>s.active!==false&&catalogIsManufacturer(s.name)).map(s=>s.id));return new Map((nom.specificationValues||[]).filter(v=>v.active!==false&&ids.has(v.specificationId)).map(v=>[v.id,facetKey(v.label)]));}
function catalogManufacturerChoices(products,nom={},facets=[]){
 const choices=new Map(),values=manufacturerValues(nom),labels=new Map((nom.specificationValues||[]).map(v=>[v.id,v.label]));
 const add=(key,label)=>{if(key&&!choices.has(key))choices.set(key,{key,label,count:0});};
 for(const f of facets.filter(f=>catalogIsManufacturer(f.name)))for(const v of f.options)add(facetKey(v.label),v.label);
 for(const p of products){add(facetKey(p.brand),String(p.brand||'').trim());for(const id of p.specValueIds||[])if(values.has(id))add(values.get(id),labels.get(id));const keys=new Set([facetKey(p.brand),...(p.specValueIds||[]).map(id=>values.get(id))].filter(Boolean));for(const key of keys){if(!choices.has(key))continue;choices.get(key).count++;}}
 return [...choices.values()].sort((a,b)=>Number(b.count>0)-Number(a.count>0)||a.label.localeCompare(b.label,'ro',{numeric:true}));
}
function catalogManufacturerPredicate(active,nom={}){
 const selected=new Set(catalogManufacturerSelection(active));if(!selected.size)return ()=>true;
 const values=manufacturerValues(nom);
 return p=>selected.has(facetKey(p.brand))||(p.specValueIds||[]).some(id=>selected.has(values.get(id)));
}
function catalogUsefulFacets(facets,type=''){
 if(facets.some(f=>f.template))return facets;
 const category=facetKey(type),profiles=[
  [/ram|memor/,['tip memorie','capacitate','frecventa','viteza','latenta','module','format']],
  [/ssd|hdd|hard|stoc/,['capacitate','interfata','format','viteza citire','viteza scriere','tip memorie']],
  [/cpu|proces/,['socket','familie','model','nuclee','thread','frecventa','grafica','consum']],
  [/board|placi-de-baza/,['socket','chipset','tip memorie','format','sloturi','capacitate']],
  [/gpu|video/,['procesor grafic','chipset','model','capacitate','memorie','interfata','lungime','putere']],
  [/monitor/,['diagonala','rezolutie','rata','frecventa','tip panou','panou','timp','interfata']],
  [/psu|surs/,['putere','certificare','eficienta','format','modular','conector']],
  [/case|carcas/,['format','placi','dimensiuni','ventilatoare','lungime','inaltime']],
  [/cool|racire|ventil/,['socket','dimensiuni','diametru','inaltime','turatie','viteza','zgomot']]
 ];
 const priority=profiles.find(([pattern])=>pattern.test(category))?.[1]||['capacitate','tip memorie','socket','diagonala','rezolutie','putere','interfata','format'];
 const score=f=>{const key=facetKey(f.name);if(/^(cod producator|dimensiuni si greutate)$/.test(key))return 900;const index=priority.findIndex(word=>key.includes(word));return index<0?500:index;};
 return facets.map((f,index)=>({f,index})).sort((a,b)=>score(a.f)-score(b.f)||a.index-b.index).map(x=>x.f);
}
function catalogSpecPredicate(active,nom){
 const entries=Object.entries(active).filter(([key])=>/^s_\d+$/.test(key));
 if(!entries.length)return ()=>true;
 const values=new Map((nom.specificationValues||[]).filter(v=>v.active!==false).map(v=>[v.id,v]));
 const specs=new Set((nom.specifications||[]).filter(s=>s.active!==false).map(s=>s.id));
 const groups=entries.map(([key,value])=>{const id=Number(key.slice(2));return specs.has(id)?catalogSpecSelection(value).filter(v=>values.get(v)?.specificationId===id):[];});
 return product=>{const ids=new Set(product.specValueIds||[]);return groups.every(group=>group.some(id=>ids.has(id)));};
}
function catalogMatchesSpecs(product,active,nom){return catalogSpecPredicate(active,nom)(product);}
// Disjunctive counts: respect every other group, but exclude the group's own
// selection so OR alternatives remain available. One pass, not one scan/value.
function catalogFacetCounts(products,active,nom={},legacyFields=[]){
 products=window.CatalogTemplate?products.map(p=>window.CatalogTemplate.project(p,nom)):products;
 const groups=[];
 if(catalogManufacturerSelection(active).length)groups.push(['manufacturer',catalogManufacturerPredicate(active,nom)]);
 if(active.stock)groups.push(['stock',p=>p.stock>0]);
 if(active.offers)groups.push(['offers',p=>p.sale!=null&&p.sale<p.price]);
 const technicalValues=(p,key)=>p.technical?.[key]===undefined?[]:(Array.isArray(p.technical[key])?p.technical[key]:[p.technical[key]]).map(String);
 for(const [key,value] of Object.entries(active)){
  if(/^s_\d+$/.test(key))groups.push([key,catalogSpecPredicate({[key]:value},nom)]);
  else if(key.startsWith('t_'))groups.push([key,p=>technicalValues(p,key.slice(2)).includes(value)]);
 }
 for(const id of new Set(Object.keys(active).filter(k=>/^n_\d+_(min|max)$/.test(k)).map(k=>k.split('_')[1]))){const selection={category:active.category};for(const edge of ['min','max'])if(active['n_'+id+'_'+edge]!==undefined)selection['n_'+id+'_'+edge]=active['n_'+id+'_'+edge];groups.push(['s_'+id,window.CatalogTemplate.rangePredicate(selection,nom)]);}
 const validSpecs=new Set((nom.specifications||[]).filter(s=>s.active!==false).map(s=>s.id));
 const specValues=new Map((nom.specificationValues||[]).filter(v=>v.active!==false&&validSpecs.has(v.specificationId)).map(v=>[v.id,v.specificationId]));
 const makers=manufacturerValues(nom),result={products:[],specs:new Map(),manufacturers:new Map(),technical:new Map(),stock:0,offers:0};
 const increment=(map,key)=>map.set(key,(map.get(key)||0)+1);
 const grouped=(map,key,value)=>{if(!map.has(key))map.set(key,new Map());increment(map.get(key),value);};
 for(const p of products){
  const failed=groups.filter(([,matches])=>!matches(p)).map(([key])=>key);
  if(failed.length>1)continue;
  if(!failed.length)result.products.push(p);
  const eligible=key=>!failed.length||failed[0]===key;
  for(const id of new Set(p.specValueIds||[])){const spec=specValues.get(id);if(spec!==undefined&&eligible('s_'+spec))grouped(result.specs,spec,id);}
  if(eligible('manufacturer'))for(const key of new Set([facetKey(p.brand),...(p.specValueIds||[]).map(id=>makers.get(id))].filter(Boolean)))increment(result.manufacturers,key);
  for(const key of legacyFields)if(eligible('t_'+key))for(const value of new Set(technicalValues(p,key)))grouped(result.technical,key,value);
  if(eligible('stock')&&p.stock>0)result.stock++;
  if(eligible('offers')&&p.sale!=null&&p.sale<p.price)result.offers++;
 }
 return result;
}
return {productCard,railCard,catalogCard,catalogHomeCard,assemblyGallery,productSummary,compactSummary,catalogSpecFacets,catalogSpecSelection,catalogMatchesSpecs,catalogSpecPredicate,catalogIsManufacturer,catalogManufacturerSelection,catalogManufacturerChoices,catalogManufacturerPredicate,catalogUsefulFacets,catalogFacetCounts,catalogNavigation,catalogScope,catalogMatchesLeaf,catalogLeafFacets};
})();

// Vizualizatorul foto (din previzualizare), comun pentru homepage și pagina de produs: mărire, tragere, săgeți, miniaturi.
window.DMSPhotoViewer=(()=>{let ready=false,api;const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function setup(){
 const photoDialog=document.createElement("dialog");
 photoDialog.className='quick-photo-dialog';
 photoDialog.setAttribute('aria-label','Fotografii produs');
 photoDialog.innerHTML='<header class="quick-photo-head"><strong></strong><button class="quick-photo-close" type="button" aria-label="Închide fotografia">'+DMSIcons.svg('x')+'</button></header><div class="quick-photo-stage"><button class="quick-photo-prev" type="button" aria-label="Fotografia precedentă">'+DMSIcons.svg('left',24)+'</button><div class="quick-photo-viewport"><img alt="" draggable="false"></div><button class="quick-photo-next" type="button" aria-label="Fotografia următoare">'+DMSIcons.svg('right',24)+'</button></div><footer class="quick-photo-footer"><span class="quick-photo-count"></span><div class="quick-photo-thumbs" role="group" aria-label="Fotografii"></div><div class="quick-photo-zoom"><button type="button" data-zoom="out" aria-label="Micșorează">−</button><output aria-live="polite">100%</output><button type="button" data-zoom="in" aria-label="Mărește">+</button><button type="button" data-zoom="reset" aria-label="Resetează mărirea">'+DMSIcons.svg('reset',18)+'</button></div></footer>';
 document.body.append(photoDialog);
 photoDialog.querySelector('.quick-photo-close').onclick=()=>photoDialog.close();
 photoDialog.addEventListener('click',e=>{if(e.target===photoDialog)photoDialog.close();});
 let quickPhotos=[],quickPhotoIndex=0,quickPhotoName='';
 const photoViewport=photoDialog.querySelector('.quick-photo-viewport'),photoImage=photoViewport.querySelector('img');
 let photoScale=1,photoX=0,photoY=0;
 const photoPointers=new Map();
 function drawQuickZoom(){
  const maxX=photoViewport.clientWidth*(photoScale-1)/2,maxY=photoViewport.clientHeight*(photoScale-1)/2;
  photoX=Math.max(-maxX,Math.min(maxX,photoX));photoY=Math.max(-maxY,Math.min(maxY,photoY));
  photoImage.style.transform=`translate(${photoX}px,${photoY}px) scale(${photoScale})`;
  photoViewport.classList.toggle('is-zoomed',photoScale>1);
  photoDialog.querySelector('output').textContent=Math.round(photoScale*100)+'%';
  photoDialog.querySelector('[data-zoom=out]').disabled=photoScale<=1;
  photoDialog.querySelector('[data-zoom=in]').disabled=photoScale>=4;
 }
 function resetQuickZoom(){photoScale=1;photoX=photoY=0;photoPointers.clear();drawQuickZoom();}
 function changeQuickZoom(value){photoScale=Math.max(1,Math.min(4,value));drawQuickZoom();}
 photoDialog.querySelectorAll('[data-zoom]').forEach(b=>b.onclick=()=>{if(b.dataset.zoom==='reset')resetQuickZoom();else changeQuickZoom(photoScale+(b.dataset.zoom==='in'?.25:-.25));});
 photoViewport.addEventListener('wheel',e=>{e.preventDefault();changeQuickZoom(photoScale*(e.deltaY<0?1.12:1/1.12));},{passive:false});
 photoViewport.addEventListener('dblclick',()=>{if(photoScale>1)resetQuickZoom();else changeQuickZoom(2);});
 photoViewport.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;photoPointers.set(e.pointerId,{x:e.clientX,y:e.clientY});photoViewport.setPointerCapture(e.pointerId);});
 photoViewport.addEventListener('pointermove',e=>{
  const old=photoPointers.get(e.pointerId);if(!old)return;
  const other=[...photoPointers.entries()].find(([id])=>id!==e.pointerId)?.[1];
  if(other){const before=Math.hypot(old.x-other.x,old.y-other.y),after=Math.hypot(e.clientX-other.x,e.clientY-other.y);if(before>0)photoScale=Math.max(1,Math.min(4,photoScale*after/before));}
  else if(photoScale>1){photoX+=e.clientX-old.x;photoY+=e.clientY-old.y;}
  photoPointers.set(e.pointerId,{x:e.clientX,y:e.clientY});drawQuickZoom();
 });
 for(const name of ['pointerup','pointercancel','lostpointercapture'])photoViewport.addEventListener(name,e=>photoPointers.delete(e.pointerId));
 photoDialog.addEventListener('close',resetQuickZoom);
 window.addEventListener('resize',()=>{if(photoDialog.open)drawQuickZoom();});
 function renderQuickPhoto(){const large=photoDialog.querySelector('img');large.src=quickPhotos[quickPhotoIndex];large.alt=quickPhotoName+' — fotografia '+(quickPhotoIndex+1);photoDialog.querySelector('strong').textContent=quickPhotoName;resetQuickZoom();photoDialog.querySelector('.quick-photo-count').textContent=(quickPhotoIndex+1)+' / '+quickPhotos.length;photoDialog.querySelectorAll('.quick-photo-prev,.quick-photo-next').forEach(b=>b.hidden=quickPhotos.length<2);const strip=photoDialog.querySelector('.quick-photo-thumbs');strip.innerHTML=quickPhotos.length>1?quickPhotos.map((src,i)=>'<button type="button" data-photo-index="'+i+'" aria-label="Fotografia '+(i+1)+'" aria-pressed="'+(i===quickPhotoIndex)+'"><img src="'+esc(src)+'" alt=""></button>').join(''):'';}
 photoDialog.addEventListener('click',e=>{const t=e.target.closest('[data-photo-index]');if(!t)return;quickPhotoIndex=Number(t.dataset.photoIndex);renderQuickPhoto();});
 function stepQuickPhoto(step){quickPhotoIndex=(quickPhotoIndex+step+quickPhotos.length)%quickPhotos.length;renderQuickPhoto();}
 photoDialog.querySelector('.quick-photo-prev').onclick=()=>stepQuickPhoto(-1);
 photoDialog.querySelector('.quick-photo-next').onclick=()=>stepQuickPhoto(1);
 photoDialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();stepQuickPhoto(e.key==='ArrowLeft'?-1:1);}});
 api={open(photos,index,name){quickPhotos=[...new Set(photos.filter(Boolean))];if(!quickPhotos.length)return;quickPhotoIndex=Math.max(0,Math.min(quickPhotos.length-1,Number(index)||0));quickPhotoName=name||"";renderQuickPhoto();window.DMSI18n?.prepareOverlay?.(photoDialog);photoDialog.showModal();}};ready=true;}
 return{open(photos,index,name){if(!ready)setup();api.open(photos,index,name);}};
})();

// Stocul pe trei niveluri, fără cifre (V1 „Bare de semnal”): 1–2 buc. stoc limitat, 3–9 în stoc, 10+ stoc mare.
window.DMSStock=(()=>{const tr=(s,v)=>window.DMSI18n?.t?.(s,v)||s,esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const text={out:'Stoc epuizat',low:'Stoc limitat',mid:'În stoc',high:'Stoc mare'};
 const level=n=>{n=Number(n)||0;return n<=0?'out':n<=2?'low':n<=9?'mid':'high';};
 const label=n=>tr(text[level(n)]);
 const html=(n,extra='')=>{const l=level(n);return '<span class="dms-stock is-'+l+(extra?' '+extra:'')+'"><span class="dms-stock-bars" aria-hidden="true"><i></i><i></i><i></i></span><span class="dms-stock-text">'+esc(tr(text[l]))+'</span></span>';};
 return{level,label,html};
})();
