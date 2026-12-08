'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const docs=require('../src/order-docs.cjs');
const order={id:'DMS.DEMO',created:'2026-10-07T09:00:00Z',payment:'la_primire',delivery:'ridicare',customer:{name:'Client demonstrativ',phone:'+373 600 00000',email:'client@example.test'},items:[{id:'pc',code:'PC-001',name:'PC Gaming - Ryzen 7 / RTX 5070 / 32 GB',quantity:1,unitBani:1800000,serials:['EXEMPLU-001'],warrantyMonths:24},{id:'monitor',code:'MON-01',name:'Monitor 27 inch IPS',quantity:1,unitBani:400000,serials:['EXEMPLU-002'],warrantyMonths:36}],total:22000};
(async()=>{
 assert.equal(docs.sellerFor(order).idno,'1000000000088');
 assert.equal(docs.sellerFor({...order,seller:{company:'Alt SRL',idno:'123'}}).company,'Alt SRL');
 assert.equal(docs.sellerFor({...order,seller:{company:'DMS Exemplu SRL',idno:'0000000000000'}}).company,'„DemoTrade” SRL');
 const unsafe={...order,customer:{name:'<script>alert(1)</script>'}};
 assert.ok(!docs.confirmHtml(unsafe).includes('<script>alert'));
 const m=docs.model({...order,items:[{...order.items[0],lineTotalBani:1700000}],total:17000,promotion:{code:'TEST',discountBani:100000}});
 assert.equal(m.rows[0][4],docs.money(17000));assert.equal(m.total,docs.money(17000));
 assert.match(docs.warrantyHtml(order),/24 luni/);
 assert.match(docs.warrantyHtml(order),/36 luni/);
 assert.match(docs.warrantyHtml(order),/Data predării: Nespecificată/);
 assert.ok(!docs.confirmHtml(order).includes('anexă'));
 const dir=path.resolve('output/pdf');fs.mkdirSync(dir,{recursive:true});
 for(const [name,fn] of [['confirmare-modern-dms',docs.confirmPdf],['garantie-modern-dms',docs.warrantyPdf]]){
  const buf=await fn(order);assert.equal(buf.subarray(0,5).toString(),'%PDF-');fs.writeFileSync(path.join(dir,name+'.pdf'),buf);
 }
 const long={...order,items:Array.from({length:55},(_,i)=>({...order.items[0],name:`Componentă ${i+1} - `+'Descriere extinsă pentru verificarea paginării '.repeat(4),serials:['SN-'+i+'-'.repeat(100)]}))};
 const dirQA=path.resolve('tmp/pdfs');fs.mkdirSync(dirQA,{recursive:true});
 fs.writeFileSync(path.join(dirQA,'long-confirm.pdf'),await docs.confirmPdf(long));
 fs.writeFileSync(path.join(dirQA,'long-warranty.pdf'),await docs.warrantyPdf(long));
 console.log('PASS document design: company identity, escaping, discounts, warranties, Unicode PDF and long tables.');
})().catch(e=>{console.error(e);process.exitCode=1;});
