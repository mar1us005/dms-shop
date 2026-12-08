(async()=>{
 'use strict';
 const api=async(path,data)=>{const r=await fetch('/api/customer/'+path,{method:data?'POST':'GET',headers:data?{'Content-Type':'application/json'}:{},...(data?{body:JSON.stringify(data)}:{})});const value=await r.json();if(!r.ok)throw Error(value.error);return value;};
 const sessionReady=api('session');
 window.DMSCustomerSessionReady=sessionReady;
 let authScript;
 function loadAuth(){if(window.DMSAccount)return Promise.resolve();if(!authScript)authScript=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='account.js?v=20261023-drafts1';s.onload=()=>window.DMSAccount?resolve():reject(Error('Autentificarea nu poate fi încărcată.'));s.onerror=()=>{authScript=null;reject(Error('Autentificarea nu poate fi încărcată.'));};document.head.append(s);});return authScript;}
 document.addEventListener('click',async e=>{
  const link=e.target.closest('a[href]');if(!link||e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||link.target==='_blank')return;
  const url=new URL(link.href,location.href);if(url.origin!==location.origin||url.pathname.replace(/^\/(ro|ru)\//,'/')!=='/account.html'||url.search||url.hash)return;
  if(window.DMSCustomer&&!window.DMSCustomer.mustChange)return;
  e.preventDefault();
  try{const session=await sessionReady.catch(()=>null);if(session?.customer&&!session.customer.mustChange){location.assign(link.href);return;}await loadAuth();await window.DMSAccount.open(link);}catch{location.assign(link.href);}
 });
 try{
 const session=await sessionReady,c=session.customer;window.DMSCustomer=c;
 const accountLink=document.querySelector('.header-account');
 if(accountLink&&(!c||c.mustChange)){accountLink.setAttribute('aria-haspopup','dialog');accountLink.setAttribute('aria-controls','dms-auth-dialog');accountLink.setAttribute('aria-expanded','false');}
 if(accountLink&&c&&!c.mustChange){
  const name=c.profile?.name||c.email?.split('@')[0]||'Client';
  const initials=name.trim().split(/\s+/).slice(0,2).map(s=>Array.from(s)[0]).join('').toLocaleUpperCase('ro').slice(0,2);
  const avatar=document.createElement('span');avatar.className='header-customer-avatar';avatar.textContent=initials;avatar.setAttribute('aria-hidden','true');
  accountLink.querySelector('svg')?.replaceWith(avatar);
  accountLink.classList.add('is-authenticated');accountLink.setAttribute('aria-label','Contul tău: '+name);accountLink.title='Autentificat: '+name;
  const label=accountLink.querySelector('.header-action-label');if(label)label.textContent='Contul meu';
 }
 if(!c||c.mustChange)return;
 // Account favorites are authoritative; guest favorites are never silently imported.
 localStorage.setItem('demotrade-favorites',JSON.stringify(c.favorites||[]));window.dispatchEvent(new Event('storage'));
 let favoriteTimer;document.addEventListener('click',e=>{if(!e.target.closest('[data-favorite],[data-save]'))return;clearTimeout(favoriteTimer);favoriteTimer=setTimeout(()=>{try{api('favorites',{ids:JSON.parse(localStorage.getItem('demotrade-favorites')||'[]')}).catch(()=>{});}catch{}},100);});
 if(!c.b2b)return;
 const bar=document.createElement('div');bar.className='b2b-mode-bar';bar.textContent='Cont partener · B2B · USD cu TVA inclus · 1 USD = '+(session.b2b.rate/10000)+' MDL · Plata în MDL';document.querySelector('.header-wrap')?.after(bar);
 const response=await fetch('/api/products');if(!response.ok)return;const products=new Map((await response.json()).products.map(p=>[p.id,p]));
 const price=p=>p.requestPrice?'Solicită preț':(p.usdCents/100).toLocaleString('ro-MD',{minimumFractionDigits:2,maximumFractionDigits:2})+' USD';
 const set=(el,text)=>{text=window.DMSI18n?.t(text)||text;if(el&&el.textContent!==text)el.textContent=text;};
 function update(){
  for(const b of document.querySelectorAll('[data-buy],[data-add]')){
   const p=products.get(Number(b.dataset.buy||b.dataset.add));if(!p)continue;
   const card=b.closest('.shop-card,.rail-card,.product-card,.product-detail');if(card){const out=card.querySelector('.shop-card-price strong,.rail-price strong,.price,.detail-price');set(out,price(p));for(const small of card.querySelectorAll('.rail-price small'))set(small,'');}
   if(p.requestPrice){if(!b.classList.contains('b2b-request')){b.classList.add('b2b-request');b.textContent='Solicită preț';b.disabled=false;b.setAttribute('aria-label','Solicită preț: '+p.name);}}
  }
  const product=products.get(Number(new URLSearchParams(location.search).get('id')));if(document.getElementById('product-buy')&&product){if(!product.assembly||product.requestPrice)set(document.querySelector('.product-price'),price(product));if(product.requestPrice){const b=document.querySelector('#product-buy button');set(b,'Solicită preț');b.disabled=false;b.dataset.requestPrice=product.id;}}
 }
 document.addEventListener('click',async e=>{const button=e.target.closest('[data-buy],[data-add],[data-request-price]');if(!button)return;const p=products.get(Number(button.dataset.buy||button.dataset.add||button.dataset.requestPrice));if(!p?.requestPrice)return;e.preventDefault();e.stopImmediatePropagation();button.disabled=true;try{await api('request-price',{productId:p.id});button.textContent='Solicitare trimisă';button.title='Magazinul va reveni cu oferta.';}catch(err){button.textContent='Reîncearcă';button.title=err.message;}finally{button.disabled=false;}},true);
 let pending=false;new MutationObserver(()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;update();});}).observe(document.body,{childList:true,subtree:true});update();
 }catch{ /* Guest store remains available if the account service cannot be reached. */ }
})();
