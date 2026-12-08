'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),app=fs.readFileSync(path.join(root,'public/app.js'),'utf8');
const start=app.indexOf(' function heroPresentation(item){'),end=app.indexOf(' let heroSlides=',start);
const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const helpers=vm.runInNewContext(app.slice(start,end)+'\n({creativeCampaignPresentation,heroCampaignMarkup});',{escapeHTML});
const present=helpers.creativeCampaignPresentation;
const ids=['components','monitors','slide-muocs8m2','slide-muocsa14','slide-muocsbnn'];
const keys=['sale','new','peripherals','assembled','configurator'];
const urls=['catalog.html','catalog.html?new=1','catalog.html?category=periferice','catalog.html?offers=1','configurator.html'];
const results=ids.map((id,index)=>present({id,title:'Tehnologie clară.\nAlegere simplă.',image:null},index));
assert.equal(new Set(results.map(item=>item.image)).size,5,'Five complete campaign images.');
assert.equal(new Set(results.map(item=>item.scene)).size,5,'Unique scenes for carousel animation.');
for(const [index,item] of results.entries()){
 assert.equal(item.campaign,'creative');assert.equal(item.href,urls[index]);
 for(const filename of [item.image,item.mobileImage]){
  const bytes=fs.readFileSync(path.join(root,'public',filename));
  if(item.editorial){
   assert.match(filename,/dms-editorial-(sale|new|peripherals|assembled|configurator)-v5\.webp$/);
   assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');
  }else if(filename.includes('-desktop-')){
   assert.match(filename,/-desktop-v1\.webp$/);
   assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');
   // Warm artwork uses lossy WebP: dimensions are verified by the asset test.
  }else{
   assert.match(filename,/-mobile-v1\.webp$/);
   assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');
  }
  assert.ok(bytes.length<3000000,'Banner asset stays below 3 MB.');

 }
 const markup=helpers.heroCampaignMarkup(item,index);
 assert.match(markup,/<picture><source media="\(max-width:600px\)"/);
 assert.ok(markup.includes(item.image));
 assert.ok(!markup.includes('campaign-heading'),'No separate text or photo overlays.');
}
const custom={id:'components',title:'Tehnologie clară.\nAlegere simplă.',image:'/media/campaigns/hero-components?v=abcdef0123456789',href:'catalog.html?q=custom'};
const uploaded=present(custom,0);assert.equal(uploaded.image,custom.image);assert.equal(uploaded.href,custom.href);assert.notEqual(uploaded.campaign,'creative');
const authored=present({...custom,image:null,title:'Oferta mea'},0);
assert.equal(authored.title,'Oferta mea');assert.notEqual(authored.campaign,'creative');
for(const overrides of [{label:'Campania mea'},{description:'Subtitlu propriu'},{href:'catalog.html?q=custom'}]){
 const source={id:'components',title:'Tehnologie clară.\nAlegere simplă.',...overrides};
 const result=present(source,0);
 assert.notEqual(result.campaign,'creative');
 for(const key of Object.keys(overrides))assert.equal(result[key],overrides[key]);
}
const html=fs.readFileSync(path.join(root,'public/index.html'),'utf8');
assert.equal((html.match(/<source media="\(max-width:600px\)"/g)||[]).length,5);
assert.ok(!html.includes('campaign-frame-copy'));
assert.ok(html.includes(helpers.heroCampaignMarkup(results[0],0)),'Static first paint matches runtime markup.');
assert.ok(!html.includes('desktop-v3.webp'));
assert.match(html,/id="hero-hit"[^>]*href="catalog.html"[^>]*aria-label=/);
assert.ok(results.every(item=>item.editorial),'All default hero slides share the editorial system.');
assert.ok(app.includes('heroTitleHtml(p)'),'Editable responsive headings are rendered for each scene.');
const css=fs.readFileSync(path.join(root,'public/home-design.css'),'utf8');
assert.match(css,/height:420px!important;min-height:420px/);
assert.match(css,/height:350px!important;min-height:350px/);
assert.ok(css.includes('--dms-banner-gap:16px'));
assert.ok(css.includes('padding-top:var(--dms-banner-gap)!important'));
assert.ok(css.includes('.home-top{row-gap:16px!important;}'));
assert.ok(!css.includes('bottom:50px!important'),'The whole mobile banner remains clickable.');
assert.match(css,/hero-dots button::before\{inset:18px auto auto 10px/,'Centered dots have discrete circular indicators.');
assert.ok(!css.includes('campaign-frame-copy'));
assert.match(css,/height:400px!important;min-height:0!important/,'Compact desktop hero leaves room for the mascot row.');
assert.ok(css.includes('aspect-ratio:17/5!important'),'Desktop frame uses the exact repaired artwork ratio.');
assert.ok(css.includes('object-fit:contain!important;object-position:center!important'),'Do not crop product, logo or headline.');
// Exercise the touch/key contract without synthetic browser events.
const interactions=fs.readFileSync(path.join(root,'public/home-interactions.js'),'utf8');
const keyboardStart=interactions.indexOf(" const hero=$('.hero');"),keyboardEnd=interactions.indexOf(' // A horizontally scrollable offers row',keyboardStart);
const handlers={},moves=[];
const fakeHero={addEventListener:(name,fn)=>{handlers[name]=fn;}};
vm.runInNewContext(interactions.slice(keyboardStart,keyboardEnd),{$:s=>s==='.hero'?fakeHero:{click:()=>moves.push(s)},performance:{now:()=>1000}});
handlers.keydown({key:'ArrowRight',preventDefault(){}});assert.equal(moves.pop(),'#hero-next');
handlers.touchstart({touches:[{clientX:200,clientY:100}]});
handlers.touchend({changedTouches:[{clientX:90,clientY:105}]});assert.equal(moves.pop(),'#hero-next');
let prevented=false;handlers.click({target:{closest:()=>true},preventDefault(){prevented=true;},stopPropagation(){}});assert.ok(prevented,'A swipe must not accidentally follow the native banner link.');
handlers.touchstart({touches:[{clientX:200,clientY:100}]});
handlers.touchend({changedTouches:[{clientX:190,clientY:220}]});assert.equal(moves.length,0,'Vertical scrolling must not change slides.');
console.log('PASS ecommerce campaigns: five distinct scenes, truthful destinations, responsive picture art, protected CMS overrides and optimized assets.');
