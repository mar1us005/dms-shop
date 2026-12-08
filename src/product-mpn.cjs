'use strict';
function fromAccent(specs,article){
 const values=[...new Set((specs||[]).filter(s=>/^(part\s*number|mpn|p\s*\/\s*n|cod producător|cod producator)$/i.test(String(s.label).trim())).map(s=>String(s.value||'').trim()).filter(Boolean))];
 const code=values.length===1?values[0]:values.length===0?String(article||'').trim():'';
 return code.length<=200&&!/[\u0000-\u001f]/.test(code)?code:'';
}
function fill(p,specs,article){
 if(p.assembly||String(p.mpn||'').trim())return false;
 const value=fromAccent(specs,article);if(!value)return false;p.mpn=value;return true;
}
module.exports={fromAccent,fill};
