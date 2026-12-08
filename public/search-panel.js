const tr=(s,p)=>typeof window==='undefined'?s:window.DMSI18n?.t(s,p)||s,en=(...args)=>typeof window==='undefined'?args[3]:window.DMSI18n?.entity(...args)||args[3];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// One search engine for suggestions and catalog. No external search service.
export function normalizeSearch(value){
 return String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  .replace(/plac[ai]\s+video/g,' gpu ').replace(/plac[ai]\s+de\s+baza/g,' motherboard ')
  .replace(/материнск(?:ая|ие|ую|ои)\s+плат[аыуе]/g,' motherboard ').replace(/блок[и]?\s+питания/g,' psu ').replace(/оперативная\s+память/g,' ram ')
  .replace(/\b(\d+)\s*(tb|gb|mb|mhz|ghz|w)\b/g,'$1$2')
  .replace(/([a-z0-9])[-_.](?=[a-z0-9])/g,'$1')
  .replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+/g,' ');
}
const aliases={
 gpu:['gpu','video','videocard'],cpu:['cpu','procesor','procesoare','processor'],
 motherboard:['motherboard','board'],ram:['ram','memorie','memorii','memory'],
 ssd:['ssd','solidstate'],hdd:['hdd','harddisk'],psu:['psu','sursa','surse'],
 case:['case','carcasa','carcase'],cooler:['cooler','racire'],monitor:['monitor','monitoare'],
 keyboard:['keyboard','tastatura','tastaturi'],mouse:['mouse','mouseuri'],
 pc:['pc','calculator','calculatoare','computer']
};
Object.entries({gpu:['видеокарта','видеокарты'],cpu:['процессор','процессоры'],motherboard:['материнская','материнские','материнка'],ram:['оперативная','оперативка'],psu:['блокпитания'],case:['корпус','корпуса'],cooler:['кулер','кулеры','охлаждение'],monitor:['монитор','мониторы'],keyboard:['клавиатура','клавиатуры'],mouse:['мышь','мыши'],pc:['компьютер','компьютеры']}).forEach(([key,words])=>aliases[key].push(...words));
const synonym=new Map(Object.entries(aliases).flatMap(([key,words])=>words.map(word=>[normalizeSearch(word),key])));
const tokens=value=>normalizeSearch(value).split(' ').filter(Boolean).map(t=>synonym.get(t)||t);
const canonical=value=>tokens(value).join(' ');
const labels={cpu:'procesor',gpu:'placa video',board:'placa de baza',ram:'memorie RAM',ssd:'SSD',hdd:'HDD',psu:'sursa',case:'carcasa',cooler:'racire',monitor:'monitor',pc:'PC calculator'};
const technicalLabels={capacity:'capacitate',frequency:'frecventa',speed:'viteza',socket:'socket',ramType:'tip memorie',interface:'interfata',wattage:'putere',formFactor:'format',sockets:'socket',boardFormats:'format placa de baza'};
const cache=new WeakMap();
const flatten=value=>Array.isArray(value)?value.flatMap(flatten):value&&typeof value==='object'?Object.values(value).flatMap(flatten):[String(value??'')];
function documentFor(p,nom){
 const language=typeof window==='undefined'?null:window.DMSI18n,revision=language?.revision||0,cached=cache.get(p);if(cached?.nom===nom&&cached.revision===revision)return cached.doc;
 const sub=nom.subcategories?.find(s=>s.id===p.subcategoryId),cat=nom.categories?.find(c=>c.id===sub?.categoryId);
 const specValues=(nom.specificationValues||[]).filter(v=>(p.specValueIds||[]).includes(v.id)).flatMap(v=>[v.label,(nom.specifications||[]).find(s=>s.id===v.specificationId)?.name||'']);
 const technical=Object.entries(p.technical||{}).flatMap(([key,value])=>{
  const raw=flatten(value),field=technicalLabels[key]||key;
  const unit=/capacity|storage/i.test(key)?'gb':/frequency|speed/i.test(key)?'mhz':/watt/i.test(key)?'w':'';
  return [field,...raw,...(unit?raw.filter(v=>/^\d+$/.test(v)).map(v=>v+unit):[])];
 });
 const translations=language?.translations()||{},russian=typeof window==='undefined'?{}:window.DMSLanguageData?.ru||{},ru=(type,item,field)=>item?(translations[type+':'+item.id+':'+field]?.ru||russian[item[field]]||''):'';
 const name=canonical([p.name,ru('products',p,'name')].join(' ')),code=normalizeSearch(p.code),brand=canonical(p.brand);
 // The legacy technical type may cover several real subcategories (SSD/HDD, peripherals).
 const category=canonical([sub?.name,cat?.name,ru('subcategories',sub,'name'),ru('categories',cat,'name'),sub?'':labels[p.type],p.assembly?'PC asamblat':''].join(' '));
 const translatedValues=(nom.specificationValues||[]).filter(v=>(p.specValueIds||[]).includes(v.id)).map(v=>ru('specificationValues',v,'label'));
 const details=canonical([p.spec,ru('products',p,'spec'),...technical,...specValues,...translatedValues].join(' '));
 const doc={name,code,brand,category,details,words:new Set(tokens([name,code,brand,category,details].join(' ')))};
 cache.set(p,{nom,revision,doc});return doc;
}
function distance(a,b,max){
 if(Math.abs(a.length-b.length)>max)return max+1;
 let prev=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(next[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));if(Math.min(...next)>max)return max+1;prev=next;}
 return prev[b.length];
}
const direct=(word,term)=>word===term||word.startsWith(term);
function score(doc,terms,phrase,fuzzy){
 let total=0;
 for(const term of terms){
  let weight=0;
  for(const [key,points] of [['code',100],['name',60],['brand',45],['category',25],['details',15]]){
   if(tokens(doc[key]).some(word=>direct(word,term)))weight=Math.max(weight,points);
  }
  if(!weight&&fuzzy&&/^[a-z]{4,}$/.test(term)){
   const max=term.length>=7?2:1;
   if([...doc.words].some(word=>/^[a-z]{4,}$/.test(word)&&distance(term,word,max)<=max))weight=5;
  }
  if(!weight)return null;total+=weight;
 }
 if(doc.code===phrase)total+=1000;
 if(doc.name===phrase)total+=800;
 else if(doc.name.includes(phrase))total+=100;
 return total;
}
export function searchProducts(products,query,nom={}){
 const terms=[...new Set(tokens(query))].slice(0,20),phrase=canonical(query);
 if(!terms.length)return {products:[...products],approximate:false};
 const run=fuzzy=>products.map((p,index)=>({p,index,score:score(documentFor(p,nom),terms,phrase,fuzzy)}))
  .filter(r=>r.score!==null).sort((a,b)=>b.score-a.score||Number(b.p.stock>0)-Number(a.p.stock>0)||a.index-b.index).map(r=>r.p);
 const exact=run(false);
 if(exact.length)return {products:exact,approximate:false,correctedQuery:null};
 const matches=run(true);
 return {products:matches,approximate:true,correctedQuery:matches.length?correctSearchQuery(matches,query,nom):null};
}
export function correctSearchQuery(products,query,nom={}){
 const vocabulary=new Map();
 for(const p of products){for(const value of [p.brand,p.name,documentFor(p,nom).category,documentFor(p,nom).details]){
  for(const word of String(value||'').match(/[\p{L}\p{N}]+/gu)||[]){const key=normalizeSearch(word);if(/^[a-z]{4,}$/.test(key)&&!vocabulary.has(key))vocabulary.set(key,word);}
 }}
 const docs=products.map(p=>documentFor(p,nom));
 const corrected=String(query).replace(/[\p{L}\p{N}]+/gu,word=>{
  const key=normalizeSearch(word),term=synonym.get(key)||key;
  if(!/^[a-z]{4,}$/.test(key)||docs.some(d=>[...d.words].some(w=>direct(w,term))))return word;
  let best=null,bestDistance=key.length>=7?2:1;
  for(const [candidate,label] of vocabulary){const delta=distance(key,candidate,bestDistance);if(delta<=bestDistance){if(best===null||delta<bestDistance){best=label;bestDistance=delta;}}}
  return best||word;
 });
 return corrected!==query?corrected:null;
}
export function searchSuggestions(products,query,groups){
 const suggestions=[...groups].map(g=>({kind:'category',value:g.id,label:g.name,query}));
 const seen=new Set();
 for(const p of products){const name=String(p.name||'').trim();if(!name||seen.has(name)||normalizeSearch(name)===normalizeSearch(query))continue;seen.add(name);suggestions.push({kind:'query',value:name,label:name});if(seen.size>=4)break;}
 return suggestions.slice(0,12);
}
const names={pc:'PC-uri asamblate',cpu:'Procesoare',gpu:'Plăci video',board:'Plăci de bază',ram:'Memorii RAM',ssd:'SSD și HDD',case:'Carcase',psu:'Surse',cooler:'Răcire',monitor:'Monitoare',peripheral:'Periferice',cable:'Cabluri și adaptoare'};
export function mountSearch(getData){
 const input=document.getElementById('search'),form=document.getElementById('search-form');
 if(!input||!form||form.dataset.searchPanel)return;
 form.dataset.searchPanel='1';input.autocomplete='off';
 const panel=document.createElement('section'),backdrop=document.createElement('div');
 panel.className='search-panel';panel.id='search-panel';panel.hidden=true;panel.setAttribute('aria-label','Rezultate rapide de căutare');
 backdrop.className='search-backdrop';backdrop.hidden=true;document.body.append(backdrop,panel);
 input.setAttribute('aria-controls',panel.id);input.setAttribute('aria-expanded','false');
 let data,query='',selected='',sequence=0,suggestionObserver;
 const close=()=>{sequence++;panel.hidden=true;backdrop.hidden=true;input.setAttribute('aria-expanded','false');document.body.classList.remove('search-panel-open');};
 const position=()=>{const header=form.closest('.header-wrap')||form.closest('header');const bottom=Math.max(0,(header||form).getBoundingClientRect().bottom);panel.style.setProperty('--search-top',Math.max(8,bottom+8)+'px');backdrop.style.top=bottom+'px';};
 const group=p=>{if(p.assembly)return {id:'pc',name:tr(names.pc),category:'pc'};const sub=data.nomenclator?.subcategories?.find(s=>s.id===p.subcategoryId);return sub?{id:'sub-'+sub.id,name:en('subcategories',sub.id,'name',sub.name),category:'sub-'+sub.id}:{id:p.type||'other',name:tr(names[p.type]||'Alte produse'),category:p.type||''};};
 const money=n=>new Intl.NumberFormat(window.DMSI18n?.locale||'ro-MD',{maximumFractionDigits:2}).format(n)+' MDL';
 function row(p){
  const base=Number(p.basePrice??p.price),current=Number(p.sale??p.price),sale=!p.requestPrice&&!p.b2b&&base>current;
  const price=p.requestPrice?tr('Solicită preț'):p.b2b?(p.usdCents/100).toFixed(2)+' USD':money(current);
  return `<a class="search-product" href="product.html?id=${encodeURIComponent(p.id)}"><span class="search-product-image">${p.image?`<img src="${esc(p.image)}" alt="" width="88" height="88" loading="lazy">`:'<span class="search-image-missing" data-i18n="Imagine indisponibilă">Imagine indisponibilă</span>'}</span><span class="search-product-copy"><span class="search-product-name">${esc(en('products',p.id,'name',p.name))}</span><span class="search-product-description">${esc(String(en('products',p.id,'spec',p.spec)||p.brand||'').split('·').slice(0,3).join(' · '))}</span></span><span class="search-product-pricing">${sale?`<span class="search-product-reference"><span class="search-product-discount">−${Math.round((1-current/base)*100)}%</span><del>${money(base)}</del><span class="search-product-saving">−${money(base-current)}</span></span>`:''}<strong>${p.requestPrice?esc(price):esc(price.slice(0,-4))+' <small>'+(p.b2b?'USD':'MDL')+'</small>'}</strong></span></a>`;
 }
 function render(){
  const search=searchProducts(data.products,query,data.nomenclator||{}),hits=search.products,groups=new Map();
  hits.forEach(p=>{const g=group(p);if(!groups.has(g.id))groups.set(g.id,{...g,count:0});groups.get(g.id).count++;});
  if(selected&&!groups.has(selected))selected='';
  const visible=selected?hits.filter(p=>group(p).id===selected):hits;
  const catalogParams=new URLSearchParams({q:query});
  const category=groups.get(selected)?.category;
  if(category)catalogParams.set('category',category);
  const filter=(id,name,count)=>`<button type="button" class="search-category" data-search-category="${esc(id)}" aria-pressed="${selected===id}"><span>${esc(tr(name))}</span><span>${count}</span></button>`;
  const correctedQuery=search.correctedQuery;
  const suggestions=searchSuggestions(visible,correctedQuery||query,[...groups.values()].filter(g=>g.id!==selected));
  if(correctedQuery)suggestions.unshift({kind:'query',value:correctedQuery,label:'Ai vrut să cauți:',query:correctedQuery});
  const icon='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>';
  const suggestionRow=suggestions.length?`<div class="search-suggestion-bar"><button type="button" class="search-suggestion-prev" aria-label="Arată sugestiile anterioare" data-i18n-aria="Arată sugestiile anterioare"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg></button><nav class="search-suggestion-track" aria-label="Sugestii de căutare" data-i18n-aria="Sugestii de căutare">${suggestions.map(s=>`<button type="button" class="search-suggestion" data-suggestion-kind="${s.kind}" data-suggestion-value="${esc(s.value)}" data-suggestion-query="${esc(s.query||query)}" title="${esc(s.label+(s.query?' '+s.query:''))}">${icon}<span>${esc(s.label)}${s.query?` <strong>${esc(s.query)}</strong>`:''}</span></button>`).join('')}</nav><button type="button" class="search-suggestion-next" aria-label="Arată următoarele sugestii" data-i18n-aria="Arată următoarele sugestii"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button></div>`:'';
  panel.innerHTML=`<div class="search-panel-heading"><span>${esc(tr('Rezultate pentru „{query}”',{query}))} <small>${esc(tr('{count} produse',{count:hits.length}))}${search.approximate&&hits.length?' · '+esc(tr('Potriviri apropiate')):''}</small></span><button type="button" class="search-panel-close" aria-label="Închide căutarea" data-i18n-aria="Închide căutarea"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div><div class="search-panel-body"><nav class="search-categories" aria-label="Filtrează după categorie" data-i18n-aria="Filtrează după categorie">${filter('','Toate rezultatele',hits.length)}${[...groups.values()].map(g=>filter(g.id,g.name,g.count)).join('')}</nav><div class="search-results">${suggestionRow}<div class="search-result-caption">Rezultatele căutării</div><div class="search-result-list">${visible.length?visible.map(row).join(''):'<p class="search-empty" role="status" data-i18n="Nu am găsit produse. Încearcă altă denumire sau un cod.">Nu am găsit produse. Încearcă altă denumire sau un cod.</p>'}</div><a class="search-all" href="catalog.html?${esc(catalogParams.toString())}" data-i18n="Vezi toate rezultatele în catalog →">Vezi toate rezultatele în catalog →</a></div></div>`;
  window.DMSI18n?.prepareOverlay?.(panel);
  const track=panel.querySelector('.search-suggestion-track'),next=panel.querySelector('.search-suggestion-next');
  suggestionObserver?.disconnect();
  const prev=panel.querySelector('.search-suggestion-prev');
  if(track&&next&&prev){const update=()=>{const overflow=track.scrollWidth>track.clientWidth+2;prev.hidden=next.hidden=!overflow;prev.disabled=track.scrollLeft<=2;next.disabled=track.scrollLeft+track.clientWidth>=track.scrollWidth-2;};track.addEventListener('scroll',update,{passive:true});const move=direction=>track.scrollBy({left:direction*Math.max(160,track.clientWidth*.7),behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});next.onclick=()=>move(1);prev.onclick=()=>move(-1);suggestionObserver=new ResizeObserver(update);suggestionObserver.observe(track);requestAnimationFrame(update);}
 }
 async function show(){const value=input.value.trim();if(value.length<2){close();return;}const ticket=++sequence;try{data=await getData();if(ticket!==sequence||input.value.trim()!==value)return;if(query!==value)selected='';query=value;render();position();panel.hidden=false;backdrop.hidden=false;input.setAttribute('aria-expanded','true');document.body.classList.add('search-panel-open');}catch{close();}}
 input.addEventListener('input',show);input.addEventListener('focus',()=>{if(input.value.trim().length>=2)show();});form.addEventListener('submit',close);
 panel.addEventListener('click',e=>{if(e.target.closest('.search-panel-close')){input.focus({preventScroll:true});close();}const suggestion=e.target.closest('[data-suggestion-kind]');if(suggestion){if(suggestion.dataset.suggestionKind==='category'){query=suggestion.dataset.suggestionQuery;input.value=query;selected=suggestion.dataset.suggestionValue;render();[...panel.querySelectorAll('[data-search-category]')].find(b=>b.dataset.searchCategory===selected)?.focus();}else{input.value=suggestion.dataset.suggestionValue;input.focus({preventScroll:true});show();}return;}const button=e.target.closest('[data-search-category]');if(button){selected=button.dataset.searchCategory;render();[...panel.querySelectorAll('[data-search-category]')].find(b=>b.dataset.searchCategory===selected)?.focus();}});
 document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!panel.contains(e.target)&&!form.contains(e.target))close();});
 document.addEventListener('keydown',e=>{if(panel.hidden)return;if(e.key==='Escape'){e.preventDefault();input.focus({preventScroll:true});close();}if(['ArrowDown','ArrowUp'].includes(e.key)){if(!form.contains(e.target)&&!panel.contains(e.target))return;const links=[...panel.querySelectorAll('.search-product,.search-all')];if(!links.length)return;e.preventDefault();const next=links.indexOf(document.activeElement)+(e.key==='ArrowDown'?1:-1);if(next<0)input.focus();else links[Math.min(next,links.length-1)].focus();}});
 document.addEventListener('focusin',e=>{if(!panel.hidden&&!panel.contains(e.target)&&!form.contains(e.target))close();});
 window.addEventListener('resize',position);window.addEventListener('scroll',position,{passive:true});
}
