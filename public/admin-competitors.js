(()=>{
 'use strict';
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const neutral=value=>String(value??'').replace(/(?:CatCosta|câtcostă)(?:\.md)?/gi,'sursa de oferte');
 const money=n=>Number(n).toLocaleString('ro-MD',{maximumFractionDigits:2});
 let rows=[],api={},currentId=null,busy=false,directInfo={},localResults=[];
 const comparable=o=>!o.exclusion&&o.identityMatched&&o.validated&&o.currency==='MDL'&&Number.isFinite(o.price)&&o.price>0&&Number.isFinite(Date.parse(o.checkedAt))&&Date.now()-Date.parse(o.checkedAt)<=48*3600000;
 let scheduleRevision=0;
 const scheduleForm=document.getElementById('competitor-schedule-form');
 const scheduleStatus=document.getElementById('competitor-schedule-status');
 const scheduleSummary=document.getElementById('competitor-schedule-summary');
 const scheduleDate=value=>value?new Date(value).toLocaleString('ro-MD',{timeZone:'Europe/Chisinau'}):'—';
 function scheduleMode(){
  if(!scheduleForm)return;const daily=scheduleForm.elements.mode.value==='daily';
  scheduleForm.querySelector('[data-schedule-time]').hidden=!daily;
  scheduleForm.querySelector('[data-schedule-hours]').hidden=daily;
 }
 async function loadSchedule(body){
  const response=await fetch('/api/admin/competitor-prices/schedule',{...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
  const data=await response.json();if(!response.ok)throw Error(data.error||'Setările nu pot fi încărcate.');
  scheduleRevision=data.revision;scheduleForm.elements.includeSupplemental.checked=data.includeSupplemental!==false;scheduleForm.elements.enabled.checked=data.enabled;scheduleForm.elements.mode.value=data.mode;scheduleForm.elements.time.value=data.time;scheduleForm.elements.hours.value=data.hours;scheduleMode();
  scheduleSummary.innerHTML='<p>Actualizare automată: <strong>'+(data.enabled?'Activată':'Dezactivată')+'</strong>'+(data.running?' · În curs':'')+'</p><p>Ultima verificare automată: '+esc(scheduleDate(data.lastRunAt))+'</p><p>Următoarea verificare: '+esc(scheduleDate(data.nextRunAt))+'</p>'+(data.lastResult?'<p>'+data.lastResult.updated+' din '+data.lastResult.total+' oferte actualizate.</p>':'')+(data.lastError?'<p class="competitor-error">'+esc(neutral(data.lastError))+'</p>':'');
 }
 scheduleForm?.addEventListener('change',scheduleMode);
 scheduleForm?.addEventListener('submit',async event=>{
  event.preventDefault();const button=event.submitter;button.disabled=true;
  try{await loadSchedule({revision:scheduleRevision,includeSupplemental:scheduleForm.elements.includeSupplemental.checked,enabled:scheduleForm.elements.enabled.checked,mode:scheduleForm.elements.mode.value,time:scheduleForm.elements.time.value,hours:Number(scheduleForm.elements.hours.value)});scheduleStatus.textContent='Programare salvată.';}catch(error){scheduleStatus.textContent=neutral(error.message);}finally{button.disabled=false;}
 });
 const reloadSchedule=()=>loadSchedule().catch(error=>{scheduleStatus.textContent=error.message;});
 document.querySelector('[data-settings="competitors"]')?.addEventListener('click',reloadSchedule);
 document.getElementById('competitor-schedule-reload')?.addEventListener('click',reloadSchedule);
 const dialog=document.createElement('dialog');dialog.className='competitor-dialog';
 dialog.setAttribute('aria-labelledby','competitor-dialog-title');
 dialog.innerHTML='<header class="competitor-dialog-header"><div><span class="competitor-eyebrow">COMPARAȚIE DE PREȚURI</span><h2 id="competitor-dialog-title">Oferte concurenți</h2></div><button type="button" data-close aria-label="Închide">×</button></header><div class="competitor-dialog-body"><p data-product class="competitor-product-caption"></p><form class="competitor-query-form"><label for="competitor-query">Caută oferte pentru produs</label><div><input id="competitor-query" name="query" minlength="3" maxlength="200" placeholder="Brand, model sau cod producător" required><button class="button" type="submit">Caută online</button><button class="button button-secondary" type="button" data-local-search>Caută în baza locală</button></div><small>Expresia se păstrează pentru actualizările următoare. Confirmarea identității nu validează prețul sau stocul.</small></form><label class="competitor-engine-filter">Afișează <select data-engine><option value="all">Toate ofertele</option><option value="direct">Verificate direct</option><option value="supplemental">Oferte suplimentare</option></select></label><div data-sources></div><details class="competitor-method"><summary>Cum calculăm prețul minim?</summary><p>Includem doar oferte validate, identificate exact și actualizate în ultimele 48 ore. Stocul necunoscut nu înseamnă „În stoc”. Prețul nostru nu se modifică.</p></details></div><footer class="competitor-dialog-footer"><p data-status role="status"></p><button type="button" class="button button-secondary" data-refresh-direct>Verifică direct</button><button type="button" class="button" data-refresh>Actualizează ofertele</button></footer>';
 document.body.append(dialog);
 dialog.addEventListener('error',event=>{if(event.target.tagName!=='IMG')return;const store=event.target.closest('.competitor-store'),fallback=document.createElement('span');if(store){fallback.className='competitor-store-mark';fallback.textContent=store.textContent.trim().slice(0,2).toUpperCase();}else fallback.textContent='▧';fallback.setAttribute('aria-hidden','true');event.target.replaceWith(fallback);},true);
 const toolbar=document.querySelector('.prices-toolbar');
 const refresh=document.createElement('button');refresh.type='button';refresh.className='button button-secondary';refresh.textContent='Actualizează concurenții';toolbar?.append(refresh);
 const directRefresh=document.createElement('button');directRefresh.type='button';directRefresh.className='button button-secondary';directRefresh.textContent='Verifică direct magazinele';toolbar?.append(directRefresh);
 const alertBox=document.createElement('details');alertBox.className='competitor-alerts';toolbar?.after(alertBox);
 function paintAlerts(){const alerts=directInfo.alerts||[];alertBox.innerHTML='<summary>Schimbări de preț ('+alerts.filter(a=>!a.seen).length+' noi) · '+Number(directInfo.pages||0)+' pagini în baza locală</summary>'+alerts.map(a=>'<p>'+esc(a.name)+' · '+money(a.previous)+' → '+money(a.current)+' MDL · '+esc(scheduleDate(a.at))+(a.seen?'':' <button type="button" data-alert="'+a.id+'">Marchează citită</button>')+'</p>').join('');}
 alertBox.addEventListener('click',async event=>{const b=event.target.closest('[data-alert]');if(!b||busy)return;try{await request({action:'acknowledge',alertId:Number(b.dataset.alert)});}catch(e){b.textContent=neutral(e.message);}});
 async function request(body){const r=await fetch('/api/admin/competitor-prices/monitor',{...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});const data=await r.json();if(!r.ok)throw Error(data.error||'Actualizare eșuată.');rows=data.items||[];directInfo=data.direct||{};paintAlerts();api.render?.();return data;}
 const row=id=>{const r=rows.find(r=>r.productId===id&&r.source==='catcosta'),p=api.product?.(id);if(!r)return r;const changed=p&&r.fingerprint!==JSON.stringify([p.name,p.mpn,p.ean,p.manufacturerCode,p.partNumber]);return {...r,error:changed?'Produs modificat; actualizează asocierea':r.error,offers:(r.offers||[]).map(o=>({...o,exclusion:changed?'Produs modificat; actualizează asocierea':o.exclusion||(!Number.isFinite(Date.parse(o.checkedAt))||Date.now()-Date.parse(o.checkedAt)>48*3600000?'Date mai vechi de 48 ore sau fără dată':null)}))};};
 const stock=r=>({in_stock:'În stoc',out_of_stock:'Stoc epuizat',preorder:'Precomandă',unknown:'Stoc neconfirmat'}[r?.availability]||'Neverificat');
 function paint(){
  const offerKey=el=>(el.querySelector('.competitor-store')?.textContent||'')+'|'+(el.querySelector('.competitor-offer-info>strong')?.title||'');
  const opened=new Set([...dialog.querySelectorAll('.competitor-offer-card[open]')].map(offerKey));
  const excludedOpen=dialog.querySelector('.competitor-excluded-group')?.open;
  const probableOpen=dialog.querySelector('.competitor-probable-group')?.open;
  const searchOpen=dialog.querySelector('.competitor-search-details')?.open;
  const p=api.product?.(currentId);if(!p)return;
  dialog.querySelector('[data-product]').textContent=p.code+' · '+p.name+' · Cod producător: '+(p.mpn||'necompletat')+(p.accentSupplier?.article?' · Cod original Accent: '+p.accentSupplier.article:'');
  const r=row(currentId),mode=dialog.querySelector('[data-engine]').value,offers=[...(r?.offers||[]),...localResults.filter(o=>!(r?.offers||[]).some(saved=>saved.id===o.id))].filter(o=>mode==='all'||(mode==='direct'?o.engine==='direct':o.engine!=='direct')).slice().sort((a,b)=>a.price-b.price),our=p.sale??p.price;
  const valid=offers.filter(comparable),probable=offers.filter(o=>!comparable(o)&&o.matchLevel==='probable'&&!o.identityMatched&&!o.manuallyRejected),excluded=offers.filter(o=>!comparable(o)&&!probable.includes(o));
  const queryInput=dialog.querySelector('[name=query]');if(queryInput.dataset.product!==String(currentId)){queryInput.value=r?.customQuery||p.mpn||p.name;queryInput.dataset.product=String(currentId);}
  const safeImage=url=>{if(!url)return null;try{const u=new URL(url,location.origin);return u.origin===location.origin||u.protocol==='https:'&&['catcosta.md','cdn.catcosta.md'].includes(u.hostname)?u.href:null;}catch{return null;}};
  const age=value=>{const minutes=Math.floor((Date.now()-Date.parse(value))/60000);return !Number.isFinite(minutes)?'Dată necunoscută':minutes<1?'Acum':minutes<60?minutes+' min în urmă':minutes<1440?Math.floor(minutes/60)+' ore în urmă':Math.floor(minutes/1440)+' zile în urmă';};
  const card=(o,index)=>{
   const isValid=comparable(o),best=isValid&&index===0,photo=safeImage(o.image||(o.identityMatched?p.image:'')),logo=safeImage(o.storeLogo),delta=o.price-our;
   return '<details class="competitor-offer-card'+(best?' is-best':'')+(!isValid?' is-excluded':'')+'"><summary><span class="competitor-thumb">'+(photo?'<img src="'+esc(photo)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':'<span aria-hidden="true">▧</span>')+'</span><span class="competitor-offer-info">'+(best?'<span class="competitor-best-label">Cel mai mic preț valid</span>':'')+'<strong title="'+esc(o.name)+'">'+esc(o.name)+'</strong><span class="competitor-chips"><span class="competitor-chip '+(isValid?'is-valid':'is-neutral')+'">'+(o.manuallyConfirmed?'Confirmat de administrator':isValid?'Identificat exact':o.matchLevel==='probable'&&!o.manuallyRejected?'Potrivire probabilă':'Exclus din minim')+'</span><span class="competitor-stock">'+stock(o)+'</span></span></span><span class="competitor-price-box"><strong>'+(Number.isFinite(o.price)?money(o.price):'—')+' <small>MDL</small></strong><span title="'+esc(scheduleDate(o.checkedAt))+'">↻ '+esc(age(o.checkedAt))+'</span></span><span class="competitor-store">'+(logo?'<img src="'+esc(logo)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':'<span class="competitor-store-mark" aria-hidden="true">'+esc(o.store.slice(0,2).toUpperCase())+'</span>')+'<span>'+esc(o.store)+'</span></span><span class="competitor-chevron" aria-hidden="true">⌄</span></summary><div class="competitor-offer-details"><p>'+esc(o.name)+'</p><div class="competitor-detail-facts"><span>Diferență față de noi: <strong>'+(delta>0?'+':'')+money(delta)+' MDL</strong></span><span>Ultima verificare: <strong>'+esc(scheduleDate(o.checkedAt))+'</strong></span>'+(o.regularPrice?'<span>Preț anterior furnizat: <strong>'+money(o.regularPrice)+' MDL</strong></span>':'')+'</div>'+(o.exclusion?'<p class="competitor-error">'+esc(neutral(o.exclusion))+'</p>':'')+'<div class="competitor-offer-links">'+(o.url?'<a href="'+esc(o.url)+'" target="_blank" rel="noopener noreferrer">Pagina magazinului ↗</a>':'')+'</div></div></details>';
  };
  const section=(title,count)=>'<h3 class="competitor-section-title"><span>'+title+'</span><b>'+count+'</b></h3>';
  dialog.querySelector('[data-sources]').innerHTML='<div class="competitor-overview"><div><span>Prețul nostru</span><strong>'+money(our)+' <small>MDL</small></strong></div><div class="is-market"><span>Minimul valid</span><strong>'+(valid[0]?money(valid[0].price)+' <small>MDL</small>':'—')+'</strong></div><div><span>Oferte valide</span><strong>'+valid.length+' <small>din '+offers.length+'</small></strong></div></div>'+(r?.error?'<p class="competitor-error">'+esc(neutral(r.error))+' · Datele anterioare sunt excluse din minim.</p>':'')+(r?.warnings||[]).map(w=>'<p class="competitor-error">'+esc(neutral(w))+'</p>').join('')+(offers.length?section('Oferte valide',valid.length)+'<div class="competitor-offer-list">'+valid.map(card).join('')+'</div>'+(probable.length?'<details class="competitor-probable-group" open><summary>Potriviri probabile · necesită confirmare <b>'+probable.length+'</b></summary><div class="competitor-offer-list">'+probable.map(card).join('')+'</div></details>':'')+(excluded.length?'<details class="competitor-excluded-group"><summary>Oferte excluse din minim <b>'+excluded.length+'</b><span>⌄</span></summary><div class="competitor-offer-list">'+excluded.map(card).join('')+'</div></details>':''):'<p class="competitor-empty">'+esc(neutral(r?.reason||'Încă neverificat. Apasă „Actualizează ofertele” pentru căutare.'))+'</p>')+(r?.importedAt?'<p class="competitor-imported">Importat la noi: '+esc(scheduleDate(r.importedAt))+'</p>':'');
  if(r?.searches?.length)dialog.querySelector('[data-sources]').insertAdjacentHTML('beforeend','<details class="competitor-method competitor-search-details"'+(searchOpen?' open':'')+'><summary>Căutări efectuate ('+r.searches.length+') · '+(r.urls?.length||0)+' grupări verificate</summary>'+(r.reason?'<p>'+esc(neutral(r.reason))+'</p>':'')+'<ul>'+r.searches.map(s=>'<li><strong>'+esc(s.query)+'</strong> · '+Number(s.candidates||0)+' grupări relevante</li>').join('')+'</ul><p>Ultima descoperire: '+esc(scheduleDate(r.discoveredAt))+'. Actualizarea manuală reface căutarea. La actualizările programate, redescoperirea se reia după 24 ore pentru asocieri valide sau după o oră pentru rezultate neconfirmate.</p></details>');
  dialog.querySelectorAll('.competitor-offer-card').forEach((el,index)=>{
   if(opened.has(offerKey(el)))el.open=true;
   const o=[...valid,...probable,...excluded][index],box=el.querySelector('.competitor-offer-links');
   const info=document.createElement('p');info.textContent=(o.engine==='direct'?'Verificat direct pe pagina magazinului. ':'Ofertă suplimentară. ')+(o.matchReason||'Asociere automată pe baza codului');box.before(info);
   if(Number.isFinite(p.cost)&&p.cost>0){const margin=document.createElement('p');margin.textContent='Marja noastră: '+money(our-p.cost)+' MDL · La prețul acestei oferte: '+money(o.price-p.cost)+' MDL (față de costul înregistrat)';box.before(margin);}
   if(o.priceType){const type=document.createElement('p');type.textContent=o.priceType;box.before(type);}
   if(o.history?.length){const history=document.createElement('details');history.className='competitor-price-history';const title=document.createElement('summary');title.textContent='Istoric preț ('+o.history.length+' modificări)';history.append(title);for(const point of o.history.slice(-30).reverse()){const line=document.createElement('p');line.textContent=scheduleDate(point.at)+' · '+money(point.price)+' MDL · '+stock(point)+(point.verified?'':' · neverificat');history.append(line);}box.before(history);}
   if(o.specs?.length){const specs=document.createElement('details');const title=document.createElement('summary');title.textContent='Specificații extrase';specs.append(title);for(const item of o.specs){const line=document.createElement('p');line.textContent=item.name+': '+item.value;specs.append(line);}box.before(specs);}
   if((o.matchLevel==='probable'&&!o.identityMatched||o.localCandidate&&o.matchLevel!=='incompatible')&&!o.manuallyRejected){const approve=document.createElement('button');approve.type='button';approve.className='button';approve.dataset.associate=o.id;approve.dataset.accept='true';approve.textContent='Acesta este produsul';box.append(approve);}
   if(o.matchLevel!=='incompatible'&&!o.manuallyRejected){const reject=document.createElement('button');reject.type='button';reject.className='button button-secondary';reject.dataset.associate=o.id;reject.dataset.accept='false';reject.textContent='Nu este acest produs';box.append(reject);}
   if(o.manuallyRejected&&o.matchLevel!=='incompatible'){const restore=document.createElement('button');restore.type='button';restore.className='button button-secondary';restore.dataset.associate=o.id;restore.dataset.accept='true';restore.textContent='Confirmă asocierea';box.append(restore);}
  });
  if(probableOpen===false&&dialog.querySelector('.competitor-probable-group'))dialog.querySelector('.competitor-probable-group').open=false;
  setBusy(busy);
  if(excludedOpen&&dialog.querySelector('.competitor-excluded-group'))dialog.querySelector('.competitor-excluded-group').open=true;
 }
 function setBusy(value){busy=value;refresh.disabled=value;directRefresh.disabled=value;dialog.querySelectorAll('button:not([data-close]),input').forEach(el=>el.disabled=value);}
 async function update(id,query,directOnly=false){
  if(busy)return;setBusy(true);refresh.textContent='Se verifică ofertele…';
   try{let data=await request({action:directOnly?'direct':query?'search':'discover',...(query?{query}:{}),...(id?{productId:id}:{})});while(data.job?.running){const message=neutral(data.job.message)||'Se caută ofertele…';refresh.textContent=message;if(dialog.open)dialog.querySelector('[data-status]').textContent=message;await new Promise(resolve=>setTimeout(resolve,3000));data=await request();}if(data.job?.error)throw Error(data.job.error);const result=data.job||{};const message=(result.updated||0)+' din '+(result.total||0)+' produse verificate.';if(dialog.open){paint();dialog.querySelector('[data-status]').textContent=message;}else refresh.textContent=message;}
  catch(e){if(dialog.open)dialog.querySelector('[data-status]').textContent=neutral(e.message);else refresh.textContent=neutral(e.message);}
  finally{setBusy(false);if(dialog.open)refresh.textContent='Actualizează concurenții';}
 }
 refresh.addEventListener('click',()=>update());
 directRefresh.addEventListener('click',()=>update(undefined,undefined,true));
 dialog.querySelector('[data-refresh-direct]').addEventListener('click',()=>update(currentId,undefined,true));
 dialog.querySelector('[data-engine]').addEventListener('change',paint);
 async function resume(data){
  setBusy(true);
  try{while(data.busy||data.job?.running){refresh.textContent=neutral(data.job?.message)||'Actualizare în curs…';await new Promise(resolve=>setTimeout(resolve,3000));data=await request();}refresh.textContent='Actualizează concurenții';if(dialog.open)paint();}
  catch(error){refresh.textContent=error.message;}
  finally{setBusy(false);}
 }
 dialog.querySelector('[data-local-search]').addEventListener('click',async()=>{
  if(busy)return;setBusy(true);
  try{const response=await fetch('/api/admin/competitor-prices/monitor',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'local-search',productId:currentId,query:dialog.querySelector('[name=query]').value.trim()})});const data=await response.json();if(!response.ok)throw Error(data.error);localResults=(data.offers||[]).map(o=>({...o,localCandidate:true}));paint();dialog.querySelector('[data-status]').textContent=localResults.length+' rezultate în baza locală, fără accesarea magazinelor.';}
  catch(e){dialog.querySelector('[data-status]').textContent=neutral(e.message);}finally{setBusy(false);}
 });
 dialog.querySelector('.competitor-query-form').addEventListener('submit',event=>{event.preventDefault();update(currentId,dialog.querySelector('[name=query]').value.trim());});
 dialog.addEventListener('click',async event=>{
  const button=event.target.closest('[data-associate]');if(!button||busy)return;
  setBusy(true);
  try{await request({action:'associate',productId:currentId,offerId:button.dataset.associate,accept:button.dataset.accept==='true'});paint();dialog.querySelector('[data-status]').textContent='Asocierea a fost salvată. Verificările de preț, sursă și vechime rămân active.';}
  catch(error){dialog.querySelector('[data-status]').textContent=error.message;}finally{setBusy(false);}
 });
 dialog.querySelector('[data-close]').addEventListener('click',()=>dialog.close());
 dialog.querySelector('[data-refresh]').addEventListener('click',()=>update(currentId));
 document.getElementById('prices-table')?.addEventListener('click',event=>{
  const button=event.target.closest('[data-competitor-product]');if(!button)return;
  currentId=Number(button.dataset.competitorProduct);localResults=[];dialog.querySelector('[data-status]').textContent='';paint();dialog.showModal();setBusy(busy);
 });
 window.AdminCompetitors={bind(value){api=value;request().then(data=>{if(data.busy||data.job?.running)resume(data);}).catch(()=>{});},cell(p){
  const r=row(p.id),valid=(r?.error?[]:r?.offers||[]).filter(comparable).sort((a,b)=>a.price-b.price),best=valid[0],diff=best?(p.sale??p.price)-best.price:null;
  return '<td class="price-competitor"><button type="button" class="competitor-offer" data-competitor-product="'+p.id+'" title="Vezi toate ofertele concurenților">'+(best?money(best.price)+' MDL':'—')+'</button><small class="competitor-meta">'+esc(neutral(best?best.store+' · '+valid.length+' oferte valide':r?.error?'Actualizare eșuată':r?.reason||'Vezi / caută oferte'))+'</small>'+(diff!==null?'<small class="competitor-difference '+(diff>0?'is-higher':'is-lower')+'">Noi: '+(diff>0?'+':'')+money(diff)+' lei</small><small class="competitor-meta">Verificat · '+esc(scheduleDate(best.checkedAt))+'</small>':'')+'</td>';
 }};
 // Expire prices on an already-open page without replacing unsaved price inputs.
 setInterval(()=>{if(document.hidden)return;document.querySelectorAll('#prices-table [data-competitor-product]').forEach(button=>{const p=api.product?.(Number(button.dataset.competitorProduct));if(p)button.closest('td').outerHTML=window.AdminCompetitors.cell(p);});if(dialog.open)paint();},60000);
})();
