'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../public/bundle-cart.js'),'utf8');
const calculation=source.match(/const savingBani=([^;]+);/)[0];
for(const [total,old,percent] of [[710885,748300,5],[746885,784300,4.8],[790885,828300,4.5]]){
 const context={p:{price:7483,sale:7108.85},S:{price:p=>p.sale??p.price},offer:{totalBani:total}};
 vm.runInNewContext(calculation+';this.result={savingBani,referenceBani};',context);
 assert.equal(context.result.referenceBani,old);assert.equal(context.result.savingBani,37415);
 assert.equal(Math.round(context.result.savingBani/old*1000)/10,percent);
}
console.log('PASS PC variant display: base saving remains exact; reference and percentage include selected upgrades.');
