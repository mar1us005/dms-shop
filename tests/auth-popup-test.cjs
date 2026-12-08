'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const storefront=fs.readFileSync(require.resolve('../public/customer-storefront.js'),'utf8'),account=fs.readFileSync(require.resolve('../public/account.js'),'utf8');
async function check(customer,href,extra={}){
 const listeners=[],opened=[],assigned=[];
 const context={window:{DMSAccount:{open:async link=>opened.push(link.href)},dispatchEvent(){}},document:{querySelector:()=>null,addEventListener:(type,fn)=>{if(type==='click')listeners.push(fn);}},location:{href:'http://localhost:3000/catalog.html?category=sub-201',origin:'http://localhost:3000',assign:url=>assigned.push(url)},URL,Event:class{},fetch:async()=>({ok:true,json:async()=>({customer})}),localStorage:{setItem(){}},setTimeout,clearTimeout};
 await vm.runInNewContext(storefront,context);
 const link={href,target:''};let prevented=false;
 await listeners[0]({button:0,target:{closest:()=>link},preventDefault(){prevented=true;},...extra});
 return {opened,assigned,prevented};
}
(async()=>{
 let result=await check(null,'http://localhost:3000/account.html');assert.equal(result.opened.length,1);assert.equal(result.prevented,true);assert.equal(result.assigned.length,0,'Guest opens the modal without leaving the product/catalog page');
 result=await check({b2b:false,favorites:[]},'http://localhost:3000/account.html');assert.equal(result.opened.length,0);assert.equal(result.prevented,false,'Authenticated customer keeps the full account dashboard');
 result=await check({mustChange:true},'http://localhost:3000/account.html');assert.equal(result.opened.length,1,'Temporary-password customers can still complete the required password change');
 for(const [href,extra] of [['http://localhost:3000/account.html#reset=test',{}],['http://localhost:3000/account.html?googleError=test',{}],['https://external.example/account.html',{}],['http://localhost:3000/account.html',{ctrlKey:true}]]){result=await check(null,href,extra);assert.equal(result.opened.length,0);assert.equal(result.prevented,false,'Do not intercept reset/OAuth, external or modified-click navigation');}
 for(const action of ['login','register','recover','reset','password','profile'])assert.ok(account.includes("data-action=\""+action+'"')||account.includes("data-action="+action),action+' handler/template retained');
 assert.match(account,/authDialog\.showModal\(\)/);assert.match(account,/role','status/);
 assert.match(account,/if\(popup\)location.reload\(\);else location.href='account.html'/,'Popup login preserves the current URL and refreshes session-dependent pricing/favorites');
 assert.match(account,/i.value='';i.type='password'/,'Closing clears even a revealed password');
 assert.match(account,/returnFocus\?\.focus\(\{preventScroll:true\}\)/);
 assert.match(account,/\/api\/customer\//);assert.match(account,/\/api\/customer\/google\/start/);
 assert.doesNotMatch(account,/<iframe/,'Forms are reused directly, not embedded as a separate page');
 assert.match(account,/class="account-recovery-panel"/,'Recovery keeps its original form in a dedicated compact panel');
 assert.match(account,/Înapoi la autentificare/,'Recovery has a clear return path');
 assert.match(account,/if\(recovery\)recovery.open=false/,'Switching tabs resets the recovery-only view');
 const css=fs.readFileSync(require.resolve('../public/dms-final.css'),'utf8');
 assert.match(css,/width:min\(440px,calc\(100% - 28px\)\)!important/,'Compact desktop modal width');
 assert.match(css,/#account-login:has\(\.account-recovery\[open\]\)>:not\(\.account-recovery\)\{display:none!important/,'Login controls do not overlap or stack beneath recovery');
 assert.match(css,/dms-auth-panel 200ms var\(--dms-ease\)/,'Auth views retain uniform panel entry animation');
 assert.match(css,/account-password-toggle\{[^}]*min-height:44px!important/,'Compact presentation preserves touch targets');
 assert.match(account,/loginSubmit\.setAttribute\('form',loginForm\.id\)/,'Moved login action remains associated with its original form');
 assert.match(account,/resetPasswordToggle/,'Closing the modal resets the eye icon and its accessible state');
 assert.match(account,/root\.syncAuthView\?\.\(\)/,'Tab and footer navigation refresh the shared heading');
 assert.match(css,/account-auth-tabs button\[aria-pressed=true\]\{[^}]*border-bottom-color:var\(--dms-red\)!important/,'Selected mockup uses an understated red underline');
 assert.match(css,/account-password-toggle\{[^}]*width:44px!important;height:44px!important/,'Eye control stays a 44 by 44 touch target');
 assert.match(css,/font-size:16px!important/,'Mobile fields avoid automatic zoom');
 console.log('PASS auth popup: guest/signed-in/temporary-password routing, reset/OAuth/modifier compatibility, original forms, same-page refresh, modal focus and password cleanup.');
})().catch(error=>{console.error(error);process.exitCode=1;});
