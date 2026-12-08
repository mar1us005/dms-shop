import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.mjs';

const env = { DB: { prepare(sql) {
  assert.equal(sql, 'SELECT 1 AS ok');
  return { async first() { return { ok: 1 }; } };
} } };

test('D1 health does not claim storefront readiness', async () => {
  const response = await worker.fetch(new Request('https://dms.example/healthz'), env);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, stage: 'migration-foundation', storefrontReady: false });
  assert.equal(response.headers.get('cache-control'), 'no-store');
});
test('Unconfigured database fails closed without internal diagnostics', async () => {
  const response = await worker.fetch(new Request('https://dms.example/healthz'), {});
  assert.equal(response.status, 503);
  assert.equal((await response.json()).ok, false);
});
test('Private files, admin routes and mutations are not exposed', async () => {
  for (const route of ['/', '/admin.html', '/api/admin/state', '/data/demotrade.sqlite', '/.env']) {
    const response = await worker.fetch(new Request('https://dms.example' + route), env);
    assert.equal(response.status, 503);
  }
  const response = await worker.fetch(new Request('https://dms.example/healthz', { method: 'POST' }), env);
  assert.equal(response.status, 503);
});
test('HEAD has no body', async () => {
  const response = await worker.fetch(new Request('https://dms.example/healthz', { method: 'HEAD' }), env);
  assert.equal(response.status, 200);
  assert.equal(await response.text(), '');
});
