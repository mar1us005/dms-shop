(()=>{
 if(window.BusinessPlatform)return;
 const ready=window.__businessP||fetch('/api/business').then(r=>{if(!r.ok)throw Error('Setări indisponibile');return r.json();});window.BusinessPlatform={ready};
 ready.then(config=>{
  if(!config)return;
  window.BusinessPlatform.config=config;
  let queued=false;
  const tr=s=>window.DMSI18n?.pilot?window.DMSI18n.t(s):s;
  const setText=(el,value)=>{value=tr(value);if(el&&el.textContent!==value)el.textContent=value;};
  function apply(){
   const meta=document.querySelector('meta[name="description"]'),route=location.pathname.split('/').pop();
   if(meta&&['product.html','category.html','bundle.html'].includes(route)){
    const heading=document.querySelector('main h1')?.textContent?.trim();
    if(heading&&!/încarcă|nu există/i.test(heading)){const description=heading+' — '+config.brand+'. '+(route==='product.html'?'Specificații, imagini, preț și disponibilitate. Compară și adaugă produsul în coș.':route==='bundle.html'?'Descoperă produsele și cadourile incluse, prețul și disponibilitatea pachetului.':'Compară produsele, prețurile și disponibilitatea. Filtrează după specificațiile importante.');if(meta.content!==description)meta.content=description;}
   }
   for(const el of document.querySelectorAll('a[href*="configurator.html"],.rail-build'))el.classList.toggle('platform-module-hidden',!config.configurator);
   for(const el of document.querySelectorAll('a[href*="bundles.html"],#home-bundle-section,#rail-bundles'))el.classList.toggle('platform-module-hidden',!config.bundles);
   for(const el of document.querySelectorAll('[src*="/mascot/"]'))el.classList.toggle('platform-module-hidden',!config.mascots);
   if(config.brand!=='DMS'){
    for(const img of document.querySelectorAll('.dms-logo,.brand img,.login-logo img')){if(img.getAttribute('src')!==config.logo)img.setAttribute('src',config.logo);img.alt=config.brand;}
    {const fl=document.querySelector('.site-footer-logo');if(fl&&!fl.querySelector('img'))setText(fl,config.brand);}
    for(const el of document.querySelectorAll('a[aria-label="DMS — Acasă"]'))el.setAttribute('aria-label',config.brand+' — Acasă');
    if(document.title.includes('DMS'))document.title=document.title.replaceAll('DMS',config.brand);
   }
   document.body.style.fontFamily=config.font==='Inter'?'Inter, system-ui, sans-serif':config.font;
   if(config.logo&&config.logo!=='/assets/brand/dms-logo.png')for(const img of document.querySelectorAll('.dms-logo,.brand img,.login-logo img'))if(img.getAttribute('src')!==config.logo){img.setAttribute('src',config.logo);img.alt=config.brand;}
   if(config.tagline!=='Componente PC, monitoare și periferice.'&&!window.DMSSiteContent?.texts.footerDescription)setText(document.querySelector('.site-footer-brand>p'),config.tagline);
   if(config.delivery||!config.pickup)setText(document.querySelector('.site-footer-note'),config.pickup?'Ridicare sau livrare, conform opțiunilor de la finalizarea comenzii.':'Livrare, conform opțiunilor de la finalizarea comenzii.');
   if(!config.cash||!config.mia||!config.bank){const paymentText=[config.cash?'Numerar':'',config.mia?'MIA':'',config.bank?'Transfer bancar':''].filter(Boolean).join(' · ');setText(document.querySelector('.site-footer-pay'),'Plată: '+paymentText);setText(document.querySelector('.legal-page #plata ul'),paymentText);}
   const store=window.DMSStore;
   if(store){setText(document.querySelector('.shop-contact'),(config.pickup?'Ridicare: '+tr(store.showroom)+'. '+tr(store.hours):'Livrare disponibilă — detalii la finalizarea comenzii.'));for(const el of document.querySelectorAll('.cart-pickup-note'))setText(el,config.pickup?tr(store.showroom)+'. '+tr(store.hours):'Livrare la adresa indicată în comandă.');}
   if(store){for(const note of document.querySelectorAll('.pickup-note')){setText(note.querySelector('strong'),config.pickup?tr('Ridicare din showroom')+' '+config.brand:tr('Livrare la adresă'));setText(note.querySelector('p'),config.pickup?store.showroom+'. '+tr(store.hours):'Adresa și taxa de livrare se confirmă la finalizarea comenzii.');}for(const el of document.querySelectorAll('[data-platform-showroom]'))setText(el,store.showroom+'. '+tr(store.hours));for(const el of document.querySelectorAll('[data-platform-order-note]'))setText(el,store.dataMode==='live'?'Metoda de plată se alege la finalizare; selectarea nu încasează bani automat.':'Comandă demonstrativă. Folosește date de test.');}
   for(const el of document.querySelectorAll('[data-platform-fulfillment]')){setText(el.children[0],config.delivery?'Livrare / ridicare':'Ridicare');setText(el.children[1],config.delivery?'Se alege la finalizare':'Gratuit');}
   const footer=document.querySelector('.site-footer-inner');if(footer&&!footer.querySelector('[data-platform-links]')&&(config.menu.length||config.pages.length)){
    const nav=document.createElement('nav');nav.className='platform-links';nav.dataset.platformLinks='';nav.setAttribute('aria-label','Informații magazin');for(const item of [...config.menu,...config.pages.map(p=>({label:p.title,href:'page.html?slug='+encodeURIComponent(p.slug)}))]){const a=document.createElement('a');a.href=item.href;a.textContent=item.label;nav.append(a);}footer.append(nav);
   }
  }
  apply();window.addEventListener('dms-site-content',apply);
  new MutationObserver(()=>{if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;apply();});}}).observe(document.body,{childList:true,subtree:true});
  const groups=new Map();for(const id of config.sectionOrder){const el=document.getElementById(id);if(el){const siblings=groups.get(el.parentElement)||[];siblings.push(el);groups.set(el.parentElement,siblings);}}
  for(const [parent,els] of groups)if(els.length>1){const original=[...parent.children].filter(x=>els.includes(x));if(original.some((x,i)=>x!==els[i])){const anchor=document.createComment('homepage-blocks');parent.insertBefore(anchor,original[0]);for(const el of els)parent.insertBefore(el,anchor);anchor.remove();}}
  const title=document.getElementById('page-title');if(title){const slug=new URLSearchParams(location.search).get('slug'),page=config.pages.find(p=>p.slug===slug);title.textContent=window.DMSI18n?.entity('pages',slug,'title',page?.title)||page?.title||'Pagina nu există';const body=document.getElementById('page-body');if(page)for(const text of (window.DMSI18n?.entity('pages',slug,'body',page.body)||page.body).split(/\n\s*\n/)){const p=document.createElement('p');p.textContent=text;p.style.whiteSpace='pre-wrap';body.append(p);}document.title=title.textContent+' — '+config.brand;}
 }).catch(()=>{}).finally(()=>{if(document.documentElement.dataset.renderOwner==='platform')Promise.all([window.__siteContentP,window.__contactP]).finally(()=>window.DMSI18n?.pageReady());});
})();
