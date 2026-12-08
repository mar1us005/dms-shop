window.DMSStore={
  company:'DMS Exemplu SRL',
  idno:'0000000000000',
  vat:'',
  legalAddress:'Chișinău, str. Exemplu 1 — adresă demonstrativă',
  dataMode:'demo',vatStatus:'unconfirmed',paymentMethods:'Numerar la ridicare\nMIA — plăți instant\nTransfer bancar pentru firme',returnsAddress:'',complaintsEmail:'',
  showroom:'Chișinău, str. Exemplu 1',
  hours:'Luni–vineri, 09:00–18:00',
  closed:'Sâmbătă–duminică: închis',
  email:'contact@example.com',
  phone:'+373 00 000 000',
  mapUrl:'https://www.google.com/maps/dir/?api=1&destination=str.%20Exemplu%201%2C%20Chi%C8%99in%C4%83u%2C%20Moldova'
};
(()=>{
const S=window.DMSStore;
const storeText=(key,value=S[key])=>window.DMSI18n?.entity('store',key,'text',value)||value;
let lastContact=null;
window.addEventListener('dms-site-content',event=>{
  for(const [key,value] of Object.entries({...event.detail.storeDefaults,...event.detail.store}))if(Object.hasOwn(S,key))S[key]=value;
  render(lastContact);fillStoreFields();
});
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tel=p=>'tel:+'+String(p).replace(/\D/g,'');
const icons={
  phone:'<path d="M6.6 3h3l1.5 4.2-2 1.3a11 11 0 0 0 6.4 6.4l1.3-2L21 14.4v3A2.6 2.6 0 0 1 18.4 20 15.4 15.4 0 0 1 4 5.6 2.6 2.6 0 0 1 6.6 3z"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/>',
  pin:'<path d="M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'
};
const icon=n=>`<svg viewBox="0 0 24 24" aria-hidden="true">${icons[n]}</svg>`;

const realPhone=contact=>{const d=String(contact?.phone||'').replace(/\D/g,'');return d.length>=8&&!/^3730+$/.test(d);};

function markup(contact){
  const real=realPhone(contact);
  const phone=S.phone;
  const usablePhone=realPhone({phone}),usableEmail=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(S.email)&&!/@example\.(com|org|net)$/i.test(S.email);
  const email=usableEmail?S.email:'';
  const companyReady=S.dataMode==='live'&&S.company&&!/exemplu|demo/i.test(S.company)&&/^\d{13}$/.test(S.idno)&&!/^0+$/.test(S.idno);
  const links=contact?.links||{};
  const chats=[['telegram','Telegram'],['viber','Viber'],['whatsapp','WhatsApp']].filter(([k])=>real&&contact[k]&&links[k]).map(([k,label])=>`<a class="site-footer-chat is-${k}" href="${esc(links[k])}" target="_blank" rel="noopener noreferrer">${label}</a>`).join('');
  const svg=p=>'<svg class="dms-i" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
  const payIcons=['<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>','<path d="M13 3 5 14h6l-1 7 8-11h-6l1-7Z"/>','<path d="M3 10 12 4l9 6M5 10v8M19 10v8M9 10v8M15 10v8M3 20h18"/>'];
  const payments=(storeText('paymentMethods')).split('\n').map(x=>x.trim()).filter(Boolean);
  const company=companyReady?[esc(storeText('company')),'IDNO '+esc(S.idno),S.vatStatus==='registered'&&S.vat?(window.DMSI18n?.t('TVA')||'TVA')+' '+esc(S.vat):'',S.legalAddress?esc(storeText('legalAddress')):''].filter(Boolean).join(', ')+'.':'DMS. Datele comerciantului sunt în curs de confirmare.';
  // F2 fără banda showroomului (e deja în „Cum comanzi”): brand, Magazin, Clienți, Plată, apoi rândul legal.
  return `<div class="site-footer-inner">
<div class="site-footer-grid">
<div class="site-footer-brand">
<a class="site-footer-logo" href="/" aria-label="DMS — Acasă"><img src="assets/brand/dms-logo-white-v1.svg" alt="DMS" width="92" height="40"></a>
<p>Componente PC, monitoare și periferice. Compară caracteristicile și verifică disponibilitatea înainte de comandă.</p>
${usablePhone?`<a class="site-footer-contact" href="${tel(phone)}">${icon('phone')}<span><small>Sună-ne</small>${esc(phone)}</span></a>`:''}
${email?`<a class="site-footer-contact" href="mailto:${esc(email)}">${icon('mail')}<span><small>Scrie-ne</small>${esc(email)}</span></a>`:''}
${chats?`<div class="site-footer-chats" aria-label="Mesagerie">${chats}</div>`:''}
</div>
<nav class="site-footer-col" aria-label="Magazin"><h2>Magazin</h2><a href="catalog.html">Catalog de produse</a><a href="catalog.html?offers=1">Reduceri</a><a href="configurator.html">Configurator PC</a><a href="bundles.html">Pachete și cadouri</a><a href="compare.html">Compară produse</a><a href="cart.html">Coșul meu</a></nav>
<nav class="site-footer-col" aria-label="Informații pentru clienți"><h2>Clienți</h2><a href="contact.html">Contact și showroom</a><a href="account.html">Contul meu</a><a href="favorite.html">Produse favorite</a><a href="termeni.html#comanda">Cum comanzi</a><a href="termeni.html#ridicare">Ridicare din showroom</a><a href="garantie.html">Garanție</a><a href="retur.html">Retur în 14 zile</a><a href="termeni.html">Termeni și condiții</a><a href="confidentialitate.html">Confidențialitate</a></nav>
<div class="site-footer-col site-footer-pay" aria-label="Metode de plată"><h2>Plată</h2>${payments.map((x,i)=>`<b>${svg(payIcons[i]||payIcons[0])}${esc(x.replace(' — ',', '))}</b>`).join('')}</div>
</div>
<div class="site-footer-bottom"><p>© ${new Date().getFullYear()} ${company}</p><p>${esc(taxNote())}</p><p>${email?`Reclamații: <a href="mailto:${esc(S.complaintsEmail||email)}">${esc(S.complaintsEmail||email)}</a>. `:''}Retur și service: ${esc(storeText('returnsAddress',S.returnsAddress||S.showroom))}</p><p><a href="https://consumator.gov.md/" target="_blank" rel="noopener noreferrer">Protecția consumatorilor (ISSPNPC)</a><a href="tel:+37322515151">022 51 51 51</a></p></div>
${!companyReady?`<p class="site-footer-demo">${svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>')}Date demonstrative: informațiile firmei și condițiile comerciale urmează să fie confirmate.</p>`:''}
</div>`;
}

function taxNote(){return S.vatStatus==='registered'?'Prețurile sunt în MDL și includ TVA.':S.vatStatus==='not-registered'?'Prețurile sunt în MDL. Comerciant neplătitor de TVA.':'Prețurile sunt în MDL. Regimul TVA urmează să fie confirmat.';}
function fillStoreFields(){
  document.querySelectorAll('[data-store]').forEach(el=>{const key=el.dataset.store;const v=key==='taxNote'?taxNote():key==='vat'?(S.vatStatus==='registered'?S.vat:'Nu se aplică / de confirmat'):key==='complaintsEmail'?(S.complaintsEmail||S.email):key==='returnsAddress'?(S.returnsAddress||S.showroom):S[key];if(v!=null)el.textContent=storeText(key,v);});
  document.querySelectorAll('[data-store-href="phone"]').forEach(el=>{el.href=tel(S.phone);});
  document.querySelectorAll('[data-store-href="email"]').forEach(el=>{el.href='mailto:'+S.email;});
  const price=document.querySelector('.legal-page #produse li');if(price)price.textContent=taxNote();
  const payments=document.querySelector('.legal-page #plata ul');if(payments){payments.replaceChildren(...(storeText('paymentMethods')).split('\n').map(s=>s.trim()).filter(Boolean).map(s=>{const li=document.createElement('li');li.textContent=s;return li;}));}
}

function render(contact){
  if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded',()=>render(contact),{once:true});
    return;
  }
  let footer=document.querySelector('body>footer');
  if(!footer){footer=document.createElement('footer');document.body.append(footer);}
  footer.className='site-footer';
  footer.innerHTML=markup(contact);
  window.DMSI18n?.prepareOverlay?.(footer);
}

// Render with current company data, never briefly show demonstrative defaults.
Promise.all([window.__siteContentP||Promise.resolve(null),window.__contactP||Promise.resolve(null)]).then(([content,c])=>{
 if(content)for(const [key,value] of Object.entries({...content.storeDefaults,...content.store}))if(Object.hasOwn(S,key))S[key]=value;
 lastContact=c;if(realPhone(c)&&!content?.store?.phone)S.phone=c.phone;render(c);fillStoreFields();
});
})();
