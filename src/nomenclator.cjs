'use strict';

const TYPE_LABELS={
  cpu:'Procesoare',gpu:'Plăci video',board:'Plăci de bază',ram:'Memorii RAM',ssd:'SSD și HDD',
  psu:'Surse',case:'Carcase',cooler:'Răcire',monitor:'Monitoare',peripheral:'Periferice',cable:'Cabluri și adaptoare',pc:'PC-uri asamblate'
};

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

function slugify(text){
  return String(text||'').toLocaleLowerCase('ro')
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'item';
}

function defaultConfigurator(subcategories,specifications){
  const byType=new Map((subcategories||[]).filter(s=>s&&s.typeKey).map(s=>[s.typeKey,s]));
  const steps=[];
  for(const [typeKey,name,required] of CONFIG_STEP_DEFAULTS){
    const sub=byType.get(typeKey);
    if(!sub)continue;
    steps.push({id:steps.length+1,name,subcategoryId:sub.id,required,sort:steps.length+1});
  }
  const stepByType=new Map();
  for(const step of steps){
    const type=subcategories.find(s=>s.id===step.subcategoryId)?.typeKey;
    if(type)stepByType.set(type,step);
  }
  const bySlug=new Map((specifications||[]).map(s=>[s.slug,s]));
  const matches=[];
  const socket=bySlug.get('socket');
  const ramType=bySlug.get('tip-memorie');
  const add=(type,leftType,rightType,spec)=>{
    const left=stepByType.get(leftType),right=stepByType.get(rightType);
    if(!left||!right||!spec)return;
    matches.push({id:matches.length+1,type,specId:spec.id,leftStepId:left.id,rightStepId:right.id,sort:matches.length+1});
  };
  if(socket){
    add('same','cpu','board',socket);
    add('accepts','cpu','cooler',socket);
  }
  if(ramType)add('same','ram','board',ramType);
  return{steps,matches};
}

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
    return{
      id:step.id,
      name,
      subcategoryId:step.subcategoryId,
      required:step.required!==false,
      sort:Number.isSafeInteger(step.sort)?step.sort:index+1
    };
  }).filter(Boolean).sort((a,b)=>a.sort-b.sort||a.id-b.id).map((s,i)=>({...s,sort:i+1}));
  if(!steps.length)steps=defaultConfigurator(subcategories,specifications).steps;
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
    return{
      id:m.id,
      type:m.type,
      specId:m.specId,
      leftStepId:left,
      rightStepId:right,
      sort:Number.isSafeInteger(m.sort)?m.sort:index+1
    };
  }).filter(Boolean);
  if(!matches.length&&!Array.isArray(source.matches)){
    matches=defaultConfigurator(subcategories,specifications).matches.filter(m=>stepIds.has(m.leftStepId)&&stepIds.has(m.rightStepId)&&specIds.has(m.specId));
  }
  return{steps,matches,extras:require('../public/config-extras.js').sections(source.extras,subcategories)};
}

function defaultHomepage(){
  return{
    hero:{
      slides:[
        {id:'components',label:'COMPONENTE',title:'Tehnologie clară.\nAlegere simplă.',description:'Procesoare, plăci video, memorii și stocare.',button:'Vezi componentele',href:'catalog.html?category=components',scene:'gpu'},
        {id:'monitors',label:'MONITOARE',title:'Monitoare pentru\nlucru și joc.',description:'Ecranul potrivit, fără ocolișuri.',button:'Vezi monitoarele',href:'catalog.html?category=monitor',scene:'monitor'},
        {id:'peripherals',label:'PERIFERICE',title:'Periferice\npentru gaming.',description:'Tastaturi, mouse-uri și headset-uri pentru setup.',button:'Vezi perifericele',href:'catalog.html?category=peripheral',scene:'peripheral'}
      ]
    },
    rail:[
      {id:'configurator',kicker:'CONFIGURATOR PC',title:'Un PC\npe măsura ta.',description:'Alege componentele și verifică potrivirea lor.',cta:'Deschide configuratorul',href:'configurator.html',icon:'case'},
      {id:'peripherals',kicker:'PERIFERICE',title:'Periferice\npentru gaming.',description:'Tastaturi, mouse-uri și headset-uri pentru setup.',cta:'Vezi perifericele',href:'catalog.html?category=peripheral',icon:'peripheral'}
    ],
    intervalSeconds:8
  };
}

const MAX_HERO_SLIDES=12;

function sanitizeSlideId(value,index,used){
  let id=String(value||'').toLowerCase().replace(/[^a-z0-9-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40);
  if(!id||!/^[a-z][a-z0-9-]{0,39}$/.test(id))id=`slide-${index+1}`;
  let unique=id,n=2;
  while(used.has(unique)){unique=`${id}-${n}`;n+=1;}
  used.add(unique);
  return unique;
}

function sanitizeHomepage(raw){
  const base=defaultHomepage();
  const legacyTitle=/^Periferice\s*[\r\n]+pentru birou\.?$/i;
  const legacyDesc=/^Tastaturi, mouse-uri și accesorii\.?$/i;
  const heroIn=raw&&raw.hero&&Array.isArray(raw.hero.slides)?raw.hero.slides:[];
  const railIn=raw&&Array.isArray(raw.rail)?raw.rail:[];
  const usedIds=new Set();
  const source=heroIn.length?heroIn.slice(0,MAX_HERO_SLIDES):base.hero.slides;
  const slides=source.map((item,index)=>{
    const def=base.hero.slides.find(s=>s&&item&&s.id===item.id)||base.hero.slides[index]||base.hero.slides[0];
    const titleRaw=typeof item?.title==='string'?item.title:(def.title||'');
    const descRaw=typeof item?.description==='string'?item.description:(def.description||'');
    return{
      id:sanitizeSlideId(item?.id||def.id,index,usedIds),
      label:clipText(item?.label,40,def.label||`Baner ${index+1}`),
      title:normalizeMultiline(legacyTitle.test(titleRaw)?(def.title||''):titleRaw,120,def.title||''),
      description:clipText(legacyDesc.test(String(descRaw).trim())?(def.description||''):descRaw,220,def.description||''),
      button:clipText(item?.button,60,def.button||''),
      href:sanitizeHref(item?.href,def.href||'catalog.html'),
      scene:clipText(item?.scene||def.scene||item?.id||`slide-${index+1}`,40,`slide-${index+1}`)
    };
  });
  const rail=base.rail.map((def,index)=>{
    const item=railIn.find(s=>s&&s.id===def.id)||railIn[index]||{};
    const titleRaw=typeof item.title==='string'?item.title:'';
    const descRaw=typeof item.description==='string'?item.description:'';
    return{
      id:def.id,
      kicker:saneLabel(item.kicker,40,def.kicker),
      title:normalizeMultiline(legacyTitle.test(titleRaw)?def.title:titleRaw,120,def.title),
      description:clipText(legacyDesc.test(descRaw.trim())?def.description:descRaw,220,def.description),
      cta:clipText(item.cta,60,def.cta),
      href:sanitizeHref(item.href,def.href),
      icon:iconId(item.icon,def.icon||'generic')
    };
  });
  const subcategoryShortcuts=Array.isArray(raw?.subcategoryShortcuts)?[...new Set(raw.subcategoryShortcuts.filter(id=>Number.isSafeInteger(id)&&id>0))].slice(0,12):null;
  return{hero:{slides:slides.length?slides:base.hero.slides.slice(0,1)},rail,intervalSeconds:heroInterval(raw&&raw.intervalSeconds),subcategoryShortcuts};
}

function clipText(value,max,fallback=''){
  const text=typeof value==='string'?value.trim():'';
  if(!text)return fallback;
  return text.length>max?text.slice(0,max):text;
}

function saneLabel(value,max,fallback){
  const text=clipText(value,max,fallback);
  if(!fallback)return text;
  if(text.length<4)return fallback;
  // Guard against truncated Design saves (e.g. "CACA" instead of "CONFIGURATOR PC").
  if(fallback.length>=10&&text.length<=6)return fallback;
  return text;
}

function sanitizeHref(value,fallback){
  const href=typeof value==='string'?value.trim():'';
  if(!href||href.length>500)return fallback;
  if(/^https:\/\//i.test(href)){
    try{
      const u=new URL(href);
      if(u.protocol!=='https:'||u.username||u.password)return fallback;
      return u.toString().slice(0,500);
    }catch{return fallback;}
  }
  if(/^(http:\/\/|\/\/|javascript:|data:|mailto:)/i.test(href))return fallback;
  if(href.includes('..'))return fallback;
  if(!/^[a-zA-Z0-9./][a-zA-Z0-9._~\-\/?=&%#]*$/.test(href))return fallback;
  return href;
}

function normalizeMultiline(value,max,fallback){
  const raw=typeof value==='string'?value:'';
  const text=raw.replace(/\r\n/g,'\n').replace(/<br\s*\/?>/gi,'\n').trim();
  return clipText(text,max,fallback);
}

function heroInterval(value){
  const n=Math.round(Number(value));
  if(!Number.isFinite(n))return 8;
  return Math.min(20,Math.max(4,n));
}

function publicHomepage(doc){
  return sanitizeHomepage(ensureDocument(doc).homepage);
}

function defaults(){
  const categories=[
    {id:1,name:'Componente PC',slug:'componente-pc',sort:1,active:true},
    {id:2,name:'Monitoare',slug:'monitoare',sort:2,active:true},
    {id:3,name:'Periferice',slug:'periferice',sort:3,active:true},
    {id:4,name:'Cabluri și adaptoare',slug:'cabluri',sort:4,active:true}
  ];
  const subcategories=[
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
  ];
  const specifications=[
    {id:1,name:'Frecvență RAM',slug:'frecventa-ram',sort:1,active:true},
    {id:2,name:'Capacitate RAM',slug:'capacitate-ram',sort:2,active:true},
    {id:3,name:'Rata de reîmprospătare',slug:'refresh-rate',sort:1,active:true},
    {id:4,name:'Socket',slug:'socket',sort:3,active:true},
    {id:5,name:'Tip memorie',slug:'tip-memorie',sort:4,active:true}
  ];
  const specificationValues=[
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
  ];
  return{categories,subcategories,specifications,specificationValues,homepage:defaultHomepage()};
}

function optionalMoney(value,label){
  if(value==null||value==='')return null;
  const n=Number(value);
  if(!Number.isFinite(n)||n<0||n>1e8)throw Error(label+' invalid.');
  return n;
}

const COMPETITORS=[
  {key:'ultra',label:'Ultra'},
  {key:'accent',label:'Accent'},
  {key:'atehno',label:'Atehno'},
  {key:'xstore',label:'Xstore'}
];
const COMPETITOR_KEYS=COMPETITORS.map(c=>c.key);
function competitorsOf(p){
  const src=p&&p.competitors&&typeof p.competitors==='object'?p.competitors:{};
  const out={};
  for(const {key,label} of COMPETITORS)out[key]=optionalMoney(src[key],'Preț '+label);
  return out;
}
function stockSourceOf(p){
  return p&&p.stockSource==='accent'?'accent':'own';
}
function accentCodeOf(p){
  const s=typeof p?.accentCode==='string'?p.accentCode.trim():'';
  return s&&s.length<=80?s:'';
}
function stockOwnOf(p){
  if(Number.isSafeInteger(p?.stockOwn)&&p.stockOwn>=0&&p.stockOwn<=1e8)return p.stockOwn;
  if(p&&p.stockOwn==null&&Number.isSafeInteger(p.stock)&&p.stock>=0)return p.stockSource==='accent'?0:p.stock;
  return 0;
}
function stockAccentOf(p){
  if(Number.isSafeInteger(p?.stockAccent)&&p.stockAccent>=0&&p.stockAccent<=1e8)return p.stockAccent;
  if(p&&p.stockAccent==null&&p.stockSource==='accent'&&Number.isSafeInteger(p.stock)&&p.stock>=0)return p.stock;
  return 0;
}
function costOwnOf(p){
  if(Number.isFinite(p?.costOwn)&&p.costOwn>=0)return p.costOwn;
  if(p&&p.costOwn==null&&Number.isFinite(p.cost)&&p.cost>=0&&p.stockSource!=='accent')return p.cost;
  return null;
}
function costAccentUsdOf(p){
  return Number.isFinite(p?.costAccentUsd)&&p.costAccentUsd>=0?p.costAccentUsd:null;
}
function costAccentOf(p){
  if(Number.isFinite(p?.costAccent)&&p.costAccent>=0)return p.costAccent;
  if(p&&p.costAccent==null&&p.stockSource==='accent'&&Number.isFinite(p.cost)&&p.cost>=0)return p.cost;
  return null;
}
function sellingFromOwn(p){return stockOwnOf(p)>0;}
function sellingFromAccent(p){return !sellingFromOwn(p)&&stockSourceOf(p)==='accent'&&stockAccentOf(p)>0;}
function publicStockSource(p){return sellingFromAccent(p)?'accent':'own';}
function sellableStock(p){
  if(sellingFromOwn(p))return stockOwnOf(p);
  if(sellingFromAccent(p))return stockAccentOf(p);
  return 0;
}
function sellableCost(p){
  if(stockOwnOf(p)>0){
    const own=costOwnOf(p);
    return own!=null?own:indicativeCost({price:p.price,cost:null});
  }
  const accent=costAccentOf(p);
  if(accent!=null)return accent;
  const own=costOwnOf(p);
  if(own!=null)return own;
  return indicativeCost(p);
}
function applyStockFields(p){
  const next={
    ...p,
    accentCode:accentCodeOf(p),
    stockOwn:stockOwnOf(p),
    stockAccent:stockAccentOf(p),
    costOwn:costOwnOf(p),
    costAccent:costAccentOf(p),
    costAccentUsd:costAccentUsdOf(p),
    stockSource:stockSourceOf(p)
  };
  next.stock=sellableStock(next);
  next.cost=sellableCost(next);
  return next;
}
function consumeSellable(p,qty){
  if(!Number.isSafeInteger(qty)||qty<1)throw Error('Cantitate invalidă.');
  if(sellableStock(p)<qty)throw Error(`Stoc insuficient pentru ${p.name||p.code}.`);
  const fromOwn=sellingFromOwn(p);
  const previousOwn=stockOwnOf(p);
  if(fromOwn)p.stockOwn=previousOwn-qty;
  else p.stockAccent=stockAccentOf(p)-qty;
  afterOwnStockChange(p,fromOwn?previousOwn:0);
  return fromOwn?'own':'accent';
}
function restoreSellable(p,qty,source){
  if(!Number.isSafeInteger(qty)||qty<1)return;
  if(source==='accent')p.stockAccent=stockAccentOf(p)+qty;
  else p.stockOwn=stockOwnOf(p)+qty;
  Object.assign(p,applyStockFields(p));
}
function afterOwnStockChange(p,previousOwn){
  Object.assign(p,applyStockFields(p));
  if((previousOwn||0)>0&&stockOwnOf(p)===0){
    p.published=false;
    const accent=costAccentOf(p);
    if(accent!=null)p.cost=accent;
  }
  return p;
}

const DEFAULT_WARRANTY_MONTHS=24;
function defaultWarrantyMonths(p){
  // Explicitly unknown is not a manufacturer warranty. Only legacy missing fields get a default.
  if(p.warrantyMonths===null)return null;
  if(Number.isSafeInteger(p.warrantyMonths)&&p.warrantyMonths>=0&&p.warrantyMonths<=1200)return p.warrantyMonths;
  return DEFAULT_WARRANTY_MONTHS;
}
function indicativeCost(p){
  if(Number.isFinite(p.cost)&&p.cost>=0)return p.cost;
  const price=Number(p.price);
  if(!Number.isFinite(price)||price<=0)return null;
  return Math.round(price*0.72*100)/100;
}
function typeToSubcategoryId(type,subs){
  const hit=subs.find(s=>s.typeKey===type);
  return hit?hit.id:null;
}

function assignedSpecIds(sub,specifications){
  const allowed=new Set((specifications||[]).map(s=>s.id));
  const raw=Array.isArray(sub?.specificationIds)
    ?sub.specificationIds
    :(defaults().subcategories.find(s=>s.id===sub?.id||(sub?.typeKey&&s.typeKey===sub.typeKey))?.specificationIds||[]);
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

function pruneSpecValues(specValueIds,valueById,sub,specifications,configurator){
  const multi=new Set(assignedMultiSpecIds(sub,specifications,configurator));
  const kept=[];
  const seenSingle=new Set();
  for(const vid of specValueIds||[]){
    const value=valueById.get(vid);
    if(!value)continue;
    const specId=value.specificationId;
    if(multi.has(specId)){kept.push(vid);continue;}
    if(seenSingle.has(specId))continue;
    seenSingle.add(specId);
    kept.push(vid);
  }
  return kept;
}

function nextEntityId(list){
  return Math.max(0,...(list||[]).map(i=>i.id))+1;
}

function ensureCompatNomenclator(specifications,specificationValues,subcategories){
  const specs=[...(specifications||[])];
  const values=[...(specificationValues||[])];
  const subs=(subcategories||[]).map(s=>({
    ...s,
    specificationIds:[...(s.specificationIds||[])]
  }));
  const bySlug=new Map(specs.map(s=>[s.slug,s]));
  function ensureSpec(slug,name,sort,labels){
    let spec=bySlug.get(slug);
    if(!spec){
      spec={id:nextEntityId(specs),name,slug,sort,active:true};
      specs.push(spec);
      bySlug.set(slug,spec);
    }
    const existing=new Set(values.filter(v=>v.specificationId===spec.id).map(v=>String(v.label).toLocaleLowerCase('ro')));
    for(const [i,label] of labels.entries()){
      if(existing.has(label.toLocaleLowerCase('ro')))continue;
      values.push({id:nextEntityId(values),specificationId:spec.id,label,sort:i+1,active:true});
    }
    return spec;
  }
  const socket=ensureSpec('socket','Socket',3,['AM4','AM5','LGA1700']);
  const ramType=ensureSpec('tip-memorie','Tip memorie',4,['DDR4','DDR5']);
  const form=ensureSpec('format-placa','Format placă',5,['ATX','Micro-ATX','Mini-ITX','E-ATX']);
  const psuForm=ensureSpec('format-sursa','Format sursă',6,['ATX','SFX','SFX-L']);
  const storageIf=ensureSpec('interfata-stocare','Interfață stocare',7,['NVMe','SATA']);
  const assign={
    cpu:[socket.id],
    board:[socket.id,ramType.id,form.id,storageIf.id],
    ram:[ramType.id],
    cooler:[socket.id],
    case:[form.id,psuForm.id],
    psu:[psuForm.id],
    ssd:[storageIf.id]
  };
  for(const sub of subs){
    const extra=assign[sub.typeKey];
    if(!extra)continue;
    sub.specificationIds=[...new Set([...(sub.specificationIds||[]),...extra])];
  }
  return{specifications:specs,specificationValues:values,subcategories:subs};
}

function ensureDocument(doc){
  const base=defaults();
  const categories=(Array.isArray(doc.categories)&&doc.categories.length?doc.categories:base.categories).map(c=>({
    ...c,
    icon:iconId(c.icon,defaultCatIcon(c.slug))
  }));
  let specifications=Array.isArray(doc.specifications)?doc.specifications:base.specifications;
  let specificationValues=Array.isArray(doc.specificationValues)?doc.specificationValues:base.specificationValues;
  let subcategories=(Array.isArray(doc.subcategories)&&doc.subcategories.length?doc.subcategories:base.subcategories).map(s=>({
    ...s,
    menuGroup: typeof s.menuGroup==='string' ? s.menuGroup.trim().slice(0,80) : ({cpu:'Procesare și platformă',gpu:'Procesare și platformă',board:'Procesare și platformă',ram:'Memorie și stocare',ssd:'Memorie și stocare',psu:'Alimentare și răcire',case:'Alimentare și răcire',cooler:'Alimentare și răcire'}[s.typeKey]||''),
    specificationIds:assignedSpecIds(s,specifications)
  }));
  ({specifications,specificationValues,subcategories}=ensureCompatNomenclator(specifications,specificationValues,subcategories));
  const cfgPreview=sanitizeConfigurator(doc.configurator,subcategories,specifications);
  subcategories=subcategories.map(s=>({
    ...s,
    specificationIds:assignedSpecIds(s,specifications),
    multiSpecificationIds:assignedMultiSpecIds(s,specifications,cfgPreview)
  }));
  subcategories=subcategories.map(s=>require('../public/catalog-template.js').pilot(s)?{...s,catalogTemplate:require('../public/catalog-template.js').template({specifications,specificationValues},s)}:s);
  const valueById=new Map(specificationValues.map(v=>[v.id,v]));
  const products=(doc.products||[]).map(p=>{
    const subcategoryId=Number.isSafeInteger(p.subcategoryId)?p.subcategoryId:typeToSubcategoryId(p.type,subcategories);
    const sub=subcategories.find(item=>item.id===subcategoryId);
    let specValueIds=Array.isArray(p.specValueIds)?p.specValueIds.filter(id=>Number.isSafeInteger(id)): [];
    if(sub)specValueIds=pruneSpecValues(specValueIds,valueById,sub,specifications,cfgPreview);
    return applyStockFields({
      ...p,
      brand:p.brand||'',
      subcategoryId:subcategoryId||null,
      specValueIds,
      isNew:!!p.isNew,
      isRecommended:!!p.isRecommended,
      stockSource:stockSourceOf(p),
      warrantyMonths:defaultWarrantyMonths(p),
      cost:indicativeCost(p),
      competitors:competitorsOf(p)
    });
  });
  return{
    revision:doc.revision||0,
    products,
    history:Array.isArray(doc.history)?doc.history:[],
    categories,
    subcategories,
    specifications,
    specificationValues,
    configurator:cfgPreview,
    homepage:sanitizeHomepage(doc.homepage),
    pcProfiles:require('./assembled-pcs.cjs').profiles(doc.pcProfiles,products,{prune:true})
  };
}

const ICON_IDS=new Set(['cpu','gpu','board','ram','ssd','psu','case','case-tower','case-mini','case-mesh','case-open','case-side','cooler','cooler-aio','cooler-air','monitor','monitor-wide','monitor-curved','peripheral','keyboard-full','keyboard-tkl','keyboard-compact','keyboard-numpad','cable','printer','network','router','laptop','audio','phone','mouse','mouse-gaming','mouse-wireless','mouse-ergonomic','headset','headset-mic','earbuds','speaker','camera','webcam','tablet','tv','server','usb','battery','plug','hdd','gamepad','gamepad-pro','mic','stream-deck','watch','disc','tool','box','gift','bag','star','shield','home','cart','generic']);
function iconId(value,typeKey){
  if(typeof value==='string'&&ICON_IDS.has(value))return value;
  if(typeKey&&ICON_IDS.has(typeKey))return typeKey;
  return 'generic';
}

function defaultCatIcon(slug){
  if(slug==='componente-pc'||slug==='componente')return 'cpu';
  if(slug==='monitoare')return 'monitor';
  if(slug==='periferice')return 'peripheral';
  if(slug==='cabluri'||slug==='cabluri-si-adaptoare')return 'cable';
  return 'generic';
}

function validateEntityList(list,kind,required){
  if(!Array.isArray(list)||list.length>5000)throw Error(`${kind} invalide.`);
  const ids=new Set();
  return list.map((item,index)=>{
    if(!item||!Number.isSafeInteger(item.id)||item.id<1||ids.has(item.id))throw Error(`Identificator ${kind} invalid.`);
    ids.add(item.id);
    const name=typeof item.name==='string'?item.name.trim():(typeof item.label==='string'?item.label.trim():'');
    if(!name||name.length>120)throw Error(`Denumire ${kind} invalidă.`);
    const out={id:item.id,sort:Number.isSafeInteger(item.sort)?item.sort:index+1,active:item.active!==false};
    if(required.includes('name')){out.name=name;out.slug=typeof item.slug==='string'&&item.slug.trim()?slugify(item.slug):slugify(name);}
    if(required.includes('label')){out.label=name;}
    if(required.includes('categoryId')){
      if(!Number.isSafeInteger(item.categoryId)||item.categoryId<1)throw Error(`Categorie părinte invalidă pentru ${kind}.`);
      out.categoryId=item.categoryId;
    }
    if(required.includes('specificationId')){
      if(!Number.isSafeInteger(item.specificationId)||item.specificationId<1)throw Error(`Specificație părinte invalidă.`);
      out.specificationId=item.specificationId;
    }
    if(required.includes('typeKey')){
      out.typeKey=typeof item.typeKey==='string'&&item.typeKey?item.typeKey:null;
      if(item.menuGroup!==undefined && (typeof item.menuGroup!=='string'||item.menuGroup.length>80))throw Error('Grupul din meniul Catalog trebuie să aibă maximum 80 de caractere.');
      if(item.menuGroup!==undefined)out.menuGroup=item.menuGroup.trim();
    }
    return out;
  });
}

function validateDocument(state){
  if(!state||!Number.isSafeInteger(state.revision)||!Array.isArray(state.products)||state.products.length>20000)throw Error('Catalog invalid.');
  const shortcutIds=state.homepage?.subcategoryShortcuts;
  if(shortcutIds!=null&&(!Array.isArray(shortcutIds)||shortcutIds.length>12||shortcutIds.some(id=>!Number.isSafeInteger(id)||id<1)||new Set(shortcutIds).size!==shortcutIds.length))throw Error('Alege maximum 12 subcategorii distincte pentru scurtăturile homepage.');
  const types=new Set(Object.keys(TYPE_LABELS));
  const rawCats=state.categories||defaults().categories;
  const categories=validateEntityList(rawCats,'categorii',['name']).map(c=>{
    const raw=rawCats.find(item=>item.id===c.id)||c;
    c.icon=iconId(raw.icon,defaultCatIcon(c.slug));
    return c;
  });
  const catIds=new Set(categories.map(c=>c.id));
  const specifications=validateEntityList(state.specifications||[],'specificații',['name']);
  const rawSubs=state.subcategories||defaults().subcategories;
  const subcategories=validateEntityList(rawSubs,'subcategorii',['name','categoryId','typeKey']).map(s=>{
    if(!catIds.has(s.categoryId))throw Error('Subcategorie legată de o categorie inexistentă.');
    if(s.typeKey&&!types.has(s.typeKey))throw Error('typeKey invalid pe subcategorie.');
    const raw=rawSubs.find(item=>item.id===s.id)||s;
    s.specificationIds=assignedSpecIds(raw,specifications);
    s.optionalSpecificationIds=[...new Set((raw.optionalSpecificationIds||[]).filter(id=>s.specificationIds.includes(id)))];
    s.multiSpecificationIds=Array.isArray(raw.multiSpecificationIds)?[...raw.multiSpecificationIds]:undefined;
    return s;
  });
  const configurator=sanitizeConfigurator(state.configurator,subcategories,specifications);
  for(const s of subcategories){
    s.multiSpecificationIds=assignedMultiSpecIds(s,specifications,configurator);
  }
  const specIds=new Set(specifications.map(s=>s.id));
  const specificationValues=validateEntityList(state.specificationValues||[],'valori specificații',['label','specificationId']).map(v=>{
    if(!specIds.has(v.specificationId))throw Error('Valoare legată de o specificație inexistentă.');
    return v;
  });
  for(const sub of subcategories){
    const raw=rawSubs.find(s=>s.id===sub.id);
    if(require('../public/catalog-template.js').pilot(sub))sub.catalogTemplate=require('../public/catalog-template.js').template({specifications,specificationValues},sub,raw.catalogTemplate,true);
  }
  const valueIds=new Set(specificationValues.map(v=>v.id));
  const valueById=new Map(specificationValues.map(v=>[v.id,v]));
  const specById=new Map(specifications.map(s=>[s.id,s]));
  const subById=new Map(subcategories.map(s=>[s.id,s]));
  const subIds=new Set(subcategories.map(s=>s.id));

  const ids=new Set(),codes=new Set(),accentCodes=new Set(),accentIds=new Set();
  const products=state.products.map(p=>{
    if(!Number.isSafeInteger(p.id)||p.id<1||ids.has(p.id))throw Error('Identificator produs invalid.');
    ids.add(p.id);
    if(typeof p.code!=='string'||!p.code.trim()||p.code.length>80||codes.has(p.code))throw Error('Cod invalid sau duplicat.');
    codes.add(p.code);
    const accentCode=accentCodeOf(p);
    if(p.mpn!=null&&(typeof p.mpn!=='string'||p.mpn.length>200||/[\u0000-\u001f]/.test(p.mpn)))throw Error('Cod producător invalid (maximum 200 de caractere).');
    if(p.ean!=null&&p.ean!==''&&(typeof p.ean!=='string'||!require('./competitor-identity.cjs').gtin(p.ean)))throw Error('EAN / GTIN invalid: verifică cifrele și cifra de control.');
    const accentId=p.accentId==null?null:p.accentId;
    if(accentId!==null){if(!Number.isSafeInteger(accentId)||accentId<1||accentIds.has(accentId)||p.assembly)throw Error('ID Accent invalid sau duplicat.');accentIds.add(accentId);}
    if(accentCode){
      if(accentCodes.has(accentCode))throw Error('Cod Accent duplicat: '+accentCode);
      accentCodes.add(accentCode);
    }
    if(typeof p.name!=='string'||!p.name.trim()||p.name.length>180||typeof p.spec!=='string'||p.spec.length>2000)throw Error('Denumire sau descriere invalidă.');
    if(!Number.isFinite(p.price)||p.price<0||p.price>1e8)throw Error('Preț invalid.');
    // Validate submitted quantities before legacy normalization can replace them with zero.
    for(const [field,label] of [['stockOwn','Stoc propriu'],['stockAccent','Stoc Accent']]){
      if(p[field]!==undefined&&(!Number.isSafeInteger(p[field])||p[field]<0||p[field]>1e8))throw Error(`${label} invalid.`);
    }
    if(p.stockOwn===undefined&&p.stockAccent===undefined&&(!Number.isSafeInteger(p.stock)||p.stock<0||p.stock>1e8))throw Error('Stoc invalid.');
    const synced=applyStockFields(p);
    if(!Number.isSafeInteger(synced.stockOwn)||synced.stockOwn<0||synced.stockOwn>1e8)throw Error('Stoc propriu invalid.');
    if(!Number.isSafeInteger(synced.stockAccent)||synced.stockAccent<0||synced.stockAccent>1e8)throw Error('Stoc Accent invalid.');
    if(p.sale!==null&&(!Number.isFinite(p.sale)||p.sale<0||p.sale>=p.price))throw Error('Preț redus invalid.');
    if(typeof p.published!=='boolean'||!types.has(p.type))throw Error('Categorie sau stare invalidă.');
    if(p.brand!==undefined&&(typeof p.brand!=='string'||p.brand.length>80))throw Error('Brand invalid (maximum 80 de caractere).');

    let subcategoryId=p.subcategoryId==null||p.subcategoryId===''?null:Number(p.subcategoryId);
    if(subcategoryId!==null){
      if(!Number.isSafeInteger(subcategoryId)||!subIds.has(subcategoryId))throw Error(`Subcategorie invalidă pentru ${p.code}.`);
      const sub=subById.get(subcategoryId);
      if(sub.typeKey)p={...p,type:sub.typeKey};
    }else{
      subcategoryId=typeToSubcategoryId(p.type,subcategories);
    }

    if(!!p.assembly!==(p.type==='pc'))throw Error('Un PC trebuie să aibă configurație, iar componentele nu pot avea configurații de PC.');
    const specValueIds=Array.isArray(p.specValueIds)?[...new Set(p.specValueIds.map(Number))]:[];
    const sub=subcategoryId?subById.get(subcategoryId):null;
    const allowedSpecs=new Set(sub?assignedSpecIds(sub,specifications):[]);
    const kept=[];
    for(const vid of specValueIds){
      if(!valueIds.has(vid))throw Error(`Valoare de specificație invalidă pentru ${p.code}.`);
      const spec=specById.get(valueById.get(vid).specificationId);
      if(!subcategoryId||allowedSpecs.has(spec.id))kept.push(vid);
    }
    const pruned=sub?pruneSpecValues(kept,valueById,sub,specifications,configurator):kept;

    return applyStockFields({
      id:p.id,
      assembly:require('./assembled-pcs.cjs').definition(p.assembly,state.products),
      brand:(p.brand||'').trim(),
      code:p.code,
      accentCode,
      mpn:(p.mpn||'').trim(),
      ean:p.ean||'',
      accentId,
      accentSupplier:require('./accent-fields.cjs')(p),
      name:p.name,
      spec:p.spec,
      type:p.type,
      price:p.price,
      sale:p.sale,
      stockOwn:p.assembly?0:synced.stockOwn,
      stockAccent:p.assembly?0:synced.stockAccent,
      published:p.published,
      subcategoryId,
      specValueIds:pruned,
      isNew:!!p.isNew,
      isRecommended:!!p.isRecommended,
      stockSource:stockSourceOf(p),
      warrantyMonths:Number.isSafeInteger(p.warrantyMonths)&&p.warrantyMonths>=0&&p.warrantyMonths<=1200?p.warrantyMonths:null,
      costOwn:p.assembly?null:optionalMoney(synced.costOwn,'Sinecost propriu'),
      costAccent:p.assembly?null:optionalMoney(synced.costAccent,'Sinecost Accent'),
      costAccentUsd:optionalMoney(synced.costAccentUsd,'Sinecost Accent USD'),
      competitors:competitorsOf(p)
    });
  });

  return{
    revision:state.revision,
    products,
    history:Array.isArray(state.history)?state.history:[],
    categories,
    subcategories,
    specifications,
    specificationValues,
    configurator,
    homepage:sanitizeHomepage(state.homepage),
    pcProfiles:require('./assembled-pcs.cjs').profiles(state.pcProfiles,products,{prune:true})
  };
}

function publicNomenclator(doc){
  const d=ensureDocument(doc);
  const activeSubs=new Set(d.subcategories.filter(s=>s.active).map(s=>s.id));
  const activeSpecs=new Set(d.specifications.filter(s=>s.active).map(s=>s.id));
  return{
    categories:d.categories.filter(c=>c.active).sort((a,b)=>a.sort-b.sort),
    subcategories:d.subcategories.filter(s=>s.active).sort((a,b)=>a.sort-b.sort),
    specifications:d.specifications.filter(s=>s.active).sort((a,b)=>a.sort-b.sort),
    specificationValues:d.specificationValues.filter(v=>v.active).sort((a,b)=>a.sort-b.sort),
    pcProfiles:d.pcProfiles,
    configurator:{
      extras:d.configurator.extras,
      steps:d.configurator.steps.filter(s=>activeSubs.has(s.subcategoryId)),
      matches:d.configurator.matches.filter(m=>{
        const stepIds=new Set(d.configurator.steps.filter(s=>activeSubs.has(s.subcategoryId)).map(s=>s.id));
        return activeSpecs.has(m.specId)&&stepIds.has(m.leftStepId)&&stepIds.has(m.rightStepId);
      })
    }
  };
}

function specsIndex(state){
  const valuesBySpec=new Map();
  for(const v of state.specificationValues||[]){
    if(v.active===false)continue;
    if(!valuesBySpec.has(v.specificationId))valuesBySpec.set(v.specificationId,[]);
    valuesBySpec.get(v.specificationId).push(v.id);
  }
  const requiredBySub=new Map();
  for(const sub of state.subcategories||[]){
    const groups=[];
    const template=require('../public/catalog-template.js').template(state,sub);
    if(template){for(const f of template.fields.filter(f=>!f.aliasOf&&f.required)){const spec=state.specifications.find(s=>s.id===f.specId);if(spec?.active===false)continue;const related=new Set([f.specId,...template.fields.filter(a=>a.aliasOf===f.specId).map(a=>a.specId)]);const ids=state.specificationValues.filter(v=>v.active!==false&&related.has(v.specificationId)).map(v=>v.id);if(ids.length)groups.push(ids);}requiredBySub.set(sub.id,groups);continue;}
    for(const specId of assignedSpecIds(sub,state.specifications)){
      if((sub.optionalSpecificationIds||[]).includes(specId))continue;
      const spec=(state.specifications||[]).find(s=>s.id===specId);
      if(!spec||spec.active===false)continue;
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

function publishBlockers(state,p,index){
  const out=[];
  if(!specsComplete(state,p,index))out.push('specificațiile nomenclator');
  if(!hasPhotos(p))out.push('pozele');
  return out;
}

module.exports={COMPETITORS,COMPETITOR_KEYS,competitorsOf,accentCodeOf,stockOwnOf,stockAccentOf,costOwnOf,costAccentOf,publicStockSource,sellableStock,consumeSellable,restoreSellable,afterOwnStockChange,defaults,ensureDocument,validateDocument,publicNomenclator,publicHomepage,sanitizeHomepage,specsIndex,specsComplete,hasPhotos,publishBlockers,slugify,defaultConfigurator,sanitizeConfigurator};
