const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const root = path.resolve(__dirname, '..');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'dms-rail-icon-'));
const base = 'http://127.0.0.1:3117';
const nodeBin = fs.existsSync(path.join(root, '.runtime', 'node.exe'))
  ? path.join(root, '.runtime', 'node.exe')
  : process.execPath;
const child = spawn(nodeBin, [path.join(root, 'server.cjs')], {
  cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, PORT: '3117', DEMOTRADE_HOST: '127.0.0.1', DEMOTRADE_DB: path.join(temporary, 'test.sqlite') }
});

async function run() {
  try {
    await once(child.stdout, 'data');
    const setup = await fetch(base + '/api/auth/setup', {
      method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'icon.test', password: 'Icon-test-only-12345' })
    });
    assert.equal(setup.status, 201);
    const cookie = setup.headers.get('set-cookie').split(';')[0];
    const headers = { Cookie: cookie, Origin: base, 'Content-Type': 'application/json' };

    const pub0 = await (await fetch(base + '/api/homepage')).json();
    assert.equal(pub0.rail[0].icon, 'case');
    assert.equal(pub0.rail[1].icon, 'peripheral');

    const state = await (await fetch(base + '/api/admin/state', { headers })).json();
    assert.equal(state.homepage.rail[0].icon, 'case');
    state.homepage.rail[0].icon = 'gpu';
    state.homepage.rail[1].icon = 'mouse';
    const saved = await fetch(base + '/api/admin/state', { method: 'PUT', headers, body: JSON.stringify(state) });
    assert.equal(saved.status, 200);
    const afterSave = await saved.json();

    const pub = await (await fetch(base + '/api/homepage')).json();
    assert.equal(pub.rail[0].icon, 'gpu');
    assert.equal(pub.rail[1].icon, 'mouse');

    const bad = structuredClone(afterSave);
    bad.homepage.rail[0].icon = 'not-a-real-icon';
    const savedBad = await fetch(base + '/api/admin/state', { method: 'PUT', headers, body: JSON.stringify(bad) });
    assert.equal(savedBad.status, 200);
    const pubBad = await (await fetch(base + '/api/homepage')).json();
    assert.equal(pubBad.rail[0].icon, 'case');

    const adminHtml = await (await fetch(base + '/admin.html', { headers })).text();
    const designSrc=adminHtml.match(/src="(admin-design\.js(?:\?[^" ]*)?)"/)?.[1];
    assert.ok(designSrc,'Admin includes its actual design editor asset');
    assert.ok(adminHtml.includes('category-icons.js'));
    const designJs = await (await fetch(base + '/'+designSrc, { headers })).text();
    assert.ok(designJs.includes('data-rail-icon'));
    assert.ok(designJs.includes('function iconBlock'));
    assert.ok(designJs.includes('design-pane-rail'));
    assert.ok(designJs.includes('iconBlock(`${prefix}.icon`'));
    const railEditor=designJs.slice(designJs.indexOf('function railEditor('),designJs.indexOf('function stageHtml('));
    assert.ok(railEditor.includes('imageBlock(`rail-${tile.id}`)'),'Keep existing rail image uploads alongside alternative icon selection');
    assert.ok(railEditor.includes('Iconiță alternativă'));

    console.log('PASS rail icons: defaults, save/load, invalid fallback, admin picker markup.');
    if (process.argv.includes('--serve')) {
      console.log('TEST PREVIEW: http://127.0.0.1:3117/admin.html | icon.test / Icon-test-only-12345');
      await new Promise(resolve => { process.once('SIGINT', resolve); process.once('SIGTERM', resolve); });
    }
  } finally {
    if (child.exitCode === null) { const exited = once(child, 'exit'); child.kill(); await exited; }
    fs.rmSync(temporary, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
