'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'public/app.js'),'utf8');
const start=source.indexOf(' function heroPresentation(item){');
const end=source.indexOf(' let heroSlides=',start);
assert.ok(start>=0&&end>start,'Homepage presentation helper must remain independently testable.');
const present=vm.runInNewContext(source.slice(start,end)+'\nheroPresentation;');
const custom='/media/campaigns/hero-custom?v=0123456789abcdef';
assert.equal(present({id:'custom',label:'Oferta mea',title:'Monitoare',image:custom}).image,custom,'Never replace uploaded artwork.');
assert.equal(present({id:'custom',label:'Oferta mea',image:custom}).label,'Oferta mea','Never replace authored labels.');
for(const [title,label,file] of [
 ['Periferice pentru gaming.','Periferice','peripherals'],
 ['Monitoare pentru lucru și joc.','Monitoare','monitors'],
 ['Tehnologie clară. Alegere simplă.','Componente','components']
]){
 const result=present({id:'slide-test',title,label:'Baner 4',image:'/media/campaigns/hero-slide-test?v=1790343947956-15523'});
 assert.equal(result.label,label);
 assert.match(result.image,new RegExp(`banner-${file}\\.png`));
 const bytes=fs.readFileSync(path.join(root,'public/assets/campaigns',`banner-${file}.png`));
 assert.equal(bytes.toString('hex',0,8),'89504e470d0a1a0a');
 assert.ok(bytes.readUInt32BE(16)>=1000,'Campaign retains a desktop-sized image.');
}
const interactions=fs.readFileSync(path.join(root,'public/home-interactions.js'),'utf8');
assert.match(interactions,/motion\.matches\|\|mobile\.matches/,'Mobile autoplay is disabled.');
assert.match(interactions,/Math\.max\(8000/,'Desktop carousel allows time to read.');
const motion=fs.readFileSync(path.join(root,'public/market.js'),'utf8');
assert.match(motion,/greeted\.has\(el\)/);
assert.match(motion,/animation\.playState==='finished'\|\|animation\.playState==='idle'/,'Finished greetings do not restart on re-entry.');
assert.doesNotMatch(motion,/iterations:Infinity/,'Mascots must not loop.');
for(const name of ['dms-wave-reference-v2','dms-terrier-showroom-web-v2','dms-golden-chat-web-v2']){
 const bytes=fs.readFileSync(path.join(root,'public/assets/mascot',name+'.webp'));
 assert.equal(bytes.toString('ascii',12,16),'VP8X','Mascot WebP keeps transparency.');
 assert.equal(bytes.readUIntLE(24,3)+1,512);
 assert.equal(bytes.readUIntLE(27,3)+1,512);
 assert.ok(bytes.length<80000,'Mascots should stay optimized.');
}
assert.match(source,/Math\.max\(1,Math\.min\(4,list\.length\)\)/,'Rail column count follows actual available products.');
const polishCss=fs.readFileSync(path.join(root,'public/home-design.css'),'utf8');
assert.match(polishCss,/--dms-radius-control:10px;--dms-radius-panel:16px;--dms-radius-container:24px/);
assert.match(polishCss,/var\(--rail-visible-count,4\)/,'Three available PCs fill three columns.');
assert.match(polishCss,/:not\(\.popular-all-card\) :is\(svg,img\)/,'Compact icon sizing must exclude the mascot card.');
const menu=fs.readFileSync(path.join(root,'public/catalog-menu.js'),'utf8');
assert.doesNotMatch(menu,/class="catalog-pc-photo"/,'Catalog menu is reserved for subcategory navigation, without the removed configurator promotion.');
assert.ok(fs.existsSync(path.join(root,'public/assets/real-products/case.webp')));
console.log('PASS homepage polish: safe campaign defaults, authored content preserved, finite mascot greetings, manual mobile carousel, optimized mascots, adaptive rails and shared geometry.');
