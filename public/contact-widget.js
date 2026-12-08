(()=>{
if(document.querySelector('.dms-contact'))return;
let topButton=document.getElementById('back-to-top');
if(!topButton){topButton=document.createElement('button');topButton.id='back-to-top';topButton.type='button';topButton.setAttribute('aria-label','Înapoi sus');topButton.innerHTML='<svg class="dms-i" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';topButton.hidden=true;document.body.append(topButton);}
const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches||document.body.classList.contains('cms-no-motion');
let arrowTimer;
function syncArrow(){clearTimeout(arrowTimer);if(scrollY>=650){if(topButton.hidden||topButton.classList.contains('is-out')){topButton.hidden=false;topButton.classList.remove('is-out');topButton.classList.add('is-in');}}else if(!topButton.hidden){topButton.classList.remove('is-in');if(reduced()){topButton.hidden=true;}else{topButton.classList.add('is-out');arrowTimer=setTimeout(()=>{topButton.hidden=true;topButton.classList.remove('is-out');},320);}}}
addEventListener('scroll',syncArrow,{passive:true});syncArrow();
topButton.onclick=()=>{scrollTo({top:0,behavior:reduced()?'instant':'smooth'});document.getElementById('search')?.focus({preventScroll:true});};
const root=document.createElement('div');
root.className='dms-contact';
root.innerHTML=`<div class="dms-contact-panel" hidden>
  <button type="button" class="dms-contact-x" aria-label="Închide" hidden><svg class="dms-i" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
  <div class="dms-contact-resize is-left" title="Dimensiune" hidden></div>
  <div class="dms-contact-resize is-right" title="Dimensiune" hidden></div>
  <div class="dms-contact-welcome"><div class="dms-contact-mascot-card"><img class="dms-contact-mascot" src="assets/mascot/dms-golden-chat-web-v2.webp" alt="" width="512" height="512" decoding="async"></div><div class="dms-contact-greeting"><strong>Salut! Cu ce te ajutăm?</strong><p>Răspundem luni–vineri, 09:00–18:00</p></div></div>
  <div class="dms-contact-view" data-view="home">
    <button type="button" class="dms-contact-row" data-go="chat"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" d="M12 5.2a6.4 6.4 0 0 0-5.6 9.5L5.4 18.8l4-1.1A6.4 6.4 0 1 0 12 5.2z"/></svg><span class="dms-contact-rowtext"><b>Chat online</b><small>Scrie-ne aici, pe site</small></span><span class="dms-contact-badge" hidden></span><svg class="dms-i" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>
    <button type="button" class="dms-contact-row" data-go="call"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" d="M8.2 4.2h2l.8 2.8-1.4.7a9.2 9.2 0 0 0 4.7 4.7l.7-1.4 2.8.8v2a1.4 1.4 0 0 1-1.4 1.4A11.2 11.2 0 0 1 6.8 5.6a1.4 1.4 0 0 1 1.4-1.4z"/></svg><span class="dms-contact-rowtext"><b>Solicită apel</b><small>Lasă numărul, te sunăm noi</small></span><svg class="dms-i" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>
    <div class="dms-contact-apps"></div>
  </div>
  <form class="dms-contact-view" data-view="call" hidden>
    <header class="dms-contact-chathead" title="Trage pentru a muta">
      <span class="dms-contact-grip" aria-hidden="true"><i></i><i></i></span>
      <button type="button" class="dms-contact-back" data-go="home" aria-label="Înapoi"><svg class="dms-i" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg></button>
      <strong>Solicită apel<small>Te sunăm noi, gratuit</small></strong>
    </header>
    <div class="dms-contact-callbody">
      <label>Nume<input name="name" required maxlength="80" autocomplete="name" placeholder="Numele tău"></label>
      <label>Telefon<input name="phone" required maxlength="30" autocomplete="tel" inputmode="tel" placeholder="069 123 456"></label>
      <label><span class="dms-field-name">Mesaj <em class="dms-opt">opțional</em></span><input name="note" maxlength="200" placeholder="Ex.: vreau un PC pentru gaming"></label>
      <p class="dms-contact-status" role="status"></p>
      <button type="submit" class="dms-contact-send"><svg class="dms-i" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" d="M8.2 4.2h2l.8 2.8-1.4.7a9.2 9.2 0 0 0 4.7 4.7l.7-1.4 2.8.8v2a1.4 1.4 0 0 1-1.4 1.4A11.2 11.2 0 0 1 6.8 5.6a1.4 1.4 0 0 1 1.4-1.4z"/></svg><span>Sună-mă înapoi</span></button>
      <p class="dms-contact-fine">Te sunăm în programul de lucru: luni–vineri, 09:00–18:00.</p>
    </div>
  </form>
  <div class="dms-contact-view is-chat" data-view="chat" hidden>
    <header class="dms-contact-chathead" title="Trage pentru a muta">
      <span class="dms-contact-grip" aria-hidden="true"><i></i><i></i></span>
      <button type="button" class="dms-contact-back" data-go="home" aria-label="Înapoi"><svg class="dms-i" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg></button>
      <strong>Chat online<small>Luni–vineri, 09:00–18:00</small></strong>
    </header>
    <div class="dms-contact-log" hidden></div>
    <label class="dms-contact-name" data-chat-name>Cum te numești?<input name="name" required maxlength="80" autocomplete="name" placeholder="Numele tău"></label>
    <p class="dms-contact-status" role="status"></p>
    <form class="dms-contact-compose">
      <textarea name="body" aria-label="Mesajul tău" required maxlength="1000" rows="1" placeholder="Scrie un mesaj"></textarea>
      <button type="submit" aria-label="Trimite"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg></button>
    </form>
  </div>
</div>
<button type="button" class="dms-contact-launch" aria-expanded="false" aria-label="Deschide chatul DMS">
  <svg class="dms-contact-icon-chat" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="M5.5 6.2h13a1.8 1.8 0 0 1 1.8 1.8v7.2a1.8 1.8 0 0 1-1.8 1.8H10.2L6.4 19.6V15.2H5.5a1.8 1.8 0 0 1-1.8-1.8V8a1.8 1.8 0 0 1 1.8-1.8z"/></svg>
  <svg class="dms-contact-icon-close" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="m6 6 12 12M18 6 6 18"/></svg>
  <span class="dms-contact-launch-label">Ajutor</span>
  <span class="dms-contact-badge" hidden></span>
</button>`;
const top=document.getElementById('back-to-top');
if(top)top.before(root);else document.body.append(root);
const panel=root.querySelector('.dms-contact-panel');
const launch=root.querySelector('.dms-contact-launch');
const apps=root.querySelector('.dms-contact-apps');
const chromeX=panel.querySelector('.dms-contact-x');
const chromeResizeLeft=panel.querySelector('.dms-contact-resize.is-left');
const chromeResizeRight=panel.querySelector('.dms-contact-resize.is-right');
let info=null,thread=null,view='home',contactReady=false;
const storeKey='dms-chat';
const seenKey='dms-chat-seen';
// Chatul trebuie să meargă și când browserul blochează stocarea locală.
const store={get(key){try{return localStorage.getItem(key);}catch{return null;}},set(key,value){try{localStorage.setItem(key,value);}catch{}},remove(key){try{localStorage.removeItem(key);}catch{}}};
function shopCount(list){return (list||[]).filter(m=>m.sender==='shop').length;}
function setBadge(on){
  root.querySelectorAll('.dms-contact-badge').forEach(badge=>{badge.hidden=!on;});
  document.querySelector('.dock-chat')?.classList.toggle('has-unread',on);
  launch.classList.toggle('has-new',!!on);
}
function markSeen(){
  if(!thread){setBadge(false);return;}
  store.set(seenKey,String(shopCount(thread.messages)));
  setBadge(false);
}
function refreshBadge(){
  if(!thread){setBadge(false);return;}
  if(!panel.hidden&&view==='chat'){markSeen();return;}
  setBadge(shopCount(thread.messages)>Number(store.get(seenKey)||0));
}
function isWindow(){return view==='chat'||view==='call';}
function setChrome(on){
  chromeX.hidden=!on;
  const compact=matchMedia('(max-width:900px)').matches;
  chromeResizeLeft.hidden=!on||compact;
  chromeResizeRight.hidden=!on||compact;
}
function leaveFree(){
  if(panel.classList.contains('is-free')){
    if(panel.style.left)panel.dataset.freeLeft=panel.style.left;
    if(panel.style.top)panel.dataset.freeTop=panel.style.top;
    if(panel.style.width)panel.dataset.freeWidth=panel.style.width;
    if(panel.style.height)panel.dataset.freeHeight=panel.style.height;
  }
  panel.classList.remove('is-free');
  panel.style.left='';
  panel.style.top='';
  panel.style.width='';
  panel.style.height='';
  setChrome(false);
}
function viewportWidth(){return Math.min(innerWidth,document.documentElement.clientWidth||innerWidth);}
function fitBox(left,top,width,height,bottomGap){
  const gap=bottomGap==null?8:bottomGap;
  const maxW=Math.max(1,viewportWidth()-16);
  const maxH=Math.max(1,innerHeight-gap-8);
  width=clamp(width,Math.min(floorW(),maxW),maxW);
  height=clamp(height,Math.min(floorH(),maxH),maxH);
  left=clamp(left,8,Math.max(8,viewportWidth()-width-8));
  top=clamp(top,8,Math.max(8,innerHeight-height-gap));
  panel.style.width=width+'px';
  panel.style.height=height+'px';
  panel.style.left=left+'px';
  panel.style.top=top+'px';
}
function place(){
  if(matchMedia('(max-width:900px)').matches){
    const viewport=window.visualViewport;
    const top=(viewport?.offsetTop||0)+8;
    panel.classList.add('is-free');
    panel.style.width=Math.min(viewportWidth()-16,360)+'px';
    panel.style.height=Math.max(1,Math.min(view==='call'?400:460,(viewport?.height||innerHeight)-96))+'px';
    panel.style.left=Math.max(8,viewportWidth()-Math.min(viewportWidth()-16,360)-8)+'px';
    panel.style.top=top+'px';
    setChrome(true);return;
  }
  const anchor=launch.getBoundingClientRect().top-12;
  panel.classList.add('is-free');
  const width=360;
  const height=view==='call'?400:460;
  fitBox(menuBox?menuBox.right-width:viewportWidth()-width-22,anchor-height,width,height,8);
  panel.dataset.placed='1';
  setChrome(true);
}
let menuBox=null;
function show(name){
  const prev=view;
  if(prev==='home'&&!panel.hidden)menuBox=panel.getBoundingClientRect();
  view=name;
  root.querySelectorAll('.dms-contact-view').forEach(v=>{v.hidden=v.dataset.view!==name;});
  const mascot=root.querySelector('.dms-contact-mascot');
  mascot.hidden=name!=='home';
  if(name==='home'){
    mascot.classList.remove('is-in');
    void mascot.offsetWidth;
    mascot.classList.add('is-in');
    if(!reduced()&&window.DMSSiteContent?.theme?.motion!==false){
      mascot.getAnimations().forEach(animation=>animation.cancel());
      mascot.animate([{opacity:0,transform:'translateY(14px) rotate(-6deg) scale(.92)'},{opacity:1,transform:'translateY(-18px) rotate(3deg) scale(1.025)',offset:.65},{opacity:1,transform:'translateY(0) rotate(0) scale(1)'}],{duration:520,iterations:1,easing:'cubic-bezier(.2,.7,.2,1)'});
    }
  }else mascot.classList.remove('is-in');
  const el=root.querySelector(`[data-view="${name}"]`);
  window.DMSI18n?.prepareOverlay?.(panel);
  el.classList.remove('is-in');
  void el.offsetWidth;
  el.classList.add('is-in');
  if(name==='chat'||name==='call'){
    place();
    if(name==='chat')markSeen();
  }else if(prev==='chat'||prev==='call'){
    leaveFree();
  }else{
    setChrome(false);
  }
}
function close(){
  if(panel.hidden)return;
  leaveFree();
  panel.hidden=true;
  root.classList.remove('is-open');
  launch.setAttribute('aria-expanded','false');
  view='home';
}
function hasContactChannel(settings){
  const phone=String(settings?.phone||'').replace(/\D/g,'');
  return phone.length>=8&&!/^3730+$/.test(phone);
}
function contactAppHref(key,settings){
  const fallback={telegram:'tg://',whatsapp:'whatsapp://',viber:'viber://chats'};
  if(!hasContactChannel(settings)||!settings?.[key])return fallback[key];
  const url=String(settings.links?.[key]||'');
  if(key==='telegram'){
    const phone=url.match(/^https:\/\/t\.me\/\+(\d+)$/)?.[1];
    return phone?'tg://resolve?phone='+phone:fallback[key];
  }
  if(key==='whatsapp'){
    const phone=url.match(/^https:\/\/wa\.me\/(\d+)$/)?.[1];
    return phone?'whatsapp://send?phone='+phone:fallback[key];
  }
  return /^viber:\/\/chat\?number=%2B\d+$/.test(url)?url:fallback[key];
}
function contactWebHref(key,settings){
  const app=contactAppHref(key,settings);
  if(key==='telegram')return 'https://web.telegram.org/';
  if(key==='whatsapp'){
    const phone=app.match(/^whatsapp:\/\/send\?phone=(\d+)$/)?.[1];
    return 'https://web.whatsapp.com/'+(phone?'send?phone='+phone:'');
  }
  return 'https://www.viber.com/en/download/';
}
let cancelAppLaunch=()=>{};
function openContactApp(app,web){
  cancelAppLaunch();
  let timer;
  const stop=()=>{
    clearTimeout(timer);
    document.removeEventListener('visibilitychange',onVisibility);
    window.removeEventListener('pagehide',stop);
    window.removeEventListener('blur',onBlur);
    window.removeEventListener('focus',onFocus);
    cancelAppLaunch=()=>{};
  };
  const fallback=()=>{stop();if(!document.hidden)window.location.assign(web);};
  const onVisibility=()=>{if(document.hidden)stop();};
  const onBlur=()=>{clearTimeout(timer);};
  const onFocus=()=>{clearTimeout(timer);timer=setTimeout(fallback,1400);};
  document.addEventListener('visibilitychange',onVisibility);
  window.addEventListener('pagehide',stop);
  window.addEventListener('blur',onBlur);
  window.addEventListener('focus',onFocus);
  cancelAppLaunch=stop;
  timer=setTimeout(fallback,2200);
  try{window.location.assign(app);}catch{fallback();}
}
function paintApps(){
  contactReady=hasContactChannel(info);
  root.classList.toggle('is-unavailable',!contactReady);
  root.querySelectorAll('[data-view="home"] [data-go]').forEach(button=>{
    button.disabled=false;
    button.hidden=false;
    button.title='';
  });
  const icon={
    telegram:'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="#229ed9" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" d="m20.8 4.6-16.2 6.4 5.6 2 1.9 5.6 2.8-3.8 4.4 3.4z"/><path fill="none" stroke="#229ed9" stroke-width="1.7" stroke-linecap="round" d="m10.2 13 9.2-7.2"/></svg>',
    whatsapp:'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="#25d366" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" d="M8.2 4.2h2l.8 2.8-1.4.7a9.2 9.2 0 0 0 4.7 4.7l.7-1.4 2.8.8v2a1.4 1.4 0 0 1-1.4 1.4A11.2 11.2 0 0 1 6.8 5.6a1.4 1.4 0 0 1 1.4-1.4z"/></svg>',
    viber:'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="#7360f2" stroke-width="1.7" stroke-linejoin="round" d="M12 4a6.8 6.8 0 0 0-5.9 10.1L5 18.6l4.4-1.2A6.8 6.8 0 1 0 12 4z"/><path fill="none" stroke="#7360f2" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" d="M10.2 9.5h.8l.3 1-.5.3a3 3 0 0 0 1.4 1.4l.3-.5.9.3v.8a.55.55 0 0 1-.55.55 3.7 3.7 0 0 1-3.2-3.2.55.55 0 0 1 .55-.55z"/></svg>'
  };
  const items=[['telegram','Telegram'],['whatsapp','WhatsApp'],['viber','Viber']];
  apps.innerHTML=items.map(([key,label])=>`<a class="dms-contact-row is-${key}" href="${contactWebHref(key,info)}" data-contact-app="${contactAppHref(key,info)}">${icon[key]}<span>${label}</span></a>`).join('');
}
async function load(){
  try{info=await (await fetch('/api/contact')).json();}catch{info=null;}
  paintApps();
}
const shopAvatar='<span class="dms-bubble-avatar" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="8.2" r="3.1" fill="#6d6570"/><path fill="#6d6570" d="M6.2 18.4c.4-3 2.8-4.8 5.8-4.8s5.4 1.8 5.8 4.8"/></svg></span>';
function esc(s){return String(s??'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));}
function clock(iso){
  const d=new Date(iso||'');
  if(Number.isNaN(d.getTime()))return '';
  return d.toLocaleTimeString('ro-RO',{hour:'2-digit',minute:'2-digit'});
}
function bubbleTime(iso){
  const label=clock(iso);
  return label?`<time datetime="${esc(iso)}">${label}</time>`:'';
}
function blancFields(kind,data){
  const company=kind==='juridica';
  const lock=!!data;
  const val=name=>esc(data?.[name]||'');
  const dis=lock?' disabled':'';
  const req=lock?'':' required';
  return `<label><span class="dms-field-name">Nume</span><input name="name"${req} maxlength="150" value="${val('name')}"${dis}></label>
    <label><span class="dms-field-name">Telefon</span><input name="phone"${req} maxlength="30" value="${val('phone')}"${dis}></label>
    <label><span class="dms-field-name">Email${company?'':' <em class="dms-opt">opțional</em>'}</span><input name="email" type="email" ${company?'required':''} maxlength="180" value="${val('email')}"${dis}></label>
    ${company?`<label><span class="dms-field-name">Firmă</span><input name="company"${req} maxlength="180" value="${val('company')}"${dis}></label>
    <label><span class="dms-field-name">IDNO</span><input name="idno"${req} maxlength="13" inputmode="numeric" value="${val('idno')}"${dis}></label>
    <label><span class="dms-field-name">Adresă</span><input name="billingAddress"${req} maxlength="300" value="${val('billingAddress')}"${dis}></label>
    <label><span class="dms-field-name">Bancă</span><input name="bank"${req} maxlength="120" value="${val('bank')}"${dis}></label>
    <label><span class="dms-field-name">IBAN</span><input name="iban"${req} maxlength="34" value="${val('iban')}"${dis}></label>
    <label><span class="dms-field-name">Cod bancă</span><input name="bankCode"${req} maxlength="20" value="${val('bankCode')}"${dis}></label>
    <label><span class="dms-field-name">Cod TVA</span><input name="vatCode"${req} maxlength="40" value="${val('vatCode')}"${dis}></label>`:''}${payChoice(data,lock,company)}`;
}
function payChoice(data,lock,company){
  if(company)return `<fieldset class="dms-pay"><legend>Plată</legend><p class="dms-pay-fixed">Efactura</p></fieldset>`;
  return `<fieldset class="dms-pay"><legend>Plată</legend><p class="dms-pay-fixed">O alegi la finalizarea comenzii</p></fieldset>`;
}
function money(n){return new Intl.NumberFormat('ro-MD',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(n)||0);}
function payOfferCard(data){
  const items=Array.isArray(data.items)?data.items:[];
  const list=items.map(item=>{
    const qty=Math.max(1,Number(item.quantity)||1);
    const unit=(Number(item.unitBani)||0)/100;
    const line=unit*qty;
    return `<li><strong>${esc(item.name)}</strong><span>${qty} buc × ${money(unit)} MDL</span><b>${money(line)} MDL</b></li>`;
  }).join('');
  const href=data.token?`/pay.html?t=${encodeURIComponent(data.token)}`:'#';
  return `<div class="dms-blanc dms-pay-sheet"><p class="dms-blanc-lead">Comanda ta e gata.</p><div class="dms-blanc-body"><p class="dms-pay-id">${esc(data.orderId||'')}</p><ul class="dms-pay-lines">${list}</ul><p class="dms-pay-total"><span>Total</span><strong>${money(data.total)} MDL</strong></p><a class="dms-pay-cta" href="${href}">Cumpără</a></div></div>`;
}
function orderCard(data){
  const rows=[['Nume',data.name],['Telefon',data.phone],['Email',data.email],['Firmă',data.company],['IDNO',data.idno],['Adresă',data.billingAddress],['Bancă',data.bank],['IBAN',data.iban],['Cod bancă',data.bankCode],['Cod TVA',data.vatCode]].filter(([,v])=>v);
  return `<div class="dms-order-card">${rows.map(([k,v])=>`<span><b>${esc(k)}</b>${esc(v)}</span>`).join('')}</div>`;
}
function orderAfter(messages,index){
  for(let i=index+1;i<messages.length;i++){
    const body=String(messages[i].body||'');
    if(messages[i].sender==='shop'&&body.startsWith('[[form:'))return null;
    if(body.startsWith('[[order]]')){
      try{return JSON.parse(body.slice(9));}catch{return {};}
    }
  }
  return null;
}
function claimedByForm(messages,index){
  for(let j=index-1;j>=0;j--){
    const body=String(messages[j].body||'');
    if(body.startsWith('[[order]]'))return false;
    if(messages[j].sender==='shop'&&body.startsWith('[[form:'))return true;
  }
  return false;
}
function renderChatMessage(m,index,messages){
  const body=String(m.body||'');
  if(m.sender==='shop'&&body.startsWith('[[form:')){
    const kind=body.includes('juridica')?'juridica':'fizica';
    const data=orderAfter(messages,index);
    return `<div class="dms-bubble is-shop is-form">${shopAvatar}<div class="dms-msg"><form class="dms-blanc${data?' is-sent':''}"><p class="dms-blanc-lead">Avem nevoie de următoarele date:</p><input type="hidden" name="type" value="${esc(data?.type||kind)}"><div class="dms-blanc-body">${blancFields(kind,data)}<button type="button" class="dms-blanc-send"${data?' disabled':''}>${data?'Trimis':'Trimite datele'}</button></div></form>${bubbleTime(m.created)}</div></div>`;
  }
  if(body.startsWith('[[pay]]')){
    let data={};
    try{data=JSON.parse(body.slice(7));}catch{}
    return `<div class="dms-bubble is-shop is-form">${shopAvatar}<div class="dms-msg">${payOfferCard(data)}${bubbleTime(m.created)}</div></div>`;
  }
  if(body.startsWith('[[order]]')){
    if(claimedByForm(messages,index))return '';
    let data={};
    try{data=JSON.parse(body.slice(9));}catch{}
    return `<div class="dms-bubble is-mine is-card"><div class="dms-msg">${orderCard(data)}${bubbleTime(m.created)}</div></div>`;
  }
  const mine=m.sender!=='shop';
  return `<div class="dms-bubble ${mine?'is-mine':'is-shop'}">${mine?'':shopAvatar}<div class="dms-msg"><p>${esc(body)}</p>${bubbleTime(m.created)}</div></div>`;
}
function welcomeBubble(){
  return `<div class="dms-bubble is-shop">${shopAvatar}<p>Lasă-ne un mesaj și operatorii noștri vor răspunde în curând.</p></div>`;
}
function paintThread(stick){
  const log=root.querySelector('.dms-contact-log');
  const name=root.querySelector('[data-chat-name]');
  log.hidden=false;
  if(!thread){
    name.hidden=false;
    name.querySelector('input').required=true;
    log.innerHTML=welcomeBubble();
    window.DMSI18n?.apply(log);
    return;
  }
  const follow=stick!==false&&(stick||log.scrollHeight-log.scrollTop-log.clientHeight<48);
  name.hidden=true;
  name.querySelector('input').required=false;
  log.innerHTML=welcomeBubble()+thread.messages.map((m,i)=>renderChatMessage(m,i,thread.messages)).join('');
  window.DMSI18n?.apply(log);
  if(follow)log.scrollTop=log.scrollHeight;
}
const minW=300,minH=450;
function clamp(n,min,max){return Math.max(min,Math.min(max,n));}
function floorW(){return Math.min(minW,Math.max(1,viewportWidth()-16));}
function floorH(){return Math.min(view==='call'?380:400,Math.max(1,innerHeight-16));}
window.addEventListener('resize',()=>{if(!panel.hidden&&isWindow())place();});
window.visualViewport?.addEventListener('resize',()=>{if(!panel.hidden&&isWindow())place();});
function trackPointer(el,onDown){
  el.onpointerdown=e=>{
    if(matchMedia('(max-width:900px)').matches||e.button!==0||!panel.classList.contains('is-free')||e.target.closest('button,a,input,textarea'))return;
    const move=onDown(e);
    const stop=()=>{
      el.onpointermove=null;
      window.removeEventListener('pointerup',stop);
      window.removeEventListener('pointercancel',stop);
    };
    el.onpointermove=move;
    window.addEventListener('pointerup',stop);
    window.addEventListener('pointercancel',stop);
    try{el.setPointerCapture(e.pointerId);}catch{}
  };
}
chromeX.onclick=e=>{e.stopPropagation();close();};
panel.querySelectorAll('.dms-contact-chathead').forEach(head=>trackPointer(head,e=>{
  const r=panel.getBoundingClientRect();
  const ox=e.clientX-r.left,oy=e.clientY-r.top;
  return ev=>{
    panel.style.left=clamp(ev.clientX-ox,8,Math.max(8,viewportWidth()-r.width-8))+'px';
    panel.style.top=clamp(ev.clientY-oy,8,Math.max(8,innerHeight-r.height-8))+'px';
  };
}));
trackPointer(chromeResizeRight,e=>{
  const r=panel.getBoundingClientRect();
  const sx=e.clientX,sy=e.clientY,sw=r.width,sh=r.height;
  return ev=>{
    panel.style.width=clamp(sw+ev.clientX-sx,floorW(),viewportWidth()-r.left-8)+'px';
    panel.style.height=clamp(sh+ev.clientY-sy,floorH(),innerHeight-16)+'px';
  };
});
trackPointer(chromeResizeLeft,e=>{
  const r=panel.getBoundingClientRect();
  const sx=e.clientX,sy=e.clientY,sl=r.left,sw=r.width,sh=r.height;
  return ev=>{
    let width=clamp(sw-(ev.clientX-sx),floorW(),viewportWidth()-16);
    let left=sl+sw-width;
    if(left<8){left=8;width=Math.max(floorW(),sl+sw-8);}
    panel.style.left=left+'px';
    panel.style.width=width+'px';
    panel.style.height=clamp(sh+ev.clientY-sy,floorH(),innerHeight-16)+'px';
  };
});
function openMenu(){
  paintApps();
  panel.hidden=false;
  root.classList.add('is-open');
  launch.setAttribute('aria-expanded','true');
  leaveFree();
  show('home');
  load();
}
document.addEventListener('click',e=>{if(!e.target.closest('[data-open-chat]'))return;e.preventDefault();openMenu();show('chat');paintThread(true);root.querySelector('.dms-contact-compose textarea').focus({preventScroll:true});});
launch.onclick=()=>{
  if(panel.hidden){
    openMenu();
    return;
  }
  if(isWindow()){
    leaveFree();
    show('home');
    return;
  }
  close();
};
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||panel.hidden)return;
  close();
  launch.focus({preventScroll:true});
});
document.addEventListener('pointerdown',e=>{
  if(panel.hidden||isWindow())return;
  if(root.contains(e.target))return;
  close();
});
root.addEventListener('submit',e=>{
  if(e.target.closest('.dms-blanc'))e.preventDefault();
});
root.addEventListener('click',async e=>{
  const send=e.target.closest('.dms-blanc-send');
  if(!send||send.disabled)return;
  const blanc=send.closest('.dms-blanc');
  if(!blanc||blanc.classList.contains('is-sent')||!thread)return;
  if(!blanc.reportValidity())return;
  const read=name=>blanc.querySelector(`[name="${name}"]`)?.value.trim()||'';
  const payload={type:read('type'),name:read('name'),phone:read('phone'),email:read('email'),company:read('company'),idno:read('idno'),billingAddress:read('billingAddress'),bank:read('bank'),iban:read('iban'),bankCode:read('bankCode'),vatCode:read('vatCode'),payment:read('type')==='juridica'?'efactura':''};
  const status=root.querySelector('[data-view="chat"] .dms-contact-status');
  send.disabled=true;
  try{
    const response=await fetch(`/api/contact/chat/${thread.id}/messages`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:thread.token,body:'[[order]]'+JSON.stringify(payload)})});
    const data=await response.json();
    if(!response.ok)throw Error(data.error||'Nu am putut trimite.');
    thread={...thread,messages:data.messages};
    store.set(storeKey,JSON.stringify(thread));
    if(status)status.textContent='';
    paintThread(true);
  }catch(err){if(status)status.textContent=err.message;send.disabled=false;}
});
root.addEventListener('click',e=>{
  const app=e.target.closest('[data-contact-app]');
  if(app){
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button)return;
    e.preventDefault();
    openContactApp(app.dataset.contactApp,app.href);
    return;
  }
  const go=e.target.closest('[data-go]');
  if(!go||go.disabled)return;
  show(go.dataset.go);
  if(go.dataset.go==='chat')paintThread(true);
});
root.querySelector('[data-view="call"]').onsubmit=async e=>{
  e.preventDefault();
  const form=e.target,status=form.querySelector('.dms-contact-status'),send=form.querySelector('.dms-contact-send'),sendLabel=send.querySelector('span');
  status.textContent='Se trimite…';
  status.classList.remove('is-ok');
  send.disabled=true;
  try{
    const response=await fetch('/api/contact/call',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:form.name.value,phone:form.phone.value,note:form.note.value})});
    const data=await response.json();
    if(!response.ok)throw Error(data.error||'Nu am putut trimite.');
    form.reset();
    status.classList.add('is-ok');
    status.textContent='Cererea dumneavoastră a fost trimisă. Vă sunăm în curând.';
    send.classList.remove('is-sent');
    void send.offsetWidth;
    send.classList.add('is-sent');
    sendLabel.textContent='Trimis';
    setTimeout(()=>{send.classList.remove('is-sent');sendLabel.textContent='Sună-mă înapoi';send.disabled=false;},2200);
  }catch(err){status.textContent=err.message;send.disabled=false;send.classList.remove('is-sent');sendLabel.textContent='Sună-mă înapoi';}
};
try{thread=JSON.parse(store.get(storeKey)||'null');}catch{thread=null;}
refreshBadge();
root.querySelector('.dms-contact-compose').onsubmit=async e=>{
  e.preventDefault();
  const form=e.target,status=root.querySelector('[data-view="chat"] .dms-contact-status'),send=form.querySelector('button');
  const body=form.body.value.trim();
  const nameInput=root.querySelector('[data-chat-name] input');
  const visitorName=nameInput?nameInput.value.trim():'';
  if(!body)return;
  if(!thread&&visitorName.length<2){nameInput?.reportValidity();return;}
  status.textContent='';
  send.disabled=true;
  send.classList.remove('is-sending');
  void send.offsetWidth;
  send.classList.add('is-sending');
  try{
    let response=await fetch(thread?`/api/contact/chat/${thread.id}/messages`:'/api/contact/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(thread?{token:thread.token,body}:{name:visitorName,body})});
    let data=await response.json();
    if(response.status===409&&data.closed){
      const name=thread&&thread.name||visitorName;
      store.remove(storeKey);
      thread=null;
      response=await fetch('/api/contact/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,body})});
      data=await response.json();
    }
    if(!response.ok)throw Error(data.error||'Nu am putut trimite.');
    thread=thread?{...thread,messages:data.messages}:{id:data.id,token:data.token,name:data.name,messages:data.messages};
    store.set(storeKey,JSON.stringify(thread));
    form.body.value='';
    window.DMSFormDrafts?.clear('chat');
    status.textContent='';
    paintThread(true);
  }catch(err){status.textContent=err.message;}
  finally{send.disabled=false;}
};
let syncing=false;
function messageStamp(list){
  const last=(list||[])[(list||[]).length-1];
  return (list||[]).length+':'+(last?last.id||last.created||'':'');
}
async function syncThread(){
  if(!thread||syncing||document.hidden)return;
  syncing=true;
  try{
    const response=await fetch(`/api/contact/chat/${thread.id}?token=${encodeURIComponent(thread.token)}`);
    if(response.status===404){
      store.remove(storeKey);
      store.remove(seenKey);
      thread=null;
      setBadge(false);
      const status=root.querySelector('[data-view="chat"] .dms-contact-status');
      if(status)status.textContent='Conversația nu mai este disponibilă. Poți scrie din nou.';
      if(!root.querySelector('[data-view="chat"]').hidden)paintThread(true);
      return;
    }
    if(!response.ok)return;
    const data=await response.json();
    if(data.status==='inchis'){
      store.remove(storeKey);
      store.remove(seenKey);
      thread=null;
      setBadge(false);
      const status=root.querySelector('[data-view="chat"] .dms-contact-status');
      if(status)status.textContent='Conversația s-a încheiat. Poți scrie din nou.';
      if(!root.querySelector('[data-view="chat"]').hidden)paintThread(true);
      return;
    }
    const changed=messageStamp(data.messages)!==messageStamp(thread.messages);
    thread={...thread,messages:data.messages};
    store.set(storeKey,JSON.stringify(thread));
    if(!panel.hidden&&view==='chat'){
      markSeen();
      if(changed)paintThread(false);
    }else if(changed)refreshBadge();
  }catch{}
  finally{syncing=false;}
}
function watchThread(){
  const wait=!thread||document.hidden?4000:(!panel.hidden&&view==='chat'?1200:2500);
  setTimeout(async()=>{await syncThread();watchThread();},wait);
}
watchThread();
})();
