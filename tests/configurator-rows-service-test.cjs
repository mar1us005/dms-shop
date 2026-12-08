'use strict';
// „Încă un rând” (RAM/stocare) și serviciul de asamblare: validare pe server, totaluri și comenzi. Rulează pe o bază temporară.
const { spawn } = require('node:child_process');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
const assert = require('node:assert/strict');
const Extra = require('../public/config-extras.js');

// Unitar: rânduri suplimentare
const nom = { subcategories: [{ id: 1, typeKey: 'board' }, { id: 2, typeKey: 'ram' }, { id: 3, typeKey: 'ssd' }, { id: 4, typeKey: 'cpu' }],
  configurator: { steps: [{ id: 'b', name: 'Placă de bază', subcategoryId: 1 }, { id: 'r', name: 'RAM', subcategoryId: 2 }, { id: 's', name: 'Stocare', subcategoryId: 3 }, { id: 'c', name: 'Procesor', subcategoryId: 4 }] } };
const products = [
  { id: 10, name: 'Placă 2 sloturi', subcategoryId: 1, price: 100, stock: 5, technical: { ramSlots: 2 } },
  { id: 20, name: 'Kit 1x16', subcategoryId: 2, price: 50, stock: 5, technical: { modules: 1 } },
  { id: 21, name: 'Kit 2x8', subcategoryId: 2, price: 60, stock: 5, technical: { modules: 2 } },
  { id: 30, name: 'SSD 1TB', subcategoryId: 3, price: 80, stock: 1 },
  { id: 31, name: 'SSD 2TB', subcategoryId: 3, price: 120, stock: 3 },
  { id: 40, name: 'CPU', subcategoryId: 4, price: 200, stock: 3 }
];
const base = { errors: [], warnings: [], missing: [], items: [{ id: 10, quantity: 1, unitBani: 10000 }, { id: 20, quantity: 1, unitBani: 5000 }, { id: 30, quantity: 1, unitBani: 8000 }], total: 230, canAdd: true };
const selection = { b: 10, r: 20, s: 30 };
assert.deepEqual(Extra.evaluateRows(base, {}, selection, products, {}, nom), base, 'No rows leaves the result untouched');
let r = Extra.evaluateRows(base, { r: [20] }, selection, products, {}, nom);
assert.equal(r.total, 280); assert.equal(r.canAdd, true); assert.equal(r.items.at(-1).row, 'r');
r = Extra.evaluateRows(base, { r: [21] }, selection, products, {}, nom);
assert.equal(r.canAdd, false); assert.match(r.errors.join(' '), /2 sloturi RAM, iar configurația are 3 module/);
r = Extra.evaluateRows(base, { s: [30] }, selection, products, {}, nom);
assert.match(r.errors.join(' '), /SSD 1TB: stoc insuficient/, 'Second unit of the same SSD respects stock');
r = Extra.evaluateRows(base, { s: [31] }, selection, products, {}, nom);
assert.equal(r.canAdd, true); assert.match(r.warnings.join(' '), /M\.2 \/ SATA/);
r = Extra.evaluateRows({ ...base, items: [...base.items, { id: 40, quantity: 1, unitBani: 20000 }], total: 430 }, { c: [40] }, { ...selection, c: 40 }, products, {}, nom);
assert.match(r.warnings.join(' '), /se livrează separat/, 'Extra rows work for every category; non-stackable parts are flagged as separate pieces');
assert.match(Extra.evaluateRows(base, { x: [40] }, selection, products, {}, nom).errors.join(' '), /nu sunt disponibile/, 'Unknown steps are rejected');
assert.match(Extra.evaluateRows(base, { s: [20] }, selection, products, {}, nom).errors.join(' '), /Produs indisponibil/, 'A row must belong to its step');
assert.match(Extra.evaluateRows(base, { s: [31] }, { b: 10, r: 20 }, products, {}, nom).errors.join(' '), /componenta principală/);
assert.throws(() => Extra.rows({ s: [31, 31, 31, 31] }), /invalide/); assert.throws(() => Extra.rows({ s: ['x'] }), /invalide/); assert.throws(() => Extra.rows([]), /invalide/);

// Integrare: taxa de asamblare în comandă și rândurile în validarea publică
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dms-config-rows-'));
const url = 'http://127.0.0.1:3131';
const server = spawn(process.execPath, ['server.cjs'], { cwd: path.resolve(__dirname, '..'), env: { ...process.env, PORT: '3131', DEMOTRADE_HOST: '127.0.0.1', DEMOTRADE_DB: path.join(dir, 'test.sqlite') }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
(async () => {
  try {
    await new Promise((resolve, reject) => { server.stdout.once('data', resolve); server.once('error', reject); });
    const send = (route, data, method = 'POST', cookie = '') => fetch(url + route, { method, headers: { Origin: url, 'Content-Type': 'application/json', Cookie: cookie, 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify(data) });
    const setup = await send('/api/auth/setup', { username: 'rows.test', password: 'Rows-test-password-123' });
    assert.equal(setup.status, 201);
    const cookie = setup.headers.get('set-cookie').split(';')[0];
    const pub = await (await fetch(url + '/api/business')).json();
    assert.equal(pub.assemblyFeeBani, 80000, 'Assembly and testing costs 800 MDL by default');
    const catalog = (await (await fetch(url + '/api/products')).json()).products;
    const product = catalog.find(p => p.stock > 0 && Number.isFinite(p.sale ?? p.price) && !p.assembly);
    const customer = { type: 'fizica', name: 'Client Test', phone: '060000000', email: 'rows@example.test' };
    const item = { id: product.id, quantity: 1, unitBani: Math.round((product.sale ?? product.price) * 100) };
    const plain = await (await send('/api/orders', { customer, delivery: 'ridicare', items: [item], service: 'none' })).json();
    const built = await send('/api/orders', { customer, delivery: 'ridicare', items: [item], service: 'assembly' });
    const builtBody = await built.json();
    assert.equal(built.status, 201, JSON.stringify(builtBody));
    assert.equal(Math.round(builtBody.total * 100) - Math.round(plain.total * 100), 80000, 'The server adds the assembly fee to the order total');
    assert.equal((await send('/api/orders', { customer, delivery: 'ridicare', items: [item], service: 'gratis' })).status, 400, 'Unknown services are rejected');
    const orders = (await (await fetch(url + '/api/admin/orders', { headers: { Cookie: cookie } })).json()).orders;
    const saved = orders.find(o => o.id === builtBody.id);
    assert.equal(saved.service, 'assembly'); assert.equal(saved.assemblyFeeBani, 80000);
    assert.ok(saved.events.some(e => /asamblare și testare/.test(e.text)), 'The order history records the service');
    const quick = await send('/api/contact/call', { name: 'Client Test', phone: '060000000', configuration: { selection: {}, profile: 'custom' } });
    assert.equal(quick.status, 409, 'One-click refuses an empty configuration'); assert.match((await quick.json()).error, /cel puțin o componentă/);
    assert.equal((await send('/api/configuration/validate', { selection: {}, quantities: { x: 0 }, profile: 'custom' })).status, 400, 'Invalid quantities are rejected');
    assert.equal((await send('/api/configuration/validate', { selection: {}, quantities: { x: 11 }, profile: 'custom' })).status, 400, 'Quantities above 10 are rejected');
    assert.equal((await send('/api/contact/call', { name: 'Client Test', phone: '060000000', configuration: { selection: [], profile: 'custom' } })).status, 400, 'One-click rejects malformed configurations');
    const validate = await send('/api/configuration/validate', { selection: {}, rows: { x: ['bad'] }, profile: 'custom' });
    assert.equal(validate.status, 400, 'Malformed rows are rejected by the public validator');
    console.log('PASS configurator rows and assembly: RAM slot and stock limits, step ownership, 800 MDL assembly fee in order totals and history, invalid services and rows rejected, one-click configuration validated on the server.');
  } finally { server.kill(); }
})().catch(error => { console.error(error); server.kill(); process.exitCode = 1; });
