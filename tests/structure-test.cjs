const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const root = path.resolve(__dirname, '..');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'dms-structure-'));
const base = 'http://127.0.0.1:3102';
const server = spawn(process.execPath, [path.join(root, 'server.cjs')], {
  cwd: temporary,
  env: { ...process.env, PORT: '3102', DEMOTRADE_HOST: '127.0.0.1', DEMOTRADE_DB: path.join(temporary, 'test.sqlite') },
  stdio: ['ignore', 'pipe', 'pipe'],
  windowsHide: true
});
let errors = '';
server.stderr.on('data', chunk => { errors += chunk; });
async function run() {
  let timeout;
  try {
    await Promise.race([
      once(server.stdout, 'data'),
      once(server, 'exit').then(([code]) => { throw Error(`Server exited ${code}: ${errors}`); }),
      new Promise((_, reject) => { timeout = setTimeout(() => reject(Error(`Startup timeout: ${errors}`)), 10000); })
    ]);
    clearTimeout(timeout);
    const setup = await fetch(base + '/api/auth/setup', {
      method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'structure.test', password: 'Structure-test-12345' })
    });
    assert.equal(setup.status, 201);
    const cookie = setup.headers.get('set-cookie').split(';')[0];
    const source = fs.readFileSync(path.join(root, 'src/server.cjs'), 'utf8');
    const allowed = vm.runInNewContext(source.match(/const allowed=new Set\((\[[^\n]+\])\);/)[1]);
    for (const file of allowed) {
      const response = await fetch(base + '/' + file, { headers: { Cookie: cookie },redirect:'manual' });
      if(['category.html','categories.html'].includes(file)){assert.equal(response.status,308);assert.equal(response.headers.get('location'),'/catalog.html');continue;}
      assert.equal(response.status, 200, file);
      const got = Buffer.from(await response.arrayBuffer()), expected = fs.readFileSync(path.join(root, 'public', file));
      // HTML/CSS diferă doar prin ?v=<hash de conținut> adăugat de src/asset-version.cjs.
      if (/\.(html|css)$/.test(file)) { const strip = b => b.toString().replace(/\?v=[^"')#]*/g, ''); assert.equal(strip(got), strip(expected), file); }
      else assert.deepEqual(got, expected, file);
    }
    const css = await fetch(base + '/configurator.css', {headers:{'Accept-Encoding':'gzip;q=0'}});
    assert.equal(css.headers.get('content-encoding'),null);
    const cssTag = css.headers.get('etag');
    assert.ok(cssTag);
    await css.arrayBuffer();
    const unchanged = await fetch(base + '/configurator.css', {headers:{'If-None-Match':cssTag}});
    assert.equal(unchanged.status,304);
    assert.equal(unchanged.headers.get('vary'),'Accept-Encoding');
    assert.equal((await unchanged.arrayBuffer()).byteLength,0);
    const other = await fetch(base + '/platform.css');
    assert.notEqual(other.headers.get('etag'),cssTag);
    await other.arrayBuffer();
    const icon = await fetch(base + '/favicon.ico');
    assert.equal(icon.status,200);assert.match(icon.headers.get('content-type'),/image\/png/);
    for (const route of ['/src/server.cjs', '/server.cjs', '/data/demotrade.sqlite', '/docs/ADMIN.md', '/package.json', '/tests/structure-test.cjs']) {
      assert.equal((await fetch(base + route)).status, 404, route);
    }
    for (const slot of ['hero-components', 'hero-monitors', 'hero-peripherals', 'rail-configurator', 'rail-peripherals']) {
      const response = await fetch(base + '/media/campaigns/' + slot);
      assert.equal(response.status, 200, slot);
      assert.ok((await response.arrayBuffer()).byteLength > 100);
    }
    assert.ok((await (await fetch(base + '/api/products')).json()).products.length > 0);
    assert.equal((await fetch(base + '/api/admin/state')).status, 401);
    assert.ok(fs.existsSync(path.join(root, 'public/examples/talon-garantie-template.xls')));
    assert.ok(fs.existsSync(path.join(root, 'scripts/fill-talon.ps1')));
    console.log(`PASS structure: ${allowed.length} static responses byte-identical; campaign fallbacks, catalog, auth, private paths and startup outside project.`);
  } finally {
    clearTimeout(timeout);
    if (server.exitCode === null) {
      const closed = once(server, 'exit');
      server.kill();
      await closed;
    }
    fs.rmSync(temporary, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
