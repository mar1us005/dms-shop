(async()=>{const {searchProducts}=await import('./search-panel.js');const $=s=>document.querySelector(s),S=Shop;let products=[],nom={},limit=24,active={};
await window.DMSI18n?.ready;const I=window.DMSI18n,tr=(s,p)=>I?.t(s,p)||s,en=(...args)=>I?.entity(...args)||args[3];
const uiPrice=p=>p.b2b?(p.usdCents??0)/100:S.price(p);
const scopeFor=state=>window.DMSComponents.catalogScope(state,nom);
const schemaType=key=>scopeFor({category:key}).leaf?.typeKey||'';
const technicalKeys=()=>Object.keys(ConfigSchema[schemaType($('#filter-category').value)]||{}).filter(k=>k!=='cpuCodes');
const values=(p,key)=>p.technical?.[key]===undefined?[]:Array.isArray(p.technical[key])?p.technical[key].map(String):[String(p.technical[key])];
function options(select,items,current,label){select.replaceChildren(new Option(tr(label),''));items.forEach(([value,text])=>select.add(new Option(tr(text),value)));if(current&&!items.some(([v])=>v===current))select.add(new Option(current+' ('+tr('indisponibil')+')',current));select.value=current||'';}
function fillCategoryFilter(){
 for(const sel of [$('#filter-category'),$('#catalog-leaf-select')]){
  sel.replaceChildren(new Option(tr("Alege subgrupa"),''));
  for(const group of window.DMSComponents.catalogNavigation(nom)){
   const options=document.createElement('optgroup');options.label=en('categories',group.id,'name',group.name);
   group.children.forEach(sub=>options.append(new Option(en('subcategories',sub.id,'name',sub.name),'sub-'+sub.id)));sel.append(options);
  }
 }
}
let navigationState='';
const shortcutSvg=d=>'<svg class="dms-i" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
const shortcutLinks=()=>[['configurator.html','is-config','Configurator PC','Alege piesele, verificăm compatibilitatea','<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>'],['bundles.html','is-bundles','Pachete','Seturi gata făcute, la preț mai mic','<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v9h14v-9M12 8v13M12 8S10 3 7.5 4.5 9 8 12 8zm0 0s2-5 4.5-3.5S15 8 12 8z"/>'],['catalog.html?offers=1','is-offers','Reduceri','Produse cu preț redus acum','<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>']].map(([href,cls,title,text,icon])=>'<a class="catalog-shortcut '+cls+'" href="'+href+'"><span class="catalog-shortcut-icon">'+shortcutSvg(icon)+'</span><span class="catalog-shortcut-text"><b>'+S.esc(tr(title))+'</b><small>'+S.esc(tr(text))+'</small></span><i aria-hidden="true">'+DMSIcons.svg('external',16)+'</i></a>').join('');
const subIconRules=[[/lichid|aio/,'cooler-aio'],[/ventilat/,'cooler'],[/cooler|racire/,'cooler-air'],[/suport/,'tool'],[/procesor/,'cpu'],[/placi de baza|placa de baza/,'board'],[/placi video|placa video/,'gpu'],[/ups|neintrerupt/,'battery'],[/incarcat/,'battery'],[/prelungitor/,'plug'],[/genti|geant/,'bag'],[/ram|ddr/,'ram'],[/carcas/,'case-tower'],[/surse|sursa/,'psu'],[/laptop/,'laptop'],[/monitor/,'monitor'],[/seturi/,'peripheral'],[/tastatur/,'keyboard-full'],[/mouse/,'mouse'],[/camer/,'webcam'],[/hard disk|hdd/,'hdd'],[/ssd/,'ssd'],[/usb|microsd|card/,'usb'],[/nas/,'server'],[/rack|adaptoare/,'cable'],[/optic/,'disc'],[/imprimant/,'printer'],[/pc/,'case']];
const subIcon=name=>{const n=String(name||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();return subIconRules.find(([r])=>r.test(n))?.[1]||'';};
function scopeNavigation(scope){
 const selected=scope.leaf?'sub-'+scope.leaf.id:'';
 $('#filter-category').value=selected;$('#catalog-leaf-select').value=selected;
 const choosing=!['leaf','results'].includes(scope.kind);
 $('.catalog-layout').classList.toggle('is-choosing-subgroup',choosing);
 $('#main-content').classList.toggle('catalog-choosing',choosing);
 $('#catalog-subgroup-choices').hidden=!choosing;$('#catalog-products-view').hidden=choosing;
 if(choosing&&filterDialog.open)filterDialog.close();
 $('.catalog-results').setAttribute('aria-label',choosing?'Navigare catalog':'Produse');
 const key=scope.kind+':'+selected+':'+(scope.group?.id||history.state?.catalogGroup||'');if(navigationState===key)return;navigationState=key;
 const group=scope.group||scope.groups.find(g=>g.slug===history.state?.catalogGroup);
 const leafCount=sub=>products.filter(p=>window.DMSComponents.catalogMatchesLeaf(p,sub,nom)).length;
 const link=sub=>{const count=leafCount(sub);return '<a data-catalog-leaf="sub-'+sub.id+'" href="catalog.html?category=sub-'+sub.id+'"'+(sub.id===scope.leaf?.id?' aria-current="page"':'')+'><span>'+S.esc(en('subcategories',sub.id,'name',sub.name))+'</span><small aria-label="'+count+' produse în subgrupă">'+count+'</small></a>';};
 const tree=scope.groups.map(g=>'<details data-browse-group="'+S.esc(g.slug)+'"'+(g.id===group?.id?' open':'')+'><summary>'+S.esc(en('categories',g.id,'name',g.name))+'</summary><div>'+g.children.map(link).join('')+'</div></details>').join('');
 $('#catalog-subgroup-navigation').innerHTML='<details class="catalog-navigation-root"><summary data-i18n="Navigare pe subgrupe">Navigare pe subgrupe</summary><div class="catalog-navigation-tree">'+tree+'</div></details>';
 const countLabel=n=>tr(n===1?'{count} produs':'{count} produse',{count:n});
 const directoryGroups=scope.group?[scope.group]:scope.groups;
 $('#catalog-subgroup-choices').innerHTML=(scope.kind==='invalid'?'<p role="status" data-i18n="Linkul nu mai indică o subgrupă disponibilă. Alege o subgrupă de mai jos.">Linkul nu mai indică o subgrupă disponibilă. Alege o subgrupă de mai jos.</p>':'')+'<nav class="catalog-shortcuts" aria-label="'+S.esc(tr('Scurtături'))+'">'+shortcutLinks()+'</nav><div id="category-pages">'+directoryGroups.map(g=>{
  const total=g.children.reduce((sum,sub)=>sum+leafCount(sub),0);
  const icon=window.CategoryIcons?.svg(g.icon||g.children[0]?.typeKey,24)||'';
  return '<section class="account-panel category-design category-directory-card" data-browse-group="'+S.esc(g.slug)+'"><div class="category-directory-head"><span class="category-directory-icon" aria-hidden="true">'+icon+'</span><div><h2>'+S.esc(en('categories',g.id,'name',g.name))+'</h2><p>'+countLabel(total)+', '+tr(g.children.length===1?'{count} subgrupă':'{count} subgrupe',{count:g.children.length})+'</p></div></div><ul>'+g.children.map(sub=>'<li><a data-catalog-leaf="sub-'+sub.id+'" href="catalog.html?category=sub-'+sub.id+'"><span class="category-directory-subicon" aria-hidden="true">'+(window.CategoryIcons?.svg(sub.icon||subIcon(sub.name)||sub.typeKey||g.icon,20)||'')+'</span><span><strong>'+S.esc(en('subcategories',sub.id,'name',sub.name))+'</strong><small>'+countLabel(leafCount(sub))+'</small></span><span aria-hidden="true">'+DMSIcons.svg('right',16)+'</span></a></li>').join('')+'</ul></section>';
 }).join('')+'</div>';
 const crumbs=$('#main-content>.breadcrumbs');crumbs.innerHTML='<a href="catalog.html" data-i18n="Catalog">Catalog</a>'+(!scope.leaf&&scope.group?'<span aria-hidden="true">/</span><span aria-current="page">'+S.esc(en('categories',scope.group.id,'name',scope.group.name))+'</span>':'')+(scope.leaf?'<span aria-hidden="true">/</span><button type="button" data-choose-group="'+S.esc(scope.group.slug)+'">'+S.esc(en('categories',scope.group.id,'name',scope.group.name))+'</button><span aria-hidden="true">/</span><span aria-current="page">'+S.esc(en('subcategories',scope.leaf.id,'name',scope.leaf.name))+'</span>':'');
}
function switchLeaf(key){
 const next={...active};delete next.group;delete next.category;
 Object.keys(next).filter(k=>k.startsWith('s_')||k.startsWith('t_')||k.startsWith('n_')).forEach(k=>delete next[k]);
 const leaf=scopeFor({category:key}).leaf;if(leaf)next.category='sub-'+leaf.id;
 const available=new Set(window.DMSComponents.catalogManufacturerChoices(products.filter(p=>!leaf||window.DMSComponents.catalogMatchesLeaf(p,leaf,nom)),nom).filter(v=>v.count>0).map(v=>v.key));
 const selected=window.DMSComponents.catalogManufacturerSelection(next).filter(k=>available.has(k));delete next.brand;delete next.brands;if(selected.length===1)next.brand=selected[0];else if(selected.length>1)next.brands=JSON.stringify(selected);
 history.pushState(null,'','catalog.html'+(Object.keys(next).length?'?'+new URLSearchParams(next):''));restore();if(filterDialog.open)closeFilters();$('#catalog-filters').scrollTop=0;$('#catalog-title').focus();
}
$('#main-content').addEventListener('click',e=>{
 const leaf=e.target.closest('[data-catalog-leaf]');if(leaf){if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();const group=leaf.closest('[data-browse-group]')?.dataset.browseGroup;if(group)history.replaceState({...history.state,catalogGroup:group},'');switchLeaf(leaf.dataset.catalogLeaf);return;}
 const group=e.target.closest('[data-choose-group]');if(group){history.pushState(null,'','catalog.html?group='+encodeURIComponent(group.dataset.chooseGroup));restore();$('#catalog-title').focus();}
});
$('#catalog-leaf-select').addEventListener('change',()=>switchLeaf($('#catalog-leaf-select').value));
let adminFacets=[],manufacturerChoices=[];
function facets(restore={}){
 const type=$('#filter-category').value,leaf=scopeFor({category:type}).leaf,list=products.filter(p=>!leaf||window.DMSComponents.catalogMatchesLeaf(p,leaf,nom));
 $('#filter-brand').value=restore.brand||'';$('#manufacturer-filters').replaceChildren();
 const root=$('#technical-filters');root.replaceChildren();
 const searchLabel=document.createElement('label');searchLabel.className='catalog-spec-search';searchLabel.textContent=tr("Specificații");
 const specSearch=document.createElement('input');specSearch.type='search';specSearch.placeholder=tr("Caută o specificație");specSearch.setAttribute('aria-label',tr('Caută o specificație'));
 specSearch.addEventListener('input',syncFacetVisibility);
 searchLabel.append(specSearch);root.append(searchLabel);
 root.hidden=!leaf;
 adminFacets=window.DMSComponents.catalogUsefulFacets(window.DMSComponents.catalogLeafFacets(list,nom,leaf),schemaType(type)||leaf?.slug||'');
 const makerSelection=window.DMSComponents.catalogManufacturerSelection(restore),makerOptions=window.DMSComponents.catalogManufacturerChoices(list,nom,adminFacets);
 for(const key of makerSelection)if(!makerOptions.some(v=>v.key===key))makerOptions.push({key,label:key+' (indisponibil)',count:0});
 manufacturerChoices=makerOptions;
 // Older exact specification URLs retain their original predicate and removable chip.
 // Their values remain represented in the single manufacturer control, not a second facet.
 for(const facet of adminFacets.filter(f=>window.DMSComponents.catalogIsManufacturer(f.name)))for(const id of window.DMSComponents.catalogSpecSelection(restore['s_'+facet.id])){const input=document.createElement('input');input.type='checkbox';input.hidden=true;input.checked=true;input.dataset.specId=facet.id;input.value=String(id);root.append(input);}
 const visibleFacets=adminFacets.filter(f=>!f.template||f.template.filter!=='off'||restore['s_'+f.id]||Object.keys(restore).some(k=>k.startsWith('n_'+f.id+'_')));
 const shownIds=new Set(visibleFacets.map(f=>f.id));
 for(const [key,value] of Object.entries(restore).filter(([k])=>/^s_\d+$/.test(k)&&!shownIds.has(Number(k.slice(2)))))for(const id of window.DMSComponents.catalogSpecSelection(value)){const input=document.createElement('input');input.type='checkbox';input.hidden=true;input.checked=true;input.dataset.specId=key.slice(2);input.value=String(id);root.append(input);}
 const advanced=document.createElement('details');advanced.className='catalog-facet catalog-advanced-facets';const advancedTitle=document.createElement('summary');advancedTitle.textContent=tr("Mai multe filtre");advanced.append(advancedTitle);
 const displayed=[{id:'manufacturer',name:'Producător',manufacturer:true,options:makerOptions},...visibleFacets.filter(f=>!window.DMSComponents.catalogIsManufacturer(f.name))];
 for(const [index,facet] of displayed.entries()){
  const selected=new Set(facet.manufacturer?makerSelection:window.DMSComponents.catalogSpecSelection(restore['s_'+facet.id]));
  const group=document.createElement('details');group.className='catalog-facet';group.dataset.specName=facet.name;group.open=selected.size>0||Object.keys(restore).some(k=>k.startsWith('n_'+facet.id+'_'))||!!type&&!facet.manufacturer&&index<=2;
  const summary=document.createElement('summary'),name=document.createElement('span'),count=document.createElement('span');
  name.textContent=facet.manufacturer?tr(facet.name):en('specifications',facet.id,'name',facet.name);count.className='catalog-facet-count';if(facet.manufacturer)count.dataset.manufacturerCount='';else count.dataset.specCount=facet.id;count.textContent=selected.size?String(selected.size):String(facet.options.length);
  summary.append(name,count);group.append(summary);
  const body=document.createElement('div');body.className='catalog-facet-body';
  if(facet.options.length>8){
   const label=document.createElement('label');label.className='catalog-facet-search';label.textContent=tr('Caută în {name}',{name:facet.manufacturer?tr(facet.name):en('specifications',facet.id,'name',facet.name)});
   const input=document.createElement('input');input.type='search';input.placeholder=tr("Caută o valoare");input.autocomplete='off';
   input.addEventListener('input',syncFacetVisibility);
   label.append(input);body.append(label);
  }
  const choices=document.createElement('div');choices.className='catalog-facet-options';
  if(facet.template?.control==='range'){
   const range=document.createElement('div');range.className='catalog-number-range';
   for(const edge of ['min','max']){const label=document.createElement('label');label.textContent=tr(edge==='min'?'De la':'Până la')+(facet.template.unit?' ('+facet.template.unit+')':'');const input=document.createElement('input');input.type='number';input.min='0';input.step='any';input.setAttribute('aria-describedby','filter-error');input.dataset.rangeSpec=facet.id;input.dataset.rangeEdge=edge;input.value=restore['n_'+facet.id+'_'+edge]||'';input.addEventListener('change',()=>apply());label.append(input);range.append(label);}body.append(range);choices.hidden=true;
   if(facet.options.some(v=>window.CatalogTemplate.numeric(v.label,facet.template)===null)){const note=document.createElement('p');note.className='catalog-facet-empty';note.textContent=tr("Produsele fără o valoare numerică verificată nu apar când aplici un interval.");body.append(note);}
  }
  for(const [valueIndex,value] of facet.options.entries()){
   const label=document.createElement('label');label.className='catalog-facet-value';label.dataset.valueLabel=value.label;
   const input=document.createElement('input');input.type='checkbox';if(facet.manufacturer)input.dataset.manufacturer='';else input.dataset.specId=facet.id;input.value=String(facet.manufacturer?value.key:value.id);input.id=facet.manufacturer?'manufacturer-'+valueIndex:'spec-'+facet.id+'-'+value.id;
   input.checked=selected.has(facet.manufacturer?value.key:value.id);input.disabled=!value.count&&!input.checked;
   const text=document.createElement('span');text.textContent=facet.manufacturer?value.label:en('specificationValues',value.id,'label',value.label);
   const count=document.createElement('small');count.textContent=String(value.count);count.setAttribute('aria-label',value.count+(value.count===1?' produs':' produse')+' în categorie');
   input.addEventListener('change',()=>{if(facet.manufacturer)$('#filter-brand').value='';apply();});
   label.append(input,text,count);choices.append(label);
  }
  if(!facet.options.length){const note=document.createElement('p');note.className='catalog-facet-empty';note.textContent='Nu sunt valori active pentru această specificație.';choices.append(note);}
  body.append(choices);group.append(body);group.dataset.facetId=facet.id;(facet.manufacturer?$('#manufacturer-filters'):facet.template?.filter==='advanced'?advanced:root).append(group);
 }
 if(advanced.children.length>1)root.append(advanced);
 const legacy=document.createElement('details');legacy.className='catalog-facet catalog-legacy-facets';
 const title=document.createElement('summary');title.textContent='Alte caracteristici tehnice';legacy.append(title);
 for(const key of technicalKeys()){
  const field=ConfigSchema[schemaType(type)][key],available=[...new Set(list.flatMap(p=>values(p,key)))].sort((a,b)=>a.localeCompare(b,'ro',{numeric:true}));
  const pilotLabel=leaf&&(leaf.typeKey==='cpu'||leaf.typeKey==='ssd'&&['ssd-interne','ssd','ssd-hdd'].includes(leaf.slug))?({capacity:'Capacitate',interface:'Interfață stocare',socket:'Socket',integratedGraphics:'Grafică integrată'}[key]):null;
  if(!restore['t_'+key]&&pilotLabel&&adminFacets.some(f=>f.name===pilotLabel))continue;
  if(!available.length&&!restore['t_'+key])continue;
  if(!restore['t_'+key]&&adminFacets.some(f=>S.normalize(f.name)===S.normalize(field[0])))continue;
  const label=document.createElement('label'),select=document.createElement('select');label.textContent=tr(field[0]);select.id='facet-'+key;select.dataset.facet=key;
  options(select,available.map(value=>[value,field[1]==='boolean'?(value==='true'?'Da':'Nu'):value]),restore['t_'+key]||'','Oricare');
  for(const option of select.options)option.dataset.countLabel=option.textContent;
  label.append(select);legacy.append(label);
 }
 if(legacy.children.length>1)root.append(legacy);
}
function syncFacetVisibility(){
 const specQuery=S.normalize($('.catalog-spec-search input')?.value||'');
 document.querySelectorAll('[data-facet-id]').forEach(group=>{
  const valueQuery=S.normalize(group.querySelector('.catalog-facet-search input')?.value||'');
  let visible=0,available=0;const selected=group.querySelectorAll('input:checked').length+[...group.querySelectorAll('[data-range-spec]')].filter(input=>input.value!=='').length;
  group.querySelectorAll('[data-value-label]').forEach(row=>{
   const input=row.querySelector('input'),count=Number(row.dataset.resultCount||0);
   if(count>0)available++;
   row.hidden=!input.checked&&(!count||!S.normalize(row.dataset.valueLabel+' '+row.textContent).includes(valueQuery));
   if(!row.hidden)visible++;
  });
  const badge=group.querySelector('.catalog-facet-count');badge.textContent=String(selected||available);badge.setAttribute('aria-label',tr(selected?'{count} valori selectate':'{count} valori cu rezultate',{count:selected||available}));
  const search=group.querySelector('.catalog-facet-search');if(search)search.hidden=available<=8&&!valueQuery&&!search.contains(document.activeElement);
  group.hidden=!selected&&(!available||group.dataset.facetId!=='manufacturer'&&!S.normalize(group.dataset.specName+' '+group.querySelector('summary').textContent).includes(specQuery));
  let note=group.querySelector('.catalog-search-empty');
  if(!note){note=document.createElement('p');note.className='catalog-facet-empty catalog-search-empty';note.textContent='Nicio valoare nu corespunde căutării.';group.querySelector('.catalog-facet-body').append(note);}
  note.hidden=visible>0;
  if((selected||specQuery)&&group.closest('.catalog-advanced-facets'))group.closest('.catalog-advanced-facets').open=true;
 });
}
function refreshFacetCounts(counts){
 const focused=document.activeElement;
 document.querySelectorAll('[data-facet-id] [data-value-label]').forEach(row=>{
  const input=row.querySelector('input'),count=input.hasAttribute('data-manufacturer')?counts.manufacturers.get(input.value)||0:counts.specs.get(Number(input.dataset.specId))?.get(Number(input.value))||0;
  row.dataset.resultCount=String(count);input.disabled=!count&&!input.checked;
  const label=row.querySelector('small');label.textContent=String(count);label.setAttribute('aria-label',count+(count===1?' produs':' produse')+' cu celelalte filtre aplicate');
 });
 document.querySelectorAll('[data-facet]').forEach(select=>{
  const values=counts.technical.get(select.dataset.facet)||new Map();let available=0;
  for(const option of select.options){if(!option.value)continue;const count=values.get(option.value)||0;option.textContent=option.dataset.countLabel+' ('+count+')';option.hidden=!count&&!option.selected;option.disabled=!count&&!option.selected;if(!option.hidden)available++;}
  select.closest('label').hidden=!available&&!select.value;
 });
 const legacy=$('.catalog-legacy-facets');if(legacy)legacy.hidden=![...legacy.querySelectorAll('label')].some(label=>!label.hidden);
 syncFacetVisibility();
 const focusedGroup=focused?.closest('[data-facet-id]');
 if(focusedGroup&&(focusedGroup.hidden||focused.closest('[data-value-label]')?.hidden)){
  (focusedGroup.hidden?($('#technical-filters').hidden?$('#filter-category'):$('.catalog-spec-search input')):focusedGroup.querySelector('summary'))?.focus();
 }
}
function quickFilters(counts){
 let region=$('#quick-filters');if(!region){region=document.createElement('div');region.id='quick-filters';region.className='quick-filters';region.setAttribute('role','group');region.setAttribute('aria-label','Filtre rapide după specificații');$('.catalog-toolbar').before(region);}
 region.replaceChildren();
 if(!active.category){region.hidden=true;return;}
 const facet=adminFacets.find(f=>{const n=f.options.filter(v=>v.count>0).length;return !window.DMSComponents.catalogIsManufacturer(f.name)&&(!f.template||f.template.filter==='primary'&&f.template.control==='choices')&&!/^(cod producator|model)$/.test(S.normalize(f.name))&&n>1&&n<=6;});
 if(facet){
  const label=document.createElement('span');label.className='quick-filter-label';label.textContent=en('specifications',facet.id,'name',facet.name);region.append(label);
  const current=counts.specs.get(facet.id)||new Map(),selected=window.DMSComponents.catalogSpecSelection(active['s_'+facet.id]);
  for(const option of facet.options.filter(v=>(current.get(v.id)||0)>0||selected.includes(v.id))){
   const b=document.createElement('button');b.type='button';b.textContent=option.label;
   const count=document.createElement('small');count.textContent=' '+(current.get(option.id)||0);count.setAttribute('aria-label',tr('{count} produse cu celelalte filtre aplicate',{count:current.get(option.id)||0}));b.append(count);
   b.setAttribute('aria-pressed',String(window.DMSComponents.catalogSpecSelection(active['s_'+facet.id]).includes(option.id)));
   b.onclick=()=>{const input=document.getElementById('spec-'+facet.id+'-'+option.id);input.checked=!input.checked;apply();};region.append(b);
  }
 }
 region.hidden=!region.querySelector('button');
}
function restore(){
 const params=new URLSearchParams(location.search);active=Object.fromEntries(params);const scope=scopeFor(active);active=window.CatalogTemplate.normalizeSelection(active,nom,scope.leaf);
 if(scope.leaf){active.category='sub-'+scope.leaf.id;delete active.group;}else if(scope.kind==='choice'){delete active.category;if(scope.group)active.group=scope.group.slug;}
 if(!scope.leaf)Object.keys(active).filter(k=>k.startsWith('s_')||k.startsWith('t_')||k.startsWith('n_')).forEach(k=>delete active[k]);
 const query=new URLSearchParams(active);if(query.toString()!==params.toString())history.replaceState(history.state,'','catalog.html'+(query.size?'?'+query:''));
 $('#filter-category').value=scope.leaf?'sub-'+scope.leaf.id:'';$('#filter-min').value=active.min||'';$('#filter-max').value=active.max||'';$('#filter-stock').checked=active.stock==='1';$('#filter-offers').checked=active.offers==='1';$('#catalog-sort').value=['asc','desc','name'].includes(active.sort)?active.sort:'default';
 facets(active);const saved=Number(history.state?.catalogLimit);limit=Number.isSafeInteger(saved)&&saved>=24?Math.max(24,Math.min(products.length,saved)):24;render();
}
function collect(){const next={};for(const key of ['new','recommended'])if(active[key]==='1')next[key]='1';const q=(new URLSearchParams(location.search).get('q')||'').trim();if(q)next.q=q;for(const [key,id] of [['category','category'],['min','min'],['max','max']]){const value=$('#filter-'+id).value;if(value!=='')next[key]=value;}const makers=[...document.querySelectorAll('[data-manufacturer]:checked')].map(input=>input.value);if(makers.length===1)next.brand=makers[0];else if(makers.length>1)next.brands=JSON.stringify(makers);else if($('#filter-brand').value)next.brand=$('#filter-brand').value;if($('#filter-stock').checked)next.stock='1';if($('#filter-offers').checked)next.offers='1';if($('#catalog-sort').value!=='default')next.sort=$('#catalog-sort').value;document.querySelectorAll('[data-facet]').forEach(s=>{if(s.value)next['t_'+s.dataset.facet]=s.value;});const groups=new Map();document.querySelectorAll('[data-spec-id]:checked').forEach(input=>{const id=input.dataset.specId;if(!groups.has(id))groups.set(id,[]);groups.get(id).push(input.value);});for(const [id,ids] of groups)next['s_'+id]=ids.join(',');document.querySelectorAll('[data-range-spec]').forEach(input=>{if(input.value!=='')next['n_'+input.dataset.rangeSpec+'_'+input.dataset.rangeEdge]=input.value;});return next;}
function apply(push=true){const next=collect();const invalid=(next.min!==undefined&&(!Number.isFinite(Number(next.min))||Number(next.min)<0))||(next.max!==undefined&&(!Number.isFinite(Number(next.max))||Number(next.max)<0))||(next.min!==undefined&&next.max!==undefined&&Number(next.min)>Number(next.max));for(const id of ['min','max'])$('#filter-'+id).setAttribute('aria-invalid',String(!!invalid));const rangeInvalid=Object.entries(next).some(([k,v])=>/^n_\d+_(min|max)$/.test(k)&&(!Number.isFinite(Number(v))||Number(v)<0||k.endsWith('_min')&&next[k.replace(/_min$/,'_max')]!==undefined&&Number(v)>Number(next[k.replace(/_min$/,'_max')])));if(rangeInvalid){$('#filter-error').textContent=tr("Verifică intervalele numerice: minimul trebuie să fie mai mic sau egal cu maximul.");return false;}if(invalid){$('#filter-error').textContent=tr("Prețul minim trebuie să fie mai mic sau egal cu prețul maxim.");return false;}$('#filter-error').textContent='';active=next;limit=24;const qs=new URLSearchParams(next);history[push?'pushState':'replaceState'](null,'','catalog.html'+(qs.size?'?'+qs:''));render();return true;}
function render(){
 const scope=scopeFor(active);scopeNavigation(scope);
 const search=searchProducts(products,active.q||'',nom);
 const base=['leaf','results'].includes(scope.kind)?search.products.filter(p=>((active.min===undefined&&active.max===undefined)||!p.requestPrice)&&(active.new!=='1'||p.isNew)&&(active.recommended!=='1'||!!p.assembly)&&(!scope.leaf||window.DMSComponents.catalogMatchesLeaf(p,scope.leaf,nom))&&(active.min===undefined||uiPrice(p)>=Number(active.min))&&(active.max===undefined||uiPrice(p)<=Number(active.max))):[];
 const fields=[...document.querySelectorAll('[data-facet]')].map(select=>select.dataset.facet);
 const counts=window.DMSComponents.catalogFacetCounts(base,active,nom,fields),list=counts.products;
 refreshFacetCounts(counts);quickFilters(counts);
if(active.sort==='asc')list.sort((a,b)=>uiPrice(a)-uiPrice(b));if(active.sort==='desc')list.sort((a,b)=>uiPrice(b)-uiPrice(a));if(active.sort==='name')list.sort((a,b)=>en('products',a.id,'name',a.name).localeCompare(en('products',b.id,'name',b.name),I?.locale||'ro'));
const title=scope.kind==='invalid'?'Subgrupă indisponibilă':scope.kind==='choice'?'Catalog':active.q?tr('Rezultate pentru „{query}”',{query:active.q}):scope.leaf?.name||(active.new==='1'?'Produse noi':active.recommended==='1'?'PC-uri asamblate':active.offers?'Produse la reducere':'Catalog');
{const intro=$('#main-content>.shop-intro'),choosing=scope.kind==='choice'||scope.kind==='invalid';intro.hidden=choosing;intro.textContent=choosing?'':tr(scope.kind==='results'?'Rezultate din toate subgrupele. Alege o subgrupă pentru filtrele tehnice dedicate.':'Filtrează produsele din subgrupa aleasă, compară opțiunile și verifică disponibilitatea.');}
$('#catalog-filter-hint').hidden=!!scope.leaf;
$('#catalog-filter-hint').textContent=tr("Alege o subgrupă pentru filtrele tehnice asociate. Căutarea generală păstrează filtrele comune.");
$('#apply-filters').textContent=tr('Vezi {count} produse',{count:list.length});
$('#catalog-title').textContent=scope.leaf&&!active.q?en('subcategories',scope.leaf.id,'name',scope.leaf.name):tr(title);document.title=$('#catalog-title').textContent+' — DMS';$('#catalog-count').textContent=tr('{shown} din {total} produse',{shown:Math.min(limit,list.length),total:list.length})+(search.approximate&&list.length?' · '+tr('Potriviri apropiate'):'');$('#catalog-grid').innerHTML=list.length?list.slice(0,limit).map(S.card).join(''):'<div class="shop-empty"><h2 data-i18n="Niciun produs găsit">Niciun produs găsit</h2><p data-i18n="Încearcă un interval de preț mai larg sau elimină unul dintre filtre.">Încearcă un interval de preț mai larg sau elimină unul dintre filtre.</p><a href="catalog.html" data-i18n="Vezi toate produsele">Vezi toate produsele</a></div>';$('#catalog-more').hidden=list.length<=limit;$('#catalog-more').textContent=tr('Arată următoarele {count} produse',{count:Math.min(24,Math.max(0,list.length-limit))});S.bindCards($('#catalog-grid'),products);
if(scope.kind==='results')$('#catalog-grid').querySelectorAll('.rail-open>p').forEach((label,index)=>{const product=list[index],sub=scope.groups.flatMap(g=>g.children).find(s=>s.id===product?.subcategoryId);if(sub)label.textContent=en('subcategories',sub.id,'name',sub.name)+(label.textContent?' · '+label.textContent:'');});
const labels={q:'Căutare',category:'Subgrupă',brand:'Producător',brands:'Producător',min:'De la',max:'Până la',stock:'În stoc',offers:'Reduceri',new:'Produse noi',recommended:'Recomandări'};$('#active-filters').replaceChildren();const entries=Object.entries(active).filter(([key])=>key!=='sort');const schema=schemaType(active.category);for(const [key,value] of entries){const b=document.createElement('button');b.type='button';const spec=key.startsWith('s_')||key.startsWith('n_')?adminFacets.find(f=>f.id===Number(key.split('_')[1])):null;const label=spec?en('specifications',spec.id,'name',spec.name)+(key.startsWith('n_')?(' '+tr(key.endsWith('_min')?'De la':'Până la'))+(spec.template?.unit?' ('+spec.template.unit+')':''):''):key.startsWith('s_')?'Specificație':key.startsWith('t_')?ConfigSchema[schema]?.[key.slice(2)]?.[0]||'Specificație':labels[key]||key;b.textContent=(spec?label:tr(label))+(['stock','offers','new','recommended'].includes(key)?'':': '+(key==='brands'?window.DMSComponents.catalogManufacturerSelection({brands:value}).map(key=>manufacturerChoices.find(v=>v.key===key)?.label||key).join(', '):key==='brand'?(manufacturerChoices.find(v=>v.key===value)?.label||value):key.startsWith('s_')?window.DMSComponents.catalogSpecSelection(value).map(id=>{const v=(nom.specificationValues||[]).find(v=>v.id===id);return v?en('specificationValues',id,'label',v.label):tr('Indisponibil');}).join(', '):key==='category'?(()=>{const sub=scopeFor({category:value}).leaf;return sub?en('subcategories',sub.id,'name',sub.name):tr(S.categoryLabel(value,nom)||S.categories[value]||value);})():S.categories[value]||value));b.insertAdjacentHTML('beforeend',' '+DMSIcons.svg('x',14));b.setAttribute('aria-label',tr('Elimină filtrul {name}',{name:tr(label)}));b.onclick=()=>{const next={...active};delete next[key];if(key==='category'){Object.keys(next).filter(k=>(k.startsWith('t_')||k.startsWith('s_')||k.startsWith('n_'))).forEach(k=>delete next[k]);delete next.brand;delete next.brands;}const qs=new URLSearchParams(next);history.pushState(null,'','catalog.html'+(qs.size?'?'+qs:''));restore();};$('#active-filters').append(b);}$('#open-filters').textContent=tr('Filtre')+(entries.length?' ('+entries.length+')':'');}
// Native modal supplies keyboard containment, Escape and an inert background on phones.
const filterDialog=document.createElement('dialog');filterDialog.className='catalog-filter-dialog';filterDialog.setAttribute('aria-labelledby','catalog-filter-title');$('#main-content').append(filterDialog);
const mobileFilters=matchMedia('(max-width:800px)');
function finishClosingFilters(){const panel=$('#catalog-filters');panel.classList.remove('open');$('.catalog-layout').prepend(panel);document.body.classList.remove('catalog-filters-visible');$('#open-filters').setAttribute('aria-expanded','false');if(mobileFilters.matches&&!$('#catalog-products-view').hidden)$('#open-filters').focus();}
function closeFilters(){if(filterDialog.open)filterDialog.close();else finishClosingFilters();}
filterDialog.addEventListener('close',finishClosingFilters);
filterDialog.addEventListener('click',e=>{if(e.target!==filterDialog)return;const r=filterDialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeFilters();});
mobileFilters.addEventListener('change',()=>{if(filterDialog.open)closeFilters();});
$('#open-filters').onclick=()=>{if(!mobileFilters.matches)return;const panel=$('#catalog-filters');filterDialog.append(panel);panel.classList.add('open');document.body.classList.add('catalog-filters-visible');$('#open-filters').setAttribute('aria-expanded','true');filterDialog.showModal();$('#filter-category').focus();};$('#close-filters').onclick=closeFilters;
$('#filters-form').onsubmit=e=>{e.preventDefault();if(!apply()){$('#filter-min').focus();return;}if(mobileFilters.matches)closeFilters();};$('#filter-category').onchange=()=>switchLeaf($('#filter-category').value);
for(const id of ['min','max','stock','offers'])$('#filter-'+id).addEventListener('change',()=>apply());
$('#technical-filters').addEventListener('change',e=>{if(e.target.matches('[data-facet]'))apply();});
$('#catalog-sort').onchange=()=>apply();$('#clear-filters').onclick=()=>{const leaf=scopeFor(active).leaf;history.pushState(null,'','catalog.html'+(leaf?'?category=sub-'+leaf.id:''));$('#search').value='';$('#filter-error').textContent='';for(const id of ['min','max'])$('#filter-'+id).removeAttribute('aria-invalid');restore();$('#catalog-filters').scrollTop=0;if(!leaf)$('#catalog-title').focus();};$('#catalog-more').onclick=()=>{const before=limit;limit+=24;history.replaceState({...history.state,catalogLimit:limit},'');render();$('#catalog-grid').querySelectorAll('.shop-product-link')[before]?.focus();};window.addEventListener('popstate',restore);
try{const data=await S.get('/api/products');products=data.products;if(products.some(p=>p.b2b))$('#filter-min').closest('fieldset').querySelector('legend').textContent=tr("Preț, USD (TVA inclus)");nom=data.nomenclator||{};window.__nomenclator=nom;fillCategoryFilter();restore();}catch(e){$('#catalog-count').textContent=tr("Catalog indisponibil");$('#catalog-grid').innerHTML='<div class="shop-empty"><p>'+S.esc(e.message)+'</p><button class="button" id="retry" data-i18n="Încearcă din nou">Încearcă din nou</button></div>';$('#retry').onclick=()=>location.reload();}
})().finally(()=>window.DMSI18n?.pageReady());
