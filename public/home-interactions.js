(function(){function paint(home){if(!home||!window.CategoryIcons)return;(home.rail||[]).forEach(function(t){var el=document.querySelector('[data-rail-id="'+CSS.escape(t.id)+'"] .rail-icon');if(!el)return;var id=CategoryIcons.resolve(t.icon||'generic').id;if(el.dataset.icon===id&&el.classList.contains('is-ready'))return;el.innerHTML=CategoryIcons.svg(id,64);el.dataset.icon=id;el.classList.add('is-ready');});}window.__paintRailIcons=paint;if(window.__homepageP)window.__homepageP.then(paint);})();
window.HomeInteractions=(products,art,refreshCatalog)=>{
 // Category layout is rendered in HTML so it never waits for product requests.
 // Animate once on entry without hiding content or adding scroll listeners.
 if ('IntersectionObserver' in window) {
  const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
  const entranceObserver=new IntersectionObserver(entries=>{
   entries.forEach(entry=>{
    if(!entry.isIntersecting)return;
    if(!motionPreference.matches&&!document.body.classList.contains('cms-no-motion')&&!document.hidden)entry.target.classList.add('home-entered');
    entranceObserver.unobserve(entry.target);
   });
  },{threshold:0.08});
  document.querySelectorAll('.market-rail,.mosaic-intro,#rail-cats,#rail-sale,.benefits,#rail-new,#rail-pick,#rail-bundles,#home-bundle-section,.order-guide,.office-panel').forEach(section=>entranceObserver.observe(section));
 }
 const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 document.documentElement.dataset.storeTheme='light';
 // A finite carousel animation; automatic rotation pauses during interaction.
 {const motion=matchMedia('(prefers-reduced-motion: reduce)'),mobile=matchMedia('(max-width:760px)'),banner=$('.hero');
 const scenes=['gpu','monitor','peripheral'],pictures=['hero-components','hero-monitors','hero-peripherals'];
 const layers=banner.querySelector('.campaign-layers')||document.createElement('div');
 if(!layers.parentElement){layers.className='campaign-layers';layers.setAttribute('aria-hidden','true');layers.innerHTML=pictures.map((slot,i)=>`<img src="/media/campaigns/${slot}" data-scene="${scenes[i]}" data-slot="${slot}" alt="" width="1600" height="504" class="${i===0?'is-active':''}" decoding="async">`).join('');banner.prepend(layers);}
 layers.querySelectorAll(':scope > img').forEach((img,i)=>{if(!img.dataset.scene)img.dataset.scene=scenes[i]||scenes[0];});
 const markReady=()=>layers.classList.add('is-ready');
 const first=layers.querySelector('.campaign-frame.is-active .campaign-backdrop,img.is-active');
 if(first?.complete&&first.naturalWidth)markReady();
 else{first?.addEventListener('load',markReady,{once:true});first?.addEventListener('error',markReady,{once:true});setTimeout(markReady,1200);}
 let currentScene='',visible=true,paused=false,timer=null,autoplayArmed=false;
 const pauseIcon='<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M9 6v12M15 6v12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
 const playIcon='<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M9 6.5v11l9-5.5Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';
 const pause=document.querySelector('.hero-pause')||document.createElement('button');
 if(!pause.classList.contains('hero-pause')){pause.type='button';pause.className='hero-pause';pause.innerHTML=pauseIcon;}
 pause.setAttribute('aria-label','Oprește derularea automată');pause.setAttribute('aria-pressed','false');
 if(!pause.parentElement)$('.hero-controls').append(pause);
 const quietLeft=()=>Math.max(0,(Number(window.__heroQuietUntil)||0)-performance.now());
 const every=()=>Math.min(20000,Math.max(8000,Number(window.__heroIntervalMs)||8000));
 let hovering=false;
 banner.addEventListener('pointerenter',()=>{hovering=true;clearTimeout(timer);});
 banner.addEventListener('pointerleave',()=>{hovering=false;schedule();});
 banner.addEventListener('focusin',()=>{hovering=true;clearTimeout(timer);});
 banner.addEventListener('focusout',e=>{if(!banner.contains(e.relatedTarget)){hovering=false;schedule();}});
 setTimeout(()=>{autoplayArmed=true;schedule();},Math.max(1500,quietLeft()+40));
 function schedule(){clearTimeout(timer);if(!autoplayArmed||paused||hovering||motion.matches||mobile.matches||document.body.classList.contains('cms-no-motion')||document.hidden||!visible||!document.body.classList.contains('home-ready')||quietLeft()>0||document.querySelector('dialog[open]'))return;timer=setTimeout(()=>{$('#hero-next').click();schedule();},every());}
 new MutationObserver(()=>schedule()).observe(document.body,{attributes:true,attributeFilter:['class']});
 function syncScene(){const scene=banner.dataset.scene||'gpu';if(scene===currentScene)return;const first=!currentScene;currentScene=scene;layers.querySelectorAll('.campaign-frame,img[data-scene]').forEach(frame=>{const active=frame.dataset.scene===scene;frame.classList.toggle('is-active',active);if(frame.classList.contains('campaign-frame'))frame.setAttribute('aria-hidden',String(!active));});const copy=$('.hero-copy');if(!first&&copy&&!motion.matches&&!document.body.classList.contains('cms-no-motion')&&quietLeft()<=0){copy.getAnimations().forEach(a=>a.cancel());copy.animate([{opacity:.58},{opacity:1}],{duration:250,easing:'cubic-bezier(.2,.7,.2,1)'});}schedule();}
 new MutationObserver(syncScene).observe(banner,{attributes:true,attributeFilter:['data-scene']});syncScene();
 pause.onclick=()=>{paused=!paused;pause.innerHTML=paused?playIcon:pauseIcon;pause.setAttribute('aria-pressed',String(paused));pause.setAttribute('aria-label',paused?'Pornește derularea automată':'Oprește derularea automată');schedule();};
 const syncPlayback=()=>{pause.hidden=motion.matches||mobile.matches;schedule();};
 document.addEventListener('visibilitychange',schedule);motion.addEventListener('change',syncPlayback);mobile.addEventListener('change',syncPlayback);syncPlayback();
 new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;schedule();},{threshold:.25}).observe(banner);}
 // Shared expanded search, using the live homepage catalog.
 import("./search-panel.js").then(({mountSearch})=>mountSearch(async()=>({products,nomenclator:window.__nomenclator}))).catch(()=>{});
 // Keyboard and touch controls supplement the visible slider buttons.
 const hero=$('.hero');hero.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();$(e.key==='ArrowRight'?'#hero-next':'#hero-prev').click();}});
 let start=null,swipeUntil=0;
 hero.addEventListener('touchstart',e=>{start={x:e.touches[0].clientX,y:e.touches[0].clientY};},{passive:true});
 hero.addEventListener('touchend',e=>{if(!start)return;const dx=e.changedTouches[0].clientX-start.x,dy=e.changedTouches[0].clientY-start.y;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.5){swipeUntil=performance.now()+500;$(dx<0?'#hero-next':'#hero-prev').click();}start=null;},{passive:true});
 hero.addEventListener('touchcancel',()=>{start=null;},{passive:true});
 // A swipe changes the slide, never follows the banner's native link.
 hero.addEventListener('click',e=>{if(performance.now()<swipeUntil&&e.target.closest('#hero-hit')){e.preventDefault();e.stopPropagation();}},true);
 // A horizontally scrollable offers row exposes every discounted product.
 const rail=$('#offer-grid'),prev=$('#offers-prev'),next=$('#offers-next');function update(){const overflow=rail.scrollWidth>rail.clientWidth+2;$('#offer-navigation').hidden=!overflow;prev.disabled=rail.scrollLeft<2;next.disabled=rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-2;}
 function move(direction){rail.scrollBy({left:direction*rail.clientWidth,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});}prev.onclick=()=>move(-1);next.onclick=()=>move(1);rail.addEventListener('scroll',update,{passive:true});new ResizeObserver(update).observe(rail);update();
 const countdown=document.createElement('p');countdown.id='offer-countdown';countdown.className='offer-countdown';$('#home-offers .section-heading').after(countdown);let refreshing=false,retryAfter=0;
 function deadlines(){return products.filter(p=>p.basePrice>p.price&&p.stock>0).slice(0,24).filter(p=>p.promotionEndsAt).map(p=>Date.parse(p.promotionEndsAt)).filter(Number.isFinite);}
 async function tick(){if(document.hidden)return;const ends=deadlines();countdown.hidden=!ends.length;if(!ends.length||refreshing||Date.now()<retryAfter)return;const left=Math.ceil((Math.min(...ends)-Date.now())/1000);if(left<=0){refreshing=true;countdown.textContent='Actualizăm ofertele…';try{await refreshCatalog();update();}catch{retryAfter=Date.now()+30000;countdown.textContent='Oferta a expirat. Reîncarcă pagina pentru prețurile actualizate.';}finally{refreshing=false;}return;}const days=Math.floor(left/86400),hours=Math.floor(left%86400/3600),minutes=Math.floor(left%3600/60),seconds=left%60;countdown.textContent='Următoarea ofertă expiră în: '+(days?days+' zile · ':'')+String(hours).padStart(2,'0')+':'+String(minutes).padStart(2,'0')+':'+String(seconds).padStart(2,'0');}tick();setInterval(tick,1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick();});
 // Desktop flyouts leave the visible catalog in place, as in the reference.
 const sidebar=$('#sidebar'),flyout=document.createElement('div');flyout.className='category-flyout';flyout.hidden=true;sidebar.append(flyout);let timer;
 function hideFlyout(){flyout.hidden=true;sidebar.querySelectorAll('[data-open-group]').forEach(b=>b.classList.remove('flyout-active'));}
 sidebar.querySelectorAll('[data-open-group]').forEach(b=>b.addEventListener('pointerenter',e=>{if(e.pointerType!=='mouse'||!matchMedia('(min-width:801px)').matches)return;clearTimeout(timer);hideFlyout();const source=document.getElementById('catalog-panel-'+b.dataset.openGroup);flyout.innerHTML=source.innerHTML;flyout.hidden=false;b.classList.add('flyout-active');}));sidebar.addEventListener('pointerleave',()=>{timer=setTimeout(hideFlyout,180);});sidebar.addEventListener('pointerenter',()=>clearTimeout(timer));sidebar.addEventListener('click',e=>{if(e.target.closest('[data-open-group]'))hideFlyout();});sidebar.addEventListener('keydown',e=>{if(e.key==='Escape')hideFlyout();});window.addEventListener('resize',hideFlyout);
 // Collapsible footer columns on small screens only (skip brand column).
 document.querySelectorAll('.footer-columns>div').forEach((column,i)=>{
  if(column.classList.contains('footer-brand-col')||column.querySelector('.footer-links'))return;
  const heading=column.querySelector('h2');if(!heading)return;
  const content=document.createElement('div');content.className='footer-links';content.id='footer-links-'+i;
  while(heading.nextSibling)content.append(heading.nextSibling);column.append(content);
  const title=heading.textContent.trim(),button=document.createElement('button');button.type='button';button.textContent=title;button.setAttribute('aria-controls',content.id);button.setAttribute('aria-expanded','true');heading.replaceChildren(button);
  button.onclick=()=>{const open=button.getAttribute('aria-expanded')==='true';button.setAttribute('aria-expanded',String(!open));content.hidden=open;};
  const mq=matchMedia('(max-width:540px)');
  function adapt(){const mobile=mq.matches;button.disabled=!mobile;if(!mobile){content.hidden=false;button.setAttribute('aria-expanded','true');}else{content.hidden=button.getAttribute('aria-expanded')!=='true';}}
  mq.addEventListener('change',adapt);adapt();
 });
 // Shared contact-widget owns the back-to-top control on every storefront page.
 // A neutral cart thumbnail is shown even before product photos are uploaded.
 const cart=$('#cart-dialog');new MutationObserver(()=>{cart.querySelectorAll('.cart-row').forEach(row=>{if(row.querySelector('.cart-image,.cart-placeholder'))return;const id=Number(row.querySelector('[data-remove]')?.dataset.remove),p=products.find(p=>p.id===id);if(!p)return;const el=document.createElement('span');el.className='cart-placeholder';el.innerHTML=art(p.type);row.prepend(el);});}).observe($('#cart-items'),{childList:true,subtree:true});
 document.querySelectorAll('dialog').forEach(d=>{new MutationObserver(()=>document.body.classList.toggle('dialog-visible',!!document.querySelector('dialog[open]'))).observe(d,{attributes:true,attributeFilter:['open']});});
};
