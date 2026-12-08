'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const css=fs.readFileSync(path.join(root,'public/dms-final.css'),'utf8');
const html=fs.readFileSync(path.join(root,'public/index.html'),'utf8');
const app=fs.readFileSync(path.join(root,'public/app.js'),'utf8');
assert.ok(!css.includes("url('assets/campaigns/dms-mini-muted-gradient-v1.webp')"),'Rejected shared gradient is not active');
assert.ok(css.includes('height:144px!important;min-height:144px!important;padding:14px 24px'));
assert.ok(!css.includes('height:198px!important'),'Desktop minis must retain their compact height');
assert.ok(css.includes('aspect-ratio:3.232/1!important'),'Compact hero leaves room for the mascot');
assert.ok(css.includes('height:160px!important;min-height:160px'),'Long RU titles keep their own space above the CTA');
assert.ok(css.includes('flex:0 0 auto!important;height:auto!important;min-height:0!important'),'Titles must not shrink to a clipped two-line box');
assert.ok(css.includes('rail-campaign-image{object-fit:contain!important;object-position:right center!important;max-height:none!important;transform:none'));
assert.ok(css.includes('.hero[data-campaign-style=editorial] .campaign-layers img{object-fit:contain!important;object-position:right center!important;'));
assert.ok(css.includes('rail-description{display:none!important'));
assert.ok(app.includes("gradientDefault?(tile.id==='configurator'?'Configurează':'Descoperă'):tile.cta"),'Custom CMS CTA stays untouched');
for(const product of ['pc','peripherals']){
 const filename='assets/campaigns/dms-editorial-mini-'+product+'-v5.webp';
 assert.ok(html.includes(filename));
 const image=fs.readFileSync(path.join(root,'public',filename));
 assert.equal(image.toString('ascii',8,12),'WEBP');
 assert.ok(image.length<250000,'Mini artwork remains lightweight');
}
assert.ok(css.includes('prefers-reduced-motion:reduce'));
assert.ok(css.includes(':is(:hover,:focus-visible,:active) .rail-copy strong{transform:translateX(3px)!important;}'));
assert.ok(css.includes(".rail-copy strong::before{background-color:var(--dms-red)!important;background-image:url('assets/icons/tabler-arrow-right-white.svg')!important;transform:rotate(0deg)!important;}"));
assert.ok(css.includes('cms-no-motion .market-rail>a[data-rail-style=photo] .rail-copy strong{transform:none!important;}'));
console.log('PASS editorial minis: paired graphite/white artwork, responsive 144/124px geometry, editable CTA, protected CMS and motion guards.');
