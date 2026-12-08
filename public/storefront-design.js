/* Presentation only: original forms, IDs, handlers and server authority are retained. */
(()=>{
 'use strict';
 if(!document.body.classList.contains('site-interior'))return;
 const loadMap=document.querySelector('[data-load-map]');
 if(loadMap)loadMap.addEventListener('click',()=>{const frame=document.querySelector('[data-design-map]'),store=window.DMSStore;if(!frame||!store?.showroom)return;frame.src='https://maps.google.com/maps?q='+encodeURIComponent(store.showroom)+'&hl='+(window.DMSI18n?.lang||'ro')+'&z=16&output=embed';frame.loading='eager';frame.hidden=false;loadMap.closest('.contact-map-placeholder').hidden=true;});
 const create=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
 const mascot=file=>{const e=create('img');e.src='assets/mascot/'+file;e.alt='';e.width=180;e.height=180;return e;};
 const account=document.getElementById('account-content');
 function switcher(panels,nav){const buttons=panels.map(([label,p],i)=>{const b=create('button','',label);b.type='button';p.id='account-design-panel-'+i;b.setAttribute('aria-controls',p.id);b.setAttribute('aria-pressed',String(!i));p.hidden=!!i;b.addEventListener('click',()=>{panels.forEach(([,panel],j)=>{panel.hidden=j!==i;buttons[j].setAttribute('aria-pressed',String(i===j));});});return b;});nav.append(...buttons);}
 function accountLayout(){
  if(!account||account.querySelector('.account-auth,.account-design-layout,.account-dashboard'))return;
  if(account.querySelector('[data-action=login]')){
   const panels=[['Autentificare','login'],['Creează cont','register']].map(([name,action])=>[name,account.querySelector('[data-action='+action+']')?.closest('.account-panel')]);if(panels.some(([,p])=>!p))return;
   const recover=account.querySelector('[data-action=recover]')?.closest('details');
   const layout=create('div','account-auth'),intro=create('aside','account-auth-intro'),forms=create('div','account-auth-forms'),tabs=create('div','account-auth-tabs');
   intro.append(create('h2','','Totul, într-un singur cont.'),create('p','','Comenzile tale, produsele preferate și datele pentru o cumpărare mai simplă.'),mascot('dms-wave-reference-v2.webp'));
   switcher(panels,tabs);forms.append(tabs,...panels.map(([,p])=>p));if(recover)forms.append(recover);layout.append(intro,forms);account.replaceChildren(layout);return;
  }
  const summary=account.querySelector('.account-summary');if(!summary)return;
  const panels=[['Comenzile mele',account.querySelector('#account-orders')?.closest('.account-panel')],['Date personale',account.querySelector('[data-action=profile]')?.closest('.account-panel')],['Securitate',account.querySelector('[data-action=password]')?.closest('.account-panel')],['Zona dealerului',account.querySelector('#account-dealer')?.closest('.account-panel')]].filter(([,p])=>p);
  const layout=create('div','account-design-layout'),nav=create('nav','account-design-nav'),content=create('div','account-design-panels');nav.setAttribute('aria-label','Secțiunile contului');switcher(panels,nav);content.append(...panels.map(([,p])=>p));layout.append(nav,content);account.replaceChildren(summary,layout);
 }
 if(account){let queued=false;const observer=new MutationObserver(()=>{if(queued)return;queued=true;queueMicrotask(()=>{queued=false;observer.disconnect();accountLayout();observer.observe(account,{childList:true});});});accountLayout();observer.observe(account,{childList:true});}
  const product=document.getElementById('product-content');
 if(product){const placeTitle=()=>{const title=product.querySelector('.product-page-title'),summary=product.querySelector('.product-summary');if(title&&summary&&title.closest(".product-summary")===summary)return true;if(title&&summary){summary.prepend(title);const actions=create("div","product-secondary-actions");const buttons=[...summary.querySelectorAll(".product-favorite,.compare-button")];if(buttons.length){buttons[0].before(actions);actions.append(...buttons);}return true;}return false;};if(!placeTitle()){const observer=new MutationObserver(()=>{if(placeTitle())observer.disconnect();});observer.observe(product,{childList:true});}}
})();
