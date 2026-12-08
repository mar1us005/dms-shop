const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'demotrade-bundles-'));
const base = 'http://127.0.0.1:3092';
const server = spawn(process.execPath, ['server.cjs'], {
  cwd: path.resolve(__dirname, '..'),
  env: { ...process.env, PORT: '3092', DEMOTRADE_DB: path.join(dir, 'test.sqlite') },
  stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true
});
(async () => {
  try {
    await new Promise((resolve, reject) => { server.stdout.once('data', resolve); server.once('error', reject); });
    const send = (route, data, method = 'POST', cookie = '', key = crypto.randomUUID()) => fetch(base + route, {
      method, headers: { Origin: base, 'Content-Type': 'application/json', Cookie: cookie, 'Idempotency-Key': key }, body: JSON.stringify(data)
    });
    const setup = await send('/api/auth/setup', { username: 'bundles.test', password: 'Bundles-test-password-123' });
    assert.equal(setup.status, 201);
    const cookie = setup.headers.get('set-cookie').split(';')[0];
    const get = async route => {
      const response = await fetch(base + route, { headers: { Cookie: cookie } });
      assert.equal(response.status, 200, route);
      return response.json();
    };
    const stocks = async () => (await get('/api/admin/inventory')).products.filter(p => [1, 2, 11].includes(p.id)).map(p => p.available);
    const data = { name: 'Pachet test cu cadou', enabled: true, revision: 0, priceBani: 1000001, parts: [
      { productId: 1, quantity: 2, gift: false }, { productId: 2, quantity: 3, gift: false }, { productId: 11, quantity: 1, gift: true }
    ] };
    assert.equal((await send('/api/admin/bundles', data, 'PUT')).status, 401);
    const savedResponse = await send('/api/admin/bundles', data, 'PUT', cookie);
    assert.equal(savedResponse.status, 200);
    const saved = await savedResponse.json();
    assert.equal((await send('/api/admin/bundles', { ...data, id: saved.id }, 'PUT', cookie)).status, 409);
    const quote = (await get('/api/bundles')).bundles[0];
    assert.equal(quote.totalBani, 1000001);
    assert.equal(quote.items.reduce((sum, p) => sum + p.lineTotalBani, 0), quote.totalBani);
    assert.equal(quote.items.find(p => p.gift).lineTotalBani, 0);
    const payload = {
      customer: { type: 'fizica', name: 'Client Test', phone: '060000000', email: 'test@example.test' },
      delivery: 'ridicare', address: '', bundle: { id: quote.id, revision: quote.revision, totalBani: quote.totalBani }
    };
    assert.equal((await send('/api/orders', { ...payload, bundle: { ...payload.bundle, totalBani: 1 } })).status, 400);
    const key = crypto.randomUUID();
    const placed = await send('/api/orders', payload, 'POST', '', key);
    assert.equal(placed.status, 201);
    const order = await placed.json();
    assert.equal(order.total, 10000.01);
    assert.equal((await send('/api/orders', payload, 'POST', '', key)).status, 200);
    const stored = (await get('/api/admin/orders')).orders[0];
    assert.equal(stored.items.length, 3);
    assert.equal(stored.items.find(p => p.gift).quantity, 1);
    assert.deepEqual(await stocks(), [5, 8, 20]);
    const change = (id, status) => send('/api/admin/orders/' + id, { status }, 'PATCH', cookie);
    assert.equal((await change(order.id, 'procesare')).status, 200);
    assert.deepEqual(await stocks(), [5, 8, 20]);
    assert.equal((await change(order.id, 'finalizat')).status, 200);
    assert.deepEqual(await stocks(), [3, 5, 19]);
    assert.equal((await change(order.id, 'finalizat')).status, 200);
    assert.deepEqual(await stocks(), [3, 5, 19]);

    // If the gift runs out, completion must not partially consume the paid products.
    const secondResponse = await send('/api/orders', payload);
    assert.equal(secondResponse.status, 201);
    const second = await secondResponse.json();
    const state = await get('/api/admin/state');
    state.products.find(p => p.id === 11).stockOwn = 0;
    assert.equal((await send('/api/admin/state', state, 'PUT', cookie)).status, 200);
    assert.equal((await get('/api/bundles')).bundles[0].available, false);
    assert.equal((await change(second.id, 'finalizat')).status, 409);
    assert.deepEqual(await stocks(), [3, 5, 0]);
    const failed = (await get('/api/admin/orders')).orders.find(o => o.id === second.id);
    assert.equal(failed.status, 'nou');
    assert.equal(failed.stockAdjustments.length, 0);
    assert.equal((await send('/api/orders', payload)).status, 400);
    assert.equal((await send('/api/admin/bundles', { ...data, parts: [data.parts[0], data.parts[0]] }, 'PUT', cookie)).status, 400);
    assert.equal((await send('/api/admin/bundles', { ...data, parts: data.parts.map(p => ({ ...p, gift: true })) }, 'PUT', cookie)).status, 400);
    assert.equal((await send('/api/admin/bundles', { ...data, id: saved.id, revision: 1, enabled: false }, 'PUT', cookie)).status, 200);
    assert.equal((await get('/api/bundles')).bundles.length, 0);
    assert.equal((await send('/api/orders', payload)).status, 400);
    console.log('PASS pachete: total exact, cadou zero, revizii, idempotentă, finalizare inclusiv cadou, rollback atomic la epuizare și dezactivare.');
  } finally { server.kill(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
