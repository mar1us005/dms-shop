(()=>{
const $=s=>document.querySelector(s);
let api={getState:()=>({homepage:null}),commit:async()=>{},toast:()=>{},log:()=>{}};
let banners={};
let activeKey='hero:0';
let previewSlide=0;
let viewport='desktop';

const esc=s=>window.AdminNomenclator?.escapeHTML
  ?window.AdminNomenclator.escapeHTML(s)
  :String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const titleHtml=s=>esc(String(s||'')).replace(/\n/g,'<br>');

const DEFAULT_HOME=()=>({
  hero:{slides:[
    {id:'components',label:'COMPONENTE',title:'Tehnologie clară.\nAlegere simplă.',description:'Procesoare, plăci video, memorii și stocare.',button:'Vezi componentele',href:'catalog.html?category=components',scene:'gpu'},
    {id:'monitors',label:'MONITOARE',title:'Monitoare pentru\nlucru și joc.',description:'Ecranul potrivit, fără ocolișuri.',button:'Vezi monitoarele',href:'catalog.html?category=monitor',scene:'monitor'},
    {id:'peripherals',label:'PERIFERICE',title:'Periferice\npentru gaming.',description:'Tastaturi, mouse-uri și headset-uri pentru setup.',button:'Vezi perifericele',href:'catalog.html?category=peripheral',scene:'peripheral'}
  ]},
  rail:[
    {id:'configurator',kicker:'CONFIGURATOR PC',title:'Un PC\npe măsura ta.',description:'Alege componentele și verifică potrivirea lor.',cta:'Deschide configuratorul',href:'configurator.html',icon:'case'},
    {id:'peripherals',kicker:'PERIFERICE',title:'Periferice\npentru gaming.',description:'Tastaturi, mouse-uri și headset-uri pentru setup.',cta:'Vezi perifericele',href:'catalog.html?category=peripheral',icon:'peripheral'}
  ],
  intervalSeconds:8
});

const MAX_HERO_SLIDES=12;

function homepageOf(state){
  const base=DEFAULT_HOME();
  const raw=state?.homepage;
  if(!raw||!raw.hero||!Array.isArray(raw.hero.slides)||!Array.isArray(raw.rail))return structuredClone(base);
  const source=raw.hero.slides.length?raw.hero.slides.slice(0,MAX_HERO_SLIDES):base.hero.slides;
  const used=new Set();
  const slides=source.map((item,i)=>{
    const def=base.hero.slides.find(s=>s.id===item?.id)||base.hero.slides[i]||base.hero.slides[0];
    let id=String(item?.id||def.id||`slide-${i+1}`).toLowerCase().replace(/[^a-z0-9-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40);
    if(!id||!/^[a-z][a-z0-9-]{0,39}$/.test(id))id=`slide-${i+1}`;
    let unique=id,n=2;
    while(used.has(unique)){unique=`${id}-${n}`;n+=1;}
    used.add(unique);
    return{
      id:unique,
      label:item?.label??def.label??`Baner ${i+1}`,
      title:item?.title??def.title??'',
      description:item?.description??def.description??'',
      button:item?.button??def.button??'',
      href:item?.href??def.href??'catalog.html',
      scene:item?.scene||def.scene||unique
    };
  });
  return{
    hero:{slides:slides.length?slides:structuredClone(base.hero.slides).slice(0,1)},
    rail:base.rail.map((def,i)=>{
      const item=raw.rail.find(s=>s&&s.id===def.id)||raw.rail[i]||{};
      return{...def,...item,id:def.id};
    }),
    intervalSeconds:(()=>{const n=Math.round(Number(raw.intervalSeconds));return Number.isFinite(n)?Math.min(20,Math.max(4,n)):8;})(),
    subcategoryShortcuts:Array.isArray(raw.subcategoryShortcuts)?[...raw.subcategoryShortcuts]:null
  };
}

function shortcutEditor(home){
 const state=api.getState(),automatic=!Array.isArray(home.subcategoryShortcuts),selected=automatic?CatalogTemplate.homeShortcuts(state).map(s=>s.id):home.subcategoryShortcuts;
 const parents=(state.categories||[]).filter(c=>c.active!==false).sort((a,b)=>(a.sort||0)-(b.sort||0));
 const eligible=(state.subcategories||[]).filter(s=>s.active!==false&&parents.some(c=>c.id===s.categoryId)).sort((a,b)=>(a.sort||0)-(b.sort||0));
 const rows=Array.from({length:12},(_,i)=>{const id=selected[i];return `<label>Poziția ${i+1}<select data-home-shortcut="${i}"><option value="">Fără scurtătură</option>${id&&!eligible.some(s=>s.id===id)?`<option value="${id}" selected>Subcategoria #${id} (indisponibilă)</option>`:''}${parents.map(c=>`<optgroup label="${esc(c.name)}">${eligible.filter(s=>s.categoryId===c.id).map(s=>`<option value="${s.id}" ${id===s.id?'selected':''}>${esc(s.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>`;}).join('');
 return `<section class="design-edit"><h3>Scurtături spre subcategorii</h3><p>Păstrează cardurile originale de pe homepage și deschide direct produsele subcategoriei. Maximum 12 scurtături; restul rămân în Catalog și „Vezi toate”.</p><details class="design-shortcut-editor"><summary>Configurează selecția și ordinea</summary><label class="design-shortcut-auto"><input type="checkbox" id="home-shortcuts-auto" ${automatic?'checked':''}>Selecție automată recomandată</label><div class="form-grid" id="home-shortcuts-manual" ${automatic?'hidden':''}>${rows}</div><p id="home-shortcuts-status" role="status">${automatic?'Selecția automată urmărește subcategoriile active.':'Pozițiile goale sunt ignorate. Subcategoriile indisponibile nu se afișează pe site.'}</p><button type="button" class="button" data-design-save>Salvează scurtăturile</button></details></section>`;
}

function bannerOf(slot){
  return banners[slot]||{slot,image:`/media/campaigns/${slot}?v=file`,custom:false};
}

function pageOptions(){
  const pages=[
    {value:'index.html',label:'Homepage'},
    {value:'catalog.html',label:'Catalog — toate'},
    {value:'catalog.html?offers=1',label:'Catalog — oferte'},
    {value:'catalog.html?category=components',label:'Catalog — componente'},
    {value:'catalog.html?category=monitor',label:'Catalog — monitoare'},
    {value:'catalog.html?category=peripheral',label:'Catalog — periferice'},
    {value:'configurator.html',label:'Configurator PC'},
    {value:'bundles.html',label:'Pachete'},
    {value:'cart.html',label:'Coș'},
    {value:'compare.html',label:'Compară'}
  ];
  const state=api.getState()||{};
  const seen=new Set(pages.map(p=>p.value));
  for(const sub of (state.subcategories||[]).filter(s=>s.active!==false).sort((a,b)=>a.sort-b.sort||String(a.name).localeCompare(b.name,'ro'))){
    if(!sub.typeKey)continue;
    const value=`catalog.html?category=${encodeURIComponent(sub.typeKey)}`;
    if(seen.has(value))continue;
    seen.add(value);
    const cat=(state.categories||[]).find(c=>c.id===sub.categoryId);
    pages.push({value,label:`Catalog — ${cat?cat.name+' / ':''}${sub.name}`});
  }
  return pages;
}

function isExternalHref(href){
  return /^https:\/\//i.test(String(href||'').trim());
}

function linkField(name,value){
  const href=String(value||'').trim();
  const external=isExternalHref(href);
  const pages=pageOptions();
  const known=pages.some(p=>p.value===href);
  const options=pages.map(p=>`<option value="${esc(p.value)}" ${!external&&p.value===href?'selected':''}>${esc(p.label)}</option>`).join('');
  const customOpt=!external&&href&&!known?`<option value="${esc(href)}" selected>${esc(href)}</option>`:'';
  return`<div class="design-link" data-link-name="${esc(name)}">
    <div class="design-link-head">
      <span class="design-link-label">Link</span>
      <label class="design-link-toggle">
        <input type="checkbox" data-link-external="${esc(name)}" ${external?'checked':''}>
        <span>Link extern</span>
      </label>
    </div>
    <label class="design-field design-link-internal" ${external?'hidden':''}>
      <select name="${esc(name)}" data-link-internal="${esc(name)}">
        ${options}${customOpt}
      </select>
    </label>
    <label class="design-field design-link-external" ${external?'':'hidden'}>
      <input type="url" name="${esc(name)}-external" data-link-external-input="${esc(name)}" value="${external?esc(href):''}" placeholder="https://…" maxlength="500" autocomplete="off">
      <small class="design-hint">Doar adrese https://</small>
    </label>
  </div>`;
}

function field(label,name,value,{multiline=false,hint=''}={}){
  const tip=hint?`<small class="design-hint">${esc(hint)}</small>`:'';
  if(multiline){
    return`<label class="design-field">${esc(label)}${tip}<textarea name="${esc(name)}" rows="3" maxlength="220">${esc(value)}</textarea></label>`;
  }
  return`<label class="design-field">${esc(label)}${tip}<input type="text" name="${esc(name)}" value="${esc(value)}" maxlength="300" autocomplete="off"></label>`;
}

function imageBlock(slot){
  const ban=bannerOf(slot);
  return`<div class="design-image">
    <figure class="design-thumb">
      <img src="${esc(ban.image)}" alt="" data-preview-slot="${esc(slot)}" width="640" height="360">
    </figure>
    <div class="design-image-actions">
      <label class="design-upload-btn">
        <input type="file" accept="image/png,image/jpeg,image/webp" data-upload-slot="${esc(slot)}" hidden>
        Înlocuiește poza
      </label>
      <button type="button" class="design-reset-btn" data-reset-slot="${esc(slot)}" ${ban.custom?'':'disabled'}>Resetează</button>
    </div>
    <p class="design-image-meta">${ban.custom?'Poză încărcată':'Poză implicită din assets'}</p>
    <p class="design-image-size">Pe desktop: până la <strong>1440 × 520 px</strong>. Recomandat: <strong>1600 × 533 px</strong> (3:1), obiectele în dreapta și spațiu întunecat în stânga. Fără text sau butoane în imagine: titlul, descrierea și acțiunea se setează aici și se adaptează pe mobil. PNG, JPEG sau WebP până la 25 MB — conversie automată în JPEG optimizat.</p>
  </div>`;
}

function railIconHtml(iconId){
  const id=window.CategoryIcons?.resolve(iconId)?.id||'generic';
  const mark=window.CategoryIcons?CategoryIcons.svg(id,64):'';
  return`<span class="rail-icon is-ready" data-icon="${esc(id)}" aria-hidden="true">${mark}</span>`;
}

function iconBlock(name,value){
  const current=window.CategoryIcons?.resolve(value)?.id||'generic';
  const pack=window.CategoryIcons?.pack||[];
  const buttons=pack.map(item=>`<button type="button" class="design-pack-btn${item.id===current?' is-active':''}" data-rail-icon="${esc(item.id)}" aria-label="${esc(item.label)}" aria-pressed="${item.id===current?'true':'false'}">${CategoryIcons.svg(item.id,22)}<span>${esc(item.label)}</span></button>`).join('');
  return`<div class="design-rail-icons">
    <div class="design-rail-icons-head">
      <span>Iconiță</span>
      <small class="design-hint">Alege din pachetul prestabilit — fără poză</small>
    </div>
    <input type="hidden" name="${esc(name)}" value="${esc(current)}" data-rail-icon-value>
    <div class="design-icon-pack">${buttons||'<p class="design-hint">Pachetul de iconițe nu este disponibil.</p>'}</div>
  </div>`;
}

function slotsOf(home){
  return[
    ...home.hero.slides.map((slide,index)=>({
      key:`hero:${index}`,
      kind:'hero',
      index,
      label:`Hero ${index+1}`,
      title:slide.label||slide.id,
      slot:`hero-${slide.id}`
    })),
    ...home.rail.map((tile,index)=>({
      key:`rail:${index}`,
      kind:'rail',
      index,
      label:`Rail ${index+1}`,
      title:tile.kicker||tile.id,
      slot:`rail-${tile.id}`
    }))
  ];
}

function slideEditor(slide,index,total){
  const prefix=`hero.${index}`;
  const slot=`hero-${slide.id}`;
  const key=`hero:${index}`;
  return`<div class="design-pane" data-design-pane="${esc(key)}" ${activeKey===key?'':'hidden'}>
    <header class="design-pane-head">
      <p class="design-pane-kicker">Hero · baner ${index+1}</p>
      <h3>${esc(slide.label||slide.id)}</h3>
    </header>
    ${imageBlock(slot)}
    <div class="design-fields">
      ${field('Etichetă',`${prefix}.label`,slide.label||'')}
      ${field('Titlu',`${prefix}.title`,slide.title||'',{multiline:true})}
      ${field('Descriere',`${prefix}.description`,slide.description||'',{multiline:true})}
      ${field('Text buton',`${prefix}.button`,slide.button||'')}
      <input type="hidden" name="${esc(prefix)}.id" value="${esc(slide.id)}">
      ${linkField(`${prefix}.href`,slide.href||'')}
    </div>
    <div class="design-pane-actions">
      <button type="button" class="design-remove-btn" data-remove-hero="${index}" ${total<=1?'disabled':''}>Șterge banerul</button>
    </div>
  </div>`;
}

function railEditor(tile,index){
  const prefix=`rail.${index}`;
  const key=`rail:${index}`;
  return`<div class="design-pane design-pane-rail" data-design-pane="${esc(key)}" ${activeKey===key?'':'hidden'}>
    <header class="design-pane-head">
      <p class="design-pane-kicker">Rail · tile ${index+1}</p>
      <h3>${esc(tile.kicker||tile.id)}</h3>
    </header>
    ${imageBlock(`rail-${tile.id}`)}
    <details><summary>Iconiță alternativă</summary>${iconBlock(`${prefix}.icon`,tile.icon||(tile.id==='configurator'?'case':'peripheral'))}</details>
    <div class="design-fields">
      ${field('Etichetă',`${prefix}.kicker`,tile.kicker||'')}
      ${field('Titlu',`${prefix}.title`,tile.title||'',{multiline:true})}
      ${field('Text CTA',`${prefix}.cta`,tile.cta||'')}
      ${linkField(`${prefix}.href`,tile.href||'')}
    </div>
  </div>`;
}

function stageHtml(home){
  const slide=home.hero.slides[previewSlide]||home.hero.slides[0];
  const layers=home.hero.slides.map((s,i)=>{
    const ban=bannerOf(`hero-${s.id}`);
    return`<img src="${esc(ban.image)}" alt="" data-stage-slot="hero-${esc(s.id)}" data-stage-slide="${i}" class="${i===previewSlide?'is-active':''}" width="1600" height="900">`;
  }).join('');
  const dots=home.hero.slides.map((s,i)=>`<button type="button" data-stage-goto="${i}" aria-label="${esc(s.label||('Slide '+(i+1)))}" aria-pressed="${i===previewSlide?'true':'false'}"></button>`).join('');
  const rails=home.rail.map((tile,i)=>{
    const key=`rail:${i}`;
    const cls=tile.id==='configurator'?'rail-build':'rail-peripherals';
    const icon=tile.icon||(tile.id==='configurator'?'case':'peripheral');
    return`<button type="button" class="${cls} rail-action${activeKey===key?' is-selected':''}" data-design-select="${esc(key)}" data-stage-rail="${esc(tile.id)}">
      <img class="rail-campaign-image" src="${esc(bannerOf(`rail-${tile.id}`).image)}" data-stage-slot="rail-${esc(tile.id)}" alt="" width="900" height="300">
      <span class="rail-copy">
        <span class="market-kicker" data-stage-kicker>${esc(tile.kicker||'')}</span>
        <h2 data-stage-rail-title>${titleHtml(tile.title||'')}</h2>
        <strong data-stage-rail-cta>${esc(tile.cta||'')}</strong>
      </span>
      ${railIconHtml(icon)}
      <span class="rail-go" aria-hidden="true">→</span>
    </button>`;
  }).join('');
  return`<div class="design-stage-frame is-${esc(viewport)}" data-design-viewport="${esc(viewport)}">
    <div class="design-live">
      <div class="home-top">
        <section class="hero${activeKey.startsWith('hero:')?' is-selected':''}" data-design-select="hero:${previewSlide}" aria-label="Baner principal">
          <div class="campaign-layers" aria-hidden="true">${layers}</div>
          <div class="hero-copy">
            <span class="eyebrow" data-stage-label>${esc(slide?.label||'')}</span>
            <h1 data-stage-title>${titleHtml(slide?.title||'')}</h1>
            <p data-stage-desc>${esc(slide?.description||'')}</p>
            <span class="button" data-stage-button>${esc(slide?.button||'')}</span>
          </div>
          <div class="hero-controls">
            <button type="button" data-stage-step="-1" aria-label="Slide-ul anterior"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
            <div class="hero-dots" role="group" aria-label="Alege slide-ul">${dots}</div>
            <button type="button" data-stage-step="1" aria-label="Slide-ul următor"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M9.5 5.5 16 12l-6.5 6.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
            <button type="button" class="hero-pause" aria-label="Oprește derularea" tabindex="-1"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M8 6v12M16 6v12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>
          </div>
        </section>
        <aside class="market-rail" aria-label="Tile-uri laterale">${rails}</aside>
      </div>
    </div>
  </div>`;
}

function paint(){
  const root=$('#design-editor');
  if(!root)return;
  const home=homepageOf(api.getState());
  const slots=slotsOf(home);
  if(!slots.some(s=>s.key===activeKey))activeKey=slots[0]?.key||'hero:0';
  if(activeKey.startsWith('hero:'))previewSlide=Number(activeKey.split(':')[1])||0;
  const active=slots.find(s=>s.key===activeKey)||slots[0];
  root.innerHTML=`
    <section class="design-stage">
      <header class="design-stage-head">
        <div>
          <p class="design-stage-kicker-label">Previzualizare live</p>
          <h3>Identic cu homepage</h3>
        </div>
        <div class="design-stage-tools">
          <div class="design-viewport" role="group" aria-label="Mod previzualizare">
            <button type="button" data-viewport="desktop" class="${viewport==='desktop'?'is-active':''}">Desktop</button>
            <button type="button" data-viewport="mobile" class="${viewport==='mobile'?'is-active':''}">Mobil</button>
          </div>
          <label class="design-interval">Schimbă la
            <input type="number" name="hero.interval" min="4" max="20" step="1" value="${home.intervalSeconds||8}" inputmode="numeric">
            <span>secunde</span>
          </label>
          <a class="design-open-site" href="/" target="_blank" rel="noopener">Deschide site-ul</a>
        </div>
      </header>
      ${stageHtml(home)}
    </section>
    <section class="design-edit">
      <header class="design-edit-head">
        <div>
          <p class="design-pane-kicker">Editezi acum</p>
          <h3 data-edit-title>${esc(active?.title||active?.label||'')}</h3>
        </div>
        <div class="design-edit-tools">
          <nav class="design-slots" aria-label="Alege banerul">
            ${slots.map(s=>`<button type="button" class="design-slot ${activeKey===s.key?'is-active':''}" data-design-select="${esc(s.key)}">
              <span class="design-slot-label">${esc(s.label)}</span>
              <strong>${esc(s.title)}</strong>
            </button>`).join('')}
            <button type="button" class="design-slot design-slot-add" data-add-hero ${home.hero.slides.length>=MAX_HERO_SLIDES?'disabled':''}>+ Adaugă baner</button>
          </nav>
          <button type="button" class="button design-save-inline" data-design-save>Salvează</button>
        </div>
      </header>
      <div class="design-panes">
        ${home.hero.slides.map((slide,i)=>slideEditor(slide,i,home.hero.slides.length)).join('')}
        ${home.rail.map(railEditor).join('')}
      </div>
    </section>${shortcutEditor(home)}`;
}

function syncStageSelection(){
  const root=$('#design-editor');
  if(!root)return;
  root.querySelectorAll('[data-design-pane]').forEach(pane=>{
    pane.hidden=pane.dataset.designPane!==activeKey;
  });
  root.querySelectorAll('.design-slot').forEach(btn=>{
    btn.classList.toggle('is-active',btn.dataset.designSelect===activeKey);
  });
  root.querySelectorAll('.design-live .market-rail > [data-design-select]').forEach(btn=>{
    btn.classList.toggle('is-selected',btn.dataset.designSelect===activeKey);
  });
  const hero=root.querySelector('.design-live .hero');
  if(hero){
    hero.classList.toggle('is-selected',activeKey.startsWith('hero:'));
    hero.dataset.designSelect=`hero:${previewSlide}`;
  }
  const active=slotsOf(readForm()).find(s=>s.key===activeKey);
  const title=root.querySelector('[data-edit-title]');
  if(title&&active)title.textContent=active.title||active.label;
}

function syncPreview(home){
  const root=$('#design-editor');
  if(!root)return;
  const slide=home.hero.slides[previewSlide]||home.hero.slides[0];
  const set=(sel,html,text)=>{
    const el=root.querySelector(sel);
    if(!el)return;
    if(html!=null)el.innerHTML=html;
    else el.textContent=text??'';
  };
  set('[data-stage-label]',null,slide?.label||'');
  set('[data-stage-title]',titleHtml(slide?.title||''));
  set('[data-stage-desc]',null,slide?.description||'');
  set('[data-stage-button]',null,slide?.button||'');

  root.querySelectorAll('[data-stage-slide]').forEach(img=>{
    const on=Number(img.dataset.stageSlide)===previewSlide;
    img.classList.toggle('is-active',on);
  });
  root.querySelectorAll('[data-stage-goto]').forEach(btn=>{
    btn.setAttribute('aria-pressed',String(Number(btn.dataset.stageGoto)===previewSlide));
  });
  const heroSelect=root.querySelector('.design-live .hero');
  if(heroSelect)heroSelect.dataset.designSelect=`hero:${previewSlide}`;

  home.rail.forEach((tile,i)=>{
    const card=root.querySelector(`[data-stage-rail="${CSS.escape(tile.id)}"]`);
    if(!card)return;
    card.querySelector('[data-stage-kicker]')&&(card.querySelector('[data-stage-kicker]').textContent=tile.kicker||'');
    const title=card.querySelector('[data-stage-rail-title]');
    if(title)title.innerHTML=titleHtml(tile.title||'');
    card.querySelector('[data-stage-rail-cta]')&&(card.querySelector('[data-stage-rail-cta]').textContent=tile.cta||'');
    const iconEl=card.querySelector('.rail-icon');
    if(iconEl&&window.CategoryIcons){
      const id=CategoryIcons.resolve(tile.icon||(tile.id==='configurator'?'case':'peripheral')).id;
      if(iconEl.dataset.icon!==id){
        iconEl.innerHTML=CategoryIcons.svg(id,64);
        iconEl.dataset.icon=id;
      }
      iconEl.classList.add('is-ready');
    }
  });

  home.hero.slides.forEach(s=>{
    const ban=bannerOf(`hero-${s.id}`);
    root.querySelectorAll(`[data-stage-slot="hero-${CSS.escape(s.id)}"],[data-preview-slot="hero-${CSS.escape(s.id)}"]`).forEach(img=>{
      if(img.getAttribute('src')!==ban.image)img.src=ban.image;
    });
  });

  const slots=slotsOf(home);
  root.querySelectorAll('.design-slot').forEach(btn=>{
    const meta=slots.find(s=>s.key===btn.dataset.designSelect);
    if(!meta)return;
    const strong=btn.querySelector('strong');
    if(strong)strong.textContent=meta.title;
  });
  home.hero.slides.forEach((slide,index)=>{
    const pane=root.querySelector(`[data-design-pane="hero:${index}"] .design-pane-head h3`);
    if(pane)pane.textContent=slide.label||slide.id;
  });
  home.rail.forEach((tile,index)=>{
    const pane=root.querySelector(`[data-design-pane="rail:${index}"] .design-pane-head h3`);
    if(pane)pane.textContent=tile.kicker||tile.id;
  });

  syncStageSelection();
}

async function loadBanners(){
  try{
    const response=await fetch('/api/admin/campaigns');
    if(response.status===401){location.replace('/login.html');return;}
    if(!response.ok)throw Error('Pozele nu pot fi încărcate.');
    const data=await response.json();
    banners=Object.fromEntries((data.banners||[]).map(b=>[b.slot,b]));
  }catch(error){
    api.toast(error.message||'Pozele nu pot fi încărcate.');
  }
}

async function paintAll(){
  await loadBanners();
  paint();
}

function readForm(){
  const home=homepageOf(api.getState());
  const root=$('#design-editor');
  if(!root)return home;
  const val=name=>{
    const el=root.querySelector(`[name="${CSS.escape(name)}"]`);
    return el?el.value:'';
  };
  const hrefOf=name=>{
    const wrap=root.querySelector(`[data-link-name="${CSS.escape(name)}"]`);
    if(!wrap)return val(name);
    const external=wrap.querySelector(`[data-link-external="${CSS.escape(name)}"]`)?.checked;
    if(external)return (wrap.querySelector(`[data-link-external-input="${CSS.escape(name)}"]`)?.value||'').trim();
    return (wrap.querySelector(`[data-link-internal="${CSS.escape(name)}"]`)?.value||'').trim();
  };
  home.hero.slides=home.hero.slides.map((slide,index)=>{
    const idEl=root.querySelector(`[name="hero.${index}.id"]`);
    return{
      ...slide,
      id:(idEl?.value||slide.id||`slide-${index+1}`).trim(),
      label:val(`hero.${index}.label`)||slide.label||`Baner ${index+1}`,
      title:val(`hero.${index}.title`),
      description:val(`hero.${index}.description`),
      button:val(`hero.${index}.button`),
      href:hrefOf(`hero.${index}.href`)
    };
  });
  home.rail=home.rail.map((tile,index)=>({
    ...tile,
    kicker:val(`rail.${index}.kicker`),
    title:val(`rail.${index}.title`),
    cta:val(`rail.${index}.cta`),
    href:hrefOf(`rail.${index}.href`),
    icon:val(`rail.${index}.icon`)||tile.icon||(tile.id==='configurator'?'case':'peripheral')
  }));
  const seconds=Math.round(Number(val('hero.interval')));
  home.intervalSeconds=Number.isFinite(seconds)?Math.min(20,Math.max(4,seconds)):8;
  const auto=root.querySelector('#home-shortcuts-auto');
  if(auto){
    home.subcategoryShortcuts=auto.checked?null:Array.from(root.querySelectorAll('[data-home-shortcut]')).map(el=>Number(el.value)).filter(Boolean);
  }
  return home;
}

function refreshLive(){
  syncPreview(readForm());
}

function selectSlot(key){
  if(!key||key===activeKey)return;
  activeKey=key;
  if(key.startsWith('hero:'))previewSlide=Number(key.split(':')[1])||0;
  syncPreview(readForm());
}

function askConfirm(opts){
  if(window.AdminNomenclator?.askConfirm)return window.AdminNomenclator.askConfirm(opts);
  return Promise.resolve(window.confirm([opts.title,opts.message].filter(Boolean).join('\n')));
}

function applyHomeLocal(home){
  const state=api.getState();
  if(state)state.homepage=home;
  if(previewSlide>=home.hero.slides.length)previewSlide=Math.max(0,home.hero.slides.length-1);
  if(activeKey.startsWith('hero:')){
    const idx=Number(activeKey.split(':')[1])||0;
    if(idx>=home.hero.slides.length)activeKey=`hero:${previewSlide}`;
  }
  paint();
}

async function addHeroSlide(){
  const home=readForm();
  if(home.hero.slides.length>=MAX_HERO_SLIDES){
    api.toast(`Maximum ${MAX_HERO_SLIDES} banere.`);
    return;
  }
  const ok=await askConfirm({
    kicker:'Design',
    title:'Adaugi un baner nou?',
    message:'Banner desktop până la 1440 × 520 px. Imagine recomandată 1600 × 533 px, fără text, cu obiectele în dreapta. Configurează titlul și linkul separat, apoi salvează.',
    confirmLabel:'Adaugă',
    tone:'restore'
  });
  if(!ok)return;
  const n=home.hero.slides.length+1;
  const id=`slide-${Date.now().toString(36)}`;
  home.hero.slides.push({
    id,
    label:`Baner ${n}`,
    title:'',
    description:'',
    button:'',
    href:'catalog.html',
    scene:id
  });
  previewSlide=home.hero.slides.length-1;
  activeKey=`hero:${previewSlide}`;
  applyHomeLocal(home);
  api.toast('Baner adăugat. Încarcă o imagine fără text, recomandat 1600×533 px, și salvează.');
}

async function removeHeroSlide(index){
  const home=readForm();
  if(home.hero.slides.length<=1){
    api.toast('Păstrează cel puțin un baner.');
    return;
  }
  const slide=home.hero.slides[index];
  const ok=await askConfirm({
    kicker:'Design',
    title:`Ștergi banerul „${slide?.label||slide?.id||''}”?`,
    message:'Banerul dispare din listă. Salvează ca să rămână permanent.',
    confirmLabel:'Șterge',
    tone:'danger'
  });
  if(!ok)return;
  home.hero.slides.splice(index,1);
  previewSlide=Math.min(previewSlide,home.hero.slides.length-1);
  activeKey=`hero:${previewSlide}`;
  applyHomeLocal(home);
}

async function save(){
  const next=structuredClone(api.getState());
  next.homepage=readForm();
  if(next.homepage.subcategoryShortcuts&&new Set(next.homepage.subcategoryShortcuts).size!==next.homepage.subcategoryShortcuts.length)throw Error('O subcategorie poate apărea o singură dată în scurtături.');
  const changes=[
    ...next.homepage.hero.slides.map(s=>`Hero ${s.id}: ${s.label}`),
    ...next.homepage.rail.map(t=>`Rail ${t.id}: ${t.kicker}`)
  ];
  if(api.log)api.log(next,'Design homepage',changes);
  await api.commit(next);
  await paintAll();
  api.toast('Design homepage salvat.');
}

function applyBannerResult(slot,result){
  banners[slot]=result;
  const root=$('#design-editor');
  root?.querySelectorAll(`[data-preview-slot="${CSS.escape(slot)}"],[data-stage-slot="${CSS.escape(slot)}"]`).forEach(img=>{
    img.src=result.image+(result.image.includes('?')?'&':'?')+'r='+Date.now();
  });
  const reset=root?.querySelector(`[data-reset-slot="${CSS.escape(slot)}"]`);
  if(reset)reset.disabled=!result.custom;
  const meta=reset?.closest('.design-image')?.querySelector('.design-image-meta');
  if(meta)meta.textContent=result.custom?'Poză încărcată':'Poză implicită din assets';
}

async function uploadSlot(slot,file){
  if(!file)return;
  file=await window.DMSImage.optimize(file,{maxSide:1920,quality:.85,background:'#171b24'});
  if(file.size>5*1024*1024)throw Error('Poza depășește 5 MB după optimizare.');
  const response=await fetch('/api/admin/campaigns/'+encodeURIComponent(slot),{
    method:'PUT',
    headers:{'Content-Type':file.type||'application/octet-stream'},
    body:file
  });
  const result=await response.json().catch(()=>({}));
  if(response.status===401){location.replace('/login.html');return;}
  if(!response.ok)throw Error(result.error||'Upload eșuat.');
  applyBannerResult(slot,result);
  api.toast('Poza a fost actualizată.');
}

async function resetSlot(slot){
  const response=await fetch('/api/admin/campaigns/'+encodeURIComponent(slot),{method:'DELETE'});
  const result=await response.json().catch(()=>({}));
  if(response.status===401){location.replace('/login.html');return;}
  if(!response.ok)throw Error(result.error||'Reset eșuat.');
  applyBannerResult(slot,result);
  api.toast('Poza a fost resetată.');
}

document.querySelector('.settings-nav')?.addEventListener('click',e=>{
  if(e.target.closest('[data-settings="design"]'))paintAll();
});

$('#design-save')?.addEventListener('click',()=>{
  save().catch(err=>api.toast(err.message||'Salvare eșuată.'));
});

$('#design-editor')?.addEventListener('input',e=>{
  if(e.target.closest('.design-pane, .design-link'))refreshLive();
});

$('#design-editor')?.addEventListener('change',e=>{
  if(e.target.id==='home-shortcuts-auto'){
    const manual=$('#home-shortcuts-manual');if(manual)manual.hidden=e.target.checked;
    $('#home-shortcuts-status').textContent=e.target.checked?'Selecția automată urmărește subcategoriile active.':'Alege subcategoriile în ordinea dorită. Pozițiile goale sunt ignorate.';
    return;
  }
  if(e.target.matches('[data-home-shortcut]')){
    const ids=Array.from($('#design-editor').querySelectorAll('[data-home-shortcut]')).map(el=>el.value).filter(Boolean);
    $('#home-shortcuts-status').textContent=new Set(ids).size===ids.length?ids.length+' / 12 scurtături selectate.':'O subcategorie poate apărea o singură dată. Corectează pozițiile duplicate înainte de salvare.';
    return;
  }
  const toggle=e.target.closest('[data-link-external]');
  if(toggle){
    const wrap=toggle.closest('.design-link');
    if(!wrap)return;
    const on=toggle.checked;
    wrap.querySelector('.design-link-internal')?.toggleAttribute('hidden',on);
    wrap.querySelector('.design-link-external')?.toggleAttribute('hidden',!on);
    refreshLive();
    return;
  }
  if(e.target.matches('[data-link-internal], [data-link-external-input]')){
    refreshLive();
    return;
  }
  const input=e.target.closest('[data-upload-slot]');
  if(!input||!input.files?.length)return;
  const slot=input.dataset.uploadSlot;
  const file=input.files[0];
  input.value='';
  uploadSlot(slot,file).catch(err=>api.toast(err.message||'Upload eșuat.'));
});

$('#design-editor')?.addEventListener('click',e=>{
  if(e.target.closest('.hero-pause')){e.preventDefault();return;}
  const iconBtn=e.target.closest('[data-rail-icon]');
  if(iconBtn){
    e.preventDefault();
    const wrap=iconBtn.closest('.design-rail-icons');
    if(!wrap)return;
    const id=iconBtn.dataset.railIcon||'generic';
    const input=wrap.querySelector('[data-rail-icon-value]');
    if(input)input.value=id;
    wrap.querySelectorAll('[data-rail-icon]').forEach(btn=>{
      const on=btn.dataset.railIcon===id;
      btn.classList.toggle('is-active',on);
      btn.setAttribute('aria-pressed',String(on));
    });
    refreshLive();
    return;
  }
  if(e.target.closest('[data-add-hero]')){
    e.preventDefault();
    addHeroSlide().catch(err=>api.toast(err.message||'Nu pot adăuga banerul.'));
    return;
  }
  const remove=e.target.closest('[data-remove-hero]');
  if(remove){
    e.preventDefault();
    if(remove.disabled)return;
    removeHeroSlide(Number(remove.dataset.removeHero)||0).catch(err=>api.toast(err.message||'Nu pot șterge banerul.'));
    return;
  }
  if(e.target.closest('[data-design-save]')){
    e.preventDefault();
    save().catch(err=>api.toast(err.message||'Salvare eșuată.'));
    return;
  }
  const vp=e.target.closest('[data-viewport]');
  if(vp){
    viewport=vp.dataset.viewport==='mobile'?'mobile':'desktop';
    const frame=$('#design-editor')?.querySelector('.design-stage-frame');
    if(frame){
      frame.classList.toggle('is-desktop',viewport==='desktop');
      frame.classList.toggle('is-mobile',viewport==='mobile');
      frame.dataset.designViewport=viewport;
    }
    $('#design-editor')?.querySelectorAll('.design-viewport button').forEach(btn=>{
      btn.classList.toggle('is-active',btn.dataset.viewport===viewport);
    });
    return;
  }

  const step=e.target.closest('[data-stage-step]');
  if(step){
    const home=readForm();
    const len=home.hero.slides.length||1;
    previewSlide=(previewSlide+Number(step.dataset.stageStep)+len)%len;
    activeKey=`hero:${previewSlide}`;
    syncPreview(home);
    return;
  }

  const goto=e.target.closest('[data-stage-goto]');
  if(goto){
    previewSlide=Number(goto.dataset.stageGoto)||0;
    activeKey=`hero:${previewSlide}`;
    syncPreview(readForm());
    return;
  }

  const select=e.target.closest('[data-design-select]');
  if(select){
    selectSlot(select.dataset.designSelect);
    return;
  }

  const btn=e.target.closest('[data-reset-slot]');
  if(!btn||btn.disabled)return;
  resetSlot(btn.dataset.resetSlot).catch(err=>api.toast(err.message||'Reset eșuat.'));
});

window.AdminDesign={
  paint:paintAll,
  bind(handlers){api={...api,...handlers};}
};
})();
