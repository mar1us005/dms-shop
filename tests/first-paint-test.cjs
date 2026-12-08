const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const themeCss = require('../src/storefront-theme.cjs');
const root = path.resolve(__dirname, '../public');
let pages = 0;
for (const file of fs.readdirSync(root).filter(n=>n.endsWith('.html') && n!=='admin.html')) {
  const html = fs.readFileSync(path.join(root,file),'utf8');
  const head = html.slice(0,html.indexOf('</head>'));
  assert.match(head,/href="\/storefront-theme.css"/,file);
  assert.match(head,/href="platform.css"/,file);
  assert.match(head,/src="storefront-init.js"/,file);
  assert.match(head,/as="font"/,file);
  if(html.includes('src="shared-header.js"')) {
    assert.match(head,/href="shared-chrome-final.css"/,file);
    assert.match(html,/<body class="[^"]*shared-chrome/,file);
    assert.equal((html.match(/<header class="header">/g)||[]).length,1,file);
    assert.match(html,/data-favorites-count hidden/,file);
    assert.match(html,/data-compare-count hidden/,file);
    assert.match(html,/id="cart-count" hidden/,file);
    const header=html.match(/<header class="header">[\s\S]*?<\/header>/)[0];
    assert.equal((header.match(/data-language-switch/g)||[]).length,1,file+' needs a first-paint language toggle');
    assert.ok(header.indexOf('data-language-switch')>header.indexOf('class="header-account"'),file+' language toggle follows account');
    assert.match(header,/data-language="ro"/);assert.match(header,/data-language="ru"/);
  }
  pages++;
}
for(const file of ['shared-header.js','site-footer.js','admin-customers.js']) {
  assert.doesNotMatch(fs.readFileSync(path.join(root,file),'utf8'),/createElement\(["']link["']\)/,file+' must not inject late CSS');
}
assert.doesNotMatch(fs.readFileSync(path.join(root,'shop.js'),'utf8'),/getElementById\('shop-header'\).innerHTML=/);
const language=fs.readFileSync(path.join(root,'i18n.js'),'utf8');
assert.match(language,/const start=\(\)=>\{header\(\);annotate\(document.body\);seo\(\);return api.ready.then/,'initial header must not wait for the translations request');
const home=fs.readFileSync(path.join(root,'index.html'),'utf8');
assert.match(home,/class="office-mascot-card"/);assert.match(home,/class="office-details-panel"/);assert.match(home,/id="how-order"/);
assert.ok(home.indexOf('class="benefits"')>home.indexOf('id="rail-sale"'));
const css=themeCss({theme:{action:'#123456',secondary:'#654321',surface:'#eeeeee',motion:false},sections:{sale:'#rail-sale'},visible:{sale:false}},{font:'Georgia',configurator:false,bundles:true,mascots:true});
assert.match(css,/--home-action:#123456/);assert.match(css,/font-family:Georgia, serif/);assert.match(css,/animation:none!important/);assert.match(css,/body.dms-home #rail-sale\{display:none!important\}/);
assert.doesNotMatch(themeCss({theme:{action:'red;evil:1'}},{font:'bad;evil:1'}),/evil/);
console.log(`PASS first paint: ${pages} public pages; static headers, styles, hidden empty badges, preload and validated admin theme.`);
