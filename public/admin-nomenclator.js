(()=>{
const $=s=>document.querySelector(s);
const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const TYPE_OPTIONS=[
  ['cpu','Procesoare'],['gpu','Plăci video'],['board','Plăci de bază'],['ram','Memorii RAM'],['ssd','SSD și HDD'],
  ['psu','Surse'],['case','Carcase'],['cooler','Răcire'],['monitor','Monitoare'],['peripheral','Periferice'],['cable','Cabluri și adaptoare'],['pc','PC-uri asamblate']
];
const DEFAULTS=()=>({
  categories:[
    {id:1,name:'Componente PC',slug:'componente-pc',sort:1,active:true},
    {id:2,name:'Monitoare',slug:'monitoare',sort:2,active:true},
    {id:3,name:'Periferice',slug:'periferice',sort:3,active:true},
    {id:4,name:'Cabluri și adaptoare',slug:'cabluri',sort:4,active:true}
  ],
  subcategories:[
    {id:1,categoryId:1,name:'Procesoare',slug:'procesoare',typeKey:'cpu',sort:1,active:true,specificationIds:[4]},
    {id:2,categoryId:1,name:'Plăci video',slug:'placi-video',typeKey:'gpu',sort:2,active:true,specificationIds:[]},
    {id:3,categoryId:1,name:'Plăci de bază',slug:'placi-de-baza',typeKey:'board',sort:3,active:true,specificationIds:[4,5]},
    {id:4,categoryId:1,name:'Memorii RAM',slug:'memorii-ram',typeKey:'ram',sort:4,active:true,specificationIds:[1,2,5]},
    {id:5,categoryId:1,name:'SSD și HDD',slug:'ssd-hdd',typeKey:'ssd',sort:5,active:true,specificationIds:[]},
    {id:6,categoryId:1,name:'Surse',slug:'surse',typeKey:'psu',sort:6,active:true,specificationIds:[]},
    {id:7,categoryId:1,name:'Carcase',slug:'carcase',typeKey:'case',sort:7,active:true,specificationIds:[]},
    {id:8,categoryId:1,name:'Răcire',slug:'racire',typeKey:'cooler',sort:8,active:true,specificationIds:[4],multiSpecificationIds:[4]},
    {id:9,categoryId:2,name:'Monitoare',slug:'monitoare',typeKey:'monitor',sort:1,active:true,specificationIds:[3]},
    {id:10,categoryId:3,name:'Periferice',slug:'periferice',typeKey:'peripheral',sort:1,active:true,specificationIds:[]},
    {id:11,categoryId:4,name:'Cabluri și adaptoare',slug:'cabluri',typeKey:'cable',sort:1,active:true,specificationIds:[]}
  ],
  specifications:[
    {id:1,name:'Frecvență RAM',slug:'frecventa-ram',sort:1,active:true},
    {id:2,name:'Capacitate RAM',slug:'capacitate-ram',sort:2,active:true},
    {id:3,name:'Rata de reîmprospătare',slug:'refresh-rate',sort:1,active:true},
    {id:4,name:'Socket',slug:'socket',sort:3,active:true},
    {id:5,name:'Tip memorie',slug:'tip-memorie',sort:4,active:true}
  ],
  specificationValues:[
    {id:1,specificationId:1,label:'5600 MHz',sort:1,active:true},
    {id:2,specificationId:1,label:'6000 MHz',sort:2,active:true},
    {id:3,specificationId:1,label:'6400 MHz',sort:3,active:true},
    {id:4,specificationId:2,label:'16 GB',sort:1,active:true},
    {id:5,specificationId:2,label:'32 GB',sort:2,active:true},
    {id:6,specificationId:2,label:'64 GB',sort:3,active:true},
    {id:7,specificationId:3,label:'144 Hz',sort:1,active:true},
    {id:8,specificationId:3,label:'165 Hz',sort:2,active:true},
    {id:9,specificationId:3,label:'240 Hz',sort:3,active:true},
    {id:10,specificationId:4,label:'AM4',sort:1,active:true},
    {id:11,specificationId:4,label:'AM5',sort:2,active:true},
    {id:12,specificationId:4,label:'LGA1700',sort:3,active:true},
    {id:13,specificationId:5,label:'DDR4',sort:1,active:true},
    {id:14,specificationId:5,label:'DDR5',sort:2,active:true}
  ]
});

const CONFIG_STEP_DEFAULTS=[
  ['cpu','Procesor',true],
  ['board','Placă de bază',true],
  ['ram','Kit memorie RAM',true],
  ['gpu','Placă video',false],
  ['ssd','Stocare',true],
  ['psu','Sursă',true],
  ['case','Carcasă',true],
  ['cooler','Cooler cu aer',true]
];

function sanitizeConfigurator(cfg,subcategories,specifications){
  const subIds=new Set((subcategories||[]).map(s=>s.id));
  const specIds=new Set((specifications||[]).map(s=>s.id));
  const source=cfg&&typeof cfg==='object'?cfg:{};
  let steps=Array.isArray(source.steps)?source.steps:[];
  const seenSubs=new Set();
  const seenIds=new Set();
  steps=steps.map((step,index)=>{
    if(!step||!Number.isSafeInteger(step.id)||step.id<1||seenIds.has(step.id))return null;
    if(!Number.isSafeInteger(step.subcategoryId)||!subIds.has(step.subcategoryId)||seenSubs.has(step.subcategoryId))return null;
    const name=typeof step.name==='string'?step.name.trim():'';
    if(!name||name.length>80)return null;
    seenIds.add(step.id);
    seenSubs.add(step.subcategoryId);
    return{id:step.id,name,subcategoryId:step.subcategoryId,required:step.required!==false,sort:Number.isSafeInteger(step.sort)?step.sort:index+1};
  }).filter(Boolean).sort((a,b)=>a.sort-b.sort||a.id-b.id).map((s,i)=>({...s,sort:i+1}));
  if(!steps.length){
    const byType=new Map((subcategories||[]).filter(s=>s&&s.typeKey).map(s=>[s.typeKey,s]));
    for(const [typeKey,name,required] of CONFIG_STEP_DEFAULTS){
      const sub=byType.get(typeKey);
      if(!sub)continue;
      steps.push({id:steps.length+1,name,subcategoryId:sub.id,required,sort:steps.length+1});
    }
  }
  const stepIds=new Set(steps.map(s=>s.id));
  const matchIds=new Set();
  let matches=(Array.isArray(source.matches)?source.matches:[]).map((m,index)=>{
    if(!m||!Number.isSafeInteger(m.id)||m.id<1||matchIds.has(m.id))return null;
    if(m.type!=='same'&&m.type!=='accepts')return null;
    if(!Number.isSafeInteger(m.specId)||!specIds.has(m.specId))return null;
    const left=Number(m.leftStepId??m.fromStepId);
    const right=Number(m.rightStepId??m.intoStepId);
    if(!stepIds.has(left)||!stepIds.has(right)||left===right)return null;
    matchIds.add(m.id);
    return{id:m.id,type:m.type,specId:m.specId,leftStepId:left,rightStepId:right,sort:Number.isSafeInteger(m.sort)?m.sort:index+1};
  }).filter(Boolean);
  if(!matches.length&&!Array.isArray(source.matches)){
    const stepByType=new Map();
    for(const step of steps){
      const sub=(subcategories||[]).find(s=>s.id===step.subcategoryId);
      if(sub?.typeKey)stepByType.set(sub.typeKey,step);
    }
    const bySlug=new Map((specifications||[]).map(s=>[s.slug,s]));
    const socket=bySlug.get('socket');
    const ramType=bySlug.get('tip-memorie');
    const add=(type,leftType,rightType,spec)=>{
      const left=stepByType.get(leftType),right=stepByType.get(rightType);
      if(!left||!right||!spec)return;
      matches.push({id:matches.length+1,type,specId:spec.id,leftStepId:left.id,rightStepId:right.id,sort:matches.length+1});
    };
    if(socket){add('same','cpu','board',socket);add('accepts','cpu','cooler',socket);}
    if(ramType)add('same','ram','board',ramType);
  }
  return{steps,matches,extras:window.ConfigExtras.sections(source.extras,subcategories)};
}

function stripConfiguratorSpec(next,specId){
  if(!next.configurator)return;
  next.configurator.matches=(next.configurator.matches||[]).filter(m=>m.specId!==specId);
}

function stripConfiguratorSub(next,subId){
  if(!next.configurator)return;
  const removed=new Set((next.configurator.steps||[]).filter(s=>s.subcategoryId===subId).map(s=>s.id));
  next.configurator.steps=(next.configurator.steps||[]).filter(s=>s.subcategoryId!==subId);
  next.configurator.matches=(next.configurator.matches||[]).filter(m=>!removed.has(m.leftStepId)&&!removed.has(m.rightStepId));
}

function slugify(text){
  return String(text||'').toLocaleLowerCase('ro').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'item';
}
function nextId(list){return Math.max(0,...list.map(i=>i.id))+1;}

function ensure(state){
  const base=DEFAULTS();
  if(!Array.isArray(state.categories)||!state.categories.length)state.categories=structuredClone(base.categories);
  if(!Array.isArray(state.subcategories)||!state.subcategories.length)state.subcategories=structuredClone(base.subcategories);
  if(!Array.isArray(state.specifications))state.specifications=structuredClone(base.specifications);
  if(!Array.isArray(state.specificationValues))state.specificationValues=structuredClone(base.specificationValues);
  for(const sub of state.subcategories)sub.specificationIds=assignedSpecIds(sub,state.specifications);
  state.configurator=sanitizeConfigurator(state.configurator,state.subcategories,state.specifications);
  if(!state.homepage||!state.homepage.hero||!Array.isArray(state.homepage.hero.slides)||!Array.isArray(state.homepage.rail)){
    state.homepage={
      hero:{slides:[
        {id:'components',label:'COMPONENTE',title:'Tehnologie clară.\nAlegere simplă.',description:'Procesoare, plăci video, memorii și stocare.',button:'Vezi componentele',href:'catalog.html?category=components',scene:'gpu'},
        {id:'monitors',label:'MONITOARE',title:'Monitoare pentru\nlucru și joc.',description:'Ecranul potrivit, fără ocolișuri.',button:'Vezi monitoarele',href:'catalog.html?category=monitor',scene:'monitor'},
        {id:'peripherals',label:'PERIFERICE',title:'Periferice\npentru gaming.',description:'Tastaturi, mouse-uri și headset-uri pentru setup.',button:'Vezi perifericele',href:'catalog.html?category=peripheral',scene:'peripheral'}
      ]},
      rail:[
        {id:'configurator',kicker:'CONFIGURATOR PC',title:'Un PC\npe măsura ta.',description:'Alege componentele și verifică potrivirea lor.',cta:'Deschide configuratorul',href:'configurator.html'},
        {id:'peripherals',kicker:'PERIFERICE',title:'Periferice\npentru gaming.',description:'Tastaturi, mouse-uri și headset-uri pentru setup.',cta:'Vezi perifericele',href:'catalog.html?category=peripheral'}
      ]
    };
  }
  for(const sub of state.subcategories)sub.multiSpecificationIds=assignedMultiSpecIds(sub,state.specifications,state.configurator);
  const typeMap=new Map(state.subcategories.map(s=>[s.typeKey,s.id]));
  for(const p of state.products||[]){
    if(p.subcategoryId==null&&p.type)p.subcategoryId=typeMap.get(p.type)??null;
    if(!Array.isArray(p.specValueIds))p.specValueIds=[];
    p.isNew=!!p.isNew;
    p.isRecommended=!!p.isRecommended;
    p.stockSource=p.stockSource==='accent'?'accent':'own';
    if(typeof p.accentCode!=='string')p.accentCode='';
    else p.accentCode=p.accentCode.trim();
    if(!Number.isSafeInteger(p.stockOwn)||p.stockOwn<0)p.stockOwn=p.stockSource==='accent'?0:(Number.isSafeInteger(p.stock)?p.stock:0);
    if(!Number.isSafeInteger(p.stockAccent)||p.stockAccent<0)p.stockAccent=p.stockSource==='accent'&&Number.isSafeInteger(p.stock)?p.stock:0;
    if(!(Number.isFinite(p.costOwn)&&p.costOwn>=0))p.costOwn=p.stockSource!=='accent'&&Number.isFinite(p.cost)&&p.cost>=0?p.cost:null;
    if(!(Number.isFinite(p.costAccent)&&p.costAccent>=0))p.costAccent=p.stockSource==='accent'&&Number.isFinite(p.cost)&&p.cost>=0?p.cost:null;
    if(!(Number.isFinite(p.costAccentUsd)&&p.costAccentUsd>=0))p.costAccentUsd=null;
    p.stock=p.stockOwn>0?p.stockOwn:(p.stockSource==='accent'?p.stockAccent:0);
    p.cost=p.stockOwn>0?(p.costOwn??p.cost):(p.stockSource==='accent'?(p.costAccent??p.cost):(p.costOwn??p.costAccent??p.cost));
    if(p.warrantyMonths!==null&&(!Number.isSafeInteger(p.warrantyMonths)||p.warrantyMonths<0||p.warrantyMonths>1200))p.warrantyMonths=24;
    if(!(Number.isFinite(p.cost)&&p.cost>=0))p.cost=Number.isFinite(p.price)&&p.price>0?Math.round(p.price*0.72*100)/100:null;
    p.competitors={
      ultra:Number.isFinite(p.competitors?.ultra)?p.competitors.ultra:null,
      accent:Number.isFinite(p.competitors?.accent)?p.competitors.accent:null,
      atehno:Number.isFinite(p.competitors?.atehno)?p.competitors.atehno:null,
      xstore:Number.isFinite(p.competitors?.xstore)?p.competitors.xstore:null
    };
  }
  return state;
}

function subLabel(state,id){
  const sub=state.subcategories.find(s=>s.id===id);
  if(!sub)return '—';
  const cat=state.categories.find(c=>c.id===sub.categoryId);
  return `${cat?cat.name+' / ':''}${sub.name}`;
}

function assignedSpecIds(sub,specifications){
  const allowed=new Set((specifications||[]).map(s=>s.id));
  const raw=Array.isArray(sub?.specificationIds)
    ?sub.specificationIds
    :(DEFAULTS().subcategories.find(s=>s.id===sub?.id||(sub?.typeKey&&s.typeKey===sub.typeKey))?.specificationIds||[]);
  return [...new Set(raw.map(Number).filter(id=>Number.isSafeInteger(id)&&allowed.has(id)))];
}

function assignedMultiSpecIds(sub,specifications,configurator){
  const assigned=new Set(assignedSpecIds(sub,specifications));
  if(Array.isArray(sub?.multiSpecificationIds)){
    return [...new Set(sub.multiSpecificationIds.map(Number).filter(id=>Number.isSafeInteger(id)&&assigned.has(id)))];
  }
  const inferred=new Set();
  const steps=(configurator?.steps||[]).filter(step=>step.subcategoryId===Number(sub?.id));
  const stepIds=new Set(steps.map(step=>step.id));
  for(const m of configurator?.matches||[]){
    if(m.type==='accepts'&&stepIds.has(m.rightStepId)&&assigned.has(m.specId))inferred.add(m.specId);
  }
  if(sub?.typeKey==='cooler'){
    const socket=(specifications||[]).find(spec=>spec.slug==='socket');
    if(socket&&assigned.has(socket.id))inferred.add(socket.id);
  }
  if(sub?.typeKey==='case'){
    for(const slug of ['format-placa','format-sursa']){
      const spec=(specifications||[]).find(item=>item.slug===slug);
      if(spec&&assigned.has(spec.id))inferred.add(spec.id);
    }
  }
  if(sub?.typeKey==='board'){
    const storage=(specifications||[]).find(spec=>spec.slug==='interfata-stocare');
    if(storage&&assigned.has(storage.id))inferred.add(storage.id);
  }
  return [...inferred];
}

function specIsMulti(state,specId,subcategoryId){
  const sub=(state.subcategories||[]).find(s=>s.id===Number(subcategoryId));
  if(!sub)return false;
  return assignedMultiSpecIds(sub,state.specifications,state.configurator).includes(Number(specId));
}

function specsIndex(state){
  const valuesBySpec=new Map();
  for(const v of state.specificationValues||[]){
    if(!v.active)continue;
    if(!valuesBySpec.has(v.specificationId))valuesBySpec.set(v.specificationId,[]);
    valuesBySpec.get(v.specificationId).push(v.id);
  }
  const requiredBySub=new Map();
  for(const sub of state.subcategories||[]){
    const groups=[];
    const template=window.CatalogTemplate?.template(state,sub);
    if(template){for(const f of template.fields.filter(f=>!f.aliasOf&&f.required)){const spec=state.specifications.find(s=>s.id===f.specId);if(spec?.active===false)continue;const related=new Set([f.specId,...template.fields.filter(a=>a.aliasOf===f.specId).map(a=>a.specId)]);const ids=state.specificationValues.filter(v=>v.active!==false&&related.has(v.specificationId)).map(v=>v.id);if(ids.length)groups.push(ids);}requiredBySub.set(sub.id,groups);continue;}
    for(const specId of assignedSpecIds(sub,state.specifications)){
      if((sub.optionalSpecificationIds||[]).includes(specId))continue;
      const spec=(state.specifications||[]).find(s=>s.id===specId);
      if(!spec||!spec.active)continue;
      const valueIds=valuesBySpec.get(spec.id);
      if(!valueIds?.length)continue;
      groups.push(valueIds);
    }
    requiredBySub.set(sub.id,groups);
  }
  return requiredBySub;
}

function specsComplete(state,product,index){
  const sub=(state.subcategories||[]).find(s=>s.id===product.subcategoryId);
  if(!sub)return false;
  const needed=(index||specsIndex(state)).get(sub.id)||[];
  if(!needed.length)return true;
  const selected=new Set((product.specValueIds||[]).map(Number));
  return needed.every(ids=>ids.some(id=>selected.has(id)));
}

function hasPhotos(p){
  return !!(p.image||(Array.isArray(p.images)&&p.images.length));
}

function technicalComplete(p){
  const fields=window.ConfigSchema?.[p.type];
  if(!fields)return true;
  const values=p.technical||{};
  return Object.entries(fields).every(([key])=>{
    if(key==='cpuCodes')return true;
    const v=values[key];
    if(v===undefined||v===null||v==='')return false;
    if(Array.isArray(v)&&!v.length)return false;
    return true;
  });
}

function publishBlockers(state,product,index){
  const out=[];
  if(!specsComplete(state,product,index))out.push('specificațiile nomenclator');
  if(!hasPhotos(product))out.push('pozele');
  return out;
}

function fillFilter(state){
  const catSel=$('#admin-category-filter');
  const subSel=$('#admin-subcategory-filter');
  if(!catSel||!subSel)return;
  const cats=[...state.categories].sort((a,b)=>a.sort-b.sort);
  const subs=[...state.subcategories].sort((a,b)=>a.sort-b.sort);
  const keepCat=catSel.value;
  const keepSub=subSel.value;
  catSel.innerHTML='<option value="">Toate</option>'+cats.map(c=>`<option value="${c.id}">${escapeHTML(c.name)}</option>`).join('');
  if([...catSel.options].some(o=>o.value===keepCat))catSel.value=keepCat;
  const catId=catSel.value?Number(catSel.value):null;
  const visible=subs.filter(s=>!catId||s.categoryId===catId);
  subSel.innerHTML='<option value="">Toate</option>'+visible.map(s=>`<option value="${s.id}">${escapeHTML(s.name)}${s.active?'':' (inactivă)'}</option>`).join('');
  if([...subSel.options].some(o=>o.value===keepSub))subSel.value=keepSub;
  else subSel.value='';
}

function fillProductPlacement(state,selectedSubId,keepCategory){
  const catSel=$('#edit-category');
  const subSel=$('#edit-subcategory');
  if(!catSel||!subSel)return;
  const sub=(state.subcategories||[]).find(s=>s.id===Number(selectedSubId));
  const keepCat=sub?String(sub.categoryId):(keepCategory?catSel.value:'');
  const cats=[...state.categories].filter(c=>c.active||String(c.id)===keepCat).sort((a,b)=>a.sort-b.sort);
  catSel.innerHTML='<option value="">Alege categoria</option>'+cats.map(c=>`<option value="${c.id}">${escapeHTML(c.name)}</option>`).join('');
  catSel.value=[...catSel.options].some(o=>o.value===keepCat)?keepCat:'';
  const catId=catSel.value?Number(catSel.value):null;
  const keepSub=selectedSubId?String(selectedSubId):'';
  const subs=(state.subcategories||[]).filter(s=>catId&&s.categoryId===catId&&(s.active||String(s.id)===keepSub)).sort((a,b)=>a.sort-b.sort);
  subSel.innerHTML='<option value="">Alege subcategoria</option>'+subs.map(s=>`<option value="${s.id}" data-type="${escapeHTML(s.typeKey||'')}">${escapeHTML(s.name)}${s.active?'':' (inactivă)'}</option>`).join('');
  subSel.value=[...subSel.options].some(o=>o.value===keepSub)?keepSub:'';
}

function specHintText(n,multi){
  if(multi){
    if(!n)return 'Mai multe valori (ex. AM4 + AM5)';
    return n===1?'1 valoare':n+' valori';
  }
  return n?'Aleasă':'Alege o valoare';
}

function paintSpecHints(root=$('#edit-spec-values')){
  if(!root)return;
  root.querySelectorAll('.nom-spec-group').forEach(g=>{
    const chips=[...g.querySelectorAll('.nom-spec-chip')];
    let n=0;
    chips.forEach(chip=>{
      const on=!!chip.querySelector('input')?.checked;
      chip.classList.toggle('is-on',on);
      if(on)n+=1;
    });
    const hint=g.querySelector('.nom-spec-hint');
    const multi=g.dataset.multi==='1';
    g.classList.toggle('is-filled',n>0);
    if(hint)hint.textContent=specHintText(n,multi);
  });
}

function renderSpecChecks(state,subcategoryId,selectedIds){
  const box=$('#edit-spec-values');
  if(!box)return;
  let selected=new Set((selectedIds||[]).map(Number));box.dataset.originalSpecIds=JSON.stringify(selectedIds||[]);
  const sub=state.subcategories.find(s=>s.id===Number(subcategoryId));
  if(!sub){box.innerHTML='<p class="nom-specs-empty">Alege o subcategorie pentru a vedea specificațiile.</p>';return;}
  const assigned=new Set(assignedSpecIds(sub,state.specifications));
  const template=window.CatalogTemplate?.template(state,sub);
  const specs=template?template.fields.filter(f=>!f.aliasOf).map(f=>({...state.specifications.find(s=>s.id===f.specId),template:f})).filter(s=>s.active):state.specifications.filter(s=>s.active&&assigned.has(s.id)).sort((a,b)=>a.sort-b.sort);
  if(template)selected=new Set(CatalogTemplate.project({subcategoryId:sub.id,specValueIds:selectedIds},state).specValueIds);
  if(!specs.length){box.innerHTML='<p class="nom-specs-empty">Nicio specificație atribuită acestei subcategorii. Deschide Setări pentru a le alege.</p>';return;}
  box.innerHTML=specs.map(spec=>{
    const values=state.specificationValues.filter(v=>v.specificationId===spec.id&&v.active).sort((a,b)=>a.sort-b.sort);
    if(!values.length)return '';
    const multi=specIsMulti(state,spec.id,sub.id);
    const picked=values.filter(v=>selected.has(v.id));
    const n=picked.length;
    const type=multi?'checkbox':'radio';
    const role=multi?'group':'radiogroup';
    return `<section class="nom-spec-group${n?' is-filled':''}" data-multi="${multi?'1':'0'}">
      <div class="nom-spec-head">
        <strong>${escapeHTML(spec.name)}${spec.template?.unit?' <small>('+escapeHTML(spec.template.unit)+')</small>':''}</strong>
        <span class="nom-spec-hint">${(sub.optionalSpecificationIds||[]).includes(spec.id)?'Opțional · ':''}${specHintText(n,multi)}</span>
      </div>
      <div class="nom-spec-chips" role="${role}" aria-label="${escapeHTML(spec.name)}">${values.map(v=>{
        const on=picked.some(p=>p.id===v.id);
        return `<label class="nom-spec-chip${on?' is-on':''}"><input type="${type}" name="spec-${spec.id}" data-spec-value value="${v.id}"${on?' checked':''}><span>${escapeHTML(v.label)}</span></label>`;
      }).join('')}</div>
    </section>`;
  }).join('')||'<p class="nom-specs-empty">Nu există valori de specificații.</p>';
}

function syncTypeFromSubcategory(){
  const opt=$('#edit-subcategory')?.selectedOptions?.[0];
  const type=opt?.dataset?.type;
  if(type&&$('#edit-type'))$('#edit-type').value=type;
}

function readProductFields(){
  const subcategoryId=$('#edit-subcategory').value?Number($('#edit-subcategory').value):null;
  let specValueIds=[...document.querySelectorAll('#edit-spec-values input[data-spec-value]:checked')].map(i=>Number(i.value));
  const state=api.getState(),sub=state.subcategories.find(s=>s.id===subcategoryId);if(window.CatalogTemplate?.pilot(sub))specValueIds=CatalogTemplate.writeValues(specValueIds,JSON.parse($('#edit-spec-values').dataset.originalSpecIds||'[]'),state,sub);
  syncTypeFromSubcategory();
  return{
    subcategoryId,
    specValueIds,
    accentCode:($('#edit-accent-code')?.value||'').trim(),
    mpn:($('#edit-mpn')?.value||'').trim(),
    ean:($('#edit-ean')?.value||'').trim(),
    accentId:$('#edit-accent-id')?.value?Number($('#edit-accent-id').value):null,
    type:$('#edit-type').value
  };
}

function openProductForm(state,product){
  fillProductPlacement(state,product.subcategoryId||'');
  if($('#edit-accent-code'))$('#edit-accent-code').value=product.accentCode||'';
  if($('#edit-mpn'))$('#edit-mpn').value=product.mpn||'';
  if($('#edit-ean'))$('#edit-ean').value=product.ean||'';
  if($('#edit-accent-id'))$('#edit-accent-id').value=product.accentId||'';
  const supplier=$('#edit-accent-supplier');if(supplier){const s=product.accentSupplier;const money=(v,c)=>v==null?'—':escapeHTML(new Intl.NumberFormat('ro-MD',{maximumFractionDigits:4}).format(v)+' '+c);supplier.innerHTML='<strong>Furnizor Accent</strong><p>Referințe private. Prețurile voastre de vânzare se editează separat.</p>'+(s?'<div class="accent-product-grid">'+[['Sinecost',money(s.costUsd,'USD · TVA inclus')],['Preț online',money(s.onlineMdl,'MDL · TVA inclus')],['Recomandat / minim online',money(s.recommendedMdl,'MDL · TVA inclus')],['Preț promo',money(s.promo,s.promoCurrency||'valută neprecizată')],['Stoc Accent',money(product.stockAccent,'buc.')],['Vitrină / realizare',money(s.outsideQuantity,'buc.')]].map(([label,value])=>'<div><small>'+label+'</small><b>'+value+'</b></div>').join('')+'</div><p>Sincronizat: '+escapeHTML(s.syncedAt?new Date(s.syncedAt).toLocaleString('ro-MD'):'—')+'. Sinecostul MDL existent nu este recalculat fără un curs valutar confirmat.</p>':'<p>Nesincronizat. Completează ID-ul Accent sau codul P/N, salvează produsul, apoi deschide Import stoc → Accent API.</p>');}
  if(product.type)$('#edit-type').value=product.type;
  syncTypeFromSubcategory();
  renderSpecChecks(state,$('#edit-subcategory').value,product.specValueIds||[]);
}

let api={getState:()=>({}),commit:async()=>{},toast:()=>{},log:()=>{}};

async function save(next,title,changes){
  api.log(next,title,changes);
  await api.commit(next);
  api.toast(title);
  renderCategories();
  renderSpecifications();
  paintSpecSettings();
}

function askConfirm({title,message,confirmLabel='Confirmă',tone='danger',kicker='Categorii'}){
  const dialog=$('#confirm-dialog');
  if(!dialog)return Promise.resolve(window.confirm([title,message].filter(Boolean).join('\n')));
  $('#confirm-dialog-kicker').textContent=kicker;
  $('#confirm-dialog-title').textContent=title;
  $('#confirm-dialog-message').textContent=message||'';
  $('#confirm-dialog-message').hidden=!message;
  const okBtn=$('#confirm-dialog-ok');
  const cancelBtn=$('#confirm-dialog-cancel');
  okBtn.textContent=confirmLabel;
  dialog.dataset.tone=tone;
  return new Promise(resolve=>{
    let settled=false;
    const finish=ok=>{
      if(settled)return;
      settled=true;
      dialog.removeEventListener('cancel',onCancelEvent);
      dialog.removeEventListener('close',onClose);
      okBtn.removeEventListener('click',onOk);
      cancelBtn.removeEventListener('click',onCancelClick);
      if(dialog.open)dialog.close();
      resolve(ok);
    };
    const onOk=e=>{e.preventDefault();finish(true);};
    const onCancelClick=e=>{e.preventDefault();finish(false);};
    const onCancelEvent=e=>{e.preventDefault();finish(false);};
    const onClose=()=>finish(false);
    okBtn.addEventListener('click',onOk);
    cancelBtn.addEventListener('click',onCancelClick);
    dialog.addEventListener('cancel',onCancelEvent);
    dialog.addEventListener('close',onClose);
    dialog.showModal();
  });
}

function renderCategories(){
  const state=api.getState();
  const root=$('#categories-list');
  if(!root)return;
  const q=($('#categories-search')?.value||'').trim().toLocaleLowerCase('ro');
  const cats=[...state.categories].sort((a,b)=>a.sort-b.sort);
  const cards=[];
  let catShown=0,subShown=0;
  for(const cat of cats){
    const subs=state.subcategories.filter(s=>s.categoryId===cat.id).sort((a,b)=>a.sort-b.sort);
    const catHit=!q||cat.name.toLocaleLowerCase('ro').includes(q);
    const visibleSubs=catHit?subs:subs.filter(s=>s.name.toLocaleLowerCase('ro').includes(q));
    if(!catHit&&!visibleSubs.length)continue;
    catShown++;
    subShown+=visibleSubs.length;
    const catCount=state.products.filter(p=>subs.some(s=>s.id===p.subcategoryId)).length;
    const subCards=visibleSubs.length?visibleSubs.map(s=>{
      const count=state.products.filter(p=>p.subcategoryId===s.id).length;
      return `<article class="cat-sub-card">
        <div>
          <strong>${escapeHTML(s.name)}</strong>
          <small>${count===1?'1 produs':count+' produse'}</small>
        </div>
        <div class="cat-sub-tools">
          <button type="button" class="cat-sub-edit" data-edit-sub="${s.id}">Editează</button>
          <button type="button" class="cat-delete" data-delete-sub="${s.id}">Șterge</button>
        </div>
      </article>`;
    }).join(''):'<p class="cat-sub-empty">Nicio subcategorie.</p>';
    cards.push(`<article class="cat-card" data-cat-id="${cat.id}">
      <header class="cat-card-head">
        <div class="cat-card-title">
          <button type="button" class="cat-drag" data-drag-cat="${cat.id}" aria-label="Trage pentru a schimba ordinea în meniu" title="Trage pentru a schimba ordinea în meniu" ${q?'disabled':''}><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M8 7h8M8 12h8M8 17h8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>
          ${window.CategoryIcons?`<span class="cat-card-icon">${CategoryIcons.svg(cat.icon,22)}</span>`:''}
          <div>
            <p class="cat-card-kicker">Categorie</p>
            <h3>${escapeHTML(cat.name)}</h3>
            <p class="cat-card-meta">${catCount===1?'1 produs':catCount+' produse'} · ${visibleSubs.length===1?'1 subcategorie':visibleSubs.length+' subcategorii'}</p>
          </div>
        </div>
        <div class="cat-card-tools">
          <button type="button" class="edit" data-edit-cat="${cat.id}">Editează</button>
          <button type="button" class="cat-delete" data-delete-cat="${cat.id}">Șterge</button>
        </div>
      </header>
      <div class="cat-card-subs">${subCards}</div>
      <button type="button" class="cat-card-add" data-add-sub="${cat.id}">+ Subcategorie</button>
    </article>`);
  }
  if($('#categories-count'))$('#categories-count').textContent=cards.length?`${catShown} categorii · ${subShown} subcategorii`:'';
  root.innerHTML=cards.length?cards.join(''):`<p class="cat-cards-empty">${q?'Nu sunt categorii pentru această căutare.':'Nu există categorii.'}</p>`;
}

function specAssignedSubs(state,specId){
  return state.subcategories.filter(s=>(s.specificationIds||[]).includes(specId));
}

function renderSpecifications(){
  const state=api.getState();
  const root=$('#specifications-list');
  if(!root)return;
  const q=($('#specifications-search')?.value||'').trim().toLocaleLowerCase('ro');
  const catById=new Map(state.categories.map(c=>[c.id,c]));
  const specs=[...state.specifications].sort((a,b)=>a.sort-b.sort||a.name.localeCompare(b.name,'ro'));
  const cards=[];
  let specShown=0,valShown=0;
  for(const spec of specs){
    const values=state.specificationValues.filter(v=>v.specificationId===spec.id).sort((a,b)=>a.sort-b.sort);
    const assigned=specAssignedSubs(state,spec.id);
    const assignedText=assigned.map(s=>s.name).join(' ').toLocaleLowerCase('ro')+' '+assigned.map(s=>catById.get(s.categoryId)?.name||'').join(' ').toLocaleLowerCase('ro');
    const specHit=!q||spec.name.toLocaleLowerCase('ro').includes(q)||assignedText.includes(q);
    const visibleVals=specHit?values:values.filter(v=>v.label.toLocaleLowerCase('ro').includes(q));
    if(!specHit&&!visibleVals.length)continue;
    specShown++;
    valShown+=visibleVals.length;
    const valueIds=new Set(values.map(v=>v.id));
    const used=state.products.filter(p=>(p.specValueIds||[]).some(id=>valueIds.has(id))).length;
    const valCards=visibleVals.length?visibleVals.map(v=>{
      const count=state.products.filter(p=>(p.specValueIds||[]).includes(v.id)).length;
      return `<article class="cat-sub-card">
        <div>
          <strong>${escapeHTML(v.label)}</strong>
          <small>${count===1?'1 produs':count+' produse'}</small>
        </div>
        <div class="cat-sub-tools">
          <button type="button" class="cat-sub-edit" data-edit-val="${v.id}">Editează</button>
          <button type="button" class="cat-delete" data-delete-val="${v.id}">Șterge</button>
        </div>
      </article>`;
    }).join(''):'<p class="cat-sub-empty">Nicio valoare.</p>';
    cards.push(`<article class="cat-card">
      <header class="cat-card-head">
        <div>
          <p class="cat-card-kicker">Specificație</p>
          <h3>${escapeHTML(spec.name)}</h3>
          <p class="cat-card-meta">${used===1?'1 produs':used+' produse'} · ${visibleVals.length===1?'1 valoare':visibleVals.length+' valori'}</p>
        </div>
        <div class="cat-card-tools">
          <button type="button" class="edit" data-edit-spec="${spec.id}">Editează</button>
          <button type="button" class="cat-delete" data-delete-spec="${spec.id}">Șterge</button>
        </div>
      </header>
      <div class="cat-card-subs">${valCards}</div>
      <button type="button" class="cat-card-add" data-add-val="${spec.id}">+ Valoare</button>
    </article>`);
  }
  if($('#specifications-count'))$('#specifications-count').textContent=cards.length?`${specShown} specificații · ${valShown} valori`:'';
  root.innerHTML=cards.length?cards.join(''):`<p class="cat-cards-empty">${q?'Nu sunt specificații pentru această căutare.':'Nu există specificații.'}</p>`;
}

function menuGroupField(value=''){return {name:'menuGroup',label:'Grup în meniul Catalog',value,maxlength:80,hint:'Același nume grupează subcategoriile într-o coloană. Lasă gol pentru lista generală.'};}
function askForm({kicker='Categorii',title,okLabel='Salvează',fields=[]}){
  const dialog=$('#prompt-dialog');
  if(!dialog){
    const first=fields[0];
    const value=window.prompt(title,first?.value||'');
    if(value===null)return Promise.resolve(null);
    return Promise.resolve({[first?.name||'name']:value.trim()});
  }
  $('#prompt-kicker').textContent=kicker;
  $('#prompt-title').textContent=title;
  $('#prompt-ok').textContent=okLabel;
  const error=$('#prompt-error');
  error.hidden=true;error.textContent='';
  const box=$('#prompt-fields');
  box.innerHTML=fields.map((field,i)=>{
    const id=`prompt-field-${i}`;
    if(field.type==='icons'){
      const pack=window.CategoryIcons?.pack||[];
      const current=field.value||'generic';
      const buttons=pack.map(item=>`<button type="button" class="design-pack-btn${item.id===current?' is-active':''}" data-prompt-icon="${escapeHTML(item.id)}" aria-label="${escapeHTML(item.label)}">${CategoryIcons.svg(item.id,22)}<span>${escapeHTML(item.label)}</span></button>`).join('');
      return `<div class="prompt-icons"><span>${escapeHTML(field.label)}</span><input type="hidden" name="${escapeHTML(field.name)}" value="${escapeHTML(current)}"><div class="design-icon-pack">${buttons}</div></div>`;
    }
    if(field.type==='checkbox'){
      return `<label class="check-label" for="${id}"><input type="checkbox" id="${id}" name="${escapeHTML(field.name)}"${field.value?' checked':''}> <span>${escapeHTML(field.label)}</span></label>`;
    }
    if(field.type==='select'){
      const opts=(field.options||[]).map(([value,label])=>`<option value="${escapeHTML(value)}"${String(field.value||'')===String(value)?' selected':''}>${escapeHTML(label)}</option>`).join('');
      return `<label for="${id}"><span>${escapeHTML(field.label)}</span><select id="${id}" name="${escapeHTML(field.name)}">${opts}</select>${field.hint?`<small>${escapeHTML(field.hint)}</small>`:''}</label>`;
    }
    return `<label for="${id}"><span>${escapeHTML(field.label)}</span><input id="${id}" name="${escapeHTML(field.name)}" value="${escapeHTML(field.value||'')}" maxlength="${field.maxlength||120}" placeholder="${escapeHTML(field.placeholder||'')}" autocomplete="off">${field.hint?`<small>${escapeHTML(field.hint)}</small>`:''}</label>`;
  }).join('');
  return new Promise(resolve=>{
    let settled=false;
    const form=$('#prompt-form');
    const cancelBtn=$('#prompt-cancel');
    const finish=value=>{
      if(settled)return;
      settled=true;
      form.removeEventListener('submit',onSubmit);
      cancelBtn.removeEventListener('click',onCancelClick);
      dialog.removeEventListener('cancel',onCancelEvent);
      dialog.removeEventListener('close',onClose);
      if(dialog.open)dialog.close();
      resolve(value);
    };
    const onSubmit=e=>{
      e.preventDefault();
      const data={};
      for(const field of fields){
        const input=form.elements[field.name];
        if(field.type==='checkbox'){data[field.name]=!!input?.checked;continue;}
        const value=String(input?.value||'').trim();
        if(field.required&&(!value||value.length>120)){
          error.textContent='Denumirea trebuie să aibă între 1 și 120 de caractere.';
          error.hidden=false;
          input?.focus();
          return;
        }
        data[field.name]=value;
      }
      finish(data);
    };
    const onCancelClick=e=>{e.preventDefault();finish(null);};
    const onCancelEvent=e=>{e.preventDefault();finish(null);};
    const onClose=()=>finish(null);
    form.addEventListener('submit',onSubmit);
    cancelBtn.addEventListener('click',onCancelClick);
    dialog.addEventListener('cancel',onCancelEvent);
    dialog.addEventListener('close',onClose);
    dialog.showModal();
    const first=box.querySelector('input,select');
    if(first){
      first.focus();
      if(first.select)first.select();
    }
  });
}

function nameField(label,value=''){
  return {name:'name',label,value,required:true,maxlength:120};
}
function iconField(value){
  const id=window.CategoryIcons?.resolve(value)?.id||'generic';
  return {name:'icon',label:'Iconiță',type:'icons',value:id};
}
function stripSpec(next,specId){
  const valueIds=new Set(next.specificationValues.filter(v=>v.specificationId===specId).map(v=>v.id));
  next.specifications=next.specifications.filter(s=>s.id!==specId);
  next.specificationValues=next.specificationValues.filter(v=>v.specificationId!==specId);
  for(const sub of next.subcategories){
    sub.specificationIds=(sub.specificationIds||[]).filter(id=>id!==specId);
    if(sub.catalogTemplate)sub.catalogTemplate.fields=sub.catalogTemplate.fields.filter(f=>f.specId!==specId);
    sub.multiSpecificationIds=(sub.multiSpecificationIds||[]).filter(id=>id!==specId);
  }
  for(const p of next.products)p.specValueIds=(p.specValueIds||[]).filter(id=>!valueIds.has(id));
  stripConfiguratorSpec(next,specId);
}
function stripValue(next,valueId){
  next.specificationValues=next.specificationValues.filter(v=>v.id!==valueId);
  for(const p of next.products)p.specValueIds=(p.specValueIds||[]).filter(id=>id!==valueId);
}

$('#categories-list')?.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  const state=api.getState();
  try{
    if(b.dataset.editCat){
      const cat=state.categories.find(c=>c.id===Number(b.dataset.editCat));
      const form=await askForm({kicker:'Categorii',title:'Editează categoria',fields:[nameField('Denumire',cat.name),iconField(cat.icon)]});
      if(!form)return;
      const next=structuredClone(state);const item=next.categories.find(c=>c.id===cat.id);item.name=form.name;item.slug=slugify(form.name);item.icon=form.icon||item.icon;
      await save(next,'Categorie actualizată',[form.name]);
    }
    if(b.dataset.addSub){
      const form=await askForm({kicker:'Categorii',title:'Subcategorie nouă',okLabel:'Adaugă',fields:[nameField('Denumire'),menuGroupField()]});
      if(!form)return;
      const next=structuredClone(state);
      next.subcategories.push({id:nextId(next.subcategories),categoryId:Number(b.dataset.addSub),name:form.name,slug:slugify(form.name),menuGroup:form.menuGroup||'',typeKey:null,sort:next.subcategories.filter(s=>s.categoryId===Number(b.dataset.addSub)).length+1,active:true,specificationIds:[]});
      await save(next,'Subcategorie creată',[form.name]);
    }
    if(b.dataset.editSub){
      const sub=state.subcategories.find(s=>s.id===Number(b.dataset.editSub));
      const form=await askForm({kicker:'Categorii',title:'Editează subcategoria',fields:[nameField('Denumire',sub.name),menuGroupField(sub.menuGroup)]});
      if(!form)return;
      const next=structuredClone(state);const item=next.subcategories.find(s=>s.id===sub.id);item.name=form.name;item.slug=slugify(form.name);item.menuGroup=form.menuGroup||'';
      await save(next,'Subcategorie actualizată',[form.name]);
    }
    if(b.dataset.deleteCat){
      const cat=state.categories.find(c=>c.id===Number(b.dataset.deleteCat));
      if(!cat)return;
      const subs=state.subcategories.filter(s=>s.categoryId===cat.id);
      const productCount=state.products.filter(p=>subs.some(s=>s.id===p.subcategoryId)).length;
      if(productCount){api.toast('Nu poți șterge categoria cât timp are produse.');return;}
      if(state.categories.length<=1){api.toast('Trebuie să rămână cel puțin o categorie.');return;}
      if(!await askConfirm({
        title:`Ștergi categoria «${cat.name}»?`,
        message:[
          subs.length?`Se șterg și ${subs.length===1?'1 subcategorie':subs.length+' subcategorii'}.`:'',
          'Acțiunea nu poate fi anulată.'
        ].filter(Boolean).join(' '),
        confirmLabel:'Șterge',
        tone:'danger'
      }))return;
      const next=structuredClone(state);
      next.categories=next.categories.filter(c=>c.id!==cat.id);
      next.subcategories=next.subcategories.filter(s=>s.categoryId!==cat.id);
      for(const s of subs)stripConfiguratorSub(next,s.id);
      await save(next,'Categorie ștearsă',[cat.name]);
    }
    if(b.dataset.deleteSub){
      const sub=state.subcategories.find(s=>s.id===Number(b.dataset.deleteSub));
      if(!sub)return;
      const count=state.products.filter(p=>p.subcategoryId===sub.id).length;
      if(count){api.toast('Nu poți șterge subcategoria cât timp are produse.');return;}
      if(state.subcategories.length<=1){api.toast('Trebuie să rămână cel puțin o subcategorie.');return;}
      if(!await askConfirm({
        title:`Ștergi subcategoria «${sub.name}»?`,
        message:'Acțiunea nu poate fi anulată.',
        confirmLabel:'Șterge',
        tone:'danger'
      }))return;
      const next=structuredClone(state);
      next.subcategories=next.subcategories.filter(s=>s.id!==sub.id);
      stripConfiguratorSub(next,sub.id);
      await save(next,'Subcategorie ștearsă',[sub.name]);
    }
  }catch(err){api.toast(err.message);}
});
$('#categories-search')?.addEventListener('input',renderCategories);
let catDrag=null;
$('#categories-list')?.addEventListener('pointerdown',e=>{
  const handle=e.target.closest('[data-drag-cat]');
  if(!handle||handle.disabled)return;
  handle.closest('.cat-card')?.setAttribute('draggable','true');
});
$('#categories-list')?.addEventListener('dragstart',e=>{
  const card=e.target.closest('.cat-card');
  if(!card?.hasAttribute('draggable')){e.preventDefault();return;}
  catDrag=card;
  card.classList.add('is-dragging');
  e.dataTransfer.effectAllowed='move';
  e.dataTransfer.setData('text/plain',card.dataset.catId||'');
});
$('#categories-list')?.addEventListener('dragover',e=>{
  if(!catDrag)return;
  const card=e.target.closest('.cat-card');
  if(!card||card===catDrag)return;
  e.preventDefault();
  const box=card.getBoundingClientRect();
  const dx=e.clientX-(box.left+box.width/2);
  const dy=e.clientY-(box.top+box.height/2);
  const after=Math.abs(dx)>Math.abs(dy)?dx>0:dy>0;
  card.parentElement.insertBefore(catDrag,after?card.nextElementSibling:card);
});
$('#categories-list')?.addEventListener('drop',e=>e.preventDefault());
$('#categories-list')?.addEventListener('dragend',async()=>{
  const card=catDrag;
  catDrag=null;
  if(!card)return;
  card.classList.remove('is-dragging');
  card.removeAttribute('draggable');
  const ids=[...document.querySelectorAll('#categories-list .cat-card')].map(el=>Number(el.dataset.catId));
  const state=api.getState();
  const current=[...state.categories].sort((a,b)=>a.sort-b.sort||a.id-b.id).map(c=>c.id);
  if(ids.length!==current.length||ids.every((id,i)=>id===current[i]))return;
  const next=structuredClone(state);
  const order=new Map(ids.map((id,i)=>[id,i+1]));
  for(const cat of next.categories) if(order.has(cat.id)) cat.sort=order.get(cat.id);
  const names=[...next.categories].sort((a,b)=>a.sort-b.sort).map(c=>c.name);
  try{await save(next,'Ordine categorii actualizată',names);}
  catch(err){api.toast(err.message);renderCategories();}
});
$('#prompt-fields')?.addEventListener('click',e=>{
  const btn=e.target.closest('[data-prompt-icon]');
  if(!btn)return;
  const wrap=btn.closest('.prompt-icons');
  const input=wrap?.querySelector('input[type="hidden"]');
  if(input)input.value=btn.dataset.promptIcon;
  wrap?.querySelectorAll('[data-prompt-icon]').forEach(item=>item.classList.toggle('is-active',item===btn));
});

$('#add-category')?.addEventListener('click',async()=>{
  const form=await askForm({kicker:'Categorii',title:'Categorie nouă',okLabel:'Adaugă',fields:[nameField('Denumire'),iconField('generic')]});
  if(!form)return;
  try{
    const next=structuredClone(api.getState());
    next.categories.push({id:nextId(next.categories),name:form.name,slug:slugify(form.name),icon:form.icon||'generic',sort:next.categories.length+1,active:true});
    await save(next,'Categorie creată',[form.name]);
  }catch(err){api.toast(err.message);}
});

$('#specifications-list')?.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  const state=api.getState();
  try{
    if(b.dataset.editSpec){
      const spec=state.specifications.find(s=>s.id===Number(b.dataset.editSpec));
      const form=await askForm({kicker:'Specificații',title:'Editează specificația',fields:[nameField('Denumire',spec.name)]});
      if(!form)return;
      const next=structuredClone(state);const item=next.specifications.find(s=>s.id===spec.id);
      item.name=form.name;item.slug=slugify(form.name);
      delete item.categoryId;
      await save(next,'Specificație actualizată',[form.name]);
    }
    if(b.dataset.deleteSpec){
      const spec=state.specifications.find(s=>s.id===Number(b.dataset.deleteSpec));
      if(!spec)return;
      const values=state.specificationValues.filter(v=>v.specificationId===spec.id);
      const valueIds=new Set(values.map(v=>v.id));
      const used=state.products.filter(p=>(p.specValueIds||[]).some(id=>valueIds.has(id))).length;
      if(!await askConfirm({
        title:`Ștergi specificația «${spec.name}»?`,
        message:[
          values.length?`Se șterg și ${values.length===1?'1 valoare':values.length+' valori'}.`:'',
          used?`Este folosită pe ${used===1?'1 produs':used+' produse'}.`:'',
          'Acțiunea nu poate fi anulată.'
        ].filter(Boolean).join(' '),
        confirmLabel:'Șterge',
        tone:'danger'
      }))return;
      const next=structuredClone(state);
      stripSpec(next,spec.id);
      await save(next,'Specificație ștearsă',[spec.name]);
    }
    if(b.dataset.addVal){
      const form=await askForm({kicker:'Specificații',title:'Valoare nouă',okLabel:'Adaugă',fields:[nameField('Valoare')]});
      if(!form)return;
      const next=structuredClone(state);
      next.specificationValues.push({id:nextId(next.specificationValues),specificationId:Number(b.dataset.addVal),label:form.name,sort:next.specificationValues.filter(v=>v.specificationId===Number(b.dataset.addVal)).length+1,active:true});
      await save(next,'Valoare adăugată',[form.name]);
    }
    if(b.dataset.editVal){
      const val=state.specificationValues.find(v=>v.id===Number(b.dataset.editVal));
      const form=await askForm({kicker:'Specificații',title:'Editează valoarea',fields:[nameField('Valoare',val.label)]});
      if(!form)return;
      const next=structuredClone(state);const item=next.specificationValues.find(v=>v.id===val.id);item.label=form.name;
      await save(next,'Valoare actualizată',[form.name]);
    }
    if(b.dataset.deleteVal){
      const val=state.specificationValues.find(v=>v.id===Number(b.dataset.deleteVal));
      if(!val)return;
      const used=state.products.filter(p=>(p.specValueIds||[]).includes(val.id)).length;
      if(!await askConfirm({
        title:`Ștergi valoarea «${val.label}»?`,
        message:[
          used?`Este folosită pe ${used===1?'1 produs':used+' produse'}.`:'',
          'Acțiunea nu poate fi anulată.'
        ].filter(Boolean).join(' '),
        confirmLabel:'Șterge',
        tone:'danger'
      }))return;
      const next=structuredClone(state);
      stripValue(next,val.id);
      await save(next,'Valoare ștearsă',[val.label]);
    }
  }catch(err){api.toast(err.message);}
});

$('#specifications-search')?.addEventListener('input',renderSpecifications);

$('#add-specification')?.addEventListener('click',async()=>{
  const form=await askForm({kicker:'Specificații',title:'Specificație nouă',okLabel:'Adaugă',fields:[nameField('Denumire')]});
  if(!form)return;
  try{
    const next=structuredClone(api.getState());
    next.specifications.push({id:nextId(next.specifications),name:form.name,slug:slugify(form.name),sort:next.specifications.length+1,active:true});
    await save(next,'Specificație creată',[form.name]);
  }catch(err){api.toast(err.message);}
});

let specSettingsSubId=null;

function specValueCount(state,specId){
  return state.specificationValues.filter(v=>v.specificationId===specId&&v.active).length;
}

function fillSpecPicker(){
  const state=api.getState();
  const list=$('#spec-picker-list');
  const search=$('#spec-picker-search');
  if(!list)return;
  const sub=state.subcategories.find(s=>s.id===specSettingsSubId);
  if(!sub){list.innerHTML='<p class="muted">Alege o subcategorie.</p>';return;}
  const assigned=new Set(assignedSpecIds(sub,state.specifications));
  const q=(search?.value||'').trim().toLocaleLowerCase('ro');
  const available=state.specifications.filter(s=>s.active&&!assigned.has(s.id)&&(!q||s.name.toLocaleLowerCase('ro').includes(q)))
    .sort((a,b)=>a.name.localeCompare(b.name,'ro'));
  if(!available.length){
    list.innerHTML=`<p class="muted">${q?'Nicio specificație găsită.':'Toate specificațiile sunt deja adăugate.'}</p>`;
    return;
  }
  list.innerHTML=available.map(spec=>{
    const n=specValueCount(state,spec.id);
    return `<div class="spec-picker-row">
      <span><strong>${escapeHTML(spec.name)}</strong><small>${n?n+' valori':'fără valori'}</small></span>
      <button type="button" class="spec-row-add" data-spec-add="${spec.id}" aria-label="Adaugă ${escapeHTML(spec.name)}">+</button>
    </div>`;
  }).join('');
}

function paintSpecSettings(){
  const state=api.getState();
  const nav=$('#spec-settings-subs');
  const list=$('#spec-settings-specs');
  const title=$('#spec-settings-title');
  const count=$('#spec-settings-count');
  const addBtn=$('#spec-add-open');
  if(!nav||!list||!title)return;
  const cats=[...state.categories].sort((a,b)=>a.sort-b.sort);
  const subs=[...state.subcategories].sort((a,b)=>a.sort-b.sort);
  if(!subs.some(s=>s.id===specSettingsSubId))specSettingsSubId=subs[0]?.id||null;
  nav.innerHTML=cats.map(cat=>{
    const group=subs.filter(s=>s.categoryId===cat.id);
    if(!group.length)return '';
    return `<div class="spec-settings-group"><p>${escapeHTML(cat.name)}</p>${group.map(s=>`<button type="button" class="spec-settings-sub${s.id===specSettingsSubId?' is-active':''}" data-spec-sub="${s.id}">${escapeHTML(s.name)}<small>${assignedSpecIds(s,state.specifications).length}</small></button>`).join('')}</div>`;
  }).join('')||'<p class="muted">Nu există subcategorii.</p>';
  const sub=subs.find(s=>s.id===specSettingsSubId);
  window.AdminCatalogTemplate?.render(api,sub);
  if($('#spec-assignment-details'))$('#spec-assignment-details').open=!window.CatalogTemplate?.pilot(sub);
  if(addBtn)addBtn.disabled=!sub;
  if(!sub){
    title.textContent='Alege o subcategorie';
    if(count)count.textContent='';
    list.innerHTML='<p class="spec-empty">Alege o subcategorie din stânga.</p>';
    closeSpecPicker();
    return;
  }
  const assignedIds=assignedSpecIds(sub,state.specifications);
  const assigned=assignedIds.map(id=>state.specifications.find(s=>s.id===id)).filter(Boolean);
  title.textContent=sub.name;
  if(count)count.textContent=assigned.length?(assigned.length===1?'1 specificație':assigned.length+' specificații'):'Nicio specificație adăugată';
  if(!assigned.length){
    list.innerHTML='<p class="spec-empty">Apasă <b>+</b> ca să adaugi specificațiile acestei subcategorii.</p>';
  }else{
    list.innerHTML=assigned.map(spec=>{
      const n=specValueCount(state,spec.id);
      const multi=specIsMulti(state,spec.id,sub.id);
      return `<article class="spec-assigned">
        <span><strong>${escapeHTML(spec.name)}</strong><small>${n?n+' valori':'fără valori'}${multi?' · mai multe':''}</small></span>
        <div class="spec-assigned-actions">
          <label class="price-switch spec-multi-switch" title="Mai multe valori pe produs pentru această subcategorie">
            <input type="checkbox" data-spec-multi-toggle="${spec.id}" ${multi?'checked':''}>
            <span>Mai multe</span>
          </label>
          <button type="button" class="spec-assigned-remove" data-spec-remove="${spec.id}">Șterge</button>
        </div>
      </article>`;
    }).join('');
  }
  fillSpecPicker();
}

async function changeAssignedSpec(specId,add){
  if(!specSettingsSubId)return;
  const next=structuredClone(api.getState());
  const sub=next.subcategories.find(s=>s.id===specSettingsSubId);
  if(!sub)return;
  const ids=new Set(assignedSpecIds(sub,next.specifications));
  const multi=new Set(assignedMultiSpecIds(sub,next.specifications,next.configurator));
  if(add)ids.add(specId);else{ids.delete(specId);multi.delete(specId);}
  sub.specificationIds=[...ids];
  if(sub.catalogTemplate)sub.catalogTemplate.fields=sub.catalogTemplate.fields.filter(f=>ids.has(f.specId));
  sub.multiSpecificationIds=[...multi].filter(id=>ids.has(id));
  await save(next,add?'Specificație adăugată':'Specificație ștearsă',[sub.name]);
  renderSpecChecks(api.getState(),$('#edit-subcategory')?.value,readProductFields().specValueIds);
  paintSpecSettings();
}

async function changeSpecMulti(specId,enable){
  if(!specSettingsSubId)return;
  const next=structuredClone(api.getState());
  const sub=next.subcategories.find(s=>s.id===specSettingsSubId);
  if(!sub)return;
  const ids=new Set(assignedSpecIds(sub,next.specifications));
  if(!ids.has(Number(specId)))return;
  const multi=new Set(assignedMultiSpecIds(sub,next.specifications,next.configurator));
  if(enable)multi.add(Number(specId));else multi.delete(Number(specId));
  sub.specificationIds=[...ids];
  sub.multiSpecificationIds=[...multi];
  if(!enable){
    const valueById=new Map((next.specificationValues||[]).map(v=>[v.id,v]));
    for(const p of next.products||[]){
      if(p.subcategoryId!==sub.id)continue;
      const selected=[...(p.specValueIds||[])];
      const keep=[];
      let keptForSpec=false;
      for(const vid of selected){
        const value=valueById.get(vid);
        if(!value)continue;
        if(value.specificationId!==Number(specId)){keep.push(vid);continue;}
        if(keptForSpec)continue;
        keptForSpec=true;
        keep.push(vid);
      }
      p.specValueIds=keep;
    }
  }
  await save(next,enable?'Mai multe valori activate':'O singură valoare',[sub.name]);
  renderSpecChecks(api.getState(),$('#edit-subcategory')?.value,readProductFields().specValueIds);
  paintSpecSettings();
}

function specPickerOpen(){return !$('#spec-picker')?.hidden;}
function closeSpecPicker(){
  const picker=$('#spec-picker');
  const btn=$('#spec-add-open');
  if(picker)picker.hidden=true;
  if(btn)btn.setAttribute('aria-expanded','false');
}
function openSpecPicker(){
  const picker=$('#spec-picker');
  const btn=$('#spec-add-open');
  if(!picker||btn?.disabled)return;
  picker.hidden=false;
  if(btn)btn.setAttribute('aria-expanded','true');
  fillSpecPicker();
  $('#spec-picker-search')?.focus();
}

$('#spec-settings-subs')?.addEventListener('click',e=>{
  const btn=e.target.closest('[data-spec-sub]');
  if(!btn)return;
  specSettingsSubId=Number(btn.dataset.specSub);
  closeSpecPicker();
  paintSpecSettings();
});

$('#spec-add-open')?.addEventListener('click',e=>{
  e.stopPropagation();
  if(specPickerOpen())closeSpecPicker();else openSpecPicker();
});
$('#spec-picker-search')?.addEventListener('input',fillSpecPicker);
$('#spec-picker-close')?.addEventListener('click',closeSpecPicker);
$('#spec-picker')?.addEventListener('click',async e=>{
  if(e.target===$('#spec-picker')){closeSpecPicker();return;}
  const add=e.target.closest('[data-spec-add]');
  if(!add)return;
  e.stopPropagation();
  try{await changeAssignedSpec(Number(add.dataset.specAdd),true);}catch(err){api.toast(err.message);}
});
$('#spec-settings-specs')?.addEventListener('change',async e=>{
  const toggle=e.target.closest('[data-spec-multi-toggle]');
  if(!toggle)return;
  try{await changeSpecMulti(Number(toggle.dataset.specMultiToggle),toggle.checked);}catch(err){toggle.checked=!toggle.checked;api.toast(err.message);}
});
$('#spec-settings-specs')?.addEventListener('click',async e=>{
  const remove=e.target.closest('[data-spec-remove]');
  if(!remove)return;
  try{await changeAssignedSpec(Number(remove.dataset.specRemove),false);}catch(err){api.toast(err.message);}
});
document.addEventListener('click',e=>{
  if(!specPickerOpen())return;
  if(e.target.closest('#spec-picker,#spec-add-open'))return;
  closeSpecPicker();
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&specPickerOpen())closeSpecPicker();
});

document.querySelector('.settings-nav')?.addEventListener('click',e=>{
  const btn=e.target.closest('[data-settings]');
  if(!btn)return;
  document.querySelectorAll('.settings-nav-item').forEach(b=>b.classList.toggle('is-active',b===btn));
  document.querySelectorAll('[data-settings-panel]').forEach(p=>{p.hidden=p.dataset.settingsPanel!==btn.dataset.settings;});
});

$('#edit-spec-values')?.addEventListener('change',e=>{
  if(!e.target.matches('input[data-spec-value]'))return;
  paintSpecHints();
});

$('#edit-category')?.addEventListener('change',()=>{
  fillProductPlacement(api.getState(),'',true);
  syncTypeFromSubcategory();
  renderSpecChecks(api.getState(),$('#edit-subcategory').value,[]);
});
$('#edit-subcategory')?.addEventListener('change',()=>{
  syncTypeFromSubcategory();
  renderSpecChecks(api.getState(),$('#edit-subcategory').value,readProductFields().specValueIds);
});

window.AdminNomenclator={
  ensure,
  DEFAULTS,
  TYPE_OPTIONS,
  subLabel,
  specsIndex,
  specsComplete,
  hasPhotos,
  technicalComplete,
  publishBlockers,
  fillFilter,
  openProductForm,
  readProductFields,
  renderCategories,
  renderSpecifications,
  paintSpecSettings,
  askForm,
  askConfirm,
  specIsMulti,
  sanitizeConfigurator,
  nextId,
  escapeHTML,
  bind(handlers){api={...api,...handlers};}
};
})();
