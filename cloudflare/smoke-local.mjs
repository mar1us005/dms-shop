import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import compatibility from '../src/compatibility.cjs';

// Only the known local emulator or this project's public preview; no order writes.
const origin = process.argv.includes('--published')
  ? 'https://your-worker.example.workers.dev'
  : 'http://127.0.0.1:8787';
const current = JSON.parse(await fs.readFile(new URL('./generated/current.json', import.meta.url)));
const manifest = JSON.parse(await fs.readFile(path.join(current.directory, 'manifest.json')));
let checked = 0;
async function check(route, status = 200, options) {
  const response = await fetch(origin + route, { ...options, redirect: 'manual', signal: AbortSignal.timeout(15000) });
  assert.equal(response.status, status, route);
  assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow', route);
  checked++;
  return response;
}
const home = await (await check('/')).text();
assert.match(home, /Previzualizare Cloudflare/);
const catalog = await (await check('/api/products')).json();
assert.ok(catalog.products.length > 0);
assert.equal(catalog.revision, current.revision);
for (const route of ['/api/nomenclator', '/api/homepage', '/api/site-content', '/api/business', '/api/contact', '/api/bundles', '/storefront-theme.css', '/api/customer/session']) await check(route);
for (const product of catalog.products) {
  const detail = await (await check('/api/products/' + product.id)).json();
  assert.deepEqual(detail.product, product);
}
const adminEnabled=(await fetch(origin+'/api/auth/status')).ok;
for (const route of manifest) {
  if(route==='/admin.html')continue;
  const response = await check(route);
  const actual = Buffer.from(await response.arrayBuffer());
  const expected = await fs.readFile(path.join(current.directory, 'assets', route.slice(1)));
  assert.deepEqual(actual, expected, route);
}
await check('/admin.html',adminEnabled?302:503);
for (const route of ['/account.html', '/checkout.html', '/api/orders']) await check(route, 503);
if(adminEnabled)await check('/api/admin/site-content',401);
await check('/api/orders', 503, {method:'POST'});
await check('/api/products/999999999', 404);
await check('/not-a-real-file.xyz', 404);
assert.equal(await (await check('/', 200, {method:'HEAD'})).text(), '');
const nomenclator = await (await check('/api/nomenclator')).json();
const selections = [{}, {cpu:999999999}];
for (const product of catalog.products.filter(p => ['cpu','board','ram','gpu','ssd','psu','case','cooler'].includes(p.type)).slice(0,30)) selections.push({[product.type]:product.id});
for (const selection of selections) {
  const result=await (await check('/api/configuration/validate',200,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({selection,cart:{}})})).json();
  assert.deepEqual(result,compatibility.evaluate(selection,catalog.products,{},nomenclator));
}
await check('/api/configuration/validate',403,{method:'POST',headers:{origin:'https://other.example','content-type':'application/json'},body:'{"selection":{}}'});
console.log(JSON.stringify({ok:true, requests:checked, products:catalog.products.length, assets:manifest.length, revision:catalog.revision}));
