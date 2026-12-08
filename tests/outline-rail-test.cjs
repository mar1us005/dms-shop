'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(path.join(root,'public/index.html'),'utf8'),app=fs.readFileSync(path.join(root,'public/app.js'),'utf8');
assert.equal((html.match(/data-rail-style="photo"/g)||[]).length,2);
assert.ok(app.includes("gradientDefault?'photo'"));
for(const key of ['pc','peripherals'])assert.ok(html.includes(`assets/campaigns/dms-editorial-mini-${key}-v5.webp`));
assert.ok(app.includes("responsive.removeAttribute('srcset')"));
assert.ok(html.includes('catalog.html?category=periferice'));
console.log('PASS outline rail: static/runtime, responsive artwork, custom uploads, destinations.');
