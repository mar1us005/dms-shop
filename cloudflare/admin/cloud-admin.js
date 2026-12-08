const form=document.querySelector('#content-form'),status=document.querySelector('#status');let current=null,dirty=false;
const catalogScript=document.createElement('script');catalogScript.src='/cloud-catalog.js';document.head.append(catalogScript);
document.querySelector('.notice').textContent='Activ: texte, datele firmei, aspectul site-ului și editarea descriptivă a produselor și categoriilor. Prețurile, stocurile, comenzile, clienții și partenerii sunt încă în migrare. Modificările online nu se sincronizează în adminul local.';
const titles={action:'Culoarea principală',secondary:'Culoarea secundară',surface:'Fundalul paginii',motion:'Animații',catalogBuild:'Configurator în catalog',catalogBundle:'Pachete în catalog',intro:'Introducere',categories:'Categorii',benefits:'Avantaje',sale:'Reduceri',new:'Produse noi',pick:'Recomandări',bundles:'Pachete',ordering:'Cum comanzi',office:'Showroom'};
function field(group,key,title,value,type='text',placeholder=''){
 const label=document.createElement('label');label.textContent=title;
 const input=document.createElement(type==='textarea'?'textarea':'input');if(type!=='textarea')input.type=type;
 input.name=group+'.'+key;input.dataset.group=group;input.dataset.key=key;
 if(type==='checkbox')input.checked=!!value;else input.value=value??'';
 if(type==='text'||type==='textarea'){input.maxLength=500;input.placeholder=placeholder;}
 label.append(input);return label;
}
async function api(path,options){const response=await fetch(path,options);const data=await response.json();if(response.status===401){location.replace('/login.html');throw Error('Sesiunea a expirat.');}if(!response.ok)throw Error(data.error||'Operația nu a reușit.');return data;}
function render(){
 for(const [group,id] of [['store','store-fields'],['texts','text-fields'],['theme','theme-fields'],['visible','visible-fields']]){
  const box=document.getElementById(id);box.replaceChildren();
  if(group==='store')for(const [key,title] of Object.entries(current.storeFields))box.append(field(group,key,title,current.store[key],key==='paymentMethods'?'textarea':'text',current.storeDefaults[key]||''));
  if(group==='texts')for(const [key,[title,,fallback]] of Object.entries(current.fields))box.append(field(group,key,title,current.texts[key],'textarea',fallback));
  if(group==='theme')for(const key of ['action','secondary','surface','motion'])box.append(field(group,key,titles[key],current.theme[key],key==='motion'?'checkbox':'color'));
  if(group==='visible')for(const key of Object.keys(current.sections))box.append(field(group,key,titles[key]||key,current.visible[key],'checkbox'));
 }
 document.querySelector('#revision').textContent='Versiunea '+current.revision;form.hidden=false;dirty=false;
}
async function load(){current=await api('/api/admin/site-content');render();status.textContent='Date încărcate. Modificările se publică doar după salvare.';}
form.addEventListener('input',()=>{dirty=true;});
window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
form.addEventListener('submit',async event=>{
 event.preventDefault();const save=document.querySelector('#save');save.disabled=true;
 const data={revision:current.revision,texts:{},store:{},theme:{},visible:{}};
 for(const input of form.querySelectorAll('[data-group]'))data[input.dataset.group][input.dataset.key]=input.type==='checkbox'?input.checked:input.value;
 status.textContent='Se salvează…';
 try{current=await api('/api/admin/site-content',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});render();status.textContent='Salvat pe site. Reîncarcă pagina magazinului pentru a vedea modificările.';}
 catch(error){status.textContent=error.message;}finally{save.disabled=false;}
});
document.querySelector('#reload').onclick=()=>{if(dirty&&!confirm('Renunți la modificările nesalvate?'))return;load().catch(error=>status.textContent=error.message);};
document.querySelector('#logout').onclick=async()=>{if(dirty&&!confirm('Ieși fără să salvezi modificările?'))return;try{await api('/api/auth/logout',{method:'POST'});dirty=false;location.replace('/login.html');}catch(error){status.textContent=error.message;}};
(async()=>{try{const session=await api('/api/auth/status');if(!session.user){location.replace('/login.html');return;}document.querySelector('#identity').textContent=session.user.username;await load();}catch(error){status.textContent=error.message;}})();
