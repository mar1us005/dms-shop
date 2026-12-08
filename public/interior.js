(()=>{
 'use strict';
 const set=(el,value)=>{value=window.DMSI18n?.t(value)||value;if(el&&el.textContent!==value)el.textContent=value;};
 function contact(){const store=window.DMSStore;if(!store)return;
  for(const el of document.querySelectorAll('[data-store-map]'))if(store.mapUrl)el.href=store.mapUrl;
  for(const el of document.querySelectorAll('[data-store-map-frame]')){const url='https://maps.google.com/maps?q='+encodeURIComponent(store.showroom)+'&hl='+(window.DMSI18n?.lang||'ro')+'&z=16&output=embed';if(el.getAttribute('src')!==url)el.src=url;}
  set(document.querySelector('[data-store="complaintsEmail"]'),store.complaintsEmail||store.email);
  set(document.querySelector('[data-store="returnsAddress"]'),store.returnsAddress||store.showroom);
  set(document.querySelector('[data-store-demo]'),store.dataMode==='live'?'':'Date demonstrative: contactele și datele firmei trebuie confirmate înainte de lansare.');
 }
 contact();window.addEventListener('dms-site-content',contact);
 const grid=document.getElementById('favorites-page-grid');if(!grid)return;
 let products=[];
 function render(){let ids=[];try{const raw=JSON.parse(localStorage.getItem('demotrade-favorites')||'[]');if(Array.isArray(raw))ids=raw.filter(Number.isSafeInteger);}catch{}
  const selected=products.filter(p=>ids.includes(p.id));set(document.getElementById('favorites-page-status'),selected.length===1?'1 produs disponibil în lista ta':selected.length+' produse disponibile în lista ta');
  grid.innerHTML=selected.length?selected.map(Shop.card).join(''):'<div class="shop-empty"><h2>Lista este goală.</h2><p>Apasă inima de pe un produs pentru a-l salva aici. Produsele retrase din catalog nu se afișează.</p><a href="catalog.html">Descoperă produsele →</a></div>';
  Shop.bindCards(grid,selected);
 }
 Shop.get('/api/products').then(data=>{products=data.products;window.__nomenclator=data.nomenclator||{};render();}).catch(()=>set(document.getElementById('favorites-page-status'),'Lista nu poate fi încărcată. Reîncarcă pagina pentru a încerca din nou.')).finally(()=>window.DMSI18n?.pageReady());
 document.addEventListener('click',e=>{if(e.target.closest('[data-favorite]'))queueMicrotask(render);});
 window.addEventListener('storage',render);
})();
