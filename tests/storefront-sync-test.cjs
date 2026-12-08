'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn}=require('node:child_process'),{once}=require('node:events');
const root=path.resolve(__dirname,'..'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'dms-storefront-sync-')),base='http://127.0.0.1:3125';
const server=spawn(process.execPath,['server.cjs'],{cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe'],env:{...process.env,PORT:'3125',DEMOTRADE_HOST:'127.0.0.1',DEMOTRADE_DB:path.join(dir,'test.sqlite')}});
let cookie='';
async function api(url,method='GET',data){const r=await fetch(base+url,{method,headers:{Cookie:cookie,Origin:base,'Content-Type':'application/json'},...(data?{body:JSON.stringify(data)}:{})});const body=await r.json();assert.ok(r.ok,url+' '+JSON.stringify(body));return body;}
(async()=>{try{
 await once(server.stdout,'data');const r=await fetch(base+'/api/auth/setup',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify({username:'sync.test',password:'Sync-testing-only-12345'})});assert.equal(r.status,201);cookie=r.headers.get('set-cookie').split(';')[0];
 const pages=['catalog','product','cart','checkout','compare','configurator','bundles','termeni','garantie','retur','confidentialitate','pay','page','partner','contact','favorite','404','login'];
 for(const page of pages){const html=await (await fetch(base+'/'+page+'.html')).text();assert.match(html,/interior.css/);assert.match(html,/site-interior/);if(page!=='login'){assert.match(html,/id="shop-header"/);assert.ok(html.indexOf('src="shop.js')>html.indexOf('<body'),'Header must initialize after body: '+page);}assert.match(html,/site-footer.js|site-content.js/);}
 const missing=await fetch(base+'/missing-page.html',{headers:{Accept:'text/html'}});assert.equal(missing.status,404);assert.match(await missing.text(),/Înapoi la catalog/);
 const c=await api('/api/admin/site-content');await api('/api/admin/site-content','PUT',{...c,theme:{...c.theme,action:'#bc1234',secondary:'#5423ca',motion:false},store:{...c.storeDefaults,...c.store,showroom:'Adresă exclusiv test',hours:'10:00–16:00',phone:'+37360123456'}});
 const publicContent=await api('/api/site-content');assert.equal(publicContent.theme.action,'#bc1234');assert.equal(publicContent.theme.motion,false);assert.equal(publicContent.store.showroom,'Adresă exclusiv test');
 const firstPaint=await fetch(base+'/storefront-theme.css');assert.equal(firstPaint.status,200);assert.equal(firstPaint.headers.get('cache-control'),'no-store');const theme=await firstPaint.text();assert.match(theme,/--home-action:#bc1234/);assert.match(theme,/--home-secondary:#5423ca/);assert.match(theme,/animation:none!important/);assert.equal((await fetch(base+'/storefront-theme.css',{method:'HEAD'})).status,200);
 assert.equal((await api('/api/contact')).phone,'+37360123456');
 const detail=await api('/api/products/2');assert.ok(detail.nomenclator.specificationValues.length,'Product page receives editable specification definitions');
 const vm=require('node:vm'),shop=fs.readFileSync(path.join(root,'public/shop.js'),'utf8'),technical=shop.slice(shop.indexOf('function technical('),shop.indexOf('function matchCategory('));
 const specRows=vm.runInNewContext('const normalize=s=>s.toLowerCase();'+technical+';technical(product,nom)',{window:{ConfigSchema:{}},product:{subcategoryId:9,specValueIds:[44],warrantyMonths:24},nom:{subcategories:[{id:9,specificationIds:[7]}],specifications:[{id:7,name:'Material personalizat'}],specificationValues:[{id:44,specificationId:7,label:'Aluminiu'}]}});
 assert.equal(specRows[0][0],'Material personalizat');assert.equal(specRows[0][1],'Aluminiu');assert.equal(specRows[1][1],'24 luni');
 let b=await api('/api/admin/business');b=await api('/api/admin/business','PUT',{...b,configurator:false,bundles:false,cash:false,mia:false,bank:true,pickup:false,delivery:true,deliveryFeeBani:3500,pages:[{slug:'despre-noi',title:'Despre magazin',body:'Conținut de test'}]});
 const pub=await api('/api/business');assert.equal(pub.deliveryFeeBani,3500);assert.equal(pub.pages[0].title,'Despre magazin');
 assert.equal((await fetch(base+'/api/bundles')).status,404);assert.equal((await fetch(base+'/configurator.html')).status,404);
 b=await api('/api/admin/business','PUT',{...b,configurator:true,bundles:true});assert.equal((await fetch(base+'/api/bundles')).status,200);
 console.log('PASS storefront synchronization: 18 page templates, shared design, header initialization, 404, theme/motion, company/contact, business modules, delivery/payment configuration and CMS pages.');
}finally{const end=once(server,'exit');server.kill();await end;}})().catch(e=>{console.error(e);process.exitCode=1;});
