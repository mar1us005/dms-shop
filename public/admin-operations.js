(()=>{
 const root=document.getElementById('operations-editor');if(!root)return;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let content=null,backupState=null,users=null,me=null,auditAfter=0,dirty=false;
 async function api(url,method='GET',data){const r=await fetch(url,{method,headers:method==='GET'?{}:{'Content-Type':'application/json'},...(data===undefined?{}:{body:JSON.stringify(data)})});const b=await r.json();if(!r.ok)throw Error(b.error||'Operațiunea a eșuat.');return b;}
 function status(text){root.querySelector('[role=status]').textContent=text;}
 function field(label,name,value,type='text'){return `<label>${esc(label)}<input type="${type}" name="${esc(name)}" value="${esc(value)}" ${type==='text'?'maxlength="500"':''}></label>`;}
 async function load(){
  if(dirty&&!confirm('Există modificări nesalvate. Reîncarci și renunți la ele?'))return;
  root.innerHTML='<p role="status">Se încarcă…</p>';
  try{
   me=await api('/api/admin/operations/me');
   content=me.permissions.includes('design')?await api('/api/admin/site-content'):null;
   if(me.admin){backupState=await api('/api/admin/operations/backups');users=await api('/api/admin/operations/permissions');}
   root.innerHTML=`<header><h2>Operare și conținut</h2><button type="button" data-op="refresh">Reîncarcă</button></header><p role="status" aria-live="polite"></p>
   ${content?`<details open><summary>Conținut site și homepage</summary><form data-form="content"><p>Textele goale păstrează valoarea implicită. Bannerele se editează în Design. Modificările se publică doar după salvare.</p>
    <p>Datele juridice, contactele și showroomul se editează în secțiunea <strong>Datele firmei</strong>.</p>
    <fieldset><legend>Textele secțiunilor</legend><div class="ops-grid">${Object.entries(content.fields).filter(([key])=>!key.startsWith('catalogBundle')&&key!=='catalogBuildImage').map(([key,[label,,fallback]])=>`<label>${esc(label)}<textarea name="texts.${key}" maxlength="500" placeholder="${esc(fallback)}">${esc(content.texts[key]||'')}</textarea></label>`).join('')}</div></fieldset>
    <fieldset><legend>Aspect și mișcare</legend><div class="ops-grid">${['action','secondary','surface'].map((key,i)=>field(['Culoare acțiune','Culoare secundară','Fundal'][i],'theme.'+key,content.theme[key],'color')).join('')}</div><label><input name="motion" type="checkbox" ${content.theme.motion?'checked':''}> Animații active (respectă și preferința dispozitivului)</label></fieldset>
    <fieldset><legend>Secțiuni vizibile</legend>${Object.keys(content.sections).filter(key=>key!=='catalogBundle').map(key=>`<label class="ops-check"><input type="checkbox" name="visible.${key}" ${content.visible[key]!==false?'checked':''}> ${esc(({catalogBuild:'Catalog · banner Configurator',catalogBundle:'Catalog · banner Pachete',intro:'Introducere',categories:'Categorii',benefits:'Beneficii',sale:'Reduceri',new:'Noutăți',pick:'Recomandări',bundles:'Pachete',ordering:'Cum comanzi',office:'Showroom'})[key])}</label>`).join('')}</fieldset>
    <button type="submit">Salvează și publică</button> <a href="/" target="_blank" rel="noopener">Vezi site-ul</a></form>
    <label>Revenire la o versiune anterioară<select id="ops-version"><option value="">Alege versiunea</option>${content.versions.map(v=>`<option value="${v.id}">${esc(v.created)} · ${esc(v.actor)}</option>`).join('')}</select></label><button type="button" data-op="restore-content">Restaurează conținutul selectat</button></details>`:''}
   ${me.admin?`<details><summary>Backup și recuperare</summary><p>${backupState.kind==='cloud-checkpoint'?'Recuperare Cloudflare: puncte private de restaurare, disponibile până la 30 de zile. Programarea rulează online, fără calculatorul local. Descărcarea conține identificatorul de recuperare, nu baza de date.':'Copiile conțin date private. Programarea rulează numai când serverul este pornit. Nu ștergem automat copiile.'}</p><form data-form="schedule"><label><input type="checkbox" name="enabled" ${backupState.settings.enabled?'checked':''}> Backup automat</label><label>Interval<select name="hours">${[6,12,24,48,168].map(n=>`<option value="${n}" ${backupState.settings.hours===n?'selected':''}>${n} ore</option>`).join('')}</select></label><button>Salvează programarea</button></form>
    <p>Ultima copie reușită: ${esc(backupState.settings.lastSuccess||'Încă nicio copie programată/manuală în acest sistem')}. ${backupState.settings.lastError?'Eroare: '+esc(backupState.settings.lastError):''}</p><button type="button" data-op="backup">Creează backup acum</button><div class="ops-backups">${backupState.backups.map(b=>`<p><code>${esc(b.id)}</code> · ${(b.bytes/1048576).toFixed(1)} MB <a href="/api/admin/operations/download/${encodeURIComponent(b.id)}" download>Descarcă</a> <button type="button" data-restore="${esc(b.id)}">Pregătește restaurarea</button></p>`).join('')}</div><p>${backupState.kind==='cloud-checkpoint'?'Pregătirea nu modifică magazinul activ. Recuperarea se activează controlat prin Cloudflare.':'Restaurarea pregătește și validează o bază separată. Nu înlocuiește baza activă. Activarea se face la oprirea controlată a serverului.'}</p></details>
   <details><summary>Permisiuni operatori</summary><p>Permisiuni pe module. Catalogul comun rămâne citibil în admin; acestea nu sunt reguli de confidențialitate pe câmp. Administratorii păstrează accesul complet. Drepturile existente sunt păstrate până le modifici explicit.</p>${users.users.map(u=>u.role==='admin'?`<p>${esc(u.username)} — Administrator, acces complet</p>`:`<form data-form="permissions" data-user="${u.id}"><h3>${esc(u.username)}</h3>${Object.entries(users.scopes).map(([key,label])=>`<label class="ops-check"><input type="checkbox" name="scope" value="${key}" ${u.permissions.includes(key)?'checked':''}> ${esc(label)}</label>`).join('')}<button>Salvează permisiunile</button></form>`).join('')}</details>
   <details><summary>Audit operațional</summary><p>Metadate pentru cererile API de modificare: autor, rută, rezultat și moment. Nu salvăm parole, conținut de mesaje sau corpuri de cereri. Codul de răspuns nu garantează o modificare efectivă.</p><a href="/api/admin/audit-export" download>Exportă istoricul arhivat (NDJSON)</a><div class="ops-grid"><label>De la<input type="date" id="ops-audit-from"></label><label>Până la<input type="date" id="ops-audit-to"></label></div><button type="button" data-op="export-audit">Exportă perioada</button><ol id="ops-audit"></ol><button type="button" data-op="audit">Încarcă următoarele 50 de evenimente</button></details>`:''}`;
   dirty=false;auditAfter=0;
  }catch(e){root.innerHTML=`<p role="alert">${esc(e.message)}</p><button type="button" data-op="refresh">Reîncearcă</button>`;}
 }
 root.addEventListener('input',()=>dirty=true);
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
 root.addEventListener('submit',async e=>{
  e.preventDefault();const f=e.target,button=e.submitter;if(button)button.disabled=true;
  try{
   if(f.dataset.form==='content'){
    const next={revision:content.revision,texts:{},store:{...content.store},theme:{},visible:{}};
    for(const [key,value] of new FormData(f)){const [group,name]=key.split('.');if(['texts','store','theme'].includes(group)&&name&&value!=='')next[group][name]=value;}
    next.theme.motion=f.elements.motion.checked;
    for(const key of Object.keys(content.sections))next.visible[key]=f.elements['visible.'+key]?.checked??(content.visible[key]!==false);
    for(const key of ['catalogBuildImage','catalogBundleTitle','catalogBundleImage','catalogBundleHref','catalogBundleCta'])if(content.texts[key]!=null)next.texts[key]=content.texts[key];
    await api('/api/admin/site-content','PUT',next);
   }else if(f.dataset.form==='schedule'){
    await api('/api/admin/operations/backup-settings','PUT',{revision:backupState.settings.revision,enabled:f.elements.enabled.checked,hours:Number(f.elements.hours.value)});
   }else if(f.dataset.form==='permissions'){
    const u=users.users.find(u=>u.id===Number(f.dataset.user));if(!confirm('Aplici noile permisiuni pentru '+u.username+'?'))return;
    await api('/api/admin/operations/permissions','PUT',{id:u.id,revision:u.revision,permissions:[...new FormData(f).getAll('scope')]});
   }
   dirty=false;await load();status('Salvat.');
  }catch(error){status(error.message);}finally{if(button)button.disabled=false;}
 });
 root.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b||(!b.dataset.op&&!b.dataset.restore))return;
  b.disabled=true;try{
   if(b.dataset.op==='refresh')await load();
   if(b.dataset.op==='backup'){const result=await api('/api/admin/operations/backups','POST',{});await load();status('Backup verificat: '+result.id);}
   if(b.dataset.restore){if(!confirm('Pregătești recuperarea? Baza activă nu se schimbă.'))return;const r=await api('/api/admin/operations/restore','POST',{id:b.dataset.restore});status(r.message+(r.kind==='cloud-checkpoint'?' Punct: ':' Fișier: managed-backups/')+r.file);}
   if(b.dataset.op==='restore-content'){const id=Number(document.getElementById('ops-version').value);if(!id||!confirm('Publici versiunea selectată? Conținutul actual va fi păstrat în istoric.'))return;await api('/api/admin/site-content','PUT',{revision:content.revision,restoreVersion:id});dirty=false;await load();status('Versiune restaurată.');}
   if(b.dataset.op==='audit'){const r=await api('/api/admin/operations/audit?after='+auditAfter);const list=document.getElementById('ops-audit');for(const row of r.rows){const li=document.createElement('li');li.textContent=`${row.at} · ${row.actor} · ${row.method} ${row.route} · ${row.status}`;list.append(li);}auditAfter=r.next;status(r.rows.length?`${r.rows.length} evenimente încărcate.`:'Ai ajuns la sfârșitul auditului.');}
   if(b.dataset.op==='export-audit'){const from=document.getElementById('ops-audit-from').value,to=document.getElementById('ops-audit-to').value;const a=document.createElement('a');a.href='/api/admin/audit-export?'+new URLSearchParams({...(from?{from}:{}),...(to?{to:to+'T23:59:59.999Z'}:{})});a.download='dms-audit.ndjson';a.click();}
  }catch(error){status(error.message);}finally{b.disabled=false;}
 });
 document.querySelector('[data-settings="operations"]')?.addEventListener('click',()=>{if(!root.children.length)load();});
})();
(()=>{
 const root=document.getElementById('company-editor');if(!root)return;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let content,dirty=false;
 async function request(method='GET',body){const r=await fetch('/api/admin/site-content',{method,headers:body?{'Content-Type':'application/json'}:{},...(body?{body:JSON.stringify(body)}:{})});const data=await r.json();if(!r.ok)throw Error(data.error||'Nu pot încărca datele firmei.');return data;}
 function render(){
  const values={...content.storeDefaults,...content.store};
  const field=key=>{const label=content.storeFields[key],value=values[key]??'';
   const options=key==='dataMode'?{demo:'Date demonstrative — neconfirmate',live:'Date reale — confirmate'}:key==='vatStatus'?{unconfirmed:'De confirmat',registered:'Plătitor TVA', 'not-registered':'Neplătitor TVA'}:null;
   return `<label>${esc(label)}${options?`<select name="${key}">${Object.entries(options).map(([v,l])=>`<option value="${v}" ${value===v?'selected':''}>${esc(l)}</option>`).join('')}</select>`:key==='paymentMethods'?`<textarea name="${key}" maxlength="500" rows="3">${esc(value)}</textarea>`:`<input name="${key}" type="${key.toLowerCase().includes('email')?'email':key==='mapUrl'?'url':'text'}" value="${esc(value)}" maxlength="${key==='idno'?13:500}" ${key==='idno'?'inputmode="numeric"':''}>`}</label>`;
  };
  root.innerHTML=`<h2>Datele firmei</h2><p>Informațiile sunt folosite în footer, showroom și paginile informative. Exemplele nu reprezintă o firmă verificată. Înlocuiește-le înainte de publicare. Adresele opționale goale folosesc showroomul / emailul principal.</p><p role="status" aria-live="polite"></p><form>${[['Date juridice',['dataMode','company','idno','legalAddress','vatStatus','vat']],['Contacte și reclamații',['phone','email','complaintsEmail','returnsAddress']],['Showroom și program',['showroom','hours','closed','mapUrl']],['Plată',['paymentMethods']]].map(([title,keys])=>`<fieldset><legend>${title}</legend><div class="ops-grid">${keys.map(field).join('')}</div></fieldset>`).join('')}<button type="submit">Salvează datele firmei</button> <button type="button" data-company-reload>Reîncarcă</button> <a href="/" target="_blank" rel="noopener">Vezi site-ul</a></form>`;
 }
 async function load(){
  if(dirty&&!confirm('Renunți la modificările nesalvate ale firmei?'))return;
  try{content=await request();render();dirty=false;}catch(e){root.innerHTML=`<p role="alert">${esc(e.message)}</p><button type="button" data-company-reload>Reîncearcă</button>`;}
 }
 root.addEventListener('input',()=>dirty=true);
 root.addEventListener('change',()=>dirty=true);
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
 root.addEventListener('click',e=>{if(e.target.closest('[data-company-reload]'))load();});
 root.addEventListener('submit',async e=>{
  e.preventDefault();const button=e.submitter;button.disabled=true;
  try{
   const next={revision:content.revision,texts:content.texts,theme:content.theme,visible:content.visible,store:Object.fromEntries(new FormData(e.target))};
   await request('PUT',next);dirty=false;content=await request();render();root.querySelector('[role=status]').textContent='Datele firmei au fost salvate. Se afișează pe site la reîncărcarea paginii.';
  }catch(error){root.querySelector('[role=status]').textContent=error.message;}finally{button.disabled=false;}
 });
 document.querySelector('[data-settings="company"]')?.addEventListener('click',()=>{if(!dirty)load();});
})();
