(()=>{
 'use strict';
 const body=document.body;body.classList.add('market');
 const home=body.classList.contains('electronics-home');
 document.documentElement.dataset.storeTheme='light';
 const types=[['cpu','Procesoare'],['gpu','Plăci video'],['board','Plăci de bază'],['ram','Memorii RAM'],['ssd','SSD și HDD'],['psu','Surse'],['case','Carcase'],['cooler','Răcire']];
 const visual=type=>window.ProductArt?ProductArt(type):'';
 if(home){
  // Keep empty notification badges quiet, including after cart/favorite updates.
  document.querySelectorAll('#cart-count,[data-favorites-count]').forEach(badge=>{
    const sync=()=>{badge.dataset.empty=String(Number(badge.textContent)===0);};
    sync();new MutationObserver(sync).observe(badge,{childList:true,characterData:true,subtree:true});
  });
  const top=document.querySelector('.home-top');
  const searchButton=document.querySelector('#search-form>button');if(searchButton&&!searchButton.querySelector('svg'))searchButton.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>';
  let mosaic=document.querySelector('.home-category-mosaic');
  if(!mosaic){mosaic=document.createElement('section');mosaic.className='home-category-mosaic';mosaic.id='home-categories';mosaic.setAttribute('aria-labelledby','mosaic-title');top.after(mosaic);}
  const panels=[['components','Componente PC','Procesoare, plăci video, memorii și stocare','gpu','cpu'],['monitor','Monitoare','Pentru lucru și joc','monitor'],['peripheral','Periferice','Pentru birou, zi de zi','peripheral'],['case','Carcase și răcire','Carcasa și răcirea sistemului','case','cooler']];
  if(!mosaic.querySelector('.popular-cats')&&!mosaic.querySelector('.mosaic-grid'))mosaic.insertAdjacentHTML('beforeend','<div class="mosaic-grid">'+panels.map(([type,title,description,art,second])=>'<article class="mosaic-card"><a class="mosaic-main" href="category.html?category='+type+'"><div><h3>'+title+'</h3><p>'+description+'</p></div><span class="mosaic-art">'+visual(art)+(second?visual(second):'')+'</span></a>'+(type==='case'?'<a class="mosaic-cooling" href="category.html?category=cooler">Vezi răcirea</a>':'')+'</article>').join('')+'</div>');
  const benefits=document.querySelector('.benefits');
  const referenceBenefitIcons=[
   '<path d="M3 3h8l10 10-8 8L3 11Z"/><circle cx="7.5" cy="7.5" r="1"/>',
   '<path d="M4 21V3h10v18M14 9h6v12M2 21h20M7 6h1m3 0h1M7 10h1m3 0h1M7 14h1m3 0h1M7 18h1m3 0h1M17 12h1m-1 4h1"/>',
   '<rect x="5" y="4" width="14" height="18" rx="2"/><rect x="9" y="2" width="6" height="4" rx="1"/><path d="M9 11h6M9 15h6M9 19h4"/>'
  ];
  const categoryRail=mosaic.querySelector('.popular-cats');
  if(benefits){
   const saleRail=document.getElementById('rail-sale');
   if(saleRail)saleRail.after(benefits);else if(categoryRail)categoryRail.after(benefits);
  }
  const headerActions=document.querySelector('.header-actions');
  headerActions?.querySelector('.header-configurator')?.remove();
  const products=document.getElementById('products');
  const productHeading=products.querySelector('.section-heading');const productTools=products.querySelector('.catalog-tools');
  if(productHeading&&productTools&&!products.querySelector('.products-head')){const productHead=document.createElement('div');productHead.className='products-head';productHeading.before(productHead);productHead.append(productHeading,productTools);}
  const bundles=document.getElementById('home-bundle-section');
  const offers=document.getElementById('home-offers');
  const office=document.querySelector('#office .resources-inner');
  const officeInfo=document.querySelector('#office .office-info');
  const officeLink=document.querySelector('#office .office-mascot-card, #office .office-copy>.button');
  const mapQuery='str. Exemplu 1, Chișinău, Moldova';
  if(officeLink){officeLink.href='https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(mapQuery);officeLink.target='_blank';officeLink.rel='noopener noreferrer';const label=officeLink.querySelector('[data-office-route-label]');if(label)label.textContent='Vezi traseul';else officeLink.textContent='Traseu până la showroom';officeLink.setAttribute('aria-label','Traseu până la showroom în Google Maps, într-o filă nouă');}
  const pickup=document.querySelector('#office .office-pickup');
  const showPickup=()=>pickup?.classList.add('is-ready');pickup?.addEventListener('load',showPickup,{once:true});if(pickup?.complete)showPickup();
  if(office){const officeCopy=office.querySelector('.office-copy');if(officeCopy){const title=officeCopy.querySelector('h2');if(title)title.textContent='Ridicare din showroom';}}
  const ordering=document.getElementById('how-order');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const wave=mosaic.querySelector('.mascot-wave');
  // One greeting per page visit, only when the mascot becomes visible.
  const mascotAnimations=new Map();
  const visibleMascots=new Set();
  const syncMascots=()=>mascotAnimations.forEach((animation,el)=>{
   if(animation.playState==='finished'||animation.playState==='idle')return;
   if(motion.matches||document.body.classList.contains('cms-no-motion')||window.DMSSiteContent?.theme?.motion===false){animation.cancel();return;}
   if(document.hidden||!visibleMascots.has(el))animation.pause();else if(animation.playState==='paused')animation.play();
  });
  const greeted=new WeakSet();
  const mascotObserver=new IntersectionObserver(entries=>{
   entries.forEach(entry=>{
    const el=entry.target;
    if(!entry.isIntersecting){visibleMascots.delete(el);return;}
    visibleMascots.add(el);
    if(greeted.has(el))return;
    greeted.add(el);
    if(motion.matches||document.body.classList.contains('cms-no-motion')||window.DMSSiteContent?.theme?.motion===false)return;
    el.style.transformOrigin='50% 85%';
    const animation=el.animate([
     {transform:'translateY(0) rotate(0deg)'},
     {transform:'translateY(-3px) rotate(-2deg)',offset:.4},
     {transform:'translateY(0) rotate(0deg)'}
    ],{duration:360,iterations:1,easing:'cubic-bezier(.2,.7,.2,1)'});
    mascotAnimations.set(el,animation);
   });
   syncMascots();
  },{threshold:.35});
  [wave,pickup].filter(Boolean).forEach(el=>mascotObserver.observe(el));
  motion.addEventListener('change',syncMascots);
  window.addEventListener('dms-site-content',syncMascots);
  document.addEventListener('visibilitychange',syncMascots);
  const icon=path=>'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
  const account=document.querySelector('.header-account');if(account&&!account.querySelector('svg')){const label=account.querySelector('.header-action-label');account.querySelector('.header-account-icon')?.remove();account.insertAdjacentHTML('afterbegin',icon('<circle cx="12" cy="8" r="3.2"/><path d="M5.5 19.2a6.5 6.5 0 0 1 13 0"/>'));if(label)account.append(label);}
  const fav=document.querySelector('.header-favorites');if(fav&&!fav.querySelector('svg')){fav.firstChild.textContent='';fav.insertAdjacentHTML('afterbegin',icon('<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>'));if(!fav.querySelector('.header-action-label'))fav.insertAdjacentHTML('beforeend','<span class="header-action-label">Favorite</span>');}
  const compare=document.querySelector('.header-compare');if(compare&&!compare.querySelector('svg')){const label=compare.querySelector('.header-action-label');compare.textContent='';compare.insertAdjacentHTML('afterbegin',icon('<path d="M7 7h11M14 4l4 3-4 3M17 17H6M10 14l-4 3 4 3"/>'));if(label)compare.append(label);}
  const compareSvg=compare?.querySelector('svg');if(compareSvg)compareSvg.innerHTML='<path d="M12 3v17M8 21h8M4 7h16M6 7l-3 7m3-7 3 7M18 7l-3 7m3-7 3 7"/><path d="M3 14a3 3 0 0 0 6 0H3Zm12 0a3 3 0 0 0 6 0h-6Z"/>';
  const cartIcon=document.querySelector('.header-cart-icon');if(cartIcon)cartIcon.outerHTML=icon('<path d="M3 3h2l3 12h11l2-8H6"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/>');
  const paths=['<path d="m12 3 3 3 4 1 1 4-2 4-6 3-6-3-2-4 1-4 4-1Z"/><path d="m8 17-1 5 5-2 5 2-1-5M9 10l2 2 4-4"/>','<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="9" r="3"/><circle cx="12" cy="16" r="2"/>','<circle cx="8" cy="7" r="3"/><circle cx="17" cy="8" r="2"/><path d="M2 21v-4a6 6 0 0 1 12 0v4ZM15 13a5 5 0 0 1 7 4v4h-5"/>','<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>'];
  document.querySelectorAll('.benefits>div>span:not(.ben-art)').forEach((el,i)=>{el.innerHTML=icon(referenceBenefitIcons[i]||paths[i]);});
  const categoryIcons={cpu:'<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4"/>',gpu:'<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="9" cy="12" r="3"/><circle cx="16" cy="12" r="3"/><path d="M5 18v3m4-3v2m4-2v2"/>',board:'<rect x="4" y="2" width="16" height="20" rx="1"/><rect x="7" y="5" width="6" height="6"/><path d="M16 5v8M7 15h10M7 18h10"/>',ram:'<rect x="2" y="7" width="20" height="10" rx="1"/><path d="M5 10v4m4-4v4m4-4v4m4-4v4M5 17v3m4-3v3m4-3v3m4-3v3"/>',ssd:'<rect x="4" y="2" width="16" height="20" rx="2"/><circle cx="12" cy="10" r="5"/><path d="m12 10 5 6M8 19h8"/>',psu:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="10" cy="12" r="5"/><path d="M18 8v4m-1 4h2"/>',case:'<rect x="6" y="2" width="12" height="20" rx="2"/><circle cx="12" cy="9" r="3"/><circle cx="12" cy="16" r="3"/>',cooler:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="12" cy="12" r="6"/><path d="m8 8 8 8m0-8-8 8"/>',monitor:'<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 17v4m-5 0h10"/>',peripheral:'<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M5 9h1m3 0h1m3 0h1m3 0h1M5 12h1m3 0h1m3 0h1m3 0h1M7 15h10"/>',cable:'<path d="M8 3v5m5-5v5M6 8h9v4a4.5 4.5 0 0 1-9 0ZM10.5 17v2a3 3 0 0 0 6 0v-3"/>'};
  document.querySelectorAll('#categories a.category-btn').forEach(a=>{const type=new URL(a.href).searchParams.get('category');const path=categoryIcons[type];if(path&&a.querySelector('.cat-icon'))a.querySelector('.cat-icon').innerHTML=icon(path);});
 }
 const grid=document.getElementById('catalog-grid');
 if(grid){
  const controls=document.createElement('div');controls.className='view-switch';controls.setAttribute('role','group');controls.setAttribute('aria-label','Afișare produse');controls.innerHTML='<button type="button" data-layout="grid" aria-label="Afișare în grilă" aria-pressed="true">'+DMSIcons.svg('grid')+'</button><button type="button" data-layout="list" aria-label="Afișare în listă" aria-pressed="false">'+DMSIcons.svg('list')+'</button>';
  document.querySelector('.catalog-toolbar').append(controls);
  const setView=value=>{const list=value==='list';grid.classList.toggle('list-view',list);controls.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.layout===(list?'list':'grid'))));};
  try{setView(localStorage.getItem('demotrade-catalog-layout'));}catch{}
  controls.onclick=e=>{const b=e.target.closest('[data-layout]');if(!b)return;setView(b.dataset.layout);try{localStorage.setItem('demotrade-catalog-layout',b.dataset.layout);}catch{}};
 }
 // Public utility pages share the same navigation; checkout keeps its focused header.
 const main=document.querySelector('.admin-main');
 if(main&&!document.getElementById('checkout-form')&&!body.classList.contains('legal-page')){
  const header=document.querySelector('body>.admin-header');
  if(header&&!document.querySelector('.shop-nav')){const nav=document.createElement('nav');nav.className='shop-nav';nav.setAttribute('aria-label','Navigare magazin');nav.innerHTML='<a href="catalog.html">Catalog de produse</a><a href="configurator.html">Configurator PC</a><a href="bundles.html">Pachete și cadouri</a><a href="cart.html">Coșul meu</a>';header.after(nav);}
  const banner=document.createElement('section');banner.className='page-editorial';banner.innerHTML='<div><span class="market-kicker">DMS / ALEGERI CLARE</span><h2>Construiește ceva<br>care te reprezintă.</h2><p>Componente, periferice și idei pentru următorul tău sistem.</p><a class="button" href="catalog.html">Explorează catalogul ↗</a></div>';if(!document.querySelector('.config-design-hero')){window.DMSI18n?.prepareOverlay?.(banner);main.append(banner);}
 }
 const publicFooter=document.querySelector('.site-footer');
 // Footer content belongs exclusively to the shared site-footer template.

})();
