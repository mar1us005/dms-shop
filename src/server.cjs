/**
 * server.cjs — punctul de intrare HTTP al magazinului DMS/DemoTrade.
 *
 * Responsabilități: SQLite + catalog, allowlist fișiere, CSP, autentificare,
 * montarea modulelor API (orders, inventory, bundles, contact, mail, …).
 * Vezi docs/DOCUMENTATIE.md pentru harta completă.
 */
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {DatabaseSync}=require('node:sqlite');
const nomenclator=require('./nomenclator.cjs');
const httpCache=require('./http-cache.cjs');
const crypto=require('node:crypto');
function createApplication(options={}){
const projectRoot=path.resolve(__dirname,'..');
const root=path.join(projectRoot,'public'),port=Number(process.env.PORT||3000),host=process.env.DEMOTRADE_HOST||(process.env.DEMOTRADE_DB?'127.0.0.1':'0.0.0.0');
function lanAddresses(){return Object.values(require('node:os').networkInterfaces()).flat().filter(n=>n.family==='IPv4'&&!n.internal&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address)).map(n=>n.address);}
function allowedHosts(){return options.allowedHosts||['127.0.0.1','localhost',...(host==='0.0.0.0'?lanAddresses():[])].map(address=>address+':'+port);}
const dbPath=process.env.DEMOTRADE_DB||path.join(projectRoot,'data','demotrade.sqlite');
if(!options.database)fs.mkdirSync(path.dirname(dbPath),{recursive:true});
const db=options.database||new DatabaseSync(dbPath);db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS catalog (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, document TEXT NOT NULL)');
if(options.database&&!db.prepare('SELECT id FROM catalog WHERE id=1').get())throw Error('Catalogul trebuie importat înainte de activare.');
if(!db.prepare('SELECT id FROM catalog WHERE id=1').get()){const sandbox={window:{}};vm.runInNewContext(fs.readFileSync(path.join(root,'catalog-seed.js'),'utf8'),sandbox);const seedNom=nomenclator.defaults();const initial=nomenclator.ensureDocument({revision:0,products:sandbox.window.DEMOTRADE_SEED.map(p=>({...p,code:`PI-${String(p.id).padStart(4,'0')}`,sale:null,published:true})),history:[],...seedNom});db.prepare('INSERT INTO catalog VALUES(1,0,?)').run(JSON.stringify(initial));}
else{const raw=JSON.parse(db.prepare('SELECT document FROM catalog WHERE id=1').get().document);const migrated=nomenclator.ensureDocument(raw);const needsWrite=!Array.isArray(raw.categories)||!raw.categories.length||!Array.isArray(raw.subcategories)||!raw.subcategories.length||!raw.configurator||!raw.homepage||(raw.products||[]).some(p=>p.subcategoryId==null||!Number.isSafeInteger(p.warrantyMonths)||!Number.isFinite(p.cost));if(needsWrite)db.prepare('UPDATE catalog SET document=? WHERE id=1').run(JSON.stringify(migrated));}
require('./audit-history.cjs')(db);
const auth=require('./auth.cjs')(db,json);
const read=()=>nomenclator.ensureDocument(JSON.parse(db.prepare('SELECT document FROM catalog WHERE id=1').get().document));
function validate(state){const value=nomenclator.validateDocument(state);for(const p of value.products)if(p.assembly)require('./assembled-pcs.cjs').compatibility(p.assembly.parts,technical.decorate(value.products),value);return value;}
// Local: răspunsurile JSON se comprimă (br/gzip). În Cloudflare comprimă platforma, deci nu și aici.
function json(res,status,data){if(!options.staticResponder&&res.req)return httpCache.sendJson(res.req,res,status,data);res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
const promotions=require('./promotions.cjs')(db,json,read);
const contact=require('./contact.cjs')(db,json,()=>orders.catalog(),id=>bundles.quote(id,true),(data,req)=>technical.quote(data,req),()=>business.read());
const inventory=require('./inventory.cjs')(db,json,read);
const accentPreview=require('./accent-preview.cjs').create(json,read,{db});
const mail=options.mail||require('./mail.cjs')(db);
const siteContent=require('./site-content.cjs')(db,json);
const business=require('./business.cjs')(db,json);
const orders=require('./orders.cjs')(db,json,read,promotions.price,inventory,(id,choices)=>bundles.quote(id,true,choices),mail,{business,partners:()=>partners,customers:()=>customers,talon:options.talon,pcQuote:(...args)=>pcManagement.pcQuote(...args)});
const bundles=require('./bundles.cjs')(db,json,read,()=>orders.catalog(),inventory,(...args)=>pcManagement.pcQuote(...args));
const partners=require('./partners.cjs')(db,json,read,()=>orders.catalog(),(id,choices)=>bundles.quote(id,true,choices),business,(...args)=>pcManagement.pcQuote(...args));
const customers=require('./customers.cjs')(db,json,read,business,()=>partners,mail);
const purchases=require('./purchases.cjs')(db,json,read);
const images=require('./images.cjs')(db,json,read,()=>db.prepare('SELECT revision FROM catalog WHERE id=1').get().revision);
const campaignImages=require('./campaign-images.cjs')(db,json,root,options.staticResponder);
const technical=require('./technical.cjs')(db,json,read,req=>customers.decorate(orders.catalog(),customers.user(req)));
const pcManagement=require('./pc-management.cjs')(db,json,read,req=>storefrontProducts(req),technical,inventory,(id,choices)=>bundles.quote(id,true,choices),business);
const competitorPrices=require('./competitor-prices.cjs')(db,json,read);
const competitorMonitor=require('./catcosta-monitor.cjs')(db,json,read,{direct:options.directPrices??true});
const operations=require('./admin-operations.cjs')(db,dbPath,json,options.cloudBackups);
const languages=require('./i18n.cjs')(db,json,read,operations.can);
const renderLanguage=require('./i18n-render.cjs'),languageHtmlCache=new Map();let languageHtmlBytes=0;
function decorateAdmin(doc){return {...doc,products:technical.decorate(images.decorate(require('./assembled-pcs.cjs').derive(doc.products)))};}
// Browserul nu primește stocul exact: doar pragul de jos al nivelului (0 epuizat, 1 limitat, 3 în stoc, 10 stoc mare).
// Cantitatea comandată nu poate depăși pragul, deci nu depășește stocul real; verificările de pe server folosesc stocul real.
const publicStock=n=>{n=Number(n)||0;return n<=0?0:n<=2?1:n<=9?3:10;};
const publicProduct=p=>({...p,stock:publicStock(p.stock)});
function storefrontProducts(req){
  return customers.decorate(technical.decorate(images.decorate(orders.catalog())),customers.user(req));
}
function ingestUser(req){
  const expected=process.env.DEMOTRADE_INGEST_TOKEN;
  if(typeof expected!=='string'||expected.length<24)return null;
  const header=String(req.headers.authorization||'');
  if(!header.startsWith('Bearer '))return null;
  const given=Buffer.from(header.slice(7));
  const wanted=Buffer.from(expected);
  if(given.length!==wanted.length)return null;
  return crypto.timingSafeEqual(given,wanted)?{username:'n8n'}:null;
}
const allowed=new Set(['form-drafts.js','shop-forms.css','assets/mascot/dms-golden-chat-web-v2.webp','assets/mascot/dms-terrier-showroom-web-v2.webp','assets/mascot/dms-wave-reference-v2.webp','i18n-core.js','i18n-forms.js','i18n-data.js','i18n.js','admin-i18n.js','assets/icons/tabler-eye.svg','assets/icons/tabler-eye-off.svg','assets/icons/tabler-x.svg','assets/icons/tabler-arrow-left.svg',"assets/campaigns/dms-editorial-assembled-v2.webp","assets/campaigns/dms-editorial-new-v2.webp","assets/campaigns/dms-editorial-peripherals-v2.webp","assets/campaigns/dms-editorial-sale-v2.webp","assets/campaigns/dms-editorial-configurator-v2.webp","assets/campaigns/dms-editorial-assembled-v3.webp","assets/campaigns/dms-editorial-new-v3.webp","assets/campaigns/dms-editorial-peripherals-v3.webp","assets/campaigns/dms-editorial-sale-v3.webp","assets/campaigns/dms-editorial-configurator-v3.webp","assets/campaigns/dms-editorial-mini-pc-v3.webp","assets/campaigns/dms-editorial-mini-peripherals-v3.webp","assets/campaigns/dms-editorial-assembled-v4.webp","assets/campaigns/dms-editorial-new-v4.webp","assets/campaigns/dms-editorial-peripherals-v4.webp","assets/campaigns/dms-editorial-sale-v4.webp","assets/campaigns/dms-editorial-configurator-v4.webp","assets/campaigns/dms-editorial-mini-pc-v4.webp","assets/campaigns/dms-editorial-mini-peripherals-v4.webp","assets/campaigns/dms-editorial-assembled-v5.webp","assets/campaigns/dms-editorial-new-v5.webp","assets/campaigns/dms-editorial-peripherals-v5.webp","assets/campaigns/dms-editorial-sale-v5.webp","assets/campaigns/dms-editorial-configurator-v5.webp","assets/campaigns/dms-editorial-mini-pc-v5.webp","assets/campaigns/dms-editorial-mini-peripherals-v5.webp","assets/mascot/configurator-team-bust-v1.webp","assets/mascot/configurator-team-bust-v2.webp","assets/campaigns/dms-mascot-red-v1.webp","dms-final.css","assets/campaigns/dms-final-hero-desktop-v1.webp","assets/campaigns/dms-final-hero-mobile-v1.webp","assets/campaigns/dms-final-mini-pc-v1.png","assets/campaigns/dms-final-mini-peripherals-v1.png","home-warm.css","home-ux.css","assets/campaigns/dms-warm-hero-desktop-v1.webp","assets/campaigns/dms-warm-hero-mobile-v1.webp","assets/campaigns/rail-configurator-warm-desktop-v1.webp","assets/campaigns/rail-peripherals-warm-desktop-v1.webp","assets/icons/tabler-arrow-right.svg",'admin-competitors.js','admin-navigation.js','admin-navigation.css','admin-accent.js','config-extras.js','storefront-components.js','storefront-components.css','search-panel.js','admin-pcs.js','pc-products.css','storefront-init.js','assets/fonts/inter-variable.woff2','storefront-design.css','storefront-design.js','interior-search.js','shared-chrome-final.css','category.html','account.html','account.js','account.css','admin-customers.js','customer-storefront.js','shared-header.js','shared-chrome.css','categories.html','categories.js','bundle.html','bundle-detail.js','interior.css','interior.js','contact.html','favorite.html','404.html','platform.js','platform.css','admin-platform.js','checkout-platform.js','partner.html','partner.js','page.html','assets/mascot/dms-terrier-showroom-web-v2.png','assets/mascot/dms-golden-chat-web-v2.png','bundle-cart.js','assets/mascot/dms-wave-reference-v2.png','admin-operations.js','site-content.js','home-design.css','image-optimize.js','site-footer.js','site-footer.css','legal.css','termeni.html','garantie.html','retur.html','termeni-configurator.html','confidentialitate.html',"assets/brand/dms-logo.png","assets/brand/dms-logo-black-v1.svg","assets/brand/dms-logo-white-v1.svg","assets/campaigns/banner-components.png","assets/campaigns/banner-monitors.png","assets/campaigns/banner-peripherals.png","assets/campaigns/banner-configurator.png","assets/campaigns/banner-rail-peripherals.png","assets/campaigns/small-build.webp","assets/campaigns/small-peripherals.webp","assets/campaigns/category-components.webp","assets/campaigns/category-monitors.webp","assets/campaigns/category-peripherals.webp","assets/campaigns/category-cooling.webp","assets/campaigns/footer-logo.png","assets/real-products/gpu.webp","assets/real-products/cpu.webp","assets/real-products/board.webp","assets/real-products/ram.webp","assets/real-products/ssd.webp","assets/real-products/psu.webp","assets/real-products/case.webp","assets/real-products/cooler.webp","assets/real-products/monitor.webp","assets/real-products/peripheral.webp","assets/real-products/cable.webp","assets/market/hero-crimson.webp","assets/market/gpu.webp","assets/market/cpu.webp","assets/market/board.webp","assets/market/ram.webp","assets/market/ssd.webp","assets/market/psu.webp","assets/market/case.webp","assets/market/cooler.webp","assets/market/monitor.webp","assets/market/peripheral.webp","assets/market/cable.webp","assets/market/studio.webp","assets/market/workspace.webp",'market.css','market.js','cart.html','cart-page.js','customer-tools.js','home-interactions.js','contact-widget.js','one-click.js','client-id.js','catalog.html','product.html','compare.html','shop.js','shop.css','catalog.js','catalog-template.js','admin-catalog-template.js','product.js','compare.js','product-art.js','usability.css','storefront.css','category-icons.js','catalog-menu.js','bundles.html','bundles.css','bundles.js','admin-bundles.js','admin-stock.js','config-schema.js','configurator.html','configurator.css','configurator.js','product-images.js','product-images.css','excel-import.js','excel-worker.js','vendor/xlsx.full.min.js','checkout.html','checkout.css','pay.html','pay.css','pay.js','admin-orders.js','login.html','login.js','login.css','index.html','styles.css','early-badges.js','app.js','admin.html','admin.css','admin.js','admin-nomenclator.js','admin-configurator.js','admin-design.js','admin-chat.js','admin-users.js','catalog-seed.js','examples/talon-garantie-template.xls','favicon.png','favicon.svg',"assets/icons/tabler-arrow-right-red.svg","assets/icons/tabler-arrow-right-white.svg","assets/campaigns/dms-editorial-mini-pc-v2.webp","assets/campaigns/dms-editorial-mini-peripherals-v2.webp"]);
const assets=require('./asset-version.cjs')(root,allowed);
const handler=async(req,res)=>{res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','same-origin');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://catcosta.md https://cdn.catcosta.md; connect-src 'self'; frame-src https://www.google.com https://maps.google.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");const authority=req.headers.host;if(!allowedHosts().includes(authority))return json(res,403,{error:'Host nepermis.'});let route;try{route=decodeURIComponent(new URL(req.url,require('./request-origin.cjs')(req,authority)).pathname);}catch{return json(res,400,{error:'Adresă invalidă.'});}
try{
const languageRoute=route.match(/^\/(ro|ru)(?:\/(.*))?$/);
if(languageRoute){const file=languageRoute[2]||'index.html';if(!allowed.has(file)||file==='admin.html'||file==='login.html')return json(res,404,{error:'Pagina nu există.'});route='/'+file;}
if(['GET','HEAD'].includes(req.method)&&['/categories.html','/category.html'].includes(route)){
 const legacyUrl=new URL(req.url,'http://localhost');
 res.writeHead(308,{Location:(languageRoute?'/'+languageRoute[1]:'')+'/catalog.html'+legacyUrl.search,'Cache-Control':'no-store'});res.end();return;
}
if(languageRoute&&/\.html$/.test(route)&&['GET','HEAD'].includes(req.method)){
 const full=path.join(root,route.slice(1));if(fs.existsSync(full)){
  const payload=languages.publicState(),stat=fs.statSync(full),key=crypto.createHash('sha256').update(languageRoute[1]+route+stat.mtimeMs+JSON.stringify(payload)).digest('hex');let bytes=languageHtmlCache.get(key);
  if(!bytes){bytes=Buffer.from(renderLanguage(fs.readFileSync(full,'utf8'),languageRoute[1],payload));while(languageHtmlCache.size&&(languageHtmlCache.size>=32||languageHtmlBytes+bytes.length>8*1024*1024)){const old=languageHtmlCache.keys().next().value;languageHtmlBytes-=languageHtmlCache.get(old).length;languageHtmlCache.delete(old);}if(bytes.length<=8*1024*1024){languageHtmlCache.set(key,bytes);languageHtmlBytes+=bytes.length;}}
  if(!options.staticResponder)bytes=Buffer.from(assets.html(bytes.toString()));
  httpCache.sendBytes(req,res,{bytes,type:'text/html; charset=utf-8',cacheControl:'no-cache',etag:crypto.createHash('sha256').update(bytes).digest('hex')});return;
 }
}
const auditActor=auth.user(req);
if(route.startsWith('/api/')&&!['GET','HEAD','OPTIONS'].includes(req.method)){
 res.once('finish',()=>{try{operations.record(auditActor?.username,req.method,route,res.statusCode);}catch(error){console.error('Audit: '+error.message);}});
}
if(await auth.handle(req,res,route,authority))return;
const tokenUser=ingestUser(req);
let currentUser=auth.user(req);
const viaIngest=!currentUser&&route==='/api/admin/competitor-prices'&&!!tokenUser;
if(viaIngest)currentUser=tokenUser;
if(route==='/admin'||route==='/admin/'){
 if(!['GET','HEAD'].includes(req.method))return json(res,405,{error:'Metodă nepermisă.'});
 res.writeHead(302,{Location:currentUser?'/admin.html':'/login.html','Cache-Control':'no-store'});res.end();return;
}
if(route.startsWith('/api/admin/')&&!currentUser)return json(res,401,{error:'Conectează-te pentru a continua.'});
if(route==='/favicon.ico'&&['GET','HEAD'].includes(req.method)){
 res.writeHead(302,{Location:'/favicon.png','Cache-Control':'public, max-age=86400'});res.end();return;
}
if(route==='/admin.html'&&!currentUser){res.writeHead(302,{Location:'/login.html','Cache-Control':'no-store'});res.end();return;}
if(currentUser&&route.startsWith('/api/admin/')&&!viaIngest&&!operations.guard(currentUser,route,req.method))return json(res,403,{error:'Nu ai permisiune pentru acest modul.'});
if(currentUser&&await operations.handle(req,res,route,authority,currentUser))return;
if(route==='/storefront-theme.css'){
 if(!['GET','HEAD'].includes(req.method))return json(res,405,{error:'Metodă nepermisă.'});
 const css=require('./storefront-theme.cjs')(siteContent.presentation(),business.read());
 res.writeHead(200,{'Content-Type':'text/css; charset=utf-8','Cache-Control':'no-store'});
 res.end(req.method==='HEAD'?undefined:css);return;
}
if(await siteContent.handle(req,res,route,authority,currentUser,operations.can))return;
if(await languages.handle(req,res,route,authority,currentUser))return;
if(await business.handle(req,res,route,authority,currentUser))return;
if(await customers.handle(req,res,route,authority,currentUser))return;
if(route==='/api/promo/quote'&&customers.user(req)?.b2b)return json(res,400,{error:'Promocodurile nu se cumulează cu prețurile B2B.'});
if(await partners.handle(req,res,route,authority,currentUser))return;
if((route==='/api/bundles'||route==='/api/bundles/quote'||route==='/bundles.html'||route==='/bundle.html')&&!business.read().bundles)return json(res,404,{error:'Modulul pachete este dezactivat.'});
if((route==='/api/configuration/validate'||route==='/configurator.html')&&!business.read().configurator)return json(res,404,{error:'Configuratorul este dezactivat.'});
if(await auth.handleUsers(req,res,route,authority,currentUser))return;
if(route==='/api/admin/audit-export'&&req.method==='GET'){
  if(currentUser.role!=='admin')return json(res,403,{error:'Doar administratorul poate exporta arhiva.'});
  return await operations.exportHistory(req,res);
}
if(route==='/api/admin/history'&&req.method==='DELETE'){
  if(req.headers.origin!==require('./request-origin.cjs')(req,authority))return json(res,403,{error:'Origine nepermisă.'});
  if(currentUser.role!=='admin')return json(res,403,{error:'Doar administratorul poate șterge din jurnal.'});
  if(!String(req.headers['content-type']).startsWith('application/json'))return json(res,415,{error:'Se acceptă JSON.'});
  let size=0,chunks=[];for await(const chunk of req){size+=chunk.length;if(size>64000)return json(res,413,{error:'Cerere prea mare.'});chunks.push(chunk);}
  let data;try{data=JSON.parse(Buffer.concat(chunks).toString()||'{}');}catch{return json(res,400,{error:'JSON invalid.'});}
  db.exec('BEGIN IMMEDIATE');
  try{
    const current=read();
    current.history=Array.isArray(current.history)?current.history:[];
    if(data.all===true){
      current.history=[];
    }else{
      const time=data.time,title=data.title,operator=data.operator;
      const idx=current.history.findIndex(h=>h&&h.time===time&&h.title===title&&(h.operator||'')===(operator||''));
      if(idx<0){db.exec('ROLLBACK');return json(res,404,{error:'Înregistrarea nu mai există în jurnal.'});}
      current.history.splice(idx,1);
    }
    current.revision=(Number.isInteger(current.revision)?current.revision:0)+1;
    db.prepare('INSERT INTO audit_history(event) VALUES(?)').run(JSON.stringify({time:new Date().toISOString(),operator:currentUser.username,title:'Curățare istoric operațional',changes:[data.all===true?'Toate înregistrările vizibile':String(data.title||'Înregistrare individuală')],operationId:crypto.randomUUID()}));
    db.prepare('UPDATE catalog SET revision=?,document=? WHERE id=1').run(current.revision,JSON.stringify(current));
    db.exec('COMMIT');
    return json(res,200,decorateAdmin(nomenclator.ensureDocument(current)));
  }catch(error){try{db.exec('ROLLBACK');}catch{}return json(res,400,{error:error.message||'Ștergerea a eșuat.'});}
}
if(await competitorMonitor.handle(req,res,route,authority))return;
if(await competitorPrices.handle(req,res,route,authority,currentUser,viaIngest))return;
if(await bundles.handle(req,res,route,authority,currentUser))return;
if(await pcManagement.handle(req,res,route,authority,currentUser))return;
if(await inventory.handle(req,res,route,authority,currentUser))return;
if(await accentPreview.handle(req,res,route,authority,currentUser))return;
if(await promotions.handle(req,res,route,authority,currentUser))return;
if(await technical.handle(req,res,route,authority))return;
if(await images.handle(req,res,route,authority,currentUser))return;
if(await campaignImages.handle(req,res,route,authority,currentUser))return;
if(await contact(req,res,route,authority,currentUser))return;
if(await purchases.handle(req,res,route,authority,currentUser))return;
if(route==='/api/admin/mail'&&req.method==='GET'){
  if(!currentUser)return json(res,401,{error:'Conectează-te pentru a continua.'});
  return json(res,200,mail.getSettingsPublic());
}
if(route==='/api/admin/mail'&&req.method==='PUT'){
  if(!currentUser)return json(res,401,{error:'Conectează-te pentru a continua.'});
  if(req.headers.origin!==require('./request-origin.cjs')(req,authority))return json(res,403,{error:'Cerere nepermisă.'});
  if(currentUser.role!=='admin')return json(res,403,{error:'Doar administratorul poate schimba setările de mail.'});
  if(!String(req.headers['content-type']).startsWith('application/json'))return json(res,415,{error:'Se acceptă JSON.'});
  let size=0,chunks=[];for await(const chunk of req){size+=chunk.length;if(size>16000)return json(res,413,{error:'Cerere prea mare.'});chunks.push(chunk);}
  let data;try{data=JSON.parse(Buffer.concat(chunks).toString()||'{}');}catch{return json(res,400,{error:'JSON invalid.'});}
  return json(res,200,mail.saveSettings(data));
}
if(await orders.handle(req,res,route,authority,currentUser))return;
if(req.method==='GET'&&/^\/api\/products\/\d+$/.test(route)){const p=storefrontProducts(req).find(p=>p.id===Number(route.split('/').pop()));return p?json(res,200,{product:publicProduct(p),nomenclator:nomenclator.publicNomenclator(read())}):json(res,404,{error:'Produsul nu este disponibil.'});}
if(req.method==='GET'&&route==='/api/nomenclator')return json(res,200,nomenclator.publicNomenclator(read()));
if(req.method==='GET'&&route==='/api/homepage')return json(res,200,campaignImages.decorateHomepage(nomenclator.publicHomepage(read())));
if(req.method==='GET'&&route==='/api/products'){const state=read();return json(res,200,{revision:state.revision,products:storefrontProducts(req).map(publicProduct),nomenclator:nomenclator.publicNomenclator(state)});}
if(req.method==='GET'&&route==='/api/admin/state')return json(res,200,decorateAdmin(read()));
if(req.method==='PUT'&&/^\/api\/admin\/catalog-templates\/\d+$/.test(route)){
 if(!operations.can(currentUser,'catalog'))return json(res,403,{error:'Nu ai permisiunea de administrare a catalogului.'});
 if(req.headers.origin!==require('./request-origin.cjs')(req,authority))return json(res,403,{error:'Cerere nepermisă.'});
 if(!String(req.headers['content-type']).startsWith('application/json'))return json(res,415,{error:'Se acceptă JSON.'});
 let bytes=0,chunks=[];for await(const chunk of req){bytes+=chunk.length;if(bytes>65536)return json(res,413,{error:'Șablon prea mare.'});chunks.push(chunk);}
 let data;try{data=JSON.parse(Buffer.concat(chunks).toString());}catch{return json(res,400,{error:'JSON invalid.'});}
 if(!Number.isSafeInteger(data?.revision))return json(res,400,{error:'Revizie invalidă.'});
 db.exec('BEGIN IMMEDIATE');try{
  // A presentation-only operation must not normalize/rewrite unrelated products.
  const raw=JSON.parse(db.prepare('SELECT document FROM catalog WHERE id=1').get().document);
  if(raw.revision!==data.revision){db.exec('ROLLBACK');return json(res,409,{error:'Catalogul s-a modificat. Reîncarcă setările.'});}
  const id=Number(route.split('/').pop()),sub=raw.subcategories.find(s=>s.id===id),T=require('../public/catalog-template.js');
  if(!T.pilot(sub))throw Error('Subgrupa nu există sau nu poate fi configurată.');
  const nextTemplate=T.template(raw,sub,data.template,true);
  if(JSON.stringify(sub.catalogTemplate)===JSON.stringify(nextTemplate)){db.exec('ROLLBACK');return json(res,200,decorateAdmin(read()));}
  sub.catalogTemplate=nextTemplate;raw.revision++;
  raw.history=[{time:new Date().toISOString(),operator:currentUser.username,title:'Șablon catalog actualizat',changes:[sub.name+' · filtre și afișare; datele produselor păstrate']} ,...(raw.history||[])].slice(0,500);
  db.prepare('UPDATE catalog SET revision=?,document=? WHERE id=1').run(raw.revision,JSON.stringify(raw));db.exec('COMMIT');
  return json(res,200,decorateAdmin(read()));
 }catch(error){try{db.exec('ROLLBACK');}catch{}return json(res,400,{error:error.message||'Șablonul nu a putut fi salvat.'});}
}
if(req.method==='PUT'&&route==='/api/admin/state'){
if(req.headers.origin!==require('./request-origin.cjs')(req,authority))return json(res,403,{error:'Sesiune locală invalidă. Reîncarcă administrarea.'});
if(!String(req.headers['content-type']).startsWith('application/json'))return json(res,415,{error:'Se acceptă JSON.'});
let size=0,chunks=[];for await(const chunk of req){size+=chunk.length;if(size>20*1024*1024)return json(res,413,{error:'Cerere prea mare.'});chunks.push(chunk);}let submitted;try{submitted=JSON.parse(Buffer.concat(chunks).toString());}catch{return json(res,400,{error:'JSON invalid.'});}let validated;try{const previous=read();for(const sub of submitted.subcategories||[]){const old=previous.subcategories?.find(s=>s.id===sub.id);if(sub.catalogTemplate===undefined&&old?.catalogTemplate)sub.catalogTemplate=old.catalogTemplate;}validated=validate(submitted);}catch(e){return json(res,400,{error:e.message});}
try{operations.checkState(currentUser,validate(read()),validated);}catch(e){return json(res,403,{error:e.message});}
db.exec('BEGIN IMMEDIATE');try{const current=read();if(current.revision!==submitted.revision){db.exec('ROLLBACK');return json(res,409,{error:'Catalogul a fost modificat în altă filă. Reîncarcă pagina și repetă operațiunea.'});}const before=new Map(current.products.map(p=>[p.id,p])),specIdx=nomenclator.specsIndex(validated),changes=[];
// Supplier snapshots can only be changed by the preview/apply workflow.
for(const p of validated.products){const old=before.get(p.id);p.accentSupplier=old?.accentId===p.accentId?(old?.accentSupplier||null):null;}
const show=v=>{
  if(v===null||v===undefined||v==='')return '—';
  if(typeof v==='boolean')return v?'da':'nu';
  if(typeof v==='object')return JSON.stringify(v);
  return String(v);
};
const fieldLabel={
  code:'cod',mpn:'cod producător',ean:'EAN / GTIN',accentCode:'cod Accent',name:'denumire',brand:'brand',spec:'descriere',type:'tip',
  price:'preț',sale:'preț redus',stock:'stoc',stockOwn:'stoc propriu',stockAccent:'stoc Accent',
  published:'publicat',subcategoryId:'subcategorie',isNew:'nou',isRecommended:'alegere DMS',
  stockSource:'sursă stoc',warrantyMonths:'garanție',cost:'sinecost',costOwn:'sinecost propriu',
  costAccent:'sinecost Accent',costAccentUsd:'sinecost Accent USD',competitors:'concurență'
};
for(const p of validated.products){
  if(p.published&&!before.get(p.id)?.published&&(!images.hasPhoto(p.id)||!nomenclator.specsComplete(validated,p,specIdx)))p.published=false;
}for(const p of validated.products){const old=before.get(p.id);if(!old)changes.push(`Creat ${p.code}: ${p.name}`);else for(const field of ['code','mpn','ean','accentCode','name','brand','spec','type','price','sale','stock','stockOwn','stockAccent','published','subcategoryId','isNew','isRecommended','stockSource','warrantyMonths','cost','costOwn','costAccent','costAccentUsd','competitors']){if(JSON.stringify(old[field])!==JSON.stringify(p[field]))changes.push(`${p.code} · ${fieldLabel[field]||field}: ${show(old[field])} → ${show(p[field])}`);}}
const removed=current.products.filter(old=>!validated.products.some(p=>p.id===old.id));
if(removed.length){
  const removedIds=new Set(removed.map(p=>p.id));
  const bundleNames=[];
  for(const row of db.prepare('SELECT document FROM bundles').all()){
    const bundle=JSON.parse(row.document);
    if((bundle.parts||[]).some(part=>removedIds.has(part.productId)))bundleNames.push(bundle.name);
  }
  if(bundleNames.length)throw Error('Produsul este folosit în pachet'+(bundleNames.length>1?'e':'')+': '+bundleNames.join(', ')+'. Scoate-l din pachet înainte de ștergere.');
  for(const old of removed){
    changes.push(`Șters ${old.code}: ${old.name}`);
    db.prepare('DELETE FROM product_gallery WHERE product_id=?').run(old.id);
    db.prepare('DELETE FROM gallery_versions WHERE product_id=?').run(old.id);
    db.prepare('DELETE FROM product_technical WHERE product_id=?').run(old.id);
  }
}
const snap=v=>JSON.stringify(v??null);
if(snap(current.configurator)!==snap(validated.configurator))changes.push('Configurator actualizat');
if(snap(current.homepage)!==snap(validated.homepage))changes.push('Design homepage actualizat');
if(snap(current.categories)!==snap(validated.categories)||snap(current.subcategories)!==snap(validated.subcategories))changes.push('Categorii / subcategorii actualizate');
if(snap(current.specifications)!==snap(validated.specifications)||snap(current.specificationValues)!==snap(validated.specificationValues))changes.push('Specificații actualizate');
const clientTitle=typeof submitted.history?.[0]?.title==='string'?submitted.history[0].title.trim():'';
const clientChanges=Array.isArray(submitted.history?.[0]?.changes)?submitted.history[0].changes.filter(c=>typeof c==='string'&&c.trim()).slice(0,20):[];
if(!changes.length){
  db.exec('ROLLBACK');
  return json(res,200,decorateAdmin(nomenclator.ensureDocument(current)));
}
const entry={
  time:new Date().toISOString(),
  operator:currentUser.username,
  title:clientTitle||(changes.length===1?changes[0]:`Catalog actualizat (${changes.length} modificări)`),
  changes:clientChanges.length?clientChanges:changes
};
const next={...validated,revision:current.revision+1,history:[entry,...current.history].slice(0,500)};
db.prepare('UPDATE catalog SET revision=?,document=? WHERE id=1').run(next.revision,JSON.stringify(next));db.exec('COMMIT');return json(res,200,decorateAdmin(nomenclator.ensureDocument(next)));}catch(error){try{db.exec('ROLLBACK');}catch{}return json(res,400,{error:error.message||'Operațiunea nu a putut fi salvată.'});}}
if(options.staticResponder){
 if(!['GET','HEAD'].includes(req.method))return json(res,405,{error:'Metodă nepermisă.'});
 const file=route==='/'?'index.html':route.slice(1);
 if(!allowed.has(file))return json(res,404,{error:'Pagina nu există.'});
 return await options.staticResponder(req,res,file);
}
if(req.method!=='GET'&&req.method!=='HEAD')return json(res,405,{error:'Metodă nepermisă.'});const file=route==='/'?'index.html':route.slice(1);if(!allowed.has(file)||!fs.existsSync(path.join(root,file))){if(!route.startsWith('/api/')&&String(req.headers.accept||'').includes('text/html')){res.writeHead(404,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(req.method==='HEAD'?undefined:fs.readFileSync(path.join(root,'404.html')));return;}return json(res,404,{error:'Pagina nu există.'});}const ext=path.extname(file),types={'.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.csv':'text/csv; charset=utf-8'};const full=path.join(root,file),stat=fs.statSync(full);if(file==='admin.html'){res.writeHead(200,{'Content-Type':types[ext],'Cache-Control':'no-store'});if(req.method==='HEAD')res.end();else fs.createReadStream(full).on('error',()=>res.destroy()).pipe(res);return;}const cacheControl=assets.current(file,req.url)?httpCache.IMMUTABLE:'no-cache';if(ext==='.css'){const sheet=assets.css(file);return httpCache.sendBytes(req,res,{bytes:sheet.bytes,type:types[ext],cacheControl,etag:sheet.version});}if(ext==='.html'){const bytes=Buffer.from(assets.html(fs.readFileSync(full,'utf8')));return httpCache.sendBytes(req,res,{bytes,type:types[ext],cacheControl:'no-cache',etag:crypto.createHash('sha256').update(bytes).digest('hex')});}httpCache.sendFile(req,res,{file:full,size:stat.size,type:types[ext]||'application/octet-stream',cacheControl,etag:crypto.createHash('sha256').update(`${file}:${stat.mtimeMs}:${stat.ctimeMs}:${stat.size}`).digest('hex')});
}catch(error){console.error(error.message);if(!res.headersSent)json(res,500,{error:'Operațiunea nu a putut fi salvată.'});else res.end();}};
return {handler,db,auth,operations,read,allowed,port,host,lanAddresses,close(){competitorMonitor.close();operations.close();db.close();}};
}
module.exports=createApplication;
if(require.main===module){
 const app=createApplication();
 http.createServer(app.handler).listen(app.port,app.host,()=>console.log(`DemoTrade: http://127.0.0.1:${app.port} | Administrare: http://127.0.0.1:${app.port}/admin.html | Retea: ${app.host==='0.0.0.0'?app.lanAddresses().map(ip=>'http://'+ip+':'+app.port).join(', '):'doar local'}`));
}
