'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
// Import assets are local, optional test fixtures, not required by deployments.
if (!fs.existsSync(path.join(root, 'output/real-stock-2026-10-01/staged.json'))) {
  console.log('Real-stock fixtures absent; migration test skipped.');
} else {
  const { prepare } = require('../scripts/apply-real-stock.cjs');
  const plan = prepare();
  const products = plan.document.products;
  assert.equal(products.length, 253);
  assert.equal(products.reduce((sum, p) => sum + p.stockOwn, 0), 1382);
  assert.equal(new Set(products.map(p => p.id)).size, 253);
  assert.equal(plan.document.categories.length, 8);
  assert.equal(plan.document.subcategories.length, 32);
  assert.equal(plan.stage.skipped.length, 5);
  for (const p of products) {
    assert.ok(p.id >= 10000 && p.published);
    assert.equal(p.warrantyMonths, null, 'Unknown warranty must not become 24 months');
    assert.ok(p.stockOwn > 0 && p.costOwn > 0 && p.price > p.costOwn);
    assert.ok(p.sale === null || p.sale > p.costOwn);
    assert.ok(plan.document.subcategories.some(s => s.id === p.subcategoryId));
  }
  assert.equal(plan.gallery.length, 253);
  assert.ok(plan.gallery.some(i => i.placeholder));
  for (const image of plan.gallery) assert.equal(image.bytes.subarray(1,4).toString(), 'PNG');
  assert.equal(plan.bundles.length, 3);
  for (const bundle of plan.bundles) {
    assert.equal(bundle.priceBani, bundle.parts.reduce((s,p) => s + p.priceBani*p.quantity, 0));
    for (const part of bundle.parts) assert.ok(products.some(p => p.id === part.productId));
  }
  console.log('Real-stock import: counts, prices, taxonomy, warranty, images and bundles passed.');
}
