const {spawn}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'demotrade-market-'));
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
const shot=async name=>{const result=await cmd('Page.captureScreenshot',{format:'png'});fs.mkdirSync('artifacts/alibaba/qa',{recursive:true});fs.writeFileSync('artifacts/alibaba/qa/'+name+'.png',Buffer.from(result.result.data,'base64'));};
await eventually(()=>evaluate('!!document.querySelector("#search-suggestions")'),'home');
assert.equal(await evaluate('document.documentElement.dataset.storeTheme'),'light');
assert.equal(await evaluate('!!document.querySelector("#theme-mode")'),false);
await evaluate(`(async()=>{await fetch('/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'market.admin',password:'Market-QA-password-123!'})});localStorage.setItem('demotrade-demo-cart',JSON.stringify({2:2,5:1}));})()`);
await go('cart.html');await eventually(()=>evaluate('document.querySelectorAll(".cart-page-row").length===2'),'cart rows');
const total=await evaluate(`(async()=>{const {products}=await(await fetch('/api/products')).json();return products.filter(p=>[2,5].includes(p.id)).reduce((s,p)=>s+Math.round((p.sale??p.price)*100)*(p.id===2?2:1),0)/100;})()`);
assert.ok((await evaluate('document.querySelector(".cart-summary-total").textContent')).includes(new Intl.NumberFormat('ro-MD').format(total)));
await evaluate(`{const q=document.querySelector('[data-quantity="2"]');q.value='3';q.dispatchEvent(new Event('change',{bubbles:true}));}`);assert.equal(await evaluate('JSON.parse(localStorage.getItem("demotrade-demo-cart"))[2]'),3);
await evaluate(`{const q=document.querySelector('[data-quantity="2"]');q.value='999';q.dispatchEvent(new Event('change',{bubbles:true}));}`);assert.equal(await evaluate('JSON.parse(localStorage.getItem("demotrade-demo-cart"))[2]'),3);assert.ok((await evaluate('document.querySelector("#cart-page-status").textContent')).includes('cantitate'));
await evaluate('document.querySelector("[data-save=\\"5\\"]").click()');assert.deepEqual(await evaluate('JSON.parse(localStorage.getItem("demotrade-favorites"))'),[5]);assert.equal(await evaluate('document.querySelectorAll(".cart-page-row").length'),1);assert.equal(await evaluate('document.querySelector("[data-favorites-count]").textContent'),'1');
await evaluate(`localStorage.setItem('demotrade-demo-cart',JSON.stringify({2:999,9999:1}));window.dispatchEvent(new Event('storage'));`);assert.equal(await evaluate('!!document.querySelector(".cart-page-summary a[href=\\"checkout.html\\"]")'),false);assert.ok((await evaluate('document.querySelector("#cart-page-content").textContent')).includes('nu mai este publicat'));
await evaluate(`localStorage.setItem('demotrade-demo-cart',JSON.stringify({2:1}));window.dispatchEvent(new Event('storage'));`);
await cmd('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await shot('cart-desktop');
await go('catalog.html');await eventually(()=>evaluate('document.querySelectorAll(".shop-card").length===11'),'catalog');await evaluate('document.querySelector("[data-layout=list]").click()');assert.equal(await evaluate('document.querySelector("#catalog-grid").classList.contains("list-view")'),true);
await cmd('Page.reload');await eventually(()=>evaluate('document.querySelectorAll(".shop-card").length===11'),'reload');assert.equal(await evaluate('document.querySelector("#catalog-grid").classList.contains("list-view")'),true);await shot('catalog-list-desktop');
for(const width of [320,390,768,1024,1440]){
 await cmd('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
 for(const route of ['','catalog.html','product.html?id=2','cart.html','checkout.html','configurator.html','bundles.html','compare.html']){
  await go(route);await eventually(()=>evaluate('!!document.querySelector(".market-footer,.electronics-footer")'),'footer');await sleep(180);
  assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),route+' overflow '+width);
  const duplicates=await evaluate('[...document.querySelectorAll("[id]")].map(e=>e.id).filter((id,i,ids)=>ids.indexOf(id)!==i)');assert.deepEqual(duplicates,[],route+' duplicate IDs');
  if(width===390&&['','cart.html','catalog.html','product.html?id=2'].includes(route))await shot('mobile-'+(route.split('.')[0]||'home'));
 }
}
await go('cart.html');await eventually(()=>evaluate('!!document.querySelector("[data-remove]")'),'cart');await evaluate('document.querySelector("[data-remove]").click()');assert.ok((await evaluate('document.querySelector(".cart-empty").textContent')).includes('gol'));
await evaluate('localStorage.setItem("demotrade-demo-cart","{")');await cmd('Page.reload');await eventually(()=>evaluate('!!document.querySelector(".cart-empty")'),'corrupt cart');assert.equal(await evaluate('Object.keys(Shop.readCart()).length'),0);
await cmd('Network.enable');await cmd('Network.setBlockedURLs',{urls:['*api/products']});await go('cart.html');await eventually(()=>evaluate('!!document.querySelector("#cart-retry")'),'outage');await cmd('Network.setBlockedURLs',{urls:[]});await evaluate('document.querySelector("#cart-retry").click()');await eventually(()=>evaluate('!!document.querySelector(".cart-empty")'),'recovery');
assert.deepEqual(errors,[],'uncaught JS errors');
console.log('PASS marketplace: cart totals/quantity/stock/unpublished product/favorites/empty/corrupt storage/API retry, persistent grid-list view, eight public pages at 320–1440px, no duplicate IDs or JS exceptions.');
}finally{ws?.close();edge.kill();server.kill();}})().catch(e=>{console.error(e);process.exitCode=1;});
