'use strict';
module.exports=p=>{
 const s=p.accentSupplier;if(!s||s.id!==p.accentId)return null;
 const money=v=>Number.isFinite(v)&&v>=0&&v<=1e8?v:null;
 const qty=v=>Number.isSafeInteger(v)&&v>=0&&v<=1e8?v:null;
 return {id:p.accentId,article:typeof s.article==='string'?s.article.slice(0,200):'',costUsd:money(s.costUsd),onlineMdl:money(s.onlineMdl),recommendedMdl:money(s.recommendedMdl),promo:money(s.promo),promoCurrency:typeof s.promoCurrency==='string'?s.promoCurrency.slice(0,10):'',quantity:qty(s.quantity),outsideQuantity:qty(s.outsideQuantity),syncedAt:typeof s.syncedAt==='string'&&Number.isFinite(Date.parse(s.syncedAt))?new Date(s.syncedAt).toISOString():null};
};
