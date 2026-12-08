'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(require('node:path').join(__dirname,'..',p),'utf8');
const css=read('public/home-ux.css'),html=read('public/index.html'),widget=read('public/contact-widget.js');
const finalCss=read('public/dms-final.css');
assert.ok(finalCss.includes('.home-rails-list{gap:24px!important;}'));
assert.ok(finalCss.includes('#office .office-mascot-copy strong>span{display:block;color:#FAFAFAcc;}'));
assert.ok(finalCss.includes('#office .office-mascot-card:is(:hover,:focus-visible) .office-pickup'));
assert.ok(html.includes('class="office-mascot-card"')&&html.includes('class="office-details-panel"'));
assert.ok(widget.includes('button.hidden=false;'),'Contact channel controls remain visible even when not configured');
assert.ok(finalCss.includes('#search:is(:focus,:focus-visible){outline:none!important;box-shadow:none!important;}'));
assert.ok(finalCss.includes('#search::-webkit-search-cancel-button{-webkit-appearance:none!important;'));
assert.ok(finalCss.includes('.search-product-pricing>strong{color:var(--dms-ink)!important;'));
assert.ok(read('public/search-panel.js').includes('search-product-saving'));
const drawer=read('public/bundle-cart.js');
assert.ok(drawer.includes("openPreview(headerButton,headerButton.hasAttribute('data-open-favorites'))"));
assert.ok(drawer.includes("preview.showModal()"));
assert.ok(drawer.includes("previewOpener?.focus()"));
assert.ok(drawer.includes("window.PCCart.read()"));
assert.ok(drawer.includes("Deschide favoritele")&&drawer.includes("Vezi coșul complet"));
{const tools=read('public/customer-tools.js');
 assert.ok(tools.includes('function toastCard(o)')&&tools.includes("return{register,toast,compareBarHtml,refreshCompare,"),'R2: one shared toast + compare bar used by every page');
 assert.ok(tools.includes("'<span class=\"dms-toast-pic\"><img src=\"'+esc(p.image)")&&tools.includes("esc(trT(o.title))"),'R2: toast shows the escaped product picture and title');
 assert.ok(read('public/shop.js').includes("notify(e.message,{kind:'error'})")&&read('public/app.js').includes("toast('Adăugat în coș',{kind:'cart',product:p"),'R2: shop and homepage route messages through the shared card');
 assert.ok(finalCss.includes('#customer-tools-status.dms-toast{position:fixed!important;inset:auto 0 calc(24px + env(safe-area-inset-bottom,0px)) 0!important;')&&finalCss.includes('.dms-cbar .dms-cbar-go::before'),'R2: centred toast without translate (entry motion stays free) and card-style compare pill');}
{const bc=read('public/bundle-cart.js');
 assert.ok(bc.includes('async function addBase(id){const offer=await quote(id,{})')&&bc.includes(',addBase};'),'Assembled PCs can be added in their standard configuration, quoted by the server');
 assert.ok(read('public/app.js').includes('window.PCCart.addBase(p.id)')&&read('public/shop.js').includes('window.PCCart.addBase(p.id)'),'Card cart buttons add assembled PCs instead of only redirecting');
 assert.ok(bc.includes("title:'Pachet adăugat în coș'")&&bc.includes("kind:'error',title:e.message"),'Bundle add shows a visible confirmation and visible errors');}
{const cmp=read('public/compare.js');
 assert.ok(cmp.includes('class="compare-summary"')&&cmp.includes('class="compare-products"')&&cmp.includes('class="compare-section" open'),'Q3: differences summary, compact products, collapsible sections');
 assert.ok(cmp.includes("const differs=values=>new Set(values.filter(v=>v!==NA)).size>1;"),'Q3: a row differs only when filled values differ, matching the summary');
 assert.ok(cmp.includes('<table class="comparison"')&&cmp.includes("'different':''"),'Comparison tables keep the classes used by the browser tests');
 assert.ok(finalCss.includes('#compare-content .compare-pill::before')&&finalCss.includes('#compare-content .compare-buy.is-added'),'Q3: card animations (B1 fill, cart pop)');}
assert.ok(drawer.includes('<div class="drawer-list">')&&drawer.includes('class="drawer-summary"'),'H2: product rows plus a pinned receipt summary');
assert.ok(!drawer.includes('Lista este păstrată în acest browser.'),'No storage disclaimer in the favorites drawer');
assert.ok(drawer.includes("preview.dataset.drawerState=rows.length?'items':'empty'"),'Empty drawers hide the footer actions');
assert.ok(drawer.includes('<p class="is-discount"><span>Reduceri</span>')&&drawer.includes('<b class="is-free">Gratuit</b>'),'H2: receipt lines show discounts and free pickup; the total stays the server quote');
assert.ok(finalCss.includes('#dms-header-drawer .drawer-checkout::before')&&finalCss.includes('clip-path:circle(150% at calc(100% - 25px) 50%)!important;'),'H2: the dark pill uses the same red-fill hover (B1) as the product cards');
assert.ok(finalCss.includes('#dms-header-drawer .drawer-product+.drawer-product{border-top:1px dashed var(--dms-line-strong)!important;}'),'H2: receipt-style dashed separators');
assert.ok(finalCss.includes('#dms-auth-dialog .account-auth-tabs button[aria-pressed=true]{background:#D609180a!important;'),'E3: account tabs are tinted pills');
assert.ok(finalCss.includes('#dms-header-drawer#dms-header-drawer[open]{animation:none!important;translate:none!important;}'));
assert.ok(!finalCss.includes('svg>path{stroke:var(--dms-red)!important;}'),'Category icons retain their original monochrome strokes');
assert.ok(finalCss.includes('[data-campaign-style=editorial]>.hero-copy'));
assert.ok(finalCss.includes('top:58%!important;bottom:0!important;height:42%!important'),'Mobile copy and photograph have separate regions');
assert.ok(finalCss.includes('#hero-link::after'),'Editorial action must not inherit a second arrow');
assert.ok(finalCss.includes("url('assets/campaigns/dms-mascot-red-v1.webp')"));
assert.ok(finalCss.includes('translateY(-8px) rotate(3deg) scale(1.025)'));
assert.ok(finalCss.includes('#popular-cats-track .popular-tile{background:#F7F7F8!important;color:var(--dms-ink)!important;'));
assert.ok(finalCss.includes('.popular-tile :is(span,.popular-icon svg){color:var(--dms-ink)!important;}'));
assert.ok(finalCss.includes('border:1px solid var(--dms-line)!important;transform:none!important;translate:none!important;scale:none!important;'));
assert.ok(!finalCss.includes('solid #A91F32'));
assert.ok(finalCss.includes('#popular-cats-track .popular-tile:focus-visible{outline-offset:-4px!important;}'));
assert.ok(finalCss.includes('.popular-tile:is(:hover,:focus-visible,:active){background-color:#EFEFF1!important;border-color:var(--dms-line)!important;transform:none!important;translate:none!important;scale:none!important;}'));
assert.ok(finalCss.includes('.popular-tile :is(.popular-icon,svg){transform:none!important;translate:none!important;scale:none!important;}'));
assert.ok(!finalCss.includes(':is(.rail-card,.home-bundle,.popular-tile,.market-rail>a,#open-all-categories):hover{transform:translateY'));
assert.ok(finalCss.includes('#open-all-categories:is(:hover,:focus-visible,:active) .category-mascot-cta{background:none!important;'));
assert.ok(finalCss.includes('.rail-buy:not(:disabled){background:var(--dms-paper)!important;border:1px solid var(--dms-red)!important;'));
assert.ok(read('public/app.js').includes('data-bundle-favorite="${escapeHTML(b.id)}"'));
assert.ok(!read('public/app.js').includes('aria-label="Compară pachetul"'));
assert.ok(finalCss.includes('.popular-tile:is(:hover,:focus-visible,:active) :is(.popular-icon,.popular-icon svg){color:var(--dms-red)!important;}'));
assert.ok(html.includes('home-ux.css?v=ux-refine-20261016'));
assert.ok(read('src/server.cjs').includes('"home-ux.css"'));
assert.ok(css.includes('aspect-ratio:3/1'));
assert.ok(css.includes('grid-template-rows:104px 88px 44px'));
assert.ok(css.includes('opacity:1!important;pointer-events:auto'));
assert.ok(css.includes('prefers-reduced-motion:reduce'));
assert.ok(css.includes('height:174px!important;max-height:174px!important;transform:none'));
assert.ok(css.includes('.rail-card .rail-visual{overflow:hidden'));
assert.ok(css.includes('.cms-no-motion *'));
assert.ok(css.includes('.qv-body{display:block!important;flex:1 1 auto'));
assert.ok(css.includes('.qv-footer{flex:0 0 auto'));
const availability=widget.slice(widget.indexOf('function hasContactChannel'),widget.indexOf('let cancelAppLaunch'));
const scope={};vm.runInNewContext(availability+';this.ready=hasContactChannel;',scope);
for(const settings of [undefined,{}, {phone:''},{phone:'123'},{phone:'+37300000000'}])assert.equal(scope.ready(settings),false);
assert.equal(scope.ready({phone:'+373 60 123 456'}),true);
assert.ok(widget.includes('button.disabled=false'));
assert.ok(!widget.includes('if(!contactReady)return'));
assert.ok(!widget.includes('data-unconfigured'));
assert.ok(!widget.includes('nu are încă o adresă configurată.'));
assert.ok(!widget.includes('Poți solicita un apel sau ne poți scrie direct în chat.'));
vm.runInNewContext(availability+';this.appHref=contactAppHref;',scope);
assert.equal(scope.appHref('telegram',{}),'tg://');
assert.equal(scope.appHref('whatsapp',{}),'whatsapp://');
assert.equal(scope.appHref('viber',{}),'viber://chats');
const channels={phone:'+37360123456',telegram:true,whatsapp:true,viber:true,links:{telegram:'https://t.me/+37360123456',whatsapp:'https://wa.me/37360123456',viber:'viber://chat?number=%2B37360123456'}};
assert.equal(scope.appHref('telegram',channels),'tg://resolve?phone=37360123456');
assert.equal(scope.appHref('whatsapp',channels),'whatsapp://send?phone=37360123456');
assert.equal(scope.appHref('viber',channels),channels.links.viber);
assert.equal(scope.appHref('telegram',{...channels,links:{telegram:'javascript:alert(1)'}}),'tg://');
vm.runInNewContext(availability+';this.webHref=contactWebHref;',scope);
assert.equal(scope.webHref('telegram',{}),'https://web.telegram.org/');
assert.equal(scope.webHref('whatsapp',{}),'https://web.whatsapp.com/');
assert.equal(scope.webHref('whatsapp',channels),'https://web.whatsapp.com/send?phone=37360123456');
assert.equal(scope.webHref('viber',{}),'https://www.viber.com/en/download/');
assert.ok(widget.includes('class="dms-contact-mascot-card"'));
assert.ok(widget.indexOf('class="dms-contact-mascot-card"')<widget.indexOf('class="dms-contact-greeting"'),'Compact greeting follows the mascot in DOM order');
assert.ok(finalCss.includes('grid-template-columns:repeat(3,minmax(0,1fr));grid-column:1/-1;gap:8px!important;'),'Contact apps remain in one three-column row');
assert.ok(finalCss.includes('.dms-contact-view[data-view=home][hidden]'),'Compact menu must remain hidden inside the call/chat forms');
assert.ok(widget.includes('duration:520'));
assert.ok(widget.includes("translateY(-18px) rotate(3deg) scale(1.025)"),'Chat mascot rises beyond its red card on opening');
assert.ok(finalCss.includes('padding-top:32px!important;overflow:visible!important;'),'Welcome reserves room for the unclipped mascot');
assert.ok(finalCss.includes('.dms-contact-mascot-card:is(:hover,:focus-within) .dms-contact-mascot'));
assert.ok(finalCss.includes('.dms-contact-row:not(:disabled):is(:hover,:focus-visible) svg{transform:rotate(-6deg) scale(1.08);'));
assert.ok(finalCss.includes('.dms-contact-row:focus-visible{outline:2px solid var(--dms-red);outline-offset:2px;}'));
assert.ok(finalCss.includes('.dms-contact-callbody input,.dms-contact-name input,.dms-contact-compose textarea):focus'));
assert.ok(finalCss.includes('.dms-contact-compose button:not(:disabled):is(:hover,:focus-visible) svg'));
assert.ok(widget.includes("const height=view==='call'?400:460;"),'Compact forms do not inherit the oversized contact menu height');
assert.ok(widget.includes('const width=360;'));
assert.ok(widget.includes('<span class="dms-contact-launch-label">Ajutor</span>'),'C2: the launcher is the “Ajutor” pill');
assert.ok(widget.indexOf('data-go="chat"')<widget.indexOf('data-go="call"')&&widget.indexOf('data-go="call"')<widget.indexOf('class="dms-contact-apps"'),'C2: chat, then call, then messenger pills');
assert.ok(widget.includes("sendLabel.textContent='Sună-mă înapoi'"),'C2: the call button keeps its icon when the label resets');
assert.ok(finalCss.includes(':has([data-view=home][hidden]) .dms-contact-welcome{display:none!important;}'),'C2: the red mascot header stays only on the menu');
assert.ok(finalCss.includes('.dms-contact-mascot{position:absolute!important;left:0!important;right:auto!important;top:auto!important;bottom:-18px!important;width:164px!important;height:164px!important;'),'C2: chat mascot matches the 164px homepage mascots');
assert.ok(finalCss.includes('grid-template-columns:200px minmax(0,1fr);'),'Desktop mascot matches the homepage size with room for the greeting');
const components=read('public/storefront-components.js');
const compact=components.slice(components.indexOf('function compactSummary'),components.indexOf('function railCard'));
vm.runInNewContext(compact+';this.compact=compactSummary;',scope);
assert.equal(scope.compact('Tip memorie: DDR4 · Capacitate RAM: 16 GB · Viteză memorie: 3200 MT/s'),'DDR4 · 16 GB · 3200 MT/s');
assert.equal(scope.compact('Dimensiuni ventilator: 120 x 120 x 25 mm · Viteză ventilator: 1300 rpm · Nivel zgomot: 25 dBa'),'Ventilator: 120 x 120 x 25 mm · 1300 rpm · 25 dBa');
assert.equal(scope.compact('<script> · AM5'),'<script> · AM5'); // Escaping remains the renderer's responsibility.
assert.ok(finalCss.includes('#search-form>button{width:44px!important;height:44px!important;min-width:44px!important;}'),'The header search button keeps a 44px target');
assert.ok(!finalCss.includes('data-antet')&&!read('public/storefront-init.js').includes('antet'),'The chosen header is the default, without a preview switch');
assert.ok(/<div class="dms-subnav"><nav class="dms-subnav-links" aria-label="Acces rapid">[\s\S]*?<\/p><\/div>/.test(read('public/shared-header.js')),'The header carries the dark quick-access bar with showroom pickup and hours');
{const bar=read('public/shared-header.js').match(/<nav class="dms-subnav-links"[\s\S]*?<\/nav>/)[0];assert.deepEqual([...bar.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),['catalog.html?offers=1','catalog.html?new=1','catalog.html?recommended=1','bundles.html','configurator.html'],'The bar links to offers, new products, assembled PCs, bundles and the configurator');assert.ok(/class="is-sale"[^>]*><span class="dms-subnav-tag" aria-hidden="true">%<\/span>/.test(bar)&&(bar.match(/class="is-accent"/g)||[]).length===2,'Offers carry a solid red tag; bundles and the configurator carry an outlined accent');}
assert.ok(finalCss.includes('body .dms-subnav{display:none!important;}')&&finalCss.includes('body .header .header-account{width:44px!important;min-width:44px!important;}'),'Below 1024px the bar is hidden; on phones the account and language buttons are 44px');
assert.ok(read('public/catalog-menu.js').includes("document.querySelector('.dms-subnav')"),'The catalog popup opens below the dark bar');
assert.ok(/\/\*MENIU-START\*\/[\s\S]*#catalog-dialog \.catalog-nav\{[^}]*background:var\(--dms-ink\)[\s\S]*\.search-categories\{[^}]*background:var\(--dms-ink\)[\s\S]*prefers-reduced-motion:reduce[\s\S]*\/\*MENIU-END\*\//.test(finalCss)&&!finalCss.includes('data-meniu')&&!read('public/storefront-init.js').includes('meniu'),'Catalog menu and search share the dark rail, respect reduced motion and have no preview switch');
assert.ok(/\/\*BANNER-START\*\/[\s\S]*\.home-top\{grid-template-columns:minmax\(0,5fr\) minmax\(0,2fr\)[\s\S]*\.hero-dots\{[^}]*border-radius:999px[\s\S]*\.hero-controls::after\{[\s\S]*prefers-reduced-motion:reduce[\s\S]*\/\*BANNER-END\*\//.test(finalCss)&&!finalCss.includes('data-banner')&&!read('public/storefront-init.js').includes('banner'),'Homepage banners use the mosaic with a minimal slider, respect reduced motion and have no preview switch');
{const rule=sel=>(finalCss.split('body.dms-home '+sel+'{')[1]||'').split('}')[0];for(const sel of ['.hero .eyebrow','.market-rail .market-kicker'])assert.ok(rule(sel).includes('border-radius:999px')&&rule(sel).includes('background:var(--dms-red)'),'Banner labels are red pills: '+sel);}
assert.ok(read('public/shared-header.js').includes('src="assets/brand/dms-logo-black-v1.svg"'),'The header uses the black vector logo');
assert.ok(read('public/site-footer.js').includes('src="assets/brand/dms-logo-white-v1.svg"'),'The footer uses the white vector logo');
assert.ok(finalCss.includes('body .header{min-height:64px!important;padding-top:10px!important;padding-bottom:10px!important;}'),'The header stays compact at 64px');
{const P='html:is(html,#b1):is(html,#b2):is(html,#b3) body.dms-home ',app=read('public/app.js'),home=read('public/index.html');
 assert.ok(finalCss.includes(P+'.market-rail>a strong{display:inline-flex!important;align-items:center!important;align-self:flex-start!important;min-height:36px!important;padding:0 16px!important;border-radius:999px!important;background:var(--dms-paper)!important;color:var(--dms-ink)!important;'),'Mini banner buttons are white; red stays on the label');
 assert.ok(finalCss.includes(P+'.hero-dots button,'+P+'.hero-dots button[aria-pressed=true]{flex:0 0 44px!important;width:44px!important;'),'Slider dots have 44px touch targets');
 assert.ok(finalCss.includes(P+'.hero #hero-label[hidden]{display:none!important;}')&&home.includes('id="hero-label" hidden')&&app.includes("labelHidden:key==='assembled'")&&app.includes('labelHidden:!!item.labelHidden'),'The filler eyebrow on the first slide stays hidden');
 assert.ok(!/aria-label="Baner /.test(home)&&home.includes('aria-label="Bannerul 1 din 5: Descoperă DMS"')&&!home.includes('tale. — Descoperă'),'Slider labels read naturally to screen readers');}
{const exp=read('scripts/export-real-banners.cjs');assert.ok(exp.includes('window.fit=')&&exp.includes('const safe=sc=>sc.mini?[54,12,96,88]:[48,8,96,92];'),'Fan banners are fitted inside a safe zone so products are never cut by the frame');}
{const P='html:is(html,#c1):is(html,#c2):is(html,#c3) body.dms-home ',tpl=read('public/catalog-template.js');
 assert.ok(tpl.includes("[['procesoare','cpu'],['placi-de-baza','board'],['placi-video','gpu'],['memorii-ram-desktop','ram'],['carcase','case'],['surse-pc','psu'],['ssd-interne','ssd'],['hard-disk-uri',null],['monitoare','monitor'],['laptopuri',null],['tastaturi',null],['mouse-uri',null]]"),'Default category shortcuts are grouped: components, storage, displays, peripherals');
 assert.ok(finalCss.includes('@media(min-width:1024px){\n  '+P+'#rail-cats{grid-template-columns:300px minmax(0,1fr)!important;grid-template-rows:168px!important;}')&&finalCss.includes('scroll-snap-type:x mandatory!important;')&&finalCss.includes(P+'#rail-cats .home-rail-nav button:disabled{opacity:0!important;visibility:hidden!important;'),'Desktop categories are a snapping slider with edge arrows that hide at the ends');
 {const app=read('public/app.js');assert.ok(app.includes('class="popular-tile popular-more" href="catalog.html">')&&!app.includes('data-open-catalog'),'The last category tile opens the catalog page, like the mascot card');}
 assert.ok(finalCss.includes(P+'#popular-cats-track .popular-tile .popular-icon{display:grid!important;place-items:center!important;flex:0 0 auto!important;width:72px!important;height:72px!important;')&&finalCss.includes(P+'#popular-cats-track .popular-tile:is(:hover,:focus-visible,:active) .popular-icon{background:color-mix(in srgb,var(--dms-red) 9%,var(--dms-paper))!important;}')&&finalCss.includes(P+'#popular-cats-track .popular-tile.popular-more :is(.popular-icon,.popular-icon svg){color:var(--dms-paper)!important;}'),'Category icons sit in a square 72px chip with a quiet red tint on hover; the all-categories symbol stays white');
 assert.ok(finalCss.includes(P+'#rail-cats .home-rail-nav button:disabled{opacity:1!important;background:var(--dms-soft)!important;')&&finalCss.includes('cursor:not-allowed!important'),'Disabled rail buttons use fill, ink and cursor, not opacity alone');
 assert.ok(finalCss.includes('flex:0 0 112px!important;width:112px!important;')&&finalCss.includes('@media(max-width:1023px){\n  '+P+'#rail-cats{grid-template-columns:minmax(0,1fr)!important;'),'Phone and tablet category tiles stack under the mascot card, 112px wide, labels inside the tile');}
{const head=read('public/shared-header.js'),A='html:is(html,#a1):is(html,#a2):is(html,#a3)';
 assert.ok(head.includes('root.classList.toggle("dms-header-hidden", dy > 0 && y > bar.offsetHeight && !busy())')&&head.includes('{ passive: true }'),'The header hides when scrolling down and returns when scrolling up, except while a menu or search is in use');
 assert.ok(finalCss.includes(A+'.dms-header-hidden body :is(#shop-header,body>.header-wrap){transform:translateY(-100%)!important;')&&finalCss.includes('@media(prefers-reduced-motion:reduce){'+A+' body :is(#shop-header,body>.header-wrap){transition:none!important;}}'),'The header slides with transform only and stops animating under reduced motion');
 assert.ok(finalCss.indexOf('/*RITM-START*/')<finalCss.indexOf('@media(min-width:1200px){\n  html:is(html,#r1)')&&finalCss.indexOf('/*RITM-END*/')>finalCss.indexOf('/*RITM-START*/')&&finalCss.includes('#products .home-rails-list{gap:0!important;row-gap:0!important;}'),'Homepage modules share one vertical rhythm: 32px on desktop, 24px on phones');}
{const comp=read('public/storefront-components.js'),one=read('public/one-click.js'),C='html:is(html,#d1):is(html,#d2):is(html,#d3) body .rail-card';
 assert.ok(comp.includes('class="rail-one" type="button" data-one-click="${p.id}"')&&comp.includes('<div class="rail-price-block">'),'Product cards carry the one-click pill and keep the price on its own row');
 assert.ok(finalCss.includes(C+' .rail-price strong{display:flex!important;align-items:baseline!important;gap:4px!important;white-space:nowrap!important;font-size:clamp(18px,8cqi,24px)!important;')&&finalCss.includes(C+' .rail-buy{flex:0 0 44px!important;width:44px!important;'),'Long prices scale with the card and the cart stays a 44px circle');
 assert.ok(finalCss.includes('@media(prefers-reduced-motion:reduce){'+C+' :is(.rail-buy,.rail-one,.rail-one i,.rail-view){transition:none!important;}}'),'Card motion respects reduced motion');
 assert.ok(one.includes("fetch('/api/contact/call'")&&one.includes('JSON.stringify({name,phone,...target})')&&one.includes('{bundleId:button.dataset.oneClickBundle}')&&!one.includes('price:'),'One-click sends only the product id; the server sets the price');
 assert.ok(read('public/shared-header.js').includes("oneClick.src = 'one-click.js?v=1'")&&read('src/server.cjs').includes("'one-click.js'"),'The one-click script loads on every storefront page and is served');}
{const C='html:is(html,#d1):is(html,#d2):is(html,#d3) body .rail-card';
 assert.ok(finalCss.includes(C+' .rail-foot{justify-content:flex-end!important;}'),'Prices and buttons line up across a row whether or not a card has an old price');
 assert.ok(finalCss.includes(C+' .rail-tools{top:calc(var(--pad) + 8px)!important;right:calc(var(--pad) + 8px)!important;')&&finalCss.includes(C+' .rail-badges{position:absolute!important;top:8px!important;left:8px!important;'),'Badges, tools and quick view keep the same 8px inset inside the image');
 assert.ok(finalCss.includes('text-transform:none!important;')&&finalCss.includes(C+' .rail-badge.is-new{background:var(--dms-ink)!important;'),'Badges are sentence-case pills, not tracked capitals');
 assert.ok(read('public/storefront-components.js').includes("esc(tr('PC asamblat'))"),'The assembled-PC badge is translated');}
assert.ok(finalCss.includes('@media(min-width:1200px){html:is(html,#d1):is(html,#d2):is(html,#d3) body #rail-pick .home-rail-track .rail-card{flex:0 0 calc(25% - 12px)!important;')&&finalCss.includes('.rail-visual{aspect-ratio:5/3!important;'),'Assembled PCs use the same compact card as the other rails');
{const C='html:is(html,#d1):is(html,#d2):is(html,#d3) body .rail-card';
 assert.ok(finalCss.includes(C+' .rail-open p{height:auto!important;max-height:1.45em!important;}')&&finalCss.includes(C+' .rail-one i svg{width:16px!important;height:16px!important;}')&&finalCss.includes(C+' .rail-tools .rail-tool svg{width:20px!important;'),'Card icons share one 20px size, the arrow is 16px and the description is one line');
 assert.ok(finalCss.includes(C+':hover{transform:translateY(-4px)!important;')&&finalCss.includes('@media(hover:none){'+C+':hover{transform:none!important;box-shadow:none!important;}}')&&!finalCss.includes('.rail-visual img{transform:scale(1.04)')&&finalCss.includes('@keyframes dms-cart-pop'),'Card hover lifts 4px with a soft shadow (not on touch screens, no photo zoom); adding to cart pops the circle');
 assert.ok(finalCss.includes(':is(#rail-sale,#rail-new,#rail-pick) .home-rail-track{padding:12px 16px 40px!important;margin:-8px -16px -32px!important;'),'Rails leave room for the lifted card shadow without moving the layout');
 assert.ok(finalCss.includes(C+' .rail-one:not(:disabled):hover::before,'+C+' .rail-one:not(:disabled):focus-visible::before{clip-path:circle(150% at calc(100% - 22px) 50%);}')&&!finalCss.includes('dms-arrow-out')&&finalCss.includes(C+' .rail-one::before{transition:none!important;}'),'The one-click button fills red from its arrow circle on hover and focus, instantly under reduced motion');
 assert.ok(finalCss.includes(C+' .rail-buy.is-added{animation:none!important;}'),'Card motion stops under reduced motion');}
{const C='html:is(html,#d1):is(html,#d2):is(html,#d3) body .rail-card';
 assert.ok(finalCss.includes(C+' .rail-tools{z-index:3!important;flex-direction:column!important;')&&finalCss.includes(C+'.rail-card :is(.rail-tools .rail-tool,.rail-view){width:32px!important;')&&finalCss.includes(C+'.rail-card .rail-view{z-index:3!important;top:calc(var(--pad) + 84px)!important;'),'Favorite, compare and quick view form one 32px column on the right, above the photo');
 assert.ok(finalCss.includes(C+' :is(.rail-tool,.rail-view,.rail-buy,.rail-one):hover{transform:none!important;')&&finalCss.includes(C+' .rail-actions :is(.rail-buy,.rail-one){transition:background-color 140ms var(--dms-ease),border-color 140ms var(--dms-ease),color 140ms var(--dms-ease),transform 160ms'),'All card buttons share one transition and never jump on hover');
 assert.ok(finalCss.includes(C+' .rail-tool[data-favorite][aria-pressed=true] svg{fill:currentColor!important;}')&&finalCss.includes('.rail-visual{aspect-ratio:5/3!important;'),'A saved favorite shows a filled heart; the photo frame is 5:3');}
{const C='html:is(html,#d1):is(html,#d2):is(html,#d3) body .rail-card.rail-card';
 assert.ok(finalCss.includes(C+'{--mc:140ms;--mm:220ms;--mp:90ms;--mf:320ms;transition:transform var(--mm) var(--dms-ease),box-shadow var(--mm) var(--dms-ease)!important;}')&&finalCss.includes(C+' .rail-one::before{transition:clip-path var(--mf) var(--dms-ease)!important;}'),'Card motion uses one easing curve and four durations');
 assert.ok(finalCss.includes(C+':has(.rail-open:focus-visible){outline:2px solid var(--dms-red)!important;'),'Keyboard focus on a product link outlines and lifts the whole card');}
{const B='html:is(html,#d1):is(html,#d2):is(html,#d3) body .home-bundle',app=read('public/app.js'),page=read('public/bundles.js');
 assert.ok(app.includes('data-one-click-bundle="${escapeHTML(b.id)}"')&&page.includes('data-one-click-bundle="${esc(b.id)}"'),'Bundle cards on the homepage and the Bundles page carry the one-click button');
 assert.ok(page.includes('<article class="home-bundle bundle-card')&&page.includes('class="rail-price-block"')&&app.includes('<div class="rail-price-block">'),'Both bundle cards share the product card anatomy');
 assert.ok(finalCss.includes(B+':hover{transform:translateY(-4px)!important;')&&finalCss.includes(B+' .rail-one::before{content:"";')&&finalCss.includes(B+'.home-bundle{--mc:140ms;--mm:220ms;--mp:90ms;--mf:320ms;'),'Bundle cards use the same lift, red fill and motion system as products');
 assert.ok(finalCss.includes('body #home-bundles{padding:14px 16px 40px!important;margin:-8px -16px -32px!important;'),'The bundle rail leaves room for the lifted card shadow');}
{const B='html:is(html,#d1):is(html,#d2):is(html,#d3) body .home-bundle',app=read('public/app.js'),page=read('public/bundles.js');
 assert.ok(app.includes('<div class="bundle-stage" data-n="${shown.length}">')&&page.includes('<div class="bundle-stage" data-n="${shown.length}">')&&app.includes('bundle-piece f${shown.length}-${i}')&&page.includes('bundle-piece f${shown.length}-${x}'),'Bundle cards on both pages use the dark stage with fanned product tiles');
 assert.ok(finalCss.includes(B+' .bundle-stage{position:relative;flex:0 0 auto;aspect-ratio:16/9;min-height:200px;')&&finalCss.includes(B+':hover .f3-1{transform:translateY(-8%);}')&&finalCss.includes('@container (max-width:300px){'+B+'.home-bundle .bundle-piece{width:31%!important;}'),'The stage scales with the card, fans open on hover and narrow cards keep the gift badge inside');
 assert.ok(read('public/storefront-components.js').includes('"gift":"<path'),'The shared icon set has a gift icon');}
{const B='html:is(html,#e1):is(html,#e2):is(html,#e3) body.dms-home .benefits';
 assert.ok(html.includes('<section class="benefits" aria-label="Avantajele DMS"><div class="ben ben-price"><span class="ben-art" aria-hidden="true">')&&html.includes('class="ben-switch"')&&html.includes('class="ben-note"'),'The benefits band shows three decorative mini illustrations, hidden from screen readers');
 assert.ok(read('public/market.js').includes(".benefits>div>span:not(.ben-art)"),'market.js no longer overwrites the illustrations with icons');
 assert.ok(finalCss.includes(B+' .ben-price:hover .ben-stock{')&&finalCss.includes(B+' .ben-who:hover .ben-switch::before{transform:translateX(100%)!important;}')&&finalCss.includes(B+' .ben-ready:hover .ben-bell{animation:dms-ring 600ms')&&!finalCss.includes(B+'>.ben:hover{transform'),'Only the illustrations animate on hover; the non-clickable cards never lift');
 assert.ok(finalCss.includes('@media(prefers-reduced-motion:reduce){'+B+' :is(.ben-stock,.ben-switch::before,.ben-switch>span){transition:none!important;}'),'Benefits motion respects reduced motion');}
{const G='html:is(html,#f1):is(html,#f2):is(html,#f3) body.dms-home .order-guide',O='html:is(html,#f1):is(html,#f2):is(html,#f3) body.dms-home #office';
 assert.ok(html.includes('<li class="og og-1"><span class="og-art" aria-hidden="true">')&&html.includes('class="og-ready">Gata de ridicare</span>')&&!html.includes('<span class="eyebrow">Showroom</span>')&&!html.includes('09:00–18:00 · ridicare fără taxă'),'How-to-order steps are illustrated; the showroom copy has no eyebrow and no repeated pickup note');
 assert.ok(finalCss.includes(O+' .office-panel{display:grid!important;grid-template-columns:300px minmax(0,1.2fr) minmax(0,1fr)!important;')&&finalCss.includes(O+' .office-mascot-card{order:0!important;position:relative!important;display:block!important;width:300px!important;')&&finalCss.includes(O+' .office-mascot-card:is(:hover,:focus-visible) .office-pickup{transform:translateY(-8px) rotate(3deg) scale(1.025)!important;}'),'The showroom mascot card matches the categories card: 300x168, 164px mascot, same hover motion');
 assert.ok(finalCss.includes(G+' .og:hover{transform:none!important;')&&finalCss.includes(G+' .og-3:hover .og-box{animation:dms-hop 520ms'),'Steps never lift; only their illustrations animate');}
{const Q='html:is(html,#g1):is(html,#g2):is(html,#g3) body #product-detail.qv-q1';
 assert.ok(finalCss.includes(Q+' .qv-body{display:grid!important;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr)!important;')&&finalCss.includes(Q+' .qv-one:not(:disabled):is(:hover,:focus-visible)::before{clip-path:circle(150% at calc(100% - 26px) 50%)!important;}'),'Quick views use the Q1 layout and the same red fill as the cards');
 assert.ok(read('public/one-click.js').includes(".qv-price strong")&&read('public/one-click.js').includes('#product-detail'),'One-click also works from the quick view');}
{const app=read('public/app.js'),tools=read('public/customer-tools.js');
 assert.ok(app.includes("next=thumbs[(current+Number(arrow.dataset.galleryScroll)+thumbs.length)%thumbs.length];next.click();"),'Gallery arrows step through the photos, wrapping around');
 assert.ok(app.includes('window.DMSPopup=')&&app.includes("window.DMSPopup?.show(el)")&&tools.includes("e.showPopover()"),'Toasts and saved-to-favorites messages open in the top layer, above dialogs');
 assert.ok(read('public/storefront-components.js').includes('class="quick-photo-thumbs"')&&finalCss.includes('body .quick-photo-dialog .quick-photo-thumbs button[aria-pressed=true]{border:2px solid var(--dms-ink)!important;}'),'The photo viewer has thumbnails in the same style');}
assert.ok(read('public/customer-tools.js').includes("find(d=>d.matches(':modal'))||document.body")&&finalCss.includes('#home-compare-bar:popover-open{top:auto!important;'),'The compare bar stays visible and clickable above an open quick view');
{const app=read('public/app.js'),bundle=app.slice(app.indexOf('function showBundle('),app.indexOf('function showBundle(')+4000);
 assert.ok(bundle.includes('data-gallery-product="')&&bundle.includes('class="qv-item"')&&!bundle.includes("quickDetails('Specificații'"),'Bundle preview reuses the product gallery and lists included products as clean rows');
 assert.ok(finalCss.includes('body .home-bundle.home-bundle .rail-tools{z-index:4!important;top:12px!important;right:12px!important;flex-direction:column!important;'),'Bundle card tools stack vertically like product cards');}
{const app=read('public/app.js'),i18n=read('public/i18n-data.js'),icons=read('public/storefront-components.js'),end=finalCss.slice(finalCss.indexOf('/*RAILEND-START*/'),finalCss.indexOf('/*RAILEND-END*/'));
 assert.ok(app.includes("+(list.length?railEnd(rail,id):'')")&&app.includes("sale:['tag','Vezi toate reducerile'")&&app.includes("new:['spark','Vezi toate produsele noi'")&&app.includes("pick:['pc','Vezi toate PC-urile'")&&app.includes("bundles:['gift','Vezi toate pachetele'")&&app.includes("+railEnd(document.getElementById('rail-bundles'),'bundles')")&&app.includes("filled=track.scrollWidth-own-track.clientWidth>2;end.hidden=!filled;rail.classList.toggle('is-filled',filled);")&&app.includes('<a class=\"rail-end\" href=\"'),'Every home carousel ends with a catalog card, shown only once its items overflow');
 assert.ok(end.includes('.rail-end[hidden]{display:none!important;}')&&end.includes(':is(#rail-sale,#rail-new,#rail-pick).is-filled .home-rail-track>.rail-card')&&end.includes('#rail-bundles.is-filled .home-rail-track>:is(.home-bundle,.rail-end)'),'The peek widths and end card apply only to filled carousels');
 assert.ok(icons.includes('"tag":')&&icons.includes('"spark":')&&i18n.includes("'Vezi toate produsele noi':'Все новинки'"),'End card icons and Russian copy exist');
 assert.ok(end.includes('(100% - 64px)/4.25')&&end.includes('(100% - 48px)/3.3')&&end.includes(':is(#rail-sale,#rail-new,#rail-pick,#rail-bundles)>.home-rail-track{width:auto!important;max-width:none!important;justify-self:stretch!important;}'),'Rails show part of the next card and the last card lines up with the arrows');
 assert.ok(end.includes('.rail-end:focus-visible{outline:2px solid var(--dms-red)!important;')&&end.includes('prefers-reduced-motion:reduce'),'End card has visible focus and respects reduced motion');}
console.log('PASS homepage UX: compact geometry, purchase footer, visible controls, motion guards, truthful contact readiness and concise factual summaries.');
