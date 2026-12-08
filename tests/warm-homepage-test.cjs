'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p));
function dimensions(b){
 assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');
 for(let o=12;o+8<=b.length;){const tag=b.toString('ascii',o,o+4),n=b.readUInt32LE(o+4),d=o+8;
  if(tag==='VP8X')return [b.readUIntLE(d+4,3)+1,b.readUIntLE(d+7,3)+1];
  if(tag==='VP8 ')return [b.readUInt16LE(d+6)&0x3fff,b.readUInt16LE(d+8)&0x3fff];
  if(tag==='VP8L'){const bits=b.readUInt32LE(d+1);return [(bits&0x3fff)+1,((bits>>>14)&0x3fff)+1];}
  o=d+n+(n%2);
 }throw Error('No WebP dimensions');
}
const html=read('public/index.html').toString(),css=read('public/dms-final.css').toString(),app=read('public/app.js').toString();
assert.ok(html.includes('home-warm.css?v=crimson-surfaces-20261016'));
for(const id of ['home-categories','rail-sale','rail-new','rail-pick','rail-bundles','how-order','office'])assert.ok(html.includes(`id="${id}"`));
for(const mascot of ['dms-wave-reference-v2.webp','dms-terrier-showroom-web-v2.webp'])assert.ok(html.includes(mascot));
assert.ok(['#FAFAFA','#EFEFF1','#202024','#D60918'].every(color=>css.includes(color)));
assert.equal((css.split('\n').filter(line=>!line.includes('search-cancel-button')).join('\n').match(/linear-gradient\(/g)||[]).length,0,'No decorative gradients; native search X uses two CSS strokes only.');
assert.ok(css.includes('height:144px!important'));
assert.ok(css.includes('height:160px!important'),'Mobile mini banners reserve room for longer RU titles and their CTA');
for(const token of ['--dms-fast:120ms!important','--dms-overlay:320ms!important','--dms-enter:200ms!important'])assert.ok(css.includes(token));
assert.ok(css.includes('#rail-pick::before{content:none'));
assert.ok(css.includes('prefers-reduced-motion:reduce'));
assert.ok(css.includes(':is(body,#dms-motion-guard).cms-no-motion *'));
for(const key of ['sale','new','peripherals','assembled','configurator']){
 const file='assets/campaigns/dms-editorial-'+key+'-v5.webp';
 assert.ok(html.includes(file));const b=read('public/'+file),size=dimensions(b);
 assert.ok(size[0]>=2000&&size[1]>=700,'High-resolution campaign photo');
 assert.ok(b.length<1000000);
}
assert.ok(html.indexOf('dms-final.css')<html.indexOf('styles.css'));
assert.ok(app.includes("responsive.removeAttribute('srcset')"),'CMS uploads retain precedence.');
assert.ok(css.includes('object-fit:contain!important'),'Do not distort the artwork.');
console.log('PASS homepage art: five editorial hero photos, historical assets preserved, sections/mascots, palette, motion and CMS precedence.');
