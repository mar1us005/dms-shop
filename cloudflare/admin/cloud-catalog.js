(()=>{
 const main=document.querySelector('main');if(!main)return;
 let catalog=null,selected=null,busy=false,page=0;
 const section=document.createElement('section');section.className='panel';
 section.innerHTML='<h2>Catalog online</h2><p>Poți modifica denumiri, mărci, descrieri și ordinea categoriilor. Prețurile, stocurile, imaginile și specificațiile tehnice sunt momentan doar pentru consultare.</p><div class="actions"><label>Listă<select id="catalog-kind"><option value="product">Produse</option><option value="category">Categorii</option><option value="subcategory">Subcategorii</option></select></label><label>Caută<input id="catalog-search" type="search" placeholder="Denumire sau cod"></label><button type="button" class="secondary" id="catalog-reload">Reîncarcă catalogul</button></div><p id="catalog-status" role="status">Se încarcă…</p><div class="table-scroll"><table><thead><tr><th>Denumire</th><th>Detalii</th><th>Acțiune</th></tr></thead><tbody id="catalog-rows"></tbody></table></div><div class="actions"><button type="button" class="secondary" id="catalog-prev">Înapoi</button><span id="catalog-page"></span><button type="button" class="secondary" id="catalog-next">Înainte</button></div>';
 main.insertBefore(section,document.querySelector('#content-form'));
 const dialog=document.createElement('dialog');dialog.className='catalog-editor';dialog.innerHTML='<form><h2>Editează elementul</h2><div id="catalog-inputs" class="grid"></div><p id="catalog-edit-status" role="status"></p><div class="actions"><button type="submit">Salvează pe site</button><button type="button" class="secondary" id="catalog-cancel">Renunță</button></div></form>';main.append(dialog);
 const find=id=>document.getElementById(id),message=find('catalog-status'),kind=find('catalog-kind'),search=find('catalog-search');
 async function api(options){const response=await fetch('/api/admin/catalog',options);const data=await response.json();if(response.status===401){location.replace('/login.html');throw Error('Sesiune expirată.');}if(!response.ok)throw Error(data.error||'Operație nereușită.');return data;}
 function render(){
  if(!catalog)return;const all=kind.value==='product'?catalog.products:catalog.nomenclator[kind.value==='category'?'categories':'subcategories'];
  const query=search.value.trim().toLocaleLowerCase('ro');const filtered=all.filter(item=>(item.name+' '+(item.code||'')).toLocaleLowerCase('ro').includes(query));
  if(kind.value!=='product')filtered.sort((a,b)=>a.sort-b.sort||a.id-b.id);
  page=Math.min(page,Math.max(0,Math.ceil(filtered.length/20)-1));const tbody=find('catalog-rows');tbody.replaceChildren();
  for(const item of filtered.slice(page*20,page*20+20)){
   const tr=document.createElement('tr'),name=document.createElement('td'),details=document.createElement('td'),action=document.createElement('td'),button=document.createElement('button');
   name.textContent=item.name;details.textContent=kind.value==='product'?`${item.code} · ${item.sale??item.price} MDL · stoc ${item.stock}`:`Ordine: ${item.sort} · ${item.slug}`;
   button.type='button';button.className='secondary';button.textContent='Editează';button.setAttribute('aria-label','Editează '+item.name);button.onclick=()=>edit(item);action.append(button);tr.append(name,details,action);tbody.append(tr);
  }
  find('catalog-page').textContent=`${filtered.length} elemente · pagina ${page+1} / ${Math.max(1,Math.ceil(filtered.length/20))} · versiunea ${catalog.revision}`;
  find('catalog-prev').disabled=page===0;find('catalog-next').disabled=(page+1)*20>=filtered.length;
 }
 function edit(item){
  selected={id:item.id,kind:kind.value,revision:catalog.revision};const inputs=find('catalog-inputs');inputs.replaceChildren();
  const fields=selected.kind==='product'?[['name','Denumire',200],['brand','Marcă',100],['spec','Descriere scurtă',1000]]:[['name','Denumire',100],['sort','Ordine',10000]];
  for(const [key,title,max] of fields){const label=document.createElement('label');label.textContent=title;const input=document.createElement(key==='spec'?'textarea':'input');input.name=key;input.value=item[key]??'';if(key==='sort'){input.type='number';input.min=0;input.max=max;input.step=1;}else input.maxLength=max;if(key==='name'||key==='sort')input.required=true;label.append(input);inputs.append(label);}
  find('catalog-edit-status').textContent='';dialog.showModal();
 }
 async function load(){catalog=await api();render();message.textContent='Catalog încărcat.';}
 kind.onchange=search.oninput=()=>{page=0;render();};
 find('catalog-prev').onclick=()=>{page--;render();};find('catalog-next').onclick=()=>{page++;render();};
 find('catalog-reload').onclick=()=>load().catch(error=>message.textContent=error.message);
 find('catalog-cancel').onclick=()=>{if(!busy)dialog.close();};dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
 dialog.querySelector('form').onsubmit=async event=>{
  event.preventDefault();if(busy)return;busy=true;const submit=dialog.querySelector('[type=submit]');submit.disabled=true;
  const changes={};for(const input of find('catalog-inputs').querySelectorAll('input,textarea'))changes[input.name]=input.name==='sort'?Number(input.value):input.value;
  try{await api({method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({...selected,changes})});dialog.close();await load();message.textContent='Salvat. Modificarea este disponibilă pe site; reîncarcă pagina magazinului.';}
  catch(error){find('catalog-edit-status').textContent=error.message;}finally{busy=false;submit.disabled=false;}
 };
 load().catch(error=>message.textContent=error.message);
})();
