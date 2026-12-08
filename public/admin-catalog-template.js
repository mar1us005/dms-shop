window.AdminCatalogTemplate=(()=>{
'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function render(api,sub){
 const host=document.getElementById('catalog-template-editor');if(!host)return;
 const state=api.getState(),schema=CatalogTemplate.template(state,sub);
 host.hidden=!schema;if(!schema){host.replaceChildren();return;}
 const originalRevision=state.revision,subId=sub.id;
 function paint(draft){
  host.innerHTML=`<section class="catalog-template-panel" aria-label="Șablon catalog ${esc(sub.name)}"><header><div><p class="catalog-template-kicker">Șablon subcategorie · date existente păstrate</p><h3>Șablon și filtre: ${esc(sub.name)}</h3><p>O singură configurare pentru editorul de produs, catalog, card și comparație. Legăturile istorice și datele tehnice rămân păstrate.</p></div><a href="catalog.html?category=sub-${sub.id}" target="_blank" rel="noopener">Vezi catalogul ↗</a></header><div class="catalog-template-actions"><button type="button" data-template-defaults>Încarcă valorile implicite</button><button type="button" data-template-save class="button">Salvează șablonul</button></div><p data-template-status role="status" aria-live="polite"></p>${draft.fields.length?'':'<p class="catalog-template-warning">Nu există specificații asociate acestei subcategorii. Folosește „Adaugă specificație” pentru a configura câmpurile și filtrele; datele tehnice existente rămân disponibile.</p>'}<div data-template-fields>${draft.fields.map(f=>{
   const spec=state.specifications.find(s=>s.id===f.specId);if(!spec)return '';
   if(f.aliasOf)return `<p class="catalog-template-alias"><strong>${esc(spec.name)}</strong> este legată de <strong>${esc(state.specifications.find(s=>s.id===f.aliasOf)?.name)}</strong>. ID-urile și valorile originale sunt păstrate; în magazin se afișează un singur câmp.</p>`;
   const select=(name,label,choices)=>`<label>${label}<select data-template-key="${name}">${choices.map(([v,l])=>`<option value="${v}"${f[name]===v?' selected':''}>${l}</option>`).join('')}</select></label>`;
   return `<details class="catalog-template-field" data-template-spec="${f.specId}"><summary>${esc(spec.name)}<small>${f.filter==='primary'?'Filtru principal':f.filter==='advanced'?'Mai multe filtre':'Fără filtru'}</small></summary><div class="catalog-template-grid"><label>Ordine<input type="number" min="1" max="10000" step="1" data-template-key="order" value="${f.order}"></label>${select('filter','Loc în filtre',[['primary','Principal'],['advanced','Mai multe filtre'],['off','Ascuns din filtre']])}${select('kind','Tip valoare',[['choice','Opțiune'],['number','Număr'],['boolean','Da / Nu'],['text','Text']])}<label>Unitate<input maxlength="20" data-template-key="unit" value="${esc(f.unit)}" placeholder="Ex.: GHz, GB, W"></label>${select('control','Control filtru',[['choices','Valori cu bifă'],['range','Interval numeric']])}<label>Grup în fișa produsului<input maxlength="60" data-template-key="group" value="${esc(f.group)}"></label></div><div class="catalog-template-flags">${[['required','Obligatoriu'],['card','În card'],['detail','În fișa produsului'],['compare','În comparație']].map(([k,l])=>`<label><input type="checkbox" data-template-key="${k}"${f[k]?' checked':''}>${l}</label>`).join('')}</div></details>`;
  }).join('')}</div><section class="catalog-template-preview" aria-label="Previzualizare șablon"><h4>Previzualizare fără salvare</h4><div data-template-preview></div></section></section>`;
  const status=host.querySelector('[data-template-status]'),save=host.querySelector('[data-template-save]');
  function read(){const next=structuredClone(draft);for(const row of host.querySelectorAll('[data-template-spec]')){const f=next.fields.find(f=>f.specId===Number(row.dataset.templateSpec));for(const input of row.querySelectorAll('[data-template-key]'))f[input.dataset.templateKey]=input.type==='checkbox'?input.checked:input.type==='number'?Number(input.value):input.value;}return next;}
  function preview(){try{
   const next=CatalogTemplate.template(state,sub,read(),true),nom={...state,subcategories:state.subcategories.map(s=>s.id===sub.id?{...s,catalogTemplate:next}:s)},product=state.products.find(p=>p.subcategoryId===sub.id);
   const names=next.fields.filter(f=>!f.aliasOf&&f.filter!=='off').map(f=>state.specifications.find(s=>s.id===f.specId)?.name);
   const issues=[];for(const f of next.fields.filter(f=>!f.aliasOf&&f.kind==='number')){const values=state.specificationValues.filter(v=>v.specificationId===f.specId);const invalid=values.filter(v=>CatalogTemplate.numeric(v.label,f)===null);if(invalid.length)issues.push((state.specifications.find(s=>s.id===f.specId)?.name||'Câmp')+': '+invalid.length+' valori nu pot fi convertite în numere; rămân păstrate.');}
   host.querySelector('[data-template-preview]').innerHTML='<p><strong>Filtre:</strong> '+esc(names.join(' · ')||'Niciun filtru tehnic vizibil')+'</p>'+(product?'<p><strong>'+esc(product.name)+'</strong><br>'+esc(CatalogTemplate.rows(product,nom,'card').slice(0,3).map(f=>f.name+': '+f.value).join(' · ')||'Nicio caracteristică selectată pentru card')+'</p>':'')+issues.map(s=>'<p class="catalog-template-warning">'+esc(s)+'</p>').join('');
   status.textContent='Modificările se aplică doar după salvare.';return next;
  }catch(error){status.textContent=error.message;return null;}}
  host.onchange=preview;
  host.querySelector('[data-template-defaults]').onclick=()=>paint(CatalogTemplate.defaults(state,sub));
  save.onclick=async()=>{const nextTemplate=preview();if(!nextTemplate)return;save.disabled=true;try{const current=api.getState();if(current.revision!==originalRevision)throw Error('Catalogul s-a modificat. Redeschide subgrupa înainte de salvare.');await api.saveCatalogTemplate(subId,nextTemplate,originalRevision);render(api,api.getState().subcategories.find(s=>s.id===subId));host.querySelector('[data-template-status]').textContent='Șablon salvat. Datele produselor sunt păstrate.';api.toast('Șablonul a fost salvat.');}catch(error){status.textContent=error.message;}finally{save.disabled=false;}};
  preview();
 }
 paint(schema);
}
return {render};
})();
