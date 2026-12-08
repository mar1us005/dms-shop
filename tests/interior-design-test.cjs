'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.join(__dirname,'../public'),read=name=>fs.readFileSync(path.join(base,name),'utf8');
const pages=['catalog','categories','category','product','bundles','bundle','configurator','favorite','compare','cart','checkout','pay','account','partner','contact','garantie','retur','termeni','confidentialitate','page','404'];
for(const page of pages){const html=read(page+'.html');assert.equal((html.match(/href="storefront-design\.css/g)||[]).length,1,page);assert.equal((html.match(/src="storefront-design\.js/g)||[]).length,1,page);assert.match(html,/shared-header.js/);assert.match(html,/site-footer.js/);assert.ok(html.indexOf('storefront-design.css')>html.indexOf('interior.css'),page+' stylesheet order');}
for(const page of ['index','admin','login'])assert.doesNotMatch(read(page+'.html'),/storefront-design\.(css|js)/);
const css=read('storefront-design.css');for(const token of ['--home-action','--home-secondary','--home-surface','cms-no-motion','prefers-reduced-motion'])assert.ok(css.includes(token),token);
const commerce=read('interior.css').split('/* Cart and checkout reuse')[1];
assert.ok(commerce,'Commerce presentation remains scoped to cart and checkout');
for(const token of ['@layer dms-final','grid-template-columns:minmax(0,1fr) minmax(280px,350px)','body #checkout-form [hidden]','flex-direction:row','body.cms-no-motion','prefers-reduced-motion','dms-commerce-enter 200ms','border-color:var(--dms-red)!important'])assert.ok(commerce.includes(token),token);
assert.match(commerce,/@media\(max-width:800px\).*grid-template-columns:minmax\(0,1fr\)!important/,'Commerce panels stack without fixed-width tracks');
assert.match(commerce,/@media\(max-width:540px\).*body #checkout-form \.form-grid\{grid-template-columns:minmax\(0,1fr\)/,'Phone checkout fields stay in one column');
assert.match(read('checkout-platform.js'),/\$\('#submit-order'\)\.disabled=true/,'Pricing checks still guard order submission');
assert.match(read('cart-page.js'),/container\.addEventListener\('change'/,'Cart quantity behavior remains attached to its original container');
const config=read('configurator.js');for(const token of ['/api/configuration/validate','data-stage','data-pick','config-workspace','config-mobile-summary','requestPrice','usdCents','saveSelection()','async function requestComponent('])assert.ok(config.includes(token),token);
const catalog=read('catalog.js'),catalogHtml=read('catalog.html');
assert.match(catalogHtml,/catalog-reference-layout/,'Reference layout is isolated from homepage and other pages');
assert.ok(catalogHtml.indexOf('class="catalog-results"')<catalogHtml.indexOf('class="catalog-toolbar"'),'Sorting belongs to the product column');
for(const token of ["filterDialog.showModal()","filterDialog.addEventListener('close',finishClosingFilters)","mobileFilters.addEventListener('change'","['min','max','stock','offers']","setAttribute('aria-invalid'","$('#apply-filters').textContent=tr('Vezi {count} produse'","catalogManufacturerChoices(list,nom,adminFacets)","catalogUsefulFacets("])assert.ok(catalog.includes(token),token);
assert.match(catalogHtml,/id="filter-brand" type="hidden"><div id="manufacturer-filters"/,'One visible manufacturer control replaces duplicate Brand/Producator facets');
for(const token of ['catalogFacetCounts(base,active,nom,fields)','refreshFacetCounts(counts);quickFilters(counts)','syncFacetVisibility','!input.checked&&(!count','option.hidden=!count&&!option.selected'])assert.ok(catalog.includes(token),token);
assert.match(catalogHtml,/id="filter-min" aria-describedby="filter-error"/,'Price errors are associated with the relevant inputs');
for(const token of ['catalog-subgroup-choices','catalog-products-view','catalog-leaf-select','catalog-subgroup-navigation'])assert.ok(catalogHtml.includes(token),token);
assert.match(catalog,/catalogLeafFacets\(list,nom,leaf\)/,'Only the selected subgroup contributes technical specifications');
assert.match(catalog,/Object\.keys\(next\)\.filter\(k=>k\.startsWith\('s_'\)\|\|k\.startsWith\('t_'\)\|\|k\.startsWith\('n_'\)\)/,'Changing subgroup clears exact and numeric technical selections');
assert.doesNotMatch(catalog,/sel\.add\(new Option\(cat\.name,cat\.slug\)/,'Parent groups are not selectable mixed product filters');
assert.match(read('catalog-menu.js'),/<button type="button" class="catalog-group-button"/,'Parent groups are disclosure buttons, not cumulative page links');
assert.doesNotMatch(read('categories.js'),/Vezi toate produsele/,'Directory links directly to subgroups, not parent product pages');
assert.match(config,/config-chooser-list/,'Component list stays inline');
assert.match(config,/config-change-dialog/,'Incompatible changes require a confirmation dialog');
assert.match(config,/config-product-preview/,'Product previews are available without leaving the configuration');
assert.ok(read('configurator.html').includes('assets/mascot/configurator-team-bust-v2.webp'),'The configurator picker shows the DMS mascots');
const enhancer=read('storefront-design.js');assert.doesNotMatch(enhancer,/fetch\(|localStorage|\/api\//,'Presentation enhancer must not replace authentication or mutate business data');assert.match(enhancer,/account.replaceChildren/);assert.match(enhancer,/observer.disconnect/);
const bundles=read('bundles.js');assert.match(bundles,/session.customer\?\.b2b/);assert.match(bundles,/b.available/);assert.match(bundles,/encodeURIComponent\(b.id\)/);assert.match(bundles,/bundle-gift-icon/);
assert.match(read('bundle-detail.js'),/session.customer\?\.b2b/);
assert.match(read('categories.js'),/location\.replace\('catalog.html'\+location.search\+location.hash\)/,'Legacy category directory forwards to the canonical catalog, preserving selection and fragment');
assert.match(catalog,/category-directory-card/,'The canonical catalog owns the group cards');
assert.doesNotMatch(read('site-footer.js'),/href="categories.html"/,'Footer has one catalog destination');
const catalogPresentation=read('interior.css').split('/* Catalog uses homepage primitives;')[1];
assert.ok(catalogPresentation,'Catalog presentation is isolated from other interior pages');
assert.match(catalogPresentation,/#main-content :is\(#catalog-grid,#favorites-page-grid,#related-products\) \.rail-actions\{grid-row:3;display:flex;gap:8px;min-width:0/,'All three card grids share the canonical homepage footer');
assert.match(catalogPresentation,/:is\(#catalog-grid,#favorites-page-grid,#related-products\):not\(\.list-view\)\{grid-template-columns:minmax\(0,1fr\)/,'Small phone cards remain comfortably readable');
assert.match(catalogPresentation,/\.rail-buy-label\{font-size:13px/,'Shared cards use the actual homepage text action, not duplicate pseudo-content');
assert.match(read('interior.js'),/window\.__nomenclator=data\.nomenclator\|\|\{\}/,'Favorites use configured specification labels and units');
assert.match(read('product.js'),/window\.__nomenclator=nomenclator\|\|\{\}/,'Related cards use configured specification labels and units');
assert.match(catalogPresentation,/body\.cms-no-motion.*animation:none/,'Catalog entrance respects motion preference');
assert.match(read('interior.css'),/#main-content #product-content \.product-layout\{grid-template-columns:minmax\(0,1\.05fr\) minmax\(0,1fr\)/,'Product detail tracks can shrink without overflowing');
assert.match(read('interior.css'),/#main-content #product-content \.spec-table\{table-layout:fixed;width:100%/,'Specifications wrap within their panel');
assert.match(read('product.js'),/!matchMedia\('\(prefers-reduced-motion: reduce\)'\)\.matches&&!document.body.classList.contains\('cms-no-motion'\)/,'Gallery motion respects both preferences');
assert.match(read('bundle-cart.js'),/product-summary del/,'Assembled PC price hooks stay inside the product summary');
// Pagina de produs V2 „Fișă tehnică”
{const pj=read('product.js'),k=read('dms-final.css'),sc=read('storefront-components.js'),i18n=read('i18n-data.js'),shop=read('shop.js');
for(const hook of ['class="product-layout pd-sheet"','class="pd-key"','class="pd-box"','id="product-buy"','id="product-quantity"','data-qty="-1"','data-one-click=','class="pd-spec-grid"','data-spec-search','data-spec-empty','id="related-section" class="pd-related"'])assert.ok(pj.includes(hook),'product V2: '+hook);
assert.ok(pj.includes('one=p.stock&&!p.assembly&&!p.requestPrice&&!p.b2b'),'One-click is offered only for standard in-stock products');
assert.ok(pj.includes('function regroup(specs)'),'Specifications are grouped by name');assert.ok(pj.includes('function specSearch(root,tr)'),'Specifications are searchable');
assert.ok(read('bundle-cart.js').includes("(root.querySelector('.pd-box')||root.querySelector('#product-buy')).before(box)"),'PC personalization sits above the dark purchase box');
assert.ok(read('storefront-design.js').includes('title.closest(".product-summary")===summary)return true'),'Title placement stops observing when the title is already in the summary');
for(const icon of ['minus','plus','cpu','chip','ram','drive','wifi','board'])assert.ok(sc.includes('"'+icon+'":'),'icon '+icon);
for(const key of ['Caută în specificații','Procesor și chipset','Stocare și extensii','Conectivitate','Vezi toată categoria','În comparare'])assert.ok(i18n.includes("'"+key+"':"),'RU '+key);
assert.ok(shop.includes("const label=b.querySelector(':scope>span');if(label)label.textContent=tr(selected?'În comparare':'Compară')"),'Compare button keeps its icon');
assert.ok(k.includes('/*PRODUCT-START*/')&&k.includes('/*PRODUCT-END*/'),'PRODUCT block');
assert.ok(k.includes('.pd-spec-group[hidden],')&&k.includes('.product-layout.pd-sheet{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;'),'V2 layout and search hiding');
assert.ok(k.includes('@media(prefers-reduced-motion:reduce){html:is(html,#p1)'),'V2 respects reduced motion');}
// Antet și meniu Catalog identice pe toate paginile; traseu fără „Acasă”; vizualizator foto comun
for(const page of pages){const html=read(page+'.html');if(html.includes('catalog-menu.js')&&!['categories','category'].includes(page))assert.ok(html.indexOf('category-icons.js')>-1&&html.indexOf('category-icons.js')<html.indexOf('catalog-menu.js'),page+': category icons load before the catalog menu');}
{const k=read('dms-final.css'),menu=read('catalog-menu.js'),pj=read('product.js'),sc=read('storefront-components.js');
assert.ok(k.includes('/*CATMENU-START*/')&&k.includes('#catalog-dialog .catalog-group-button{border:0!important;border-left:3px solid transparent!important;box-shadow:none!important;}'),'Catalog menu matches the homepage on every page');
assert.ok(menu.includes("links.className='catalog-mobile-links'")&&!read('home-interactions.js').includes('catalog-mobile-links'),'Mobile catalog links come from the shared menu');
assert.ok(sc.includes('window.DMSPhotoViewer=')&&read('app.js').includes('window.DMSPhotoViewer.open(')&&pj.includes('window.DMSPhotoViewer.open(photos.map(x=>x.url)'),'One photo viewer for preview and product page');
assert.ok(pj.includes('class="breadcrumbs pd-crumbs"')&&!pj.includes('data-i18n="Acasă"')&&pj.includes('catalog.html?group=')&&pj.includes('aria-current="page"'),'Product breadcrumbs: Catalog, group, subcategory, product');
assert.ok(!read('catalog.js').includes('data-i18n="Acasă"')&&!read('catalog.html').includes('data-i18n="Acasă">Acasă</a><span aria-hidden="true">/</span><span data-i18n="Catalog">'),'Catalog breadcrumbs start at Catalog');
assert.ok(!read('bundle-detail.js').includes('>Acasă</a>')&&read('bundle-detail.js').includes('<a href="bundles.html" data-i18n="Pachete">Pachete</a>'),'Bundle breadcrumbs start at Pachete');
assert.ok(read('dms-final.css').includes('/*CRUMBS-START*/')&&read('dms-final.css').includes('body :is(#main-content,main) .breadcrumbs [aria-current=page]{color:var(--dms-ink)!important;font-weight:600!important;}'),'One breadcrumb style on product, catalog and bundles');
for(const [file,needle] of [['app.js','<a class="bundle-open" href="bundle.html?id=${encodeURIComponent(b.id)}">'],['app.js','<a class="bundle-visual" href="bundle.html?id='],['bundles.js','<a class="bundle-open" href="${url}">']])assert.ok(read(file).includes(needle),file+': bundle cards open the bundle page like product cards');
assert.ok(read('dms-final.css').includes('/*BUNDLELINK-START*/')&&read('dms-final.css').includes('.home-bundle .bundle-open>*{order:0!important;'),'Bundle card link keeps the card layout');
// Audit de design pe pagina de produs
{const k=read('dms-final.css'),blk=k.slice(k.indexOf('/*PRODUCT-START*/'),k.indexOf('/*PRODUCT-END*/'));
assert.ok(read('product.js').includes("stage.loading='eager';stage.fetchPriority='high';"),'Main product photo loads first');
assert.ok(blk.includes('.product-gallery-main{display:flex!important;align-items:center!important;justify-content:center!important;aspect-ratio:5/4'),'Main photo has a definite width');
assert.ok(!blk.includes('transform:scale(1.03)'),'Product photo does not grow on hover');
{const body=blk.slice(blk.indexOf('}',blk.indexOf(':root'))+1);for(const lit of ['#FFFFFF','#FF5A66','#FF8A8A','#2424280a'])assert.ok(!body.includes(lit),'Product colour '+lit+' goes through a variable');}
assert.ok(blk.includes('--pd-ok:#177A42'),'Stock text meets 4.5:1 on white');
assert.ok(blk.includes('.pd-qty button{display:grid!important;place-items:center!important;width:44px!important;')&&blk.includes('.pd-cfg{display:inline-flex!important;align-items:center!important;min-height:44px!important;'),'Product controls have 44px targets');
assert.ok(read('shop.js').includes('function stockLabel(p){return window.DMSStock?window.DMSStock.label(p.stock)')&&!read('platform.js').includes("'Livrare')+' — '+config.brand")&&!read('platform.js').includes("showroom+' · '"),'No middle dots or dashes in stock and pickup copy');}
{const pj=read('product.js'),k=read('dms-final.css');assert.ok(pj.includes('class="pd-thumbs-slider"')&&pj.includes('data-thumb-step="-1"')&&pj.includes('data-thumb-step="1"')&&pj.includes("target.querySelectorAll('[data-thumb-step]')"),'Product thumbnails use the preview slider with arrows');assert.ok(k.includes('.pd-thumb-arrow{flex:0 0 44px!important;')&&k.includes('.pd-gallery .product-thumbnails button{display:grid!important;place-items:center!important;flex:0 0 64px!important;'),'Slider sizes match the preview');}
// Stocul pe trei niveluri (V1 „Bare de semnal”), fără cifre, peste tot
{const sc=read('storefront-components.js'),k=read('dms-final.css');
assert.ok(sc.includes('window.DMSStock=')&&sc.includes("n<=0?'out':n<=2?'low':n<=9?'mid':'high'"),'Stock levels: 1–2 limited, 3–9 in stock, 10+ plenty');
assert.ok(!sc.includes("'rail-stock'")&&!sc.includes('<span class="shop-stock')&&!read('app.js').includes('card-tag is-low'),'Product cards show no stock labels (only the preview and the product page do)');
assert.ok(read('app.js').includes("window.DMSStock.html(bundleSets,'qv-stock')")&&!read('app.js').includes('qv-chip is-ok'),'Bundle preview shows the stock level, not the old chip');
// Coș + checkout în varianta V1 „Bon DMS”
{const cp=read('cart-page.js'),co=read('checkout-platform.js'),ch=read('checkout.html'),k=read('dms-final.css');
for(const hook of ['class="cart-page-row"','class="cart-qty"','data-step="-1"','data-save=','class="cart-page-summary"','href="checkout.html"','bon-total','cart-page-count'])assert.ok(cp.includes(hook),'cart V1: '+hook);
assert.ok(cp.includes("input.dispatchEvent(new Event('change',{bubbles:true}))"),'Cart steppers reuse the quantity change logic');
for(const id of ['customer-type','customer-name','customer-phone','customer-email','company-fields','payment-fields','checkout-items','checkout-lines','checkout-total','checkout-error','order-success'])assert.ok(ch.includes('id="'+id+'"'),'checkout keeps #'+id);
assert.ok(ch.includes('id="submit-order" form="checkout-form"'),'Place-order button sits in the receipt but submits the form');
assert.ok(ch.includes('data-customer-type="juridica"')&&co.includes("$('#customer-type').dispatchEvent(new Event('change',{bubbles:true}))"),'Customer type buttons drive the original select');
assert.ok(co.includes("option('payment',id,i===0,methods[id][0]")&&co.includes("name==='delivery-choice'"),'Payment and pickup are option cards');
assert.ok(k.includes('/*CART-START*/')&&k.includes('/*CART-END*/')&&k.includes('.co-field[hidden]{display:none!important;}'),'CART block');}
{const cp=read('cart-page.js');assert.ok(cp.includes("aria-disabled=\"true\"")&&cp.includes('function insufficient(name)')&&cp.includes("if(n>max){n=max;e.target.value=max;insufficient(d.name||'');}"),'Cart quantity stops at the available stock with a friendly message');assert.ok(cp.includes('p={...p,stock:q.available}')&&cp.includes('window.DMSStock.html(bundleMax)'),'Assembled PCs and bundles show their stock level in the cart');assert.ok(!read('cart.html').includes('class="breadcrumbs"'),'Cart page has no breadcrumbs');}
{const c=read('configurator.js'),k=read('dms-final.css');assert.ok(c.includes('<em class="config-step-price">')&&c.includes("esc(p?p.name:step.required===false?'Opțional':'De ales')"),'Configurator list shows the chosen part and its price');assert.ok(c.includes('stock.innerHTML=window.DMSStock.html(p.stock)'),'Configurator options show stock bars');assert.ok(k.includes('/*CONFIG-START*/')&&k.includes('/*CONFIG-END*/')&&k.includes('.config-workspace{display:contents!important;}'),'Configurator V1 layout: list, options, receipt');}
for(const [file,needle] of [['shop.js','stockBadge'],['product.js','S.stockBadge(p)'],['cart-page.js','S.stockBadge(p)'],['compare.js','S.stockBadge(p)'],['bundle-cart.js','window.DMSStock.html(offer.available)'],['configurator.js','window.DMSStock.label(product.stock)'],['app.js',"window.DMSStock.html(p.stock,'qv-stock')"]])assert.ok(read(file).includes(needle),file+': stock level instead of numbers');
for(const file of ['shop.js','product.js','cart-page.js','compare.js','configurator.js','bundle-cart.js','storefront-components.js'])assert.ok(!read(file).includes("+' buc.'")&&!read(file).includes("'bucăți disponibile'")&&!read(file).includes('PC-uri disponibile pentru'),file+': no stock numbers in copy');
assert.ok(k.includes('/*STOCK-START*/')&&k.includes('--stock-low:#9A5B00')&&k.includes('.dms-stock.is-high .dms-stock-bars i{background:currentColor!important;}'),'Stock bars styled with tokens');
assert.ok(read('index.html').includes('<span class="ben-level"><span class="ben-bars">')&&read('index.html').includes('<span class="is-high" data-i18n="Stoc mare">')&&read('i18n-data.js').includes("'Stoc mare':"),'Benefits card is one chip that cycles through the three stock levels');
assert.ok(k.includes('.ben-price:hover .ben-words>span{transform:translateY(-36px)!important;}')&&k.includes('.ben-price:hover .ben-bars i:nth-child(3){background:currentColor!important;transition-delay:500ms!important;}')&&k.includes('.ben-price :is(.ben-level,.ben-bars i,.ben-words>span){transition:none!important;}'),'Benefits stock chip animates on hover and respects reduced motion');}
assert.ok(fs.readFileSync(path.join(__dirname,'../src/server.cjs'),'utf8').includes('products:storefrontProducts(req).map(publicProduct)')&&fs.readFileSync(path.join(__dirname,'../src/pc-management.cjs'),'utf8').includes('available:n<=0?0:n<=2?1:n<=9?3:10'),'Product and PC quote APIs send only stock level thresholds');
assert.ok(k.includes('.pd-related .rail-card .rail-open h2{margin:10px 0 4px!important;')&&k.includes('.pd-related-head h2{'),'Related cards keep the homepage card type sizes');}
console.log('PASS interior design: 21 templates, isolated styling, admin theme/motion tokens, live configurator selection/validation, account node preservation, B2B bundle guards, category data and catalog presentation.');
