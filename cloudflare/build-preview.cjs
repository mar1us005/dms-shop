'use strict';
// Takes only anonymous public HTTP responses. Never opens the private database.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const source = 'http://127.0.0.1:3000';
const out = path.join(__dirname, 'generated', crypto.randomUUID());
const assets = path.join(out, 'assets');
const routes = ['/api/products','/api/nomenclator','/api/homepage','/api/site-content','/api/business','/api/contact','/api/bundles','/storefront-theme.css'];
const privateKeys = /^(password|password_hash|salt|token|token_hash|costOwn|costAccent|costAccentUsd|netCostBani|history|smtpPassword)$/i;
function audit(value) {
  if (!value || typeof value !== 'object') return;
  for (const [key, child] of Object.entries(value)) {
    if (privateKeys.test(key)) throw Error('Private field in public response: ' + key);
    audit(child);
  }
}
async function get(route) {
  const response = await fetch(source + route, { redirect: 'error', signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw Error(route + ': HTTP ' + response.status);
  return response;
}
async function build() {
  fs.mkdirSync(assets, { recursive: true });
  const server = fs.readFileSync(path.join(root, 'src/server.cjs'), 'utf8');
  const match = server.match(/const allowed=new Set\((\[[\s\S]*?\])\);/);
  if (!match) throw Error('Static allowlist not found');
  const allowed = vm.runInNewContext(match[1], {}, { timeout: 1000 });
  const assetNames = new Set();
  for (const file of allowed) {
    if (/^(admin|login|account|partner|checkout|pay|catalog-seed|examples\/)/.test(file)) continue;
    const src = path.resolve(root, 'public', file), target = path.resolve(assets, file);
    if (!src.startsWith(path.join(root, 'public') + path.sep) || !target.startsWith(assets + path.sep)) throw Error('Unsafe asset');
    if (!fs.existsSync(src)) continue;
    const bytes = fs.readFileSync(src);
    if (bytes.length > 25 * 1024 * 1024) throw Error('Asset exceeds Workers limit: ' + file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    if (file.endsWith('.html')) {
      const html = bytes.toString().replace(/<body([^>]*)>/i, '<body$1><aside role="status" style="padding:12px;background:#fff3cd;color:#332600;text-align:center">Previzualizare Cloudflare · Catalog de test. Conturile, comenzile și administrarea nu sunt disponibile încă.</aside>');
      fs.writeFileSync(target, html);
    } else fs.writeFileSync(target, bytes);
    assetNames.add('/' + file);
  }
  const media = new Map();
  async function transform(value) {
    if (typeof value === 'string' && /^\/media\/(products|campaigns)\//.test(value)) {
      if (!media.has(value)) {
        const response = await get(value), mime = response.headers.get('content-type')?.split(';')[0];
        const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[mime];
        if (!ext) throw Error('Unexpected media type: ' + mime);
        const bytes = Buffer.from(await response.arrayBuffer());
        if (bytes.length > 25 * 1024 * 1024) throw Error('Media too large');
        const key = '/preview-media/' + crypto.createHash('sha256').update(bytes).digest('hex') + '.' + ext;
        fs.mkdirSync(path.join(assets, 'preview-media'), { recursive: true });
        fs.writeFileSync(path.join(assets, key), bytes);
        assetNames.add(key); media.set(value, key);
      }
      return media.get(value);
    }
    if (Array.isArray(value)) { const result=[]; for (const child of value) result.push(await transform(child)); return result; }
    if (value && typeof value === 'object') { const result={}; for (const [key, child] of Object.entries(value)) result[key]=await transform(child); return result; }
    return value;
  }
  const docs=[];
  for (const route of routes) {
    const response=await get(route), type=response.headers.get('content-type');
    let body=await response.text();
    if (type.includes('application/json')) { const data=JSON.parse(body);audit(data);body=JSON.stringify(await transform(data)); }
    docs.push({ path:route,content_type:type,body });
  }
  // Bind parameters at import time rather than interpolating large JSON in SQL.
  fs.writeFileSync(path.join(out,'documents.json'),JSON.stringify(docs));
  fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify([...assetNames]));
  const products=JSON.parse(docs.find(d=>d.path==='/api/products').body);
  const last=await (await get('/api/products')).json();
  if (last.revision!==products.revision) throw Error('Catalog changed during build; retry.');
  fs.writeFileSync(path.join(__dirname,'generated','current.json'),JSON.stringify({directory:out,revision:products.revision}));
  console.log(JSON.stringify({directory:out,products:products.products.length,assets:assetNames.size,mediaUrls:media.size,documents:docs.length,remoteWrites:0}));
}
build().catch(error=>{console.error(error.message);process.exitCode=1;});
