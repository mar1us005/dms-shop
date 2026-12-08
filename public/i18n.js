(()=>{
 'use strict';
 const data=window.DMSLanguageData||{ru:{}},url=new URL(location.href),prefix=url.pathname.match(/^\/(ro|ru)(?:\/|$)/);
 const page=url.pathname.replace(/^\/(ro|ru)(?=\/|$)/,'')||'/',storefront=!/^\/(?:admin|login)(?:\.html|\/)/.test(page);
 let stored='ro';try{stored=localStorage.getItem('dms-language')||'ro';}catch{}
 // Historical URLs retain their filters, but must not undo an explicit language choice.
 const historyLanguage=window.performance?.getEntriesByType?.('navigation')?.[0]?.type==='back_forward'&&['ro','ru'].includes(stored)?stored:null;
 const lang=historyLanguage||prefix?.[1]||(['ro','ru'].includes(url.searchParams.get('lang'))?url.searchParams.get('lang'):stored==='ru'?'ru':'ro');
 const normalize=s=>String(s??'').replace(/\s+/g,' ').trim();
 let bootstrap=null;try{bootstrap=JSON.parse(document.getElementById?.('dms-i18n-bootstrap')?.textContent||'null');}catch{}
 if(bootstrap?.lang!==lang)bootstrap=null;
 let translations=bootstrap?.translations||{};
 const translator=window.DMSLanguageCore(lang,data,bootstrap||{}),{t,entity,group}=translator;
 const publicPage=p=>p==='/'||/^\/(?!admin\.html$|login\.html$)[a-z0-9-]+\.html$/.test(p);
 const pathFor=(value,language=lang)=>{const next=new URL(value,location.href);if(next.origin!==location.origin)return next.href;next.pathname=next.pathname.replace(/^\/(ro|ru)(?=\/|$)/,'')||'/';if(publicPage(next.pathname)){next.pathname='/'+language+(next.pathname==='/index.html'?'/':next.pathname);next.searchParams.delete('lang');}return next.pathname+next.search+next.hash;};
 const api=window.DMSI18n={lang,locale:lang==='ru'?'ru-MD':'ro-MD',pilot:storefront,storefront,t,entity,group,path:pathFor,ready:null,translations:()=>translations};
 api.spec=(source,nom={})=>{const s=(nom.specifications||[]).find(s=>s.name===source);return s?entity('specifications',s.id,'name',source):t(source);};
 api.value=(source,nom={})=>String(source??'').split(', ').map(label=>{const v=(nom.specificationValues||[]).find(v=>v.label===label);return v?entity('specificationValues',v.id,'label',label):t(label);}).join(', ');
 if(storefront&&publicPage(page)&&(!prefix||historyLanguage&&prefix[1]!==lang)){document.documentElement.setAttribute?.('data-language-redirect','');location.replace(pathFor(location.href));}if(prefix||url.searchParams.has('lang'))try{localStorage.setItem('dms-language',lang);}catch{}if(storefront)document.documentElement.lang=lang;
 // Hide a cached document before it freezes, so an old-language frame cannot flash.
 window.addEventListener?.('pagehide',e=>{if(e.persisted&&storefront)document.documentElement.setAttribute('data-history-pending','');});
 window.addEventListener?.('pageshow',e=>{
  if(!e.persisted||!storefront)return;
  let selected=lang;try{const saved=localStorage.getItem('dms-language');if(['ro','ru'].includes(saved))selected=saved;}catch{}
  if(selected!==lang){document.documentElement.setAttribute('data-language-redirect','');location.replace(pathFor(location.href,selected));return;}
  document.documentElement.removeAttribute('data-history-pending');
  // Storage may have changed on another page while this document was frozen.
  window.dispatchEvent(new Event('storage'));
 });
 const hydrate=d=>{translations=d.translations||{};api.revision=d.revision;translator.update(d);return api;};
 api.ready=bootstrap?Promise.resolve(hydrate(bootstrap)):fetch('/api/i18n',{signal:AbortSignal.timeout(10000)}).then(r=>{if(!r.ok)throw Error('i18n');return r.json();}).then(hydrate).catch(()=>api);
 // Text-node translation preserves markup, event handlers, form values and catalog IDs.
 // Remember the canonical source while allowing dynamic renderers to change messages.
 const textState=new WeakMap(),attributeState=new WeakMap(),skip='script,style,textarea,input,code,pre,svg,[translate=no],[data-i18n-skip],[contenteditable=true],.dms-bubble.is-mine,.account-identity h2,.account-build h3,.config-local-list a';
 function translateNode(node){const parent=node.parentElement;if(!parent||parent.closest(skip)||!normalize(node.nodeValue))return;const current=node.nodeValue,previous=textState.get(node),source=previous&&current===previous.output?previous.source:current;if(parent.tagName==='OPTION'&&!parent.hasAttribute('value'))parent.setAttribute('value',parent.value);const output=source.match(/^\s*/)[0]+t(source.trim())+source.match(/\s*$/)[0];textState.set(node,{source,output});if(current!==output)node.nodeValue=output;}
 function attribute(el,name){if(!el.hasAttribute(name)||el.closest('[translate=no],[data-i18n-skip]'))return;const current=el.getAttribute(name);let state=attributeState.get(el);if(!state){state=new Map();attributeState.set(el,state);}const previous=state.get(name),source=previous&&current===previous.output?previous.source:current,output=t(source);state.set(name,{source,output});if(current!==output)el.setAttribute(name,output);}
 function localizeLink(el){const name=el.tagName==='FORM'?'action':'href',raw=el.getAttribute(name);if(!raw||raw.startsWith('#')||el.closest('[data-language-switch]'))return;try{const url=new URL(raw,location.href);if(!/^https?:$/.test(url.protocol)||url.origin!==location.origin)return;const next=pathFor(raw);if(raw!==next)el.setAttribute(name,next);}catch{}}
 function annotate(root){if(!root)return;if(root.nodeType===3){translateNode(root);return;}const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let node;while((node=walker.nextNode()))translateNode(node);for(const el of root.querySelectorAll('[aria-label],[title],[placeholder],img[alt]'))for(const name of ['aria-label','title','placeholder','alt'])attribute(el,name);if(root.matches?.('a[href],form[action]'))localizeLink(root);root.querySelectorAll('a[href],form[action]').forEach(localizeLink);}
 api.apply=annotate;
 let probeOverlay=()=>{};
 api.prepareOverlay=root=>{if(!root)return;for(const name of ['aria-label','title','placeholder','alt'])attribute(root,name);annotate(root);probeOverlay(root);};
 let pageReleased=false;
 api.pageReady=()=>{if(pageReleased||!document.documentElement.hasAttribute?.('data-render-pending'))return;pageReleased=true;
  const release=()=>{annotate(document.body);document.querySelector('main')?.setAttribute('aria-busy','false');document.documentElement.removeAttribute('data-render-pending');};
  const media=[...document.querySelectorAll('main img')].filter(img=>{if(img.complete)return false;const box=img.getBoundingClientRect();return box.height>0&&box.top<innerHeight;}).map(img=>new Promise(resolve=>{img.addEventListener('load',resolve,{once:true});img.addEventListener('error',resolve,{once:true});}));
  Promise.race([Promise.all([document.fonts?.ready,...media]),new Promise(resolve=>setTimeout(resolve,2000))]).then(()=>requestAnimationFrame(release));
 };
 if(document.documentElement.hasAttribute?.('data-render-pending'))setTimeout(()=>api.pageReady(),12000);
 const languageLinks=new WeakSet();
 function header(){
  const host=document.querySelector('.header');if(!host)return;
  const account=host.querySelector('.header-account .header-action-label');if(account){const value=t(window.DMSCustomer?'Contul meu':'Cont');if(account.textContent!==value)account.textContent=value;}
  let sw=host.querySelector('[data-language-switch]');
  if(!sw){sw=document.createElement('nav');sw.dataset.languageSwitch='';sw.className='dms-language-switch';sw.setAttribute('aria-label','Limba / Язык');
   for(const language of ['ro','ru']){const a=document.createElement('a');a.textContent=language.toUpperCase();a.hreflang=language;a.lang=language;a.dataset.language=language;sw.append(a);}
  }
  const switchHost=host.querySelector('.header-actions');if(switchHost&&switchHost.lastElementChild!==sw)switchHost.append(sw);
  if(sw.dataset.activeLanguage!==lang)sw.dataset.activeLanguage=lang;
  sw.querySelectorAll('a').forEach(a=>{if(!languageLinks.has(a)){languageLinks.add(a);a.addEventListener('click',()=>{a.setAttribute('href',pathFor(location.href,a.dataset.language));try{localStorage.setItem('dms-language',a.dataset.language);}catch{}});}const next=pathFor(location.href,a.dataset.language);if(a.getAttribute('href')!==next)a.setAttribute('href',next);if(a.dataset.language===lang)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current');});
 }
 function seo(){if(!storefront)return;const clean=new URL(location.href);clean.hash='';for(const language of ['ro','ru']){let link=document.head.querySelector('link[rel=alternate][hreflang='+language+']');if(!link){link=document.createElement('link');link.rel='alternate';link.hreflang=language;document.head.append(link);}link.href=pathFor(clean.href,language);}let canonical=document.head.querySelector('link[rel=canonical]');if(!canonical){canonical=document.createElement('link');canonical.rel='canonical';document.head.append(canonical);}canonical.href=pathFor(clean.href);document.title=t(document.title);attribute(document.head.querySelector('meta[name=description]')||document.documentElement,'content');}
 // Mutation microtasks run before paint. RAF translation would leave one RO frame.
 const observeOptions={childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['aria-label','placeholder','title','alt','href','action']};
 const observer=typeof MutationObserver==='undefined'?null:new MutationObserver(records=>{
  observer.disconnect();
  try{for(const record of records){
   if(record.type==='characterData')translateNode(record.target);
   else if(record.type==='attributes'){if(['href','action'].includes(record.attributeName))localizeLink(record.target);else attribute(record.target,record.attributeName);}
   else for(const node of record.addedNodes){if(node.nodeType===3)translateNode(node);else if(node.nodeType===1){for(const name of ['aria-label','title','placeholder','alt'])attribute(node,name);annotate(node);}}
  }}finally{observer.observe(document.documentElement,observeOptions);}
 });
 if(observer)observer.observe(document.documentElement,observeOptions);
 // Opt-in local QA: no customer text, form values or network data are recorded.
 if(url.searchParams.get('rendercheck')==='1'&&typeof PerformanceObserver!=='undefined'){
  const metrics=window.DMSRenderMetrics={lang,serverTranslated:!!bootstrap,shifts:[],frames:[],overlays:[]};
  const publish=()=>{let node=document.getElementById('dms-render-metrics');if(!node){node=document.createElement('script');node.type='application/json';node.id='dms-render-metrics';document.head.append(node);}node.textContent=JSON.stringify(metrics);};
  probeOverlay=root=>{const record={name:root.id||root.className,view:root.querySelector('[data-view]:not([hidden])')?.dataset.view,frames:[]};metrics.overlays.push(record);if(metrics.overlays.length>40)metrics.overlays.shift();let count=0;const sample=()=>{if(!root.isConnected)return;const box=root.getBoundingClientRect(),leaks=[];if(box.width&&box.height){const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let node;while((node=walker.nextNode())){if(node.parentElement?.closest(skip)||!node.parentElement?.getClientRects().length||getComputedStyle(node.parentElement).visibility==='hidden')continue;const value=node.nodeValue.trim();if(value&&t(value)!==value)leaks.push(value.slice(0,100));}for(const el of [root,...root.querySelectorAll('[aria-label],[title],[placeholder],img[alt]')])for(const name of ['aria-label','title','placeholder','alt']){const value=el.getAttribute(name);if(value&&t(value)!==value)leaks.push(name+': '+value.slice(0,100));}}record.frames.push({time:performance.now(),visible:!!(box.width&&box.height),untranslated:leaks});publish();if(++count<8)requestAnimationFrame(sample);};requestAnimationFrame(sample);};
  try{new PerformanceObserver(list=>{for(const entry of list.getEntries())if(!entry.hadRecentInput)metrics.shifts.push({value:entry.value,time:entry.startTime,sources:(entry.sources||[]).map(s=>{const n=s.node;return n?.tagName+(n?.id?'#'+n.id:'')+(n?.classList?.length?'.'+[...n.classList].slice(0,2).join('.'):'');})});publish();}).observe({type:'layout-shift',buffered:true});}catch{}
  let frames=0;const sample=()=>{const leaks=[];if(document.body){const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while((n=walker.nextNode())){if(n.parentElement?.closest(skip)||!n.parentElement?.getBoundingClientRect().width)continue;const value=n.nodeValue.trim();if(value&&t(value)!==value)leaks.push(value.slice(0,100));}}metrics.frames.push({time:performance.now(),untranslated:leaks});publish();if(++frames<8)requestAnimationFrame(sample);};requestAnimationFrame(sample);
 }
 const start=()=>{header();annotate(document.body);seo();return api.ready.then(()=>{
  observer?.disconnect();try{header();annotate(document.body);seo();}finally{observer?.observe(document.documentElement,observeOptions);}
  matchMedia('(max-width:800px)').addEventListener('change',header);window.addEventListener('popstate',()=>{header();seo();});window.addEventListener('dms-header-sync',header);window.dispatchEvent(new Event('dms-language-ready'));
 });};
 if(document.readyState==='loading'||!document.body)document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
