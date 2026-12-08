/* PC variants keep a distinct identity and always obtain server-side quotes. */
window.PCCart=(()=>{
 const key='dms-cart-pcs';
 const read=()=>{try{const data=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(data)?data.filter(x=>Number.isSafeInteger(x.id)&&Number.isSafeInteger(x.quantity)&&x.quantity>0&&x.quantity<=100&&x.choices&&typeof x.choices==='object').slice(0,100):[];}catch{return[];}};
 const identity=(id,choices)=>JSON.stringify([id,Object.entries(choices).sort()]);
 function write(items){localStorage.setItem(key,JSON.stringify(items));window.dispatchEvent(new Event('storage'));window.DMSHeaderSync?.();}
 function add(id,choices,quantity=1){if(!Number.isSafeInteger(quantity)||quantity<1||quantity>100)throw Error('Cantitate PC invalidă.');const items=read(),same=items.find(x=>identity(x.id,x.choices)===identity(id,choices));if(same){same.quantity+=quantity;if(same.quantity>100)throw Error('Maximum 100 de PC-uri per variantă.');}else{if(items.length>=100)throw Error('Coșul are prea multe variante.');items.push({id,choices,quantity});}write(items);}
 function set(index,quantity){const items=read();if(!Number.isSafeInteger(quantity)||quantity<0||quantity>100)throw Error('Cantitate invalidă.');if(!quantity)items.splice(index,1);else if(items[index])items[index].quantity=quantity;write(items);}
 async function addBase(id){const offer=await quote(id,{}),existing=read().filter(x=>x.id===id&&Object.keys(x.choices).length===0).reduce((n,x)=>n+x.quantity,0);if(existing+1>offer.available)throw Error('Ai atins cantitatea disponibilă pentru această configurație.');add(id,{},1);return offer;}
 async function quote(id,choices={}){const r=await fetch('/api/pc/quote',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,choices})}),data=await r.json();if(!r.ok)throw Error(data.error);return data;}
 async function lines(){return Promise.all(read().map(async item=>{const offer=await quote(item.id,item.choices);return{...item,unitBani:offer.totalBani,pcRevision:offer.revision,name:offer.name,parts:offer.parts,kind:'pc'};}));}
 async function mount(p,root){
  if(!p.assembly)return;
  const S=window.Shop,products=(await S.get('/api/products')).products,choices={},money=n=>p.b2b&&p.usdRate?((n*10000/p.usdRate).toLocaleString('ro-MD',{minimumFractionDigits:2,maximumFractionDigits:2})+' USD'):S.money(n);
  const box=document.createElement('section');box.className='pc-personalize';box.innerHTML='<h2>Personalizează PC-ul</h2><p>Asamblat la comandă din componentele disponibile.</p>'+p.assembly.options.map(o=>'<label>'+S.esc(o.name)+'<select data-pc-choice="'+S.esc(o.id)+'"><option value="0">'+(o.mode==='replace'?'Configurația de bază':'Fără stocare suplimentară')+'</option>'+o.productIds.map(id=>{const c=products.find(x=>x.id===id),base=products.find(x=>x.id===o.baseProductId),difference=(S.price(c||{})-(o.mode==='replace'?S.price(base||{}):0))*o.quantity;return c?'<option value="'+id+'" '+(!c.stock||c.requestPrice?'disabled':'')+'>'+S.esc(c.name)+' · '+(difference>=0?'+':'')+money(difference)+'</option>':'';}).join('')+'</select></label>').join('')+'<p data-pc-status role="status"></p><details open><summary>Componentele configurației</summary><ul class="pc-components-list" data-pc-components></ul></details>';
  (root.querySelector('.pd-box')||root.querySelector('#product-buy')).before(box);let offer=null,seq=0;const button=root.querySelector('#product-buy button'),quantity=root.querySelector('#product-quantity');
  async function refresh(){const current=++seq;offer=null;button.disabled=true;try{const next=await quote(p.id,choices);if(current!==seq)return;offer=next;root.querySelector('.product-price').textContent=money(offer.totalBani/100);
   // Upgrades are charged at their quoted delta; only the base PC is discounted.
   const savingBani=Math.max(0,Math.round(p.price*100)-Math.round(S.price(p)*100)),referenceBani=offer.totalBani+savingBani;
   const old=root.querySelector('.product-summary del'),badge=root.querySelector('.product-summary .sale-label'),saving=root.querySelector('.price-saving');
   if(old)old.textContent=money(referenceBani/100);
   if(badge)badge.textContent='−'+new Intl.NumberFormat('ro-MD',{maximumFractionDigits:1}).format(savingBani/referenceBani*100)+'%';
   if(saving)saving.textContent='Economisești '+money(savingBani/100)+' · reducerea configurației de bază';
   const available=root.querySelector('.shop-stock');if(available)available.innerHTML=window.DMSStock?window.DMSStock.html(offer.available):S.esc(offer.available?'În stoc':'Stoc epuizat');quantity.disabled=false;quantity.max=offer.available;button.disabled=!offer.available;button.innerHTML=DMSIcons.svg('cart',20)+'<span>'+S.esc(window.DMSI18n?.t?.('Adaugă PC-ul în coș')||'Adaugă PC-ul în coș')+'</span>';box.querySelector('[data-pc-status]').textContent=offer.warnings.length?'Compatibilitate verificată pe datele disponibile. '+offer.warnings.join(' '):'Configurație disponibilă.';box.querySelector('[data-pc-components]').innerHTML=offer.parts.map(x=>'<li>'+x.quantity+' × '+S.esc(x.name)+'</li>').join('');}catch(e){if(current===seq)box.querySelector('[data-pc-status]').textContent=e.message;}}
  box.addEventListener('change',e=>{const key=e.target.dataset.pcChoice;if(!key)return;const id=Number(e.target.value);if(id)choices[key]=id;else delete choices[key];refresh();});
  root.querySelector('#product-buy').onsubmit=async e=>{e.preventDefault();try{await refresh();if(!offer)throw Error('Configurație indisponibilă.');const n=Number(quantity.value);if(n>offer.available)throw Error('Stoc insuficient.');add(p.id,{...choices},n);root.querySelector('#product-buy-status').textContent='PC adăugat în coș cu configurația aleasă.';}catch(err){root.querySelector('#product-buy-status').textContent=err.message;}};
  await refresh();
 }
 return{read,add,set,quote,lines,mount,count:()=>read().reduce((s,x)=>s+x.quantity,0),addBase};
})();
/* Atomic quantities; previous ID-array carts are read without loss. */
(()=>{
 'use strict';if(window.DMSBundleCart)return;
 const key='dms-cart-bundles';
 const choices=id=>{try{const all=JSON.parse(localStorage.getItem('dms-bundle-pc-choices')||'{}');return all[id]||{};}catch{return{};}};
 function saveChoices(id,value){const all=JSON.parse(localStorage.getItem('dms-bundle-pc-choices')||'{}');all[id]=value;localStorage.setItem('dms-bundle-pc-choices',JSON.stringify(all));window.dispatchEvent(new Event('storage'));}
 async function quote(id){const r=await fetch('/api/bundles/quote',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,pcChoices:choices(id)})}),data=await r.json();if(!r.ok)throw Error(data.error);return data;}
 function quantities(){try{const raw=JSON.parse(localStorage.getItem(key)||'{}');const value=Array.isArray(raw)?Object.fromEntries(raw.filter(id=>typeof id==='string').map(id=>[id,1])):raw;return Object.fromEntries(Object.entries(value||{}).filter(([id,n])=>id.length>0&&id.length<100&&Number.isSafeInteger(n)&&n>0&&n<=100).slice(0,20));}catch{return{};}}
 function write(value){localStorage.setItem(key,JSON.stringify(value));window.dispatchEvent(new Event('storage'));}
 function set(id,n){if(!Number.isSafeInteger(n)||n<0||n>100)throw Error('Alege între 1 și 100 de pachete.');const value=quantities();if(n)value[id]=n;else delete value[id];if(Object.keys(value).length>20)throw Error('Poți alege cel mult 20 de pachete distincte.');write(value);}
 function counts(){let products=0;try{products=Object.values(JSON.parse(localStorage.getItem('demotrade-demo-cart')||'{}')).filter(n=>Number.isSafeInteger(n)&&n>0).reduce((a,b)=>a+b,0);}catch{}const next=String(products+Object.values(quantities()).reduce((s,n)=>s+n,0)+window.PCCart.count());document.querySelectorAll('#cart-count,#shop-cart-count').forEach(el=>{if(el.textContent!==next)el.textContent=next;});}
 window.DMSBundleCart={read:()=>Object.keys(quantities()),quantities,set,choices,saveChoices,quote,remove:id=>{set(id,0);saveChoices(id,{});},counts};
 const feedback=new WeakMap();
 function confirmAdded(button){
  let state=feedback.get(button);
  if(!state){
   let label=button.querySelector('.rail-buy-label');
   if(!label){label=document.createElement('span');while(button.firstChild)label.append(button.firstChild);button.append(label);}
   state={label,text:label.textContent,aria:button.getAttribute('aria-label')};feedback.set(button,state);
   label.setAttribute('aria-live','polite');
  }
  clearTimeout(state.timer);
  button.classList.remove('is-added');void button.offsetWidth;button.classList.add('is-added');
  state.label.textContent='Adăugat';button.setAttribute('aria-label','Pachet adăugat în coș');
  state.timer=setTimeout(()=>{
   button.classList.remove('is-added');state.label.textContent=state.text;
   if(state.aria===null)button.removeAttribute('aria-label');else button.setAttribute('aria-label',state.aria);
  },1200);
 }
 // Shared interactive drawers. Server quotes remain authoritative for checkout.
 let preview,previewOpener,previewVersion=0,previewFavorites=false,previewProducts=[];
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const stored=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key)||JSON.stringify(fallback));}catch{return fallback;}};
 const money=n=>new Intl.NumberFormat(window.DMSI18n?.locale||'ro-MD',{maximumFractionDigits:2}).format(n)+' MDL';
 const productCart=()=>Object.fromEntries(Object.entries(stored('demotrade-demo-cart',{})||{}).filter(([id,n])=>/^\d+$/.test(id)&&Number.isSafeInteger(n)&&n>0));
 const publish=()=>{window.dispatchEvent(new Event('storage'));window.CustomerTools?.refresh();window.DMSHeaderSync?.();counts();};
 const saveProducts=cart=>{localStorage.setItem('demotrade-demo-cart',JSON.stringify(cart));publish();};
 const savedIds=bundle=>{const data=stored(bundle?'dms-favorite-bundles':'demotrade-favorites',[]);return Array.isArray(data)?data:[];};
 function saveFavorite(id,bundle,remove=false){const list=savedIds(bundle).filter(x=>x!==id);if(!remove)list.push(id);localStorage.setItem(bundle?'dms-favorite-bundles':'demotrade-favorites',JSON.stringify(list.slice(0,200)));publish();}
 function previewRow({id,kind,p,b,n=1,unit,error,index,favorites=false}){
  const bundle=kind==='bundle',href=bundle?'bundle.html?id='+encodeURIComponent(id):'product.html?id='+encodeURIComponent(id),name=b?.name||p?.name||(bundle?'Pachet indisponibil':'Produs indisponibil');
  const photos=bundle?(b?.items||[]).map(x=>previewProducts.find(p=>p.id===x.id)?.image).filter(Boolean).slice(0,2):[p?.image].filter(Boolean);
  const image=photos.length?photos.map(src=>'<img src="'+esc(src)+'" alt="" loading="lazy" width="72" height="72">').join(''):'<span>Fără imagine</span>';
  const available=!error&&(bundle?!!b&&b.available!==false:!!p&&p.stock>0&&!p.requestPrice),token=kind+':'+(kind==='pc'?index:id),attributes=' data-drawer-id="'+esc(id)+'" data-drawer-kind="'+kind+'"'+(kind==='pc'?' data-drawer-index="'+index+'"':'');
  const action=(type,label,content,disabled=false)=>'<button type="button" data-drawer-action="'+type+'"'+attributes+' data-drawer-key="'+esc(token+':'+type)+'" aria-label="'+esc(label+': '+name)+'"'+(disabled?' disabled':'')+'>'+content+'</button>';
  const display=value=>p?.b2b&&p.usdRate?(value*100/p.usdRate).toFixed(2)+' USD':p?.b2b&&kind!=='pc'?(p.usdCents/100*value/unit).toFixed(2)+' USD':money(value/100);
  const amount=p?.requestPrice?'Solicită preț':Number.isFinite(unit)?display(unit*n):'Preț indisponibil';
  const base=Number(p?.basePrice??p?.price)*100,sale=!bundle&&!p?.b2b&&base>unit,discount=sale?'<span class="drawer-was"><del>'+money(base*n/100)+'</del><span>−'+money((base-unit)*n/100)+'</span></span>':'';
  const description=bundle?(b?.items||[]).length+' produse incluse':kind==='pc'?'Configurație personalizată':String(p?.spec||p?.brand||'').split('·').slice(0,2).join(' · ');
  const buy=favorites?(p?.assembly?'<a class="drawer-personalize" href="'+href+'">Personalizează</a>':action('add','Adaugă în coș',DMSIcons.svg('cart',16)+'<span>Adaugă în coș</span>',!available)):'';
  const big=v=>esc(v).replace(/ (MDL|USD)$/,' <small>$1</small>');
  return '<article class="drawer-product"><a class="drawer-art" href="'+href+'" aria-label="'+esc('Vezi produsul: '+name)+'">'+image+'</a><div class="drawer-product-info"><a class="drawer-product-name" href="'+href+'">'+esc(name)+'</a>'+(error||!available?'<small class="drawer-stock is-unavailable">'+esc(error||'Indisponibil')+'</small>':'')+'<div class="drawer-product-actions">'+(favorites?buy:'<div class="drawer-quantity" role="group" aria-label="'+esc('Cantitate: '+name)+'">'+action('decrease','Scade cantitatea','−',n<=1)+'<span aria-live="polite">'+n+'</span>'+action('increase','Crește cantitatea','+',n>=100||(!bundle&&p&&!p.assembly&&n>=p.stock))+'</div>')+action('remove','Elimină',DMSIcons.svg('trash',16)+'<span>Șterge</span>')+'</div></div><div class="drawer-price">'+discount+'<strong>'+big(amount)+'</strong>'+(n>1&&Number.isFinite(unit)?'<small>'+display(unit)+' / buc.</small>':'')+'</div></article>';
 }
 async function changePreview(button){
  const {drawerId:id,drawerKind:kind,drawerAction:action,drawerIndex}=button.dataset,bundle=kind==='bundle',p=previewProducts.find(x=>x.id===Number(id)),index=Number(drawerIndex),cart=productCart();
  button.disabled=true;const status=preview.querySelector('.drawer-feedback');status.textContent='';
  try{
   if(action==='save'){saveFavorite(bundle?id:Number(id),bundle);status.textContent='Salvat la favorite.';}
   else if(action==='remove'&&previewFavorites){saveFavorite(bundle?id:Number(id),bundle,true);}
   else if(action==='remove'){if(bundle)window.DMSBundleCart.remove(id);else if(kind==='pc')window.PCCart.set(index,0);else{delete cart[id];saveProducts(cart);}}
   else if(action==='add'){
    if(bundle){const q=await quote(id);if(q.available===false)throw Error('Pachet indisponibil.');set(id,(quantities()[id]||0)+1);}
    else{if(!p||p.requestPrice||p.assembly)throw Error('Deschide produsul pentru configurare sau preț.');if((cart[id]||0)+1>Math.min(p.stock,100))throw Error('Stoc insuficient pentru cantitatea cerută.');cart[id]=(cart[id]||0)+1;saveProducts(cart);}
    status.textContent='Adăugat în coș.';
   }else if(action==='increase'||action==='decrease'){
    const delta=action==='increase'?1:-1;
    if(bundle)set(id,(quantities()[id]||1)+delta);
    else if(kind==='pc'){const pc=window.PCCart.read()[index];if(!pc)throw Error('Configurația nu mai este în coș.');const q=await window.PCCart.quote(pc.id,pc.choices);if(pc.quantity+delta>q.available)throw Error('Stoc insuficient.');window.PCCart.set(index,pc.quantity+delta);}
    else{const n=(cart[id]||1)+delta;if(!p||n<1||n>Math.min(p.stock,100))throw Error('Cantitatea depășește stocul disponibil.');cart[id]=n;saveProducts(cart);}
   }
   await openPreview(previewOpener,previewFavorites);
  }catch(e){status.textContent=e.message||'Modificarea nu poate fi salvată.';}
  finally{if(button.isConnected)button.disabled=false;}
 }
 async function openPreview(button,favorites){
  if(!preview){
   preview=document.createElement('dialog');preview.id='dms-header-drawer';preview.setAttribute('aria-labelledby','header-drawer-title');
   preview.innerHTML='<button class="close" type="button" aria-label="Închide panoul">'+DMSIcons.svg('x')+'</button><div class="drawer-head"><h2 id="header-drawer-title"></h2><span class="drawer-count" hidden></span></div><div class="header-drawer-content"></div><p class="drawer-feedback" role="status" aria-live="polite"></p><a class="drawer-page-link"></a><button class="drawer-continue" type="button">Continuă cumpărăturile</button>';
   document.body.append(preview);
   preview.querySelector('.close').onclick=preview.querySelector('.drawer-continue').onclick=()=>preview.close();
   preview.addEventListener('close',()=>{previewVersion++;previewOpener?.focus();});
   preview.addEventListener('click',e=>{if(e.target!==preview)return;const r=preview.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)preview.close();});
   preview.addEventListener('click',e=>{const button=e.target.closest('[data-drawer-action]');if(button&&!button.disabled)changePreview(button);});
  }
  previewOpener=button;previewFavorites=favorites;const version=++previewVersion,content=preview.querySelector('.header-drawer-content'),link=preview.querySelector('.drawer-page-link'),focusKey=document.activeElement?.dataset?.drawerKey;
  preview.dataset.drawerView=favorites?'favorites':'cart';
  preview.querySelector('h2').textContent=favorites?'Favoritele tale':'Coșul tău';link.href=favorites?'favorite.html':'cart.html';link.innerHTML='<span></span><i aria-hidden="true">'+DMSIcons.svg('external',16)+'</i>';link.firstChild.textContent=favorites?'Deschide favoritele':'Vezi coșul complet';if(!preview.open){content.textContent='Se încarcă…';preview.querySelector('.drawer-feedback').textContent='';}content.setAttribute('aria-busy','true');if(!preview.open)preview.dataset.drawerState='loading';window.DMSI18n?.prepareOverlay?.(preview);if(!preview.open)preview.showModal();
  try{
   const [pr,br]=await Promise.all([fetch('/api/products'),fetch('/api/bundles')]);if(!pr.ok||!br.ok)throw Error('Lista nu poate fi încărcată.');const products=(await pr.json()).products,bundles=(await br.json()).bundles,rows=[],items=[],refs=[],errors=[];previewProducts=products;
   if(favorites){
    const ids=stored('demotrade-favorites',[]),saved=stored('dms-favorite-bundles',[]);
    if(Array.isArray(ids))for(const id of ids){const p=products.find(x=>x.id===id);rows.push(previewRow({id,kind:'product',p,unit:Math.round((p?.sale??p?.price)*100),favorites:true}));}
    if(Array.isArray(saved))for(const id of saved){const b=bundles.find(x=>String(x.id)===id);rows.push(previewRow({id,kind:'bundle',b,unit:b?.totalBani,favorites:true}));}
   }else{
    const cart=productCart();var saved=0,units=0;
    for(const [id,n] of Object.entries(cart)){const p=products.find(x=>x.id===Number(id));let unit=Math.round((p?.sale??p?.price)*100),error='';try{if(!p||p.requestPrice)throw Error('Produs indisponibil sau preț la cerere.');if(p.assembly)unit=(await window.PCCart.quote(p.id,{})).totalBani;items.push({id:p.id,quantity:n,unitBani:unit});units+=n;if(!p.assembly&&!p.b2b){const base=Number(p.basePrice??p.price)*100;if(base>unit)saved+=(base-unit)*n;}}catch(e){error=e.message;errors.push(error);}rows.push(previewRow({id,kind:'product',p,n,unit,error}));}
    for(const [id,n] of Object.entries(quantities())){let b=bundles.find(x=>String(x.id)===id),error='';try{b=await quote(id);refs.push({id,quantity:n,revision:b.revision,totalBani:b.totalBani,pcChoices:choices(id)});units+=n;}catch(e){error=e.message;errors.push(error);}rows.push(previewRow({id,kind:'bundle',b,n,unit:b?.totalBani,error}));}
    const pcs=window.PCCart.read();for(let index=0;index<pcs.length;index++){const pc=pcs[index],p=products.find(x=>x.id===pc.id);let unit,error='';try{const q=await window.PCCart.quote(pc.id,pc.choices);unit=q.totalBani;items.push({...pc,unitBani:unit});units+=pc.quantity;}catch(e){error=e.message;errors.push(error);}rows.push(previewRow({id:pc.id,kind:'pc',p,n:pc.quantity,unit,error,index}));}
   }
   let summary='';if(!favorites&&rows.length){if(!errors.length)try{const r=await fetch('/api/cart/quote',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items,bundles:refs})}),q=await r.json();if(!r.ok)throw Error(q.error||'Totalul nu poate fi verificat.');summary='<div class="drawer-summary"><div class="drawer-lines"><p><span>Produse</span><b>'+money((q.totalBani+saved)/100)+'</b></p>'+(saved>0?'<p class="is-discount"><span>Reduceri</span><b>−'+money(saved/100)+'</b></p>':'')+'<p><span>Ridicare din showroom</span><b class="is-free">Gratuit</b></p></div><div class="drawer-total"><span>Total verificat</span><strong>'+money(q.totalBani/100).replace(/ MDL$/,' <small>MDL</small>')+'</strong></div><a class="drawer-checkout" href="checkout.html"><span>Continuă spre comandă</span><i aria-hidden="true">'+DMSIcons.svg('external',16)+'</i></a></div>';}catch(e){errors.push(e.message);}if(errors.length)summary='<p class="drawer-error" role="alert">'+errors.map(esc).join('<br>')+'</p>';}
   if(version!==previewVersion)return;const count=preview.querySelector('.drawer-count');count.hidden=!rows.length;count.textContent=rows.length===1?'1 produs':rows.length+' produse';preview.dataset.drawerState=rows.length?'items':'empty';content.innerHTML=rows.length?'<div class="drawer-list">'+rows.join('')+'</div>'+summary:'<div class="drawer-empty"><span class="drawer-empty-art">'+DMSIcons.svg(favorites?'heart':'bag',30)+'</span><strong>'+(favorites?'Nu ai încă favorite':'Coșul e gol')+'</strong><p>'+(favorites?'Apasă inima de pe un produs și îl găsești aici.':'Adaugă produse din catalog și le vezi aici, cu totalul verificat.')+'</p><a class="drawer-checkout" href="catalog.html"><span>Mergi la catalog</span><i aria-hidden="true">'+DMSIcons.svg('external',16)+'</i></a><a class="drawer-empty-link" href="'+(favorites?'cart.html':'favorite.html')+'">'+(favorites?'Vezi coșul':'Vezi favoritele')+'</a></div>';
  }catch{if(version===previewVersion){preview.dataset.drawerState='error';preview.querySelector('.drawer-count').hidden=true;}if(version===previewVersion)content.textContent='Previzualizarea nu poate fi încărcată acum. Poți deschide pagina completă folosind butonul de mai jos.';}
  finally{if(version===previewVersion){content.setAttribute('aria-busy','false');window.DMSI18n?.prepareOverlay?.(preview);if(focusKey){const next=[...content.querySelectorAll('[data-drawer-key]')].find(e=>e.dataset.drawerKey===focusKey);(next&&!next.disabled?next:preview.querySelector('.close')).focus({preventScroll:true});}}}
 }
 document.addEventListener('click',event=>{
  const headerButton=event.target.closest('#open-cart,.header [data-open-favorites]');
  if(headerButton){event.preventDefault();event.stopImmediatePropagation();openPreview(headerButton,headerButton.hasAttribute('data-open-favorites'));return;}
  const add=event.target.closest('[data-bundle-checkout]');if(!add||add.disabled)return;event.preventDefault();event.stopImmediatePropagation();
  try{set(String(add.dataset.bundleCheckout),(quantities()[add.dataset.bundleCheckout]||0)+1);document.getElementById('bundle-cart-status')?.remove();confirmAdded(add);
   const card=add.closest('.rail-card,article,.bundle-card,.quick-product-info,dialog'),name=(card?.querySelector('h1,h2,h3,.qv-title')?.textContent||'').trim(),image=card?.querySelector('img')?.getAttribute('src');
   window.CustomerTools?.toast?.({kind:'cart',title:'Pachet adăugat în coș',product:name?{name,image}:null,action:{label:'Vezi coșul',href:'cart.html'}});}
  catch(e){const status=document.getElementById('shop-feedback');if(status)status.textContent=e.message;if(window.CustomerTools?.toast)window.CustomerTools.toast({kind:'error',title:e.message||'Pachetul nu a putut fi adăugat în coș.'});else if(!status)alert(e.message);}
 },true);
 window.addEventListener('storage',counts);document.addEventListener('DOMContentLoaded',()=>{counts();for(const el of document.querySelectorAll('#cart-count,#shop-cart-count'))new MutationObserver(counts).observe(el,{childList:true,characterData:true,subtree:true});});counts();
})();
