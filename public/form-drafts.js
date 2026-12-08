/* Temporary, tab-local drafts. Never sends a form or stores credentials/payment data. */
(function(root,factory){
 'use strict';const create=factory();
 if(typeof module==='object'&&module.exports){module.exports=create;return;}
 const allowed={checkout:['customer-type','customer-name','customer-phone','customer-email','customer-company','customer-billing','delivery-method','delivery-address','promo-code','payment'],profile:['type','name','phone','company','billingAddress','address'],call:['name','phone','note'],chat:['name','body']};
 let storage;try{storage=root.sessionStorage;}catch{return;}
 const vault=create(storage),controllers=new Map(),earlyEdits=new Map();let restoring=false,owner=null;
 const selectors={checkout:'#checkout-form',profile:'[data-action="profile"]',call:'.dms-contact [data-view="call"]',chat:'.dms-contact [data-view="chat"]'};
 const fields=(scope,node)=>[...(scope==='checkout'?document:node).querySelectorAll(scope==='checkout'?'#checkout-form input,#checkout-form select,#delivery-address,#promo-code':'input,select,textarea')].filter(el=>!el.disabled&&!el.readOnly&&allowed[scope].includes(el.id||el.name)&&!/^(password|hidden|file|submit|button|reset)$/i.test(el.type));
 const key=el=>el.id||el.name;
 function snapshot(scope,node){return fields(scope,node).filter(el=>el.type!=='radio'||el.checked).map(el=>({key:key(el),value:el.value,type:el.type,checked:!!el.checked}));}
 function restore(scope,node){const saved=vault.get(owner,scope);if(!saved)return;restoring=true;try{
  for(const field of saved){const el=fields(scope,node).find(el=>key(el)===field.key&&(el.type!=='radio'||el.value===field.value));if(!el)continue;
   if(el.tagName==='SELECT'&&![...el.options].some(o=>o.value===field.value))continue;
   const check=/^(checkbox|radio)$/.test(el.type),changed=check?el.checked!==field.checked:el.value!==field.value;
   if(check)el.checked=field.checked;else el.value=field.value;
   if(changed){el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}
  }
 }finally{restoring=false;}}
 function scan(){if(owner===null||document.documentElement.hasAttribute('data-render-pending'))return;
  for(const [scope,selector] of Object.entries(selectors)){const node=document.querySelector(selector);if(!node||controllers.get(scope)===node)continue;
   if(scope==='checkout'&&!document.querySelector('#checkout-items .summary-item'))continue;
   if(scope==='profile'&&!root.DMSCustomer?.id)continue;
   controllers.set(scope,node);restore(scope,node);
  }
 }
 const api=root.DMSFormDrafts={clear(scope){vault.clear(owner,scope);},clearAll(){vault.clearAll();}};
 const edit=e=>{if(restoring)return;if(owner===null){for(const [scope,selector] of Object.entries(selectors)){const node=document.querySelector(selector);if(node&&fields(scope,node).includes(e.target))earlyEdits.set(scope,snapshot(scope,node));}return;}scan();for(const [scope,node] of controllers)if(node.isConnected&&fields(scope,node).includes(e.target))vault.save(owner,scope,snapshot(scope,node));};
 document.addEventListener('input',edit,true);document.addEventListener('change',edit,true);
 document.addEventListener('reset',e=>{for(const [scope,node] of controllers)if(e.target===node||node.contains(e.target))api.clear(scope);},true);
 // Resolve identity before restoring; a draft from another account is never shown.
 Promise.resolve(root.DMSCustomerSessionReady).then(session=>{owner=String(session?.customer?.id||root.DMSCustomer?.id||'guest');for(const [scope,values] of earlyEdits)vault.save(owner,scope,values);earlyEdits.clear();scan();new MutationObserver(scan).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['data-render-pending']});}).catch(()=>{});
 root.addEventListener('pageshow',e=>{if(e.persisted)for(const [scope,node] of controllers)if(node.isConnected)restore(scope,node);});
})(typeof window==='undefined'?null:window,function(){
 'use strict';const prefix='dms-form-draft-v1:',ttl=30*60*1000;
 // All fields are explicitly allowlisted on both write and read, including imported data.
 const allowed={checkout:['customer-type','customer-name','customer-phone','customer-email','customer-company','customer-billing','delivery-method','delivery-address','promo-code','payment'],profile:['type','name','phone','company','billingAddress','address'],call:['name','phone','note'],chat:['name','body']};
 const clean=(scope,fields)=>Array.isArray(fields)?fields.filter(f=>f&&allowed[scope]?.includes(f.key)&&typeof f.value==='string'&&f.value.length<=1000&&!/password|hidden|file/i.test(f.type||'')).map(f=>({key:f.key,value:f.value,type:f.type,checked:f.checked===true})):[];
 return function(storage,now=Date.now){
  const key=(owner,scope)=>prefix+encodeURIComponent(String(owner))+':'+scope;
  const remove=k=>{try{storage.removeItem(k);}catch{}};
  const api={save(owner,scope,fields){if(owner==null||!Array.isArray(allowed[scope]))return;try{storage.setItem(key(owner,scope),JSON.stringify({time:now(),fields:clean(scope,fields)}));}catch{}},get(owner,scope){if(owner==null||!Array.isArray(allowed[scope]))return null;const k=key(owner,scope);try{const d=JSON.parse(storage.getItem(k)||'null');if(!d||!Number.isFinite(d.time)||now()-d.time>ttl||d.time>now()){remove(k);return null;}return clean(scope,d.fields);}catch{remove(k);return null;}},clear(owner,scope){remove(key(owner,scope));},clearAll(){try{for(let i=storage.length-1;i>=0;i--){const k=storage.key(i);if(k?.startsWith(prefix))remove(k);}}catch{}}};
  // Expired records must not linger just because their form was not revisited.
  try{for(let i=storage.length-1;i>=0;i--){const k=storage.key(i);if(!k?.startsWith(prefix))continue;try{const d=JSON.parse(storage.getItem(k));if(!d||!Number.isFinite(d.time)||now()-d.time>ttl||d.time>now())remove(k);}catch{remove(k);}}}catch{}
  return api;
 };
});
