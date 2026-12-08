(()=>{
 let content=null,queued=false;
 function apply(){
  if(!content)return;
  document.body.classList.toggle('cms-no-motion',!content.theme.motion);
  const home=document.body.classList.contains('dms-home');
  for(const [key,definition] of Object.entries(content.fields)){
   const business=window.BusinessPlatform?.config;
   if(key==='footerNote'&&business&&(business.delivery||!business.pickup))continue;
   if(!home&&!key.startsWith('footer'))continue;
   const source=content.texts[key];if(source==null)continue;const value=window.DMSI18n?.entity('siteContent',key,'text',source)||source;
   document.querySelectorAll(definition[1]).forEach(el=>{if(el.textContent!==value)el.textContent=value;});
  }
  if(home){
   document.body.classList.toggle('cms-no-motion',!content.theme.motion);
   for(const [key,selector] of Object.entries(content.sections))document.querySelectorAll(selector).forEach(el=>el.classList.toggle('cms-hidden',content.visible[key]===false));
   const address=document.querySelector('.office-address'),hours=document.querySelector('.office-hours'),map=document.querySelector('.office-map iframe'),link=document.querySelector('.office-mascot-card, .office-copy a');
   const display=(key,value)=>window.DMSI18n?.entity('store',key,'text',value)||value;
   if(content.store.showroom){const value=display('showroom',content.store.showroom);if(address&&address.textContent!==value)address.textContent=value;const url='https://maps.google.com/maps?q='+encodeURIComponent(content.store.showroom)+'&hl='+(window.DMSI18n?.lang||'ro')+'&z=16&output=embed';if(map&&map.getAttribute('src')!==url)map.src=url;}
   if(hours&&content.store.hours){const value=display('hours',content.store.hours);if(hours.textContent!==value)hours.textContent=value;}
   if(link&&content.store.mapUrl&&link.getAttribute('href')!==content.store.mapUrl)link.href=content.store.mapUrl;
   if(map){
    const figure=map.closest('figure');let caption=figure.querySelector('.office-map-caption');
    if(!caption){caption=document.createElement('figcaption');caption.className='office-map-caption';const text=document.createElement('span'),a=document.createElement('a');a.textContent='Deschide în Google Maps ↗';a.target='_blank';a.rel='noopener noreferrer';caption.append(text,a);figure.append(caption);map.loading='eager';}
    const text=caption.querySelector('span'),a=caption.querySelector('a'),value=display('showroom',content.store.showroom||address?.textContent||'Showroom DMS');
    if(text.textContent!==value)text.textContent=value;
    const url='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(content.store.showroom||value);if(a.getAttribute('href')!==url)a.href=url;
   }
  }
 }
 (window.__siteContentP||fetch('/api/site-content').then(r=>{if(!r.ok)throw Error('Conținut indisponibil');return r.json();})).then(data=>{
  if(!data)return;
  content=data;window.DMSSiteContent=data;
  for(const [key,name] of Object.entries({action:'--home-action',secondary:'--home-secondary',surface:'--home-surface'}))document.body.style.setProperty(name,data.theme[key]);
  document.body.classList.add('cms-theme');
  window.dispatchEvent(new CustomEvent('dms-site-content',{detail:data}));apply();
  new MutationObserver(()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;apply();});}).observe(document.body,{childList:true,subtree:true});
 }).catch(()=>{});
})();
