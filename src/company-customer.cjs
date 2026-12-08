'use strict';
// Shared by public checkout and both administrative editing/creation paths.
module.exports=function companyCustomer(c,email=c.email){
 const text=(value,min,max)=>typeof value==='string'&&value.trim().length>=min&&value.length<=max;
 if(!text(email,3,180)||!/^\S+@\S+\.\S+$/.test(email)||!text(c.company,2,180)||!/^\d{13}$/.test(String(c.idno||'').trim())||!text(c.billingAddress,5,300))throw Error('Completează compania, codul fiscal de 13 cifre, adresa de facturare și e-mailul.');
 const out={company:c.company.trim(),idno:String(c.idno).trim(),billingAddress:c.billingAddress.trim()};
 for(const [field,min,max,label] of [['bank',2,120,'Banca'],['iban',15,34,'IBAN'],['bankCode',2,20,'Codul băncii'],['vatCode',2,40,'Codul TVA']]){
  const value=c[field];
  if(value!==undefined&&value!==null&&(typeof value!=='string'||value.trim()&&!text(value,min,max)))throw Error(label+' nu este valid. Completează corect sau lasă câmpul opțional gol.');
  out[field]=typeof value==='string'?value.trim():'';
 }
 out.iban=out.iban.toUpperCase();return out;
};
