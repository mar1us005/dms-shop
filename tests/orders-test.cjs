const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'demotrade-orders-'));
const base = 'http://127.0.0.1:3097';
const server = spawn(process.execPath, ['server.cjs'], {
  cwd: path.resolve(__dirname, '..'),
  env: { ...process.env, PORT: '3097', DEMOTRADE_DB: path.join(dir, 'test.sqlite') },
  stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true
});

(async () => {
  try {
    await new Promise((resolve, reject) => { server.stdout.once('data', resolve); server.once('error', reject); });
    const send = (route, data, method = 'POST', cookie = '', key = crypto.randomUUID()) => fetch(base + route, {
      method, headers: { Origin: base, 'Content-Type': 'application/json', Cookie: cookie, 'Idempotency-Key': key }, body: JSON.stringify(data)
    });
    const setup = await send('/api/auth/setup', { username: 'orders.test', password: 'Orders-test-password-123' });
    assert.equal(setup.status, 201);
    const cookie = setup.headers.get('set-cookie').split(';')[0];
    const get = async route => {
      const response = await fetch(base + route, { headers: { Cookie: cookie } });
      assert.equal(response.status, 200, route);
      return response.json();
    };
    const stock = async id => (await get('/api/admin/inventory')).products.find(p => p.id === id).available;
    const order = async id => (await get('/api/admin/orders')).orders.find(o => o.id === id);
    const customer = { type: 'fizica', name: 'Client Demo', phone: '060000000', email: 'demo@example.test' };
    async function make(id, quantity, override = {}) {
      const product = (await get('/api/products')).products.find(p => p.id === id);
      assert.ok(product, `Public product ${id}`);
      const response = await send('/api/orders', {
        customer, delivery: 'ridicare', address: '',
        items: [{ id, quantity, unitBani: Math.round((product.sale ?? product.price) * 100) }], ...override
      });
      const result = await response.json();
      assert.equal(response.status, 201, JSON.stringify(result));
      return result;
    }
    const status = (o, value, extra = {}) => send('/api/admin/orders/' + o.id, { status: value, ...extra }, 'PATCH', cookie);
    async function change(o, value, expected = 200, extra = {}) {
      const response = await status(o, value, extra);
      const result = await response.json();
      assert.equal(response.status, expected, JSON.stringify(result));
      return result;
    }
    const preview = async (rows, zeroMissing = false) => {
      const response = await send('/api/admin/stock-import/preview', { rows, zeroMissing, fileName: 'test.csv' }, 'POST', cookie);
      assert.equal(response.status, 200);
      return response.json();
    };
    const apply = plan => send('/api/admin/stock-import/apply', { token: plan.token }, 'POST', cookie);

    assert.equal((await send('/api/orders', { customer, delivery: 'ridicare', items: [{ id: 1, quantity: 1, unitBani: 1 }] })).status, 400);
    assert.equal((await send('/api/orders', { customer, delivery: 'curier', items: [{ id: 1, quantity: 1, unitBani: 1 }] })).status, 400);

    // New and processing orders do not consume stock; completion does, exactly once.
    const a = await make(1, 2);
    assert.equal(await stock(1), 5);
    assert.equal((await change(a, 'procesare')).status, 'procesare');
    assert.equal(await stock(1), 5);
    await change(a, 'finalizat', 409, { expectedStatus: 'nou' });
    assert.equal(await stock(1), 5);
    assert.equal((await change(a, 'finalizat')).stockCommitted, true);
    assert.equal(await stock(1), 3);
    await change(a, 'finalizat');
    assert.equal(await stock(1), 3);
    assert.equal((await order(a.id)).stockAdjustments[0].state, 'finalized');
    await change(a, 'procesare');
    assert.equal(await stock(1), 5);
    await change(a, 'finalizat');
    assert.equal(await stock(1), 3);
    assert.equal((await change(a, 'anulat')).stockCommitted, false);
    assert.equal(await stock(1), 5);
    await change(a, 'anulat');
    assert.equal(await stock(1), 5);
    await change(a, 'nou', 409);
    assert.equal((await order(a.id)).stockAdjustments[0].state, 'released');

    // Competing completions cannot consume the same stock twice.
    const b = await make(2, 5), c = await make(2, 5);
    const concurrent = await Promise.all([status(b, 'finalizat'), status(c, 'finalizat')]);
    assert.deepEqual(concurrent.map(r => r.status).sort(), [200, 409]);
    assert.equal(await stock(2), 3);
    const loser = concurrent[0].status === 409 ? b : c;
    assert.equal((await order(loser.id)).status, 'nou');
    assert.equal((await order(loser.id)).stockAdjustments.length, 0);
    await change(loser, 'anulat');
    assert.equal(await stock(2), 3);

    // Imports replace reported stock; processing has no temporary deduction to reconcile.
    const d = await make(3, 1);
    await change(d, 'procesare');
    assert.equal(await stock(3), 4);
    const plan = await preview([{ code: 'PI-0003', quantity: 3 }]);
    assert.equal(plan.reconciledQuantity, 0);
    assert.equal((await apply(plan)).status, 200);
    assert.equal((await apply(plan)).status, 409);
    assert.equal(await stock(3), 3);
    await change(d, 'finalizat');
    assert.equal(await stock(3), 2);
    assert.equal((await apply(await preview([{ code: 'PI-0003', quantity: 2 }]))).status, 200);
    await change(d, 'finalizat');
    assert.equal(await stock(3), 2);

    const e = await make(4, 1);
    await change(e, 'procesare');
    await change(e, 'anulat');
    assert.equal(await stock(4), 12);

    const f = await make(5, 1);
    const stale = await preview([{ code: 'PI-0005', quantity: 8 }]);
    await change(f, 'finalizat');
    assert.equal((await apply(stale)).status, 409);
    assert.equal(await stock(5), 9);
    assert.equal((await apply(await preview([{ code: 'PI-0001', quantity: 4 }]))).status, 200);
    assert.equal(await stock(1), 4);
    assert.equal(await stock(5), 9);
    const state = await get('/api/admin/state');
    state.products[0].name = 'Nume modificat';
    assert.equal((await send('/api/admin/state', state, 'PUT', cookie)).status, 200);
    assert.equal(await stock(5), 9);

    const unknown = await preview([{ code: 'UNKNOWN', quantity: 1 }]);
    assert.equal(unknown.updatedProducts, 0);
    assert.equal(unknown.skippedCount, 1);
    assert.equal(unknown.changes.length, 0);
    assert.equal((await fetch(base + '/api/admin/orders')).status, 401);
    assert.equal((await send('/api/admin/stock-import/apply', { token: 'x' })).status, 401);
    const company = await make(6, 1, { customer: {
      ...customer, type: 'juridica', company: 'Companie Test', idno: '1234567890123',
      billingAddress: 'Adresă de facturare', bank: 'Banca Test', iban: 'MD00TEST0000000000000000', bankCode: 'TESTMD00', vatCode: '1234567'
    } });
    assert.equal((await order(company.id)).payment, 'efactura');
    console.log('PASS comenzi: procesare fără scădere, finalizare atomică, concurență, idempotentă, restituire, anulare, import parțial, previzualizare expirată, persoane juridice și acces privat.');
  } finally { server.kill(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
