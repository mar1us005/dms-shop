const assert=require('node:assert/strict');
const zlib=require('node:zlib');
const {sendBytes,sendJson}=require('../src/http-cache.cjs');
function send(bytes,headers={},method='GET',etag='same-tag'){
  const result={};
  sendBytes({url:'/test.css',headers,method},{writeHead(status,h){result.status=status;result.headers=h;},end(body){result.body=body;}},{bytes,type:'text/css',etag});
  return result;
}
const a=Buffer.from('a'.repeat(4096)),b=Buffer.from('b'.repeat(4096));
for(const value of ['gzip;q=0','gzip;q=invalid','identity','br;q=0, gzip;q=0']){
  const result=send(a,{'accept-encoding':value});
  assert.equal(result.headers['Content-Encoding'],undefined,value);
  assert.deepEqual(result.body,a);
}
for(const value of ['gzip','GZIP; q=0.5','br;q=0.2, gzip;q=0.8']){
  assert.deepEqual(zlib.gunzipSync(send(a,{'accept-encoding':value}).body),a);
}
assert.deepEqual(zlib.gunzipSync(send(b,{'accept-encoding':'gzip'}).body),b,'same tag must not reuse a different compressed asset');
for(const value of ['br','gzip, deflate, br','br, gzip;q=0','*;q=1, gzip;q=0']){
  const result=send(a,{'accept-encoding':value});
  assert.equal(result.headers['Content-Encoding'],'br',value);
  assert.deepEqual(zlib.brotliDecompressSync(result.body),a);
}
{
  const result={};const data={products:Array.from({length:200},(_,i)=>({id:i,name:'Produs '+i}))};
  sendJson({headers:{'accept-encoding':'gzip, br'},method:'GET'},{writeHead(status,h){result.status=status;result.headers=h;},end(body){result.body=body;}},201,data);
  assert.equal(result.status,201);assert.equal(result.headers['Content-Encoding'],'br');assert.equal(result.headers['Cache-Control'],'no-store');assert.equal(result.headers.Vary,'Accept-Encoding');
  assert.deepEqual(JSON.parse(zlib.brotliDecompressSync(result.body)),data);assert.equal(result.headers['Content-Length'],result.body.length);
  const plain={};sendJson({headers:{},method:'GET'},{writeHead(status,h){plain.headers=h;},end(body){plain.body=body;}},200,data);
  assert.equal(plain.headers['Content-Encoding'],undefined);assert.deepEqual(JSON.parse(plain.body),data);
}
let reads=0;
for(const tag of ['"same-tag"','W/"same-tag"','"old", "same-tag"','*']){
  const result=send(()=>{reads++;return a;},{'if-none-match':tag});
  assert.equal(result.status,304);
  assert.equal(result.body,undefined);
  assert.equal(result.headers.Vary,'Accept-Encoding');
}
assert.equal(reads,0,'304 must not read the file');
const head=send(a,{'accept-encoding':'gzip'},'HEAD');
assert.equal(head.body,undefined);
assert.equal(head.headers['Content-Length'],send(a,{'accept-encoding':'gzip'}).headers['Content-Length']);
console.log('PASS HTTP cache: br/gzip negotiation, compressed JSON, encoding quality, collision isolation, wildcard/weak validators, lazy 304 reads and HEAD.');
