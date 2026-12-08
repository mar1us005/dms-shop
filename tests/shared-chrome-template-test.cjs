'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {templates,sync}=require('../scripts/sync-storefront-chrome.cjs');
const {header,footer}=templates();
assert.match(fs.readFileSync(path.resolve(__dirname,'../public/site-footer.js'),'utf8'),/document\.readyState==='loading'[\s\S]*?DOMContentLoaded/);
assert.doesNotMatch(fs.readFileSync(path.resolve(__dirname,'../public/market.js'),'utf8'),/help\.className='footer-mascot-help'/);
assert.match(fs.readFileSync(path.resolve(__dirname,'../public/shared-chrome-final.css'),'utf8'),/body\.search-panel-open > #shop-header\{z-index:1100!important/);
assert.match(fs.readFileSync(path.resolve(__dirname,'../public/search-panel.js'),'utf8'),/backdrop\.style\.top=bottom\+'px'/);
assert.equal(sync({check:true}),23);
for(const file of fs.readdirSync(path.resolve(__dirname,'../public')).filter(n=>n.endsWith('.html'))){
 const html=fs.readFileSync(path.resolve(__dirname,'../public',file),'utf8');
 if(!html.includes('src="shared-header.js"'))continue;
 assert.ok(html.includes(header),file+': shared header');
 assert.ok(html.includes(footer),file+': shared footer');
 assert.equal((html.match(/<header class="header">/g)||[]).length,1,file);
 assert.equal((html.match(/<footer\b/g)||[]).length,1,file);
}
assert.ok(header.indexOf('class="header-compare"')<header.indexOf('class="header-favorites"'));
assert.ok(header.indexOf('class="cart-toggle"')<header.indexOf('class="header-account"'));
console.log('PASS canonical header/footer: 22 synchronized pages, one instance, static first paint and action order.');
