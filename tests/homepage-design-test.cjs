const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const root = path.resolve(__dirname, '..');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'dms-home-design-'));
const base = 'http://127.0.0.1:3104';
const child = spawn(process.execPath, [path.join(root, 'server.cjs')], {
  cwd: root, windowsHide: true, stdio: ['ignore','pipe','pipe'],
  env: { ...process.env, PORT: '3104', DEMOTRADE_HOST: '127.0.0.1', DEMOTRADE_DB: path.join(temporary, 'test.sqlite') }
});
async function run() {
  try {
    await once(child.stdout, 'data');
    const setup = await fetch(base + '/api/auth/setup', {
      method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'design.test', password: 'Design-test-only-123' })
    });
    assert.equal(setup.status, 201);
    const cookie = setup.headers.get('set-cookie').split(';')[0];
    const headers = { Cookie: cookie, Origin: base, 'Content-Type': 'application/json' };
    const state = await (await fetch(base + '/api/admin/state', { headers })).json();
    assert.equal((await (await fetch(base + '/api/homepage')).json()).subcategoryShortcuts,null);
    state.homepage.subcategoryShortcuts=state.subcategories.slice(0,3).map(s=>s.id).reverse();
    state.homepage.hero.slides.forEach((slide, i) => {
      slide.label = `TEST DESIGN ${i + 1}`;
      slide.title = `Design salvat ${i + 1}\nDin administrare`;
      slide.description = `Descriere configurabilă ${i + 1}, păstrată după redesign.`;
      slide.button = `Vezi selecția ${i + 1}`;
      slide.href = i === 0 ? 'https://example.com/design-test' : 'catalog.html?category=monitor';
    });
    state.homepage.rail.forEach((tile, i) => {
      tile.title = `Banner administrat ${i + 1}`;
      tile.cta = `Deschide selecția ${i + 1}`;
      tile.href = 'catalog.html?offers=1';
    });
    state.homepage.intervalSeconds = 20;
    const saved = await fetch(base + '/api/admin/state', { method: 'PUT', headers, body: JSON.stringify(state) });
    assert.equal(saved.status, 200);
    const home = await (await fetch(base + '/api/homepage')).json();
    assert.equal(home.intervalSeconds, 20);
    assert.deepEqual(home.subcategoryShortcuts,state.homepage.subcategoryShortcuts,'Manual homepage shortcut order survives save and public campaign decoration');
    const persisted=await (await fetch(base+'/api/admin/state',{headers})).json();
    assert.deepEqual(persisted.homepage.subcategoryShortcuts,state.homepage.subcategoryShortcuts);
    const invalidShortcuts=await fetch(base+'/api/admin/state',{method:'PUT',headers,body:JSON.stringify({...persisted,homepage:{...persisted.homepage,subcategoryShortcuts:[1,1]}})});
    assert.equal(invalidShortcuts.status,400,'Duplicate shortcuts rejected without changing persisted state');
    assert.deepEqual((await (await fetch(base+'/api/homepage')).json()).subcategoryShortcuts,state.homepage.subcategoryShortcuts);
    home.hero.slides.forEach((slide, i) => {
      for (const key of ['label','title','description','button','href']) assert.equal(slide[key], state.homepage.hero.slides[i][key]);
    });
    home.rail.forEach((tile, i) => {
      for (const key of ['title','cta','href']) assert.equal(tile[key], state.homepage.rail[i][key]);
    });
    // Exercise upload, public delivery and reset for every configurable image slot.
    const emptyBanner=fs.readFileSync(path.join(root,'public/assets/campaigns/banner-hero-empty.png'));
    for(const slot of ['hero-components','hero-monitors','hero-peripherals','hero-extra-default']){
      const response=await fetch(base+'/media/campaigns/'+slot);
      assert.equal(response.status,200);
      assert.notDeepEqual(Buffer.from(await response.arrayBuffer()),emptyBanner,'No empty default banner: '+slot);
    }
    const image = fs.readFileSync(path.join(root, 'public/assets/campaigns/footer-logo.png'));
    for (const slot of [...home.hero.slides, ...home.rail].map(item => item.slot)) {
      const endpoint = base + '/api/admin/campaigns/' + slot;
      const uploaded = await fetch(endpoint, { method: 'PUT', headers: { Cookie: cookie, Origin: base, 'Content-Type': 'image/png' }, body: image });
      assert.equal(uploaded.status, 200, slot);
      const banner = await uploaded.json();
      assert.equal(banner.custom, true);
      assert.deepEqual(Buffer.from(await (await fetch(base + banner.image)).arrayBuffer()), image);
      const reset = await fetch(endpoint, { method: 'DELETE', headers });
      assert.equal(reset.status, 200);
      assert.equal((await reset.json()).custom, false);
    }
    const adminHtml = await (await fetch(base + '/admin.html', { headers })).text();
    const homeHtml = await (await fetch(base)).text();
    assert.ok(adminHtml.includes('home-design.css'));
    assert.ok(homeHtml.includes('home-design.css'));
    assert.equal((await fetch(base + '/home-design.css')).status, 200);
    console.log('PASS homepage design: all configured copy/links, interval, five image uploads/resets and shared preview stylesheet.');
    if (process.argv.includes('--serve')) {
      console.log('TEST PREVIEW: http://127.0.0.1:3104/ | login: design.test | password: Design-test-only-123');
      await new Promise(resolve => { process.once('SIGINT', resolve); process.once('SIGTERM', resolve); });
    }
  } finally {
    if (child.exitCode === null) { const exited = once(child, 'exit'); child.kill(); await exited; }
    fs.rmSync(temporary, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
