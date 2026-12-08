import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.mjs';

const catalog={products:[{id:10001,name:'Test',price:200,stock:2}],nomenclator:{categories:[]}};
function environment(){return {PREVIEW_MODE:'1',ASSETS:{fetch:async()=>new Response('asset')},DB:{prepare(sql){assert.equal(sql,'SELECT content_type, body FROM preview_documents WHERE path=?');return {bind(path){return{first:async()=>path==='/api/products'?{content_type:'application/json',body:JSON.stringify(catalog)}:null};}};}}};}
test('Catalog and product details use a bound D1 query',async()=>{
 for(const path of ['/api/products','/api/products/10001']){
  const response=await worker.fetch(new Request('https://example.test'+path),environment());
  assert.equal(response.status,200);assert.equal(response.headers.get('x-robots-tag'),'noindex, nofollow');
  const body=await response.json();assert.equal(body.product?.id??body.products[0].id,10001);
 }
});
test('Missing products and unimported documents are not successful responses',async()=>{
 assert.equal((await worker.fetch(new Request('https://example.test/api/products/999'),environment())).status,404);
 assert.equal((await worker.fetch(new Request('https://example.test/api/homepage'),environment())).status,503);
});
test('Preview blocks admin, orders, authentication and every write',async()=>{
 for(const path of ['/admin.html','/api/admin/state','/checkout.html','/account.html','/api/orders']){
  assert.equal((await worker.fetch(new Request('https://example.test'+path),environment())).status,503);
 }
 assert.equal((await worker.fetch(new Request('https://example.test/api/orders',{method:'POST'}),environment())).status,503);
});
test('Preview assets receive CSP, noindex and HEAD semantics',async()=>{
 const response=await worker.fetch(new Request('https://example.test/',{method:'HEAD'}),environment());
 assert.equal(response.status,200);assert.equal(await response.text(),'');
 assert.ok(response.headers.get('content-security-policy').includes("frame-ancestors 'none'"));
});
test('Root serves index explicitly without changing query parameters',async()=>{
 const env=environment();
 env.ASSETS.fetch=async request=>{
  assert.equal(new URL(request.url).pathname,'/index.html');
  assert.equal(new URL(request.url).search,'?test=1');
  return new Response('home');
 };
 assert.equal(await (await worker.fetch(new Request('https://example.test/?test=1'),env)).text(),'home');
});
