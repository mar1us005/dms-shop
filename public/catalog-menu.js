(async()=>{if(window.DMSI18n)await window.DMSI18n.ready;
const tr=(s,p)=>window.DMSI18n?.t(s,p)||s,en=(...args)=>window.DMSI18n?.entity(...args)||args[3];
const fallback={
 categories:[
  {id:1,name:'Componente PC',slug:'componente-pc',icon:'cpu'},
  {id:2,name:'Monitoare',slug:'monitoare',icon:'monitor'},
  {id:3,name:'Periferice',slug:'periferice',icon:'peripheral'},
  {id:4,name:'Cabluri și adaptoare',slug:'cabluri',icon:'cable'}
 ],
 subcategories:[
  {id:1,categoryId:1,name:'Procesoare',slug:'procesoare',typeKey:'cpu'},
  {id:2,categoryId:1,name:'Plăci video',slug:'placi-video',typeKey:'gpu'},
  {id:3,categoryId:1,name:'Plăci de bază',slug:'placi-de-baza',typeKey:'board'},
  {id:4,categoryId:1,name:'Memorii RAM',slug:'memorii-ram',typeKey:'ram'},
  {id:5,categoryId:1,name:'SSD și HDD',slug:'ssd-hdd',typeKey:'ssd'},
  {id:6,categoryId:1,name:'Surse',slug:'surse',typeKey:'psu'},
  {id:7,categoryId:1,name:'Carcase',slug:'carcase',typeKey:'case'},
  {id:8,categoryId:1,name:'Răcire',slug:'racire',typeKey:'cooler'},
  {id:9,categoryId:2,name:'Monitoare',slug:'monitoare',typeKey:'monitor'},
  {id:10,categoryId:3,name:'Periferice',slug:'periferice',typeKey:'peripheral'},
  {id:11,categoryId:4,name:'Cabluri și adaptoare',slug:'cabluri',typeKey:'cable'}
 ]
};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hrefFor=key=>'catalog.html?category='+encodeURIComponent(key);
const subKey=s=>'sub-'+s.id;
function groupsFrom(nom){
 if(typeof window!=='undefined'&&window.DMSComponents?.catalogNavigation)return window.DMSComponents.catalogNavigation(nom).map(cat=>({id:'c'+cat.id,slug:cat.slug,name:cat.name,href:'catalog.html?group='+encodeURIComponent(cat.slug),icon:cat.icon,children:cat.children,hasPanel:cat.children.length>0}));
 const subs=[...(nom.subcategories||[])].filter(s=>s.active!==false).sort((a,b)=>(a.sort||0)-(b.sort||0));
 const cats=[...(nom.categories||[])].filter(c=>c.active!==false&&subs.some(s=>s.categoryId===c.id)).sort((a,b)=>(a.sort||0)-(b.sort||0));
 return cats.map(cat=>{
  const children=subs.filter(s=>s.categoryId===cat.id);
  return {id:'c'+cat.id,slug:cat.slug,name:cat.name,href:'catalog.html?group='+encodeURIComponent(cat.slug),icon:cat.icon,children,hasPanel:children.length>0};
 });
}
let groups=groupsFrom(fallback);
const dialog=document.createElement('dialog');dialog.id='catalog-dialog';dialog.className='catalog-dialog catalog-popup';dialog.setAttribute('aria-labelledby','catalog-modal-title');
const caret=document.createElement('span');caret.className='catalog-caret';caret.setAttribute('aria-hidden','true');
const sheet=document.createElement('div');sheet.className='catalog-sheet';
dialog.append(caret,sheet);document.body.append(dialog);
let opener=null,bound=false,hoverTimer=null,hoverPoint=null;
function cancelHover(){clearTimeout(hoverTimer);hoverTimer=null;}
const mobile=()=>matchMedia('(max-width:800px)').matches;
function go(href){if(!href)return;location.assign(new URL(href,location.href).href);}
function paint(){
 const activeId=dialog.open?dialog.querySelector('[data-group][aria-expanded="true"]')?.dataset.group||null:null;
 const groupIcon=g=>window.CategoryIcons?`<span class="catalog-group-icon">${CategoryIcons.svg(g.icon,18)}</span>`:'';
 const navHtml=groups.map((g,i)=>`<button type="button" class="catalog-group-button" data-group="${g.id}" aria-expanded="${i===0&&g.hasPanel?'true':'false'}" ${g.hasPanel?`aria-controls="catalog-panel-${g.id}"`:''}>${groupIcon(g)}<span class="catalog-group-label">${esc(en('categories',String(g.id).replace(/^c/,''),'name',g.name))}</span>${g.hasPanel?'<span class="catalog-chevron" aria-hidden="true"></span>':''}</button>`).join('');
 const panelsHtml=groups.map((g,i)=>{
  if(g.hasPanel){
   const columns=new Map();
   for(const sub of g.children){const title=sub.menuGroup||'';if(!columns.has(title))columns.set(title,[]);columns.get(title).push(sub);}
   return `<div id="catalog-panel-${g.id}" class="catalog-panel" data-panel="${g.id}" ${i?'hidden':''}><div class="catalog-panel-title"><h3>${esc(en('categories',String(g.id).replace(/^c/,''),'name',g.name))}</h3><span data-i18n="Alege subgrupa">Alege subgrupa</span></div><div class="catalog-columns">${[...columns].map(([title,subs])=>`<section>${title?`<h4><span aria-hidden="true">${window.CategoryIcons?CategoryIcons.svg(subs[0].typeKey||g.icon,20):""}</span>${esc(window.DMSI18n?.group(title)||title)}</h4>`:''}<div class="catalog-section-links">${subs.map(s=>`<a href="${hrefFor(subKey(s))}"><span class="catalog-subcategory-label">${esc(en('subcategories',s.id,'name',s.name))}</span><span class="catalog-subcategory-arrow" aria-hidden="true">${DMSIcons.svg('arrow',16)}</span></a>`).join('')}</div></section>`).join('')}</div></div>`;
  }
  return `<div id="catalog-panel-${g.id}" class="catalog-panel" data-panel="${g.id}" hidden><div class="catalog-leaf"><h3>${esc(en('categories',String(g.id).replace(/^c/,''),'name',g.name))}</h3><p data-i18n="Vezi produsele din această categorie.">Vezi produsele din această categorie.</p><a class="button" href="${g.href}" data-i18n="Vezi produsele">Vezi produsele</a></div></div>`;
 }).join('');
 sheet.innerHTML=`<div class="catalog-heading"><h2 id="catalog-modal-title" data-i18n="Catalog">Catalog</h2><a class="catalog-view-all" href="catalog.html"><span data-i18n="Vezi tot catalogul">Vezi tot catalogul</span> <span aria-hidden="true">${DMSIcons.svg('arrow',16)}</span></a><button type="button" class="catalog-close" aria-label="Închide catalogul" data-i18n-aria="Închide catalogul">${DMSIcons.svg('x')}</button></div><div class="catalog-body"><nav class="catalog-nav" aria-label="Grupe de produse" data-i18n-aria="Grupe de produse">${navHtml}</nav><div class="catalog-stage">${panelsHtml}</div></div><nav class="catalog-shortcuts" aria-label="Acces rapid" data-i18n-aria="Acces rapid"><a class="catalog-shortcut is-sale" href="catalog.html?offers=1"><span class="menu-tag" aria-hidden="true">%</span><span data-i18n="Reduceri">Reduceri</span></a><a class="catalog-shortcut is-bundle" href="bundles.html"><span class="menu-tag" aria-hidden="true">+</span><span data-i18n="Pachete și cadouri">Pachete și cadouri</span></a></nav>`;
 const back=document.createElement('button');back.type='button';back.className='catalog-back';back.hidden=true;back.textContent=tr('Înapoi la grupe');back.setAttribute('aria-label',tr('Înapoi la grupe'));sheet.querySelector('.catalog-body').prepend(back);
 // Pe telefon, sub titlul catalogului: linkurile principale ale magazinului (aceleași pe toate paginile).
 const pages=document.querySelector('.nav');if(pages){const links=document.createElement('nav');links.className='catalog-mobile-links';links.setAttribute('aria-label',tr('Pagini magazin'));pages.querySelectorAll(':scope>a').forEach(a=>links.append(a.cloneNode(true)));sheet.querySelector('.catalog-heading').after(links);}
 bindGroups();
 arrangePanels();
 if(dialog.open)select(activeId);
 paintSidebar();
}
function arrangePanels(){
 const stage=dialog.querySelector('.catalog-stage');
 for(const g of groups){
  const panel=document.getElementById('catalog-panel-'+g.id);
  if(!panel)continue;
  if(mobile())dialog.querySelector(`[data-group="${g.id}"]`)?.after(panel);
  else stage.append(panel);
 }
 const drilled=mobile()&&!!dialog.querySelector('[data-group][aria-expanded="true"]');
 dialog.classList.toggle('catalog-drilled',drilled);
 const back=dialog.querySelector('.catalog-back');if(back)back.hidden=!drilled;
}
function select(id,toggle=false){
 cancelHover();
 const target=id===null?null:id||groups.find(g=>g.hasPanel)?.id||groups[0]?.id;
 for(const g of groups){
  const b=dialog.querySelector(`[data-group="${g.id}"]`);
  const panel=document.getElementById('catalog-panel-'+g.id);
  const active=g.id===target&&!(toggle&&b?.getAttribute('aria-expanded')==='true');
  if(b){
   b.setAttribute('aria-expanded',String(!!(active&&g.hasPanel)));
   b.classList.toggle('is-active',active);
  }
  if(panel)panel.hidden=!active;
 }
 const selected=dialog.querySelector('[data-group][aria-expanded="true"]');
 dialog.classList.toggle('catalog-drilled',mobile()&&!!selected);
 const back=dialog.querySelector('.catalog-back');
 if(back)back.hidden=!mobile()||!selected;
 revealSelectedGroup();
}
function revealSelectedGroup(){
 if(!dialog.open||mobile())return;
 const nav=dialog.querySelector('.catalog-nav'),button=nav?.querySelector('[aria-expanded="true"]');
 if(!button)return;
 const row=button.getBoundingClientRect(),frame=nav.getBoundingClientRect();
 if(row.top<frame.top+6)nav.scrollTop+=row.top-frame.top-6;
 else if(row.bottom>frame.bottom-6)nav.scrollTop+=row.bottom-frame.bottom+6;
}
function place(anchor){
 const prefer=mobile()?(opener&&opener.offsetParent!==null?opener:null)||document.querySelector('.dock-catalog')||anchor:anchor;
 const r=prefer.getBoundingClientRect(),gap=8,edge=12;
 const viewport=document.documentElement.clientWidth;
 const frame=document.querySelector('.header')?.getBoundingClientRect()||r;
 const left=mobile()?8:Math.max(edge,Math.floor(frame.left));
 const width=mobile()?viewport-16:Math.min(1140,Math.ceil(frame.right)-left,viewport-left-edge);
 const bar=document.querySelector('.dms-subnav')?.getBoundingClientRect(),below=bar&&bar.height?Math.max(r.bottom,bar.bottom):r.bottom;
 const top=mobile()?12:Math.max(12,Math.round(below+gap));
 dialog.style.top=top+'px';dialog.style.left=left+'px';dialog.style.width=width+'px';
 sheet.style.setProperty('--catalog-available-height',Math.max(120,window.innerHeight-top-gap-(mobile()?76:16))+'px');
 dialog.style.setProperty('--caret',Math.max(22,Math.min(width-28,r.left+r.width/2-left))+'px');
}
function open(button,id){
 const anchor=mobile()?button:(document.getElementById('mobile-menu')||button);
 if(dialog.open&&opener===button){dialog.close();return;}
 window.DMSI18n?.prepareOverlay?.(dialog);
 opener=button;place(anchor);select(id||(mobile()?null:groups.find(g=>g.hasPanel)?.id||groups[0]?.id));
 if(!dialog.open)dialog.show();
 revealSelectedGroup();
 document.body.classList.add('catalog-open');
 document.getElementById('mobile-menu')?.setAttribute('aria-expanded','true');
 button.setAttribute('aria-expanded','true');
 dialog.querySelector(`[data-group="${id||groups[0]?.id}"]`)?.focus({preventScroll:true});
}
function paintSidebar(){
 const sidebar=document.getElementById('categories');
 if(!sidebar)return;
 sidebar.innerHTML=groups.map(g=>`<a class="category-btn" data-catalog-group="${esc(g.slug)}" href="${g.href}">${window.CategoryIcons?`<span class="catalog-group-icon">${CategoryIcons.svg(g.icon,18)}</span>`:''}${esc(en('categories',String(g.id).replace(/^c/,''),'name',g.name))}<span class="arrow" aria-hidden="true">${DMSIcons.svg('right',16)}</span></a>`).join('')+'<a class="category-btn sidebar-offers" href="catalog.html?offers=1">Promoții<span class="arrow" aria-hidden="true">'+DMSIcons.svg('right',16)+'</span></a>';
}
function bindGroups(){
 dialog.querySelectorAll('[data-group]').forEach(b=>{
  // Hover intent must not move a click target, or react to layout under a still cursor.
  b.addEventListener('pointermove',e=>{
   const moved=!hoverPoint||e.clientX!==hoverPoint.x||e.clientY!==hoverPoint.y;
   hoverPoint={x:e.clientX,y:e.clientY};
   if(!moved||mobile()||e.pointerType!=='mouse'||e.buttons||b.getAttribute('aria-expanded')==='true')return;
   cancelHover();hoverTimer=setTimeout(()=>select(b.dataset.group),160);
  });
  b.addEventListener('pointerleave',cancelHover);
  b.addEventListener('keydown',e=>{
   cancelHover();
   const buttons=[...dialog.querySelectorAll('[data-group]')],index=buttons.indexOf(b);
   if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
    e.preventDefault();
    const n=e.key==='Home'?0:e.key==='End'?buttons.length-1:(index+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length;
    buttons[n].focus();select(buttons[n].dataset.group);
   }
   if(e.key==='ArrowRight'){
    const panel=document.getElementById(b.getAttribute('aria-controls')||'catalog-panel-'+b.dataset.group);
    if(!panel||panel.hidden)return;
    e.preventDefault();select(b.dataset.group);panel.querySelector('a')?.focus();
   }
  });
 });
}
function onDialogClick(e){
 cancelHover();
 if(e.target.closest('.catalog-back')){const active=dialog.querySelector('[data-group][aria-expanded="true"]');select(null);active?.focus({preventScroll:true});return;}
 if(e.target.closest('.catalog-close')){dialog.close();return;}
 const group=e.target.closest('[data-group]');
 if(group&&dialog.contains(group)){
  const g=groups.find(item=>item.id===group.dataset.group);
  if(g?.hasPanel){
   e.preventDefault();select(g.id,mobile());
   if(mobile())dialog.querySelector('.catalog-back')?.focus({preventScroll:true});
   return;
  }
  e.preventDefault();
  go(g?.href||group.getAttribute('href'));
  return;
 }
 const a=e.target.closest('a[href]');
 if(a&&dialog.contains(a)){
  if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault();
  go(a.getAttribute('href'));
 }
}
function bindChrome(){
 if(bound)return;
 bound=true;
 const trigger=document.getElementById('mobile-menu')||document.createElement('button');
 if(!trigger.id){trigger.type='button';trigger.className='interior-catalog-trigger';trigger.innerHTML=DMSIcons.svg('menu',18)+' Catalog';const nav=document.querySelector('.shop-nav');if(nav)nav.prepend(trigger);else document.querySelector('.admin-header')?.append(trigger);}
 trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-controls','catalog-dialog');trigger.setAttribute('aria-expanded','false');
 if(!trigger.querySelector('.catalog-popup-arrow')){const arrow=document.createElement('span');arrow.className='catalog-popup-arrow';arrow.setAttribute('aria-hidden','true');trigger.append(arrow);}
 trigger.addEventListener('click',()=>open(trigger));
 document.addEventListener('click',e=>{const tile=e.target.closest('[data-catalog-group]');if(!tile||dialog.contains(tile))return;const group=groups.find(g=>g.slug===tile.dataset.catalogGroup);if(group){e.preventDefault();open(tile,group.id);}});
 dialog.addEventListener('click',onDialogClick);
 dialog.addEventListener('close',()=>{cancelHover();document.body.classList.remove('catalog-open');document.getElementById('mobile-menu')?.setAttribute('aria-expanded','false');opener?.setAttribute('aria-expanded','false');opener?.focus({preventScroll:true});});
 dialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();dialog.close();}});
 document.addEventListener('pointerdown',e=>{if(!dialog.open||dialog.contains(e.target)||trigger.contains(e.target)||e.target.closest('.dock-catalog'))return;dialog.close();});
 window.addEventListener('resize',()=>{arrangePanels();if(dialog.open){place(document.getElementById('mobile-menu')||opener||trigger);revealSelectedGroup();}});
 window.addEventListener('scroll',()=>{if(dialog.open)place(document.getElementById('mobile-menu')||opener||trigger);},{passive:true});
}
bindChrome();
paint();
fetch('/api/nomenclator').then(r=>r.ok?r.json():Promise.reject()).then(nom=>{
 groups=groupsFrom(nom);
 paint();
}).catch(()=>{});
})();
