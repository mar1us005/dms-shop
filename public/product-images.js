window.ProductImages=(()=>{
const $=s=>document.querySelector(s);
let productId=null,version=0,busy=false,loaded=false,data={revision:0,images:[]};

function status(text){
  const el=$('#product-image-status');
  if(el)el.textContent=text||'';
}
function drop(){return $('#gallery-drop');}
function fileInput(){return $('#product-image-file');}

function controls(){
  const canEdit=!!productId&&loaded&&!busy;
  const full=data.images.length>=10;
  const zone=drop();
  if(zone){
    zone.classList.toggle('is-disabled',!canEdit||full);
    zone.classList.toggle('is-busy',busy);
  }
  const input=fileInput();
  if(input)input.disabled=!canEdit||full;
  $('#product-image-gallery')?.querySelectorAll('button').forEach(b=>b.disabled=!canEdit);
}

function show(){
  const box=$('#product-image-preview');
  if(box){
    box.replaceChildren();
    if(data.image){
      const img=document.createElement('img');
      img.src=data.image;
      img.alt='Poza principală a produsului';
      box.append(img);
    }else{
      box.textContent=productId?'Nicio poză':'';
    }
  }
  const count=$('#gallery-count');
  if(count)count.textContent=`${data.images.length} / 10`;
  const gallery=$('#product-image-gallery');
  if(!gallery)return;
  gallery.replaceChildren();
  data.images.forEach((photo,index)=>{
    const primary=index===0;
    const tile=document.createElement('article');
    tile.className='image-tile'+(primary?' is-primary':'');
    tile.innerHTML=`<img src="${photo.url}" alt="Fotografia ${index+1}">
      ${primary?'<span class="image-tile-badge">Principală</span>':''}
      <div class="image-tile-actions">
        ${primary?'<span class="image-tile-note">Pe site</span>':`<button type="button" data-primary="${index}">Principală</button>`}
        <button type="button" class="image-tile-delete" data-delete="${photo.id}" aria-label="Șterge fotografia ${index+1}">Șterge</button>
      </div>`;
    gallery.append(tile);
  });
  controls();
}

function reorder(from,to){
  if(from===to)return;
  const ids=data.images.map(p=>p.id);
  ids.splice(to,0,ids.splice(from,1)[0]);
  return request('PUT',null,{ids},'Poza principală a fost actualizată.');
}

async function prepareFile(file){
  const optimized=await window.DMSImage.optimize(file,{maxSide:1200,quality:.85,background:'#ffffff'});
  if(optimized.size>5*1024*1024)throw Error(`${file.name||'Fișier'}: depășește 5 MB după optimizare.`);
  return optimized;
}

async function request(method,imageId,body,okText){
  if(!productId||busy||!loaded)return;
  const id=productId,current=version,revision=data.revision;
  busy=true;controls();status('Se salvează…');
  try{
    const response=await fetch('/api/admin/products/'+id+'/images'+(imageId?'/'+imageId:''),{
      method,
      headers:{
        'X-Gallery-Revision':String(revision),
        'Content-Type':method==='POST'?(body.type||'application/octet-stream'):'application/json'
      },
      body:method==='POST'?body:body?JSON.stringify(body):undefined
    });
    const result=await response.json();
    if(response.status===401){location.replace('/login.html');return;}
    if(!response.ok)throw Error(result.error);
    if(current===version){
      data=result;
      show();
      status(okText||'Galeria a fost actualizată.');
      window.dispatchEvent(new CustomEvent('admin-product-media',{detail:{id,image:data.image,images:data.images}}));
    }
  }catch(error){
    if(current===version)status(error.message||'Imaginea nu poate fi citită.');
    throw error;
  }finally{
    busy=false;controls();
  }
}

async function uploadFiles(files){
  const list=[...files].filter(Boolean);
  if(!list.length)return;
  if(!productId||!loaded)throw Error('Salvează produsul înainte de a încărca fotografii.');
  const room=10-data.images.length;
  if(room<1)throw Error('Sunt permise maximum 10 fotografii.');
  const take=list.slice(0,room);
  for(let i=0;i<take.length;i++){
    status(`Se optimizează ${i+1} din ${take.length}…`);
    const file=await prepareFile(take[i]);
    status(`Se încarcă ${i+1} din ${take.length}…`);
    await request('POST',null,file,take.length===1?'Fotografia a fost adăugată.':`Au fost adăugate ${i+1} din ${take.length} fotografii.`);
  }
  if(list.length>room)status(`Au fost adăugate ${take.length} fotografii. Restul depășesc limita de 10.`);
}

$('#product-image-gallery')?.addEventListener('click',e=>{
  const del=e.target.closest('[data-delete]');
  if(del){request('DELETE',del.dataset.delete,null,'Fotografia a fost ștearsă.').catch(()=>{});return;}
  const primary=e.target.closest('[data-primary]');
  if(primary)Promise.resolve(reorder(Number(primary.dataset.primary),0)).catch(()=>{});
});

fileInput()?.addEventListener('change',async e=>{
  const files=e.target.files;
  try{await uploadFiles(files);}catch(error){status(error.message);}
  e.target.value='';
});

const zone=drop();
if(zone){
  zone.addEventListener('dragover',e=>{
    e.preventDefault();
    if(!zone.classList.contains('is-disabled'))zone.classList.add('is-over');
  });
  zone.addEventListener('dragleave',()=>zone.classList.remove('is-over'));
  zone.addEventListener('drop',async e=>{
    e.preventDefault();
    zone.classList.remove('is-over');
    try{await uploadFiles(e.dataTransfer?.files||[]);}catch(error){status(error.message);}
  });
}

return{
  async open(id){
    productId=id||null;
    const current=++version;
    loaded=false;
    data={revision:0,images:[]};
    const input=fileInput();
    if(input)input.value='';
    status('');
    show();
    if(!id)return;
    try{
      const response=await fetch('/api/admin/products/'+id+'/images');
      if(!response.ok)throw Error();
      const result=await response.json();
      if(current===version){data=result;loaded=true;show();status('');}
    }catch{
      if(current===version)status('Galeria nu poate fi încărcată. Redeschide produsul.');
    }
  }
};
})();
