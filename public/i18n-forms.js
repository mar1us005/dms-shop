(()=>{
 'use strict';const I=window.DMSI18n;if(!I)return;
 const key='dms-language-form-transfer',route=()=>location.pathname.replace(/^\/(ro|ru)(?=\/|$)/,'')+location.search;
 const eligible=el=>!el.disabled&&!el.readOnly&&!/^(password|hidden|file|submit|button|reset)$/i.test(el.type)&&!/(password|parol|token|iban|bank|bank-code|card|idno|vat)/i.test((el.name||'')+' '+el.id);
 const controls=()=>[...document.querySelectorAll('input,select,textarea')].filter(eligible);
 const identity=(el,index)=>el.id?'id:'+el.id:'form:'+(el.form?.id||el.form?.dataset.action||el.form?.dataset.view||el.closest?.('[data-view]')?.dataset.view||'')+':'+(el.name||'')+':'+(el.type==='radio'?el.value:el.name?'':index);
 const stateReaders=new Map();
 I.rememberForms=target=>{try{const fields=controls().map((el,i)=>({key:identity(el,i),value:el.value,checked:el.checked,type:el.type})),state=Object.fromEntries([...stateReaders].map(([name,read])=>[name,read()]));sessionStorage.setItem(key,JSON.stringify({route:route(),target,time:Date.now(),fields,state}));}catch{}};
 document.addEventListener('click',e=>{const link=e.target.closest('[data-language-switch] a');if(link&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&link.dataset.language!==I.lang)I.rememberForms(link.dataset.language);},true);
 let transfer;try{transfer=JSON.parse(sessionStorage.getItem(key)||'null');sessionStorage.removeItem(key);}catch{}
 if(transfer&&(transfer.target!==I.lang||transfer.route!==route()||Date.now()-transfer.time>120000))transfer=null;
 // Page-owned, non-sensitive UI state shares the same short-lived, route-scoped transfer.
 I.registerLanguageState=(name,read)=>{stateReaders.set(name,read);return transfer?.state?.[name];};
 const pending=new Map((transfer?.fields||[]).map(f=>[f.key,f]));let restoring=false;
 function restore(){if(restoring||!pending.size)return;if(location.pathname.endsWith('/checkout.html')&&!document.querySelector('#checkout-items .summary-item'))return;restoring=true;try{controls().forEach((el,i)=>{if(el.isConnected===false)return;const id=identity(el,i),field=pending.get(id);if(!field)return;pending.delete(id);const changed=el.value!==field.value||(/^(checkbox|radio)$/.test(el.type)&&el.checked!==field.checked);if(/^(checkbox|radio)$/.test(el.type))el.checked=field.checked;else el.value=field.value;if(changed)el.dispatchEvent(new Event('change',{bubbles:true}));});}finally{restoring=false;}}
 I.ready.then(()=>{restore();if(pending.size){const observer=new MutationObserver(restore);observer.observe(document.body,{childList:true,subtree:true});setTimeout(()=>{observer.disconnect();pending.clear();transfer=null;},10000);}});
 // Localize browser-owned validation hints without weakening any original constraint.
 const own=new WeakSet();document.addEventListener('invalid',e=>{const el=e.target;if(!el.validity||el.validity.customError)return;const v=el.validity;const source=v.valueMissing?'Completează acest câmp.':v.typeMismatch&&el.type==='email'?'Introdu o adresă de email validă.':v.tooShort?'Textul este prea scurt.':v.rangeUnderflow?'Valoarea este mai mică decât minimul permis.':v.rangeOverflow?'Valoarea depășește maximul permis.':'Verifică formatul acestui câmp.';el.setCustomValidity(I.t(source));own.add(el);},true);
 const clear=e=>{const group=e.target.type==='radio'?[...document.querySelectorAll('input[type=radio]')].filter(el=>el.form===e.target.form&&el.name===e.target.name):[e.target];for(const el of group)if(own.has(el)){el.setCustomValidity('');own.delete(el);}};
 document.addEventListener('input',clear,true);document.addEventListener('change',clear,true);
})();
