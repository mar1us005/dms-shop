'use strict';
// „Cumpără într-un clic”: fereastră cu produsul ales, nume și telefon. Trimite o solicitare de apel cu produsul atașat;
// serverul verifică produsul, prețul și stocul, iar adminul face comanda din solicitare.
(()=>{
 const t=(s,p)=>window.DMSI18n?.t?.(s,p)||String(s).replace(/\{(\w+)\}/g,(_,k)=>p?.[k]??'');
 const KEY='dms-one-click-contact';
 const remember=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{}')||{};}catch{return{};}};
 const store=v=>{try{localStorage.setItem(KEY,JSON.stringify(v));}catch{}};
 let dialog,opener,target;
 function build(){
  dialog=document.createElement('dialog');dialog.className='dms-one-click';dialog.setAttribute('aria-labelledby','dms-one-click-title');
  dialog.innerHTML=`<form method="dialog" class="dms-oc-close-form"><button class="dms-oc-close" value="close" aria-label="${t('Închide')}">${window.DMSIcons.svg('x',20)}</button></form>
<h2 id="dms-one-click-title">${t('Cumpără într-un clic')}</h2>
<div class="dms-oc-product"><img alt="" width="64" height="64"><div><strong></strong><span></span></div></div>
<form class="dms-oc-form" novalidate>
 <label><span>${t('Nume')}</span><input name="name" autocomplete="name" maxlength="80" required></label>
 <label><span>${t('Telefon')}</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="30" required></label>
 <p class="dms-oc-status" role="status" aria-live="polite"></p>
 <button class="dms-oc-send" type="submit">${t('Trimite comanda')}</button>
 <p class="dms-oc-note">${t('Te sunăm ca să confirmăm stocul și ridicarea din showroom. Nu plătești nimic acum.')}</p>
</form>
<div class="dms-oc-done" hidden><span class="dms-oc-check" aria-hidden="true">${window.DMSIcons.svg('check',28)}</span><strong>${t('Comanda a fost trimisă')}</strong><p></p><button type="button" class="dms-oc-send" data-oc-close>${t('Închide')}</button></div>`;
  document.body.append(dialog);
  const form=dialog.querySelector('.dms-oc-form'),status=dialog.querySelector('.dms-oc-status'),send=form.querySelector('.dms-oc-send');
  dialog.addEventListener('click',e=>{if(e.target===dialog||e.target.closest('[data-oc-close]'))dialog.close();});
  dialog.addEventListener('close',()=>opener?.focus?.());
  form.addEventListener('submit',async e=>{
   e.preventDefault();status.textContent='';status.classList.remove('is-error');
   const name=form.name.value.trim(),phone=form.phone.value.trim();
   const fail=(msg,field)=>{status.textContent=msg;status.classList.add('is-error');field?.focus();field?.setAttribute('aria-invalid','true');};
   form.querySelectorAll('[aria-invalid]').forEach(i=>i.removeAttribute('aria-invalid'));
   if(name.length<2)return fail(t('Scrie numele.'),form.name);
   if(phone.replace(/\D/g,'').length<8)return fail(t('Scrie un număr de telefon valid.'),form.phone);
   send.disabled=true;send.textContent=t('Se trimite…');
   try{
    const response=await fetch('/api/contact/call',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,phone,...target})});
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw Error(data.error||t('Nu am putut trimite.'));
    store({name,phone});
    form.hidden=true;const done=dialog.querySelector('.dms-oc-done');done.hidden=false;
    done.querySelector('p').textContent=t('Te sunăm în curând la {phone}.',{phone});done.querySelector('button').focus();
   }catch(err){fail(err.message||t('Nu am putut trimite.'));}
   finally{send.disabled=false;send.textContent=t('Trimite comanda');}
  });
 }
 function open(button){
  if(!dialog)build();
  opener=button;if(button.dataset.oneClickConfig){let configuration={};try{configuration=JSON.parse(button.dataset.oneClickConfig);}catch{}target={configuration};}else target=button.dataset.oneClickBundle?{bundleId:button.dataset.oneClickBundle}:{productId:Number(button.dataset.oneClick)};
  const card=button.closest('.rail-card,.home-bundle,.bundle-card,article,#product-detail'),img=card?.querySelector('.rail-visual img,.bundle-visual img,.detail-art img,.qv-bundle-visual img,img'),title=card?.querySelector('.rail-open h2,.rail-open h3,h2,h3');
  const price=card?.querySelector('.rail-price strong,.qv-price strong')?.textContent.replace(/\s+/g,' ').trim()||'';
  const box=dialog.querySelector('.dms-oc-product'),pic=box.querySelector('img');
  if(target.configuration){if(button.dataset.oneClickImage){pic.src=button.dataset.oneClickImage;pic.hidden=false;}else pic.hidden=true;box.querySelector('strong').textContent=button.dataset.oneClickTitle||t('Configurație PC');box.querySelector('span').textContent=button.dataset.oneClickPrice||'';}else{
  if(img?.src){pic.src=img.currentSrc||img.src;pic.hidden=false;}else pic.hidden=true;
  box.querySelector('strong').textContent=title?.textContent.trim()||'';
  box.querySelector('span').textContent=price?price+(target.bundleId?' · '+t('pachet'):' · 1 '+t('buc.')):'';}
  const form=dialog.querySelector('.dms-oc-form'),saved=remember();
  form.hidden=false;dialog.querySelector('.dms-oc-done').hidden=true;form.querySelector('.dms-oc-status').textContent='';
  if(!form.name.value)form.name.value=saved.name||'';if(!form.phone.value)form.phone.value=saved.phone||'';
  dialog.showModal();
  (form.name.value?form.phone:form.name).focus();
 }
 document.addEventListener('click',e=>{
  const button=e.target.closest('[data-one-click],[data-one-click-bundle],[data-one-click-config]');
  if(!button||button.disabled)return;
  e.preventDefault();open(button);
 });
})();
