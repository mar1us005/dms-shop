import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.mjs';
import compatibility from '../../src/compatibility.cjs';

const products=[{id:1,name:'CPU',type:'cpu',stock:2,price:100,technical:{integratedGraphics:true}}];
const nom={configurator:{steps:[{id:'cpu',typeKey:'cpu',required:true,name:'CPU',sort:1}]}};
function env(enabled=true){return {PREVIEW_MODE:'1',DB:{prepare(){return {bind(path){return {first:async()=>({body:JSON.stringify(path==='/api/products'?{products}:path==='/api/nomenclator'?nom:{configurator:enabled})})};}};}}};}
function request(body,headers={}){return new Request('https://example.test/api/configuration/validate',{method:'POST',headers:{origin:'https://example.test','content-type':'application/json',...headers},body:typeof body==='string'?body:JSON.stringify(body)});}
test('Configuration reuses original compatibility and stock rules',async()=>{
 for(const data of [{selection:{}},{selection:{cpu:1}},{selection:{cpu:1},cart:{1:2}},{selection:{cpu:999}}]){
  const response=await worker.fetch(request(data),env());
  assert.equal(response.status,200);
  const {totals,...actual}=await response.json(),expected=compatibility.evaluate(data.selection,products,data.cart||{},nom);
  assert.deepEqual(actual,expected);
  assert.deepEqual(totals,{pc:expected.total,software:0,peripherals:0,furniture:0,accessories:0});
 }
});
test('Configuration rejects foreign origins and non-JSON input',async()=>{
 assert.equal((await worker.fetch(request({selection:{}},{origin:'https://evil.test'}),env())).status,403);
 assert.equal((await worker.fetch(request({selection:{}},{'content-type':'text/plain'}),env())).status,415);
});
test('Configuration rejects malformed, oversized and invalid quantity input',async()=>{
 for(const data of ['{',null,{selection:[]},{selection:{cpu:{}}},{selection:{},cart:[]},{selection:{},cart:{1:-1}},{selection:{},extras:{1:-1}},{selection:{},extras:[]}]){
  assert.equal((await worker.fetch(request(data),env())).status,400);
 }
 assert.equal((await worker.fetch(request(' '.repeat(64001)),env())).status,413);
});
test('Business switch disables configuration and production remains closed',async()=>{
 assert.equal((await worker.fetch(request({selection:{}}),env(false))).status,404);
 const production=env();delete production.PREVIEW_MODE;
 assert.equal((await worker.fetch(request({selection:{}}),production)).status,503);
});
