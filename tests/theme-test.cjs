const {spawn}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'demotrade-theme-'));
const server=spawn(process.execPath,['server.cjs'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,PORT:'3098',DEMOTRADE_DB:path.join(dir,'test.sqlite')},stdio:'ignore',windowsHide:true});
const edge=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless','--disable-gpu','--no-first-run','--remote-debugging-port=9227','--user-data-dir='+path.join(dir,'browser'),'about:blank'],{stdio:'ignore',windowsHide:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let ws;
async function eventually(fn,label='condition'){for(let i=0;i<150;i++){try{if(await fn())return;}catch{}await sleep(100);}throw Error('Timeout: '+label);}
(async()=>{try{
await eventually(async()=>(await fetch('http://127.0.0.1:3098/api/auth/status')).ok,'server');let page;await eventually(async()=>{page=await(await fetch('http://127.0.0.1:9227/json/new?http://127.0.0.1:3098/',{method:'PUT'})).json();return page.webSocketDebuggerUrl;},'browser');
ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r,{once:true}));let id=0;const pending=new Map(),errors=[];
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text);if(pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}});
const cmd=(method,params={})=>new Promise(r=>{pending.set(++id,r);ws.send(JSON.stringify({id,method,params}));});
const evaluate=async expression=>{const r=await cmd('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.result?.exceptionDetails)throw Error(JSON.stringify(r.result.exceptionDetails));return r.result?.result?.value;};await cmd('Runtime.enable');
const go=async route=>{await cmd('Page.navigate',{url:'http://127.0.0.1:3098/'+route});};
const shot=async name=>{const result=await cmd('Page.captureScreenshot',{format:'png'});fs.mkdirSync('artifacts/cartzilla/qa',{recursive:true});fs.writeFileSync('artifacts/cartzilla/qa/'+name+'.png',Buffer.from(result.result.data,'base64'));};
await eventually(()=>evaluate('!!document.querySelector("#search-suggestions")'),'home initialized');
await evaluate(`(async()=>{await fetch('/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'theme.admin',password:'Theme-QA-password-123!'})});const s=await(await fetch('/api/admin/state')).json();s.products.forEach((p,i)=>{p.brand=i%2?'AMD':'DemoTrade';if(i<8)p.sale=Math.round(p.price*.8);});for(let id=12;id<=17;id++)s.products.push({...s.products[1],id,code:'THEME-'+id,name:'Procesor QA '+id});const r=await fetch('/api/admin/state',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(s)});if(!r.ok)throw Error('fixture');})()`);
await go('');await eventually(()=>evaluate('document.querySelectorAll("#offer-grid .product-card").length===14'),'all offers');
await cmd('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
// Search suggestions: keyboard navigation, closing, and escaping catalog strings.
await evaluate(`document.querySelector('#search').value='Ryzen';document.querySelector('#search').dispatchEvent(new Event('input'));document.querySelector('#search').focus();`);
assert.equal(await evaluate('document.querySelector("#search-suggestions").hidden'),false);
await cmd('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowDown',code:'ArrowDown'});assert.ok((await evaluate('document.activeElement.href')).includes('product.html?id=2'));
await cmd('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape'});assert.equal(await evaluate('document.activeElement.id'),'search');assert.equal(await evaluate('document.querySelector("#search-suggestions").hidden'),true);
await evaluate(`document.querySelector('#search').value='';document.querySelector('#search').dispatchEvent(new Event('input'));`);
// Favorites persist across pages and reload, then can be removed.
await evaluate(`document.querySelector('[data-favorite="2"]').click();document.querySelector('[data-open-favorites]').click()`);
await eventually(()=>evaluate('document.querySelector("#favorites-dialog").open&&document.querySelector("#favorites-list").textContent.includes("Ryzen")'),'favorites');
await cmd('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape'});await eventually(()=>evaluate('!document.querySelector("#favorites-dialog").open'),'escape');assert.equal(await evaluate('document.activeElement.hasAttribute("data-open-favorites")'),true);
await go('catalog.html?category=cpu');await eventually(()=>evaluate('document.querySelector("[data-favorite=\\"2\\"]")?.getAttribute("aria-pressed")==="true"'),'catalog favorite');
await go('product.html?id=2');await eventually(()=>evaluate('document.querySelector(".product-favorite")?.getAttribute("aria-pressed")==="true"'),'product favorite');
await evaluate('document.querySelector(".product-favorite").click()');await cmd('Page.reload');await eventually(()=>evaluate('document.querySelector(".product-favorite")?.getAttribute("aria-pressed")==="false"'),'favorite removed');
// Homepage compare uses the established shared storage contract and category limits.
await go('');await eventually(()=>evaluate('!!document.querySelector("#search-suggestions")'),'home');
await evaluate(`document.querySelector('#load-more').click();document.querySelector('[data-home-compare="2"]').click();document.querySelector('[data-home-compare="1"]').click()`);assert.ok((await evaluate('document.querySelector("#customer-tools-status").textContent')).includes('aceeași categorie'));
await evaluate(`for(const id of [12,13,14,15])document.querySelector('[data-home-compare="'+id+'"]').click()`);assert.equal(await evaluate('JSON.parse(localStorage.getItem("demotrade-compare")).length'),4);assert.ok((await evaluate('document.querySelector("#customer-tools-status").textContent')).includes('maximum 4'));
await go('compare.html');await eventually(()=>evaluate('!!document.querySelector(".comparison")'),'comparison');
await go('');await eventually(()=>evaluate('!!document.querySelector("#search-suggestions")'),'home');await evaluate('document.querySelector("#home-clear-compare").click()');assert.equal(await evaluate('document.querySelector("#home-compare-bar").hidden'),true);
// Offers carousel moves and reaches its real end, without dropping products.
await evaluate('document.querySelector("#home-offers").scrollIntoView({behavior:"instant"})');await eventually(()=>evaluate('!document.querySelector("#offer-navigation").hidden'),'offer controls');
await evaluate('document.querySelector("#offers-next").click()');await eventually(()=>evaluate('document.querySelector("#offer-grid").scrollLeft>100'),'offer next');
await evaluate('document.querySelector("#offer-grid").scrollTo({left:999999,behavior:"instant"})');await eventually(()=>evaluate('document.querySelector("#offers-next").disabled'),'offer end');await shot('offers-desktop');
// Hover flyout is real markup with usable catalog links.
await evaluate('window.scrollTo({top:0,behavior:"instant"});document.querySelector("[data-open-group=components]").dispatchEvent(new PointerEvent("pointerenter",{pointerType:"mouse"}))');assert.equal(await evaluate('document.querySelector(".category-flyout").hidden'),false);assert.ok((await evaluate('document.querySelector(".category-flyout a").href')).includes('catalog.html'));await shot('flyout-desktop');
await evaluate('document.querySelector("#sidebar").dispatchEvent(new Event("pointerleave"))');await eventually(()=>evaluate('document.querySelector(".category-flyout").hidden'),'flyout leave');
// Drawer geometry and stock-bound quantities.
await evaluate('document.querySelector("[data-add=\\"2\\"]").click();document.querySelector("#open-cart").click()');
assert.equal(await evaluate('document.querySelector("#cart-dialog").open'),true);assert.ok(await evaluate('Math.abs(document.querySelector("#cart-dialog").getBoundingClientRect().right-innerWidth)<20'));assert.equal(await evaluate('document.querySelectorAll(".cart-placeholder").length'),1);await shot('cart-desktop');
await evaluate('document.querySelector("#cart-dialog [data-close]").click()');
// Fixed light theme, including legacy preference and mobile footer accordions.
await evaluate('localStorage.setItem("demotrade-theme","dark")');
await cmd('Page.reload');await eventually(()=>evaluate('!!document.querySelector("#search-suggestions")'),'home reloaded');
assert.equal(await evaluate('document.documentElement.dataset.storeTheme'),'light');
assert.equal(await evaluate('!!document.querySelector("#theme-mode")'),false);
for(const width of [320,390,540,768,1024,1440]){
 await cmd('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<800});
 assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true,'overflow '+width);
 if(width===390){await evaluate('document.querySelector(".footer-columns h2 button").click()');assert.equal(await evaluate('document.querySelector("#footer-links-1").hidden'),false);await evaluate('window.scrollTo({top:0,behavior:"instant"})');await shot('mobile-light');}
}

// Real promotion end triggers a catalog refresh; manual discounts have no invented countdown.
assert.equal(await evaluate('document.querySelector("#offer-countdown").hidden'),true);
await evaluate(`(async()=>{const r=await fetch('/api/admin/promotions',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({productId:2,priceBani:10000,start:new Date(Date.now()-60000).toISOString(),end:new Date(Date.now()+6000).toISOString(),enabled:true,revision:0})});if(!r.ok)throw Error('promotion fixture');})()`);
await go('');await eventually(()=>evaluate('document.querySelector("#offer-countdown")?.hidden===false'),'countdown visible');await evaluate('document.querySelector("#open-cart").click()');assert.ok((await evaluate('document.querySelector("#cart-total").textContent')).includes('100 MDL'));await eventually(()=>evaluate('document.querySelector("#offer-countdown")?.hidden===true'),'countdown expiration');assert.ok((await evaluate('document.querySelector("#product-grid [data-add=\\"2\\"]").closest(".product-card").querySelector(".price").textContent')).includes('8.399'));assert.ok((await evaluate('document.querySelector("#cart-total").textContent')).includes('8.399'));await evaluate('document.querySelector("#cart-dialog [data-close]").click()');
// Missing favorite remains removable after its product is unpublished.
await evaluate(`document.querySelector('[data-favorite="2"]').click();(async()=>{const s=await(await fetch('/api/admin/state')).json();s.products.find(p=>p.id===2).published=false;await fetch('/api/admin/state',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(s)});})()`);
await evaluate('document.querySelector("[data-open-favorites]").click()');await eventually(()=>evaluate('document.querySelector("#favorites-list").textContent.includes("nu mai este disponibil")'),'unpublished favorite');await evaluate('document.querySelector("#favorites-dialog [data-favorite]").click()');assert.ok((await evaluate('document.querySelector("#favorites-list").textContent')).includes('Nu ai produse favorite'));await evaluate('document.querySelector("#favorites-dialog .close").click()');
assert.deepEqual(errors,[],'uncaught JS exceptions');
// All local homepage links are resolvable, including authenticated admin.
const links=await evaluate('[...new Set([...document.querySelectorAll("a[href]")].map(a=>a.href).filter(u=>u.startsWith(location.origin)))]');for(const link of links){const response=await fetch(link,{redirect:'follow'});assert.ok(response.status<400,'broken link '+link+' '+response.status);}
// Thousands of products do not expand the homepage into thousands of DOM cards.
await evaluate(`(async()=>{const s=await(await fetch('/api/admin/state')).json();for(let id=18;id<=2000;id++)s.products.push({...s.products[2],id,code:'SCALE-'+id,name:'Componenta QA '+id});s.products[0].brand='<img src=x onerror=alert(1)>';const r=await fetch('/api/admin/state',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(s)});if(!r.ok)throw Error('large catalog fixture');})()`);
await go('');await eventually(()=>evaluate('document.querySelectorAll("#offer-grid .product-card").length===24'),'bounded offer carousel');assert.equal(await evaluate('document.querySelectorAll("#product-grid .product-card").length'),8);assert.equal(await evaluate('document.querySelector("#brand-strip img")'),null);await evaluate('document.querySelector("#search").value="QA 2000";document.querySelector("#search").dispatchEvent(new Event("input"))');assert.ok((await evaluate('document.querySelector("#search-suggestions a").href')).includes('id=2000'));
// Simulated API outage, recovery and safe parsing of corrupt browser storage.
await evaluate('localStorage.setItem("demotrade-favorites","{");localStorage.setItem("demotrade-compare","{}");');await cmd('Network.enable');await cmd('Network.setBlockedURLs',{urls:['*api/products']});await go('');await eventually(()=>evaluate('!!document.querySelector("#retry-catalog")'),'catalog failure');await cmd('Network.setBlockedURLs',{urls:[]});await evaluate('document.querySelector("#retry-catalog").click()');await eventually(()=>evaluate('!!document.querySelector("#search-suggestions")'),'retry recovery');assert.equal(await evaluate('document.querySelector("[data-favorites-count]").textContent'),'0');assert.deepEqual(errors,[],'uncaught errors after recovery');
console.log('PASS audit temă: sugestii/tastatură, favorite între pagini, limită comparare, 14 oferte/carousel, hover, coș lateral, 320–1440px cu tema deschisă fixă, subsol mobil, expirare promoție/coș, produs ascuns, linkuri, 2000 produse/DOM limitat, escapare HTML, API indisponibil/retry, storage corupt, fără excepții JS.');
}finally{ws?.close();edge.kill();server.kill();}})().catch(e=>{console.error(e);process.exitCode=1;});

