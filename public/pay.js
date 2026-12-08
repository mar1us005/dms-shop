(()=>{
const $=s=>document.querySelector(s);
const money=n=>new Intl.NumberFormat((window.DMSI18n?.locale||'ro-MD'),{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(n)||0);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const token=new URLSearchParams(location.search).get('t')||'';
const loading=$('#pay-loading');
const ready=$('#pay-ready');
const done=$('#pay-done');
const errBox=$('#pay-error');
let needsEmail=false,settings=null;

function showError(msg){
  loading.hidden=true;
  ready.hidden=true;
  errBox.hidden=false;
  errBox.textContent=msg;
}
function syncMiaUi(){
  const mia=document.querySelector('input[name="payment"]:checked')?.value==='mia';
  const note=$('#pay-mia-note');
  const wrap=$('#pay-email-wrap');
  const email=wrap?.querySelector('input');
  if(note)note.hidden=!mia;
  if(wrap)wrap.hidden=!(mia&&needsEmail);
  if(email)email.required=mia&&needsEmail;
}
function paint(view){
  loading.hidden=true;
  errBox.hidden=true;
  if(!view.available){
    ready.hidden=true;
    done.hidden=false;
    $('#pay-done-title').textContent=view.used?'Comanda a fost deja confirmată':'Link indisponibil';
    $('#pay-done-text').textContent=view.used
      ?`Comanda ${view.id} este înregistrată. Acest link nu mai poate fi folosit.`
      :(view.expired?`Linkul pentru ${view.id} a expirat.`:`Comanda ${view.id||''} nu mai este disponibilă.`);
    return;
  }
  done.hidden=true;
  ready.hidden=false;
  needsEmail=!!view.needsEmail;
  $('#pay-order-id').textContent=view.id;
  $('#pay-customer').textContent=[view.customer?.name,view.customer?.phone].filter(Boolean).join(' · ');
  $('#pay-total').textContent=money(view.total)+' MDL';
  $('#pay-items').innerHTML=(view.items||[]).map(item=>`<li><span><strong>${esc(item.name)}</strong><small>${esc(item.code||'')} · ${item.quantity} buc × ${money(item.unitBani/100)} MDL</small></span><b>${money(item.lineTotalBani/100)}</b></li>`).join('');
  syncMiaUi();
}
async function load(){
  if(!token){showError('Linkul de plată lipsește.');return;}
  try{
    const response=await fetch('/api/pay/'+encodeURIComponent(token));
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw Error(data.error||'Linkul nu este valid.');
    settings=await fetch('/api/business').then(r=>{if(!r.ok)throw Error('Setările de plată nu pot fi încărcate.');return r.json();});
    // Firmele plătesc doar prin transfer; serverul impune aceeași regulă.
    const company=data.customer?.type==='juridica';
    const choices=[['la_primire','Numerar',settings.cash&&!company],['mia','MIA — instrucțiuni de plată',settings.mia&&!company],['efactura','Transfer bancar',settings.bank||company]].filter(x=>x[2]);
    document.querySelectorAll('.pay-opt').forEach(el=>el.remove());
    const legend=document.querySelector('#pay-form legend');
    legend.insertAdjacentHTML('afterend',choices.map(([id,label],i)=>`<label class="pay-opt"><input type="radio" name="payment" value="${id}" ${i===0?'checked':''}><span>${label}</span></label>`).join(''));
    $('#pay-submit').disabled=!choices.length;
    paint(data);
  }catch(err){showError(err.message);}
}
$('#pay-form')?.addEventListener('change',e=>{
  if(e.target.name==='payment')syncMiaUi();
});
$('#pay-form')?.addEventListener('submit',async e=>{
  e.preventDefault();
  const submit=$('#pay-submit');
  const formError=$('#pay-form-error');
  formError.hidden=true;
  submit.disabled=true;
  try{
    const payment=document.querySelector('input[name="payment"]:checked')?.value||'la_primire';
    const payload={payment};
    if(payment==='mia'&&needsEmail){
      payload.email=$('#pay-email-wrap input')?.value.trim()||'';
      if(!/^\S+@\S+\.\S+$/.test(payload.email))throw Error('Introdu un e-mail valid pentru MIA.');
    }
    const response=await fetch('/api/pay/'+encodeURIComponent(token),{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify(payload)
    });
    const data=await response.json().catch(()=>({}));
    if(!response.ok){
      if(data.view)paint(data.view);
      throw Error(data.error||'Confirmarea a eșuat.');
    }
    ready.hidden=true;
    done.hidden=false;
    $('#pay-done-title').textContent='Comanda este confirmată';
    $('#pay-done-text').textContent=`${data.id} · ${money(data.total)} MDL · ${data.payment==='mia'?'MIA':data.payment==='efactura'?'Transfer bancar':'Numerar'}.`;
  }catch(err){
    formError.hidden=false;
    formError.textContent=err.message;
    submit.disabled=false;
  }
});
load().finally(()=>window.DMSI18n?.pageReady());
})();
