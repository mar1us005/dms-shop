const { spawnSync } = require("node:child_process");
const path = require("node:path");
const fs = require("node:fs");
const root = path.resolve(__dirname, "..");
const tests = [
  "http-cache-test.cjs",
  "asset-version-test.cjs",
  "mail-test.cjs",
  "icons-test.cjs","cleanup-regression-test.cjs","one-click-test.cjs",
  "static-stream-test.cjs",
  "public-assets-test.cjs",
  "png-optimize-test.cjs",
  "docs-test.cjs",
  "project-map-test.cjs",
  "homepage-ux-test.cjs","warm-homepage-test.cjs","pc-variant-display-test.cjs",
  "direct-price-engine-test.cjs",
  "catcosta-matching-test.cjs",
  "catcosta-test.cjs",
  "competitor-resilience-test.cjs",
  "product-mpn-test.cjs",
  "competitor-monitor-test.cjs",
  "competitor-schedule-test.cjs",
  "competitor-discovery-test.cjs",
  "storefront-components-test.cjs",
  "catalog-template-test.cjs",
  "quick-view-test.cjs",
  "shared-chrome-template-test.cjs",
  "catalog-menu-test.cjs",
  "category-sync-test.cjs",
  "admin-operations-test.cjs",
  "audit-backup-test.cjs",
  "structure-test.cjs",
  "admin-panel-smoke.cjs",
  "gallery-test.cjs",
  "excel-test.cjs",
  "configuration-test.cjs",
  "configurator-workflow-test.cjs",
  "configurator-rows-service-test.cjs",
  "configurator-extras-test.cjs",
  "accent-preview-test.cjs",
  "accent-nomenclator-test.cjs",
  "images-test.cjs",
  "purchases-test.cjs",
  "promotions-test.cjs",
  "server-test.cjs",
  "orders-test.cjs",
  "orders-master-detail-test.cjs",
  "orders-date-filter-test.cjs",
  "document-design-test.cjs",
  "document-routes-test.cjs",
  "bundles-test.cjs",
  "homepage-design-test.cjs",
  "homepage-polish-test.cjs",
  "gradient-campaign-test.cjs",
  "ecommerce-campaigns-test.cjs",
];
tests.push(
  "company-settings-test.cjs",
  "partners-platform-test.cjs",
  "bundle-cart-test.cjs","catalog-directory-test.cjs",
);
tests.push("storefront-sync-test.cjs");
tests.push("customers-b2b-test.cjs");
tests.push(
  "interior-design-test.cjs",
  "mixed-cart-test.cjs",
  "header-badges-test.cjs",
);
tests.push("source-quality-test.cjs", "first-paint-test.cjs");
tests.push("real-stock-test.cjs");
tests.push("assembled-pcs-test.cjs");
tests.push("homepage-product-types-test.cjs");
tests.push("outline-rail-test.cjs");
tests.push("graphite-minis-test.cjs");
tests.push("product-search-test.cjs");
tests.push("subcategory-company-test.cjs");
tests.push("customer-google-test.cjs");
tests.push("auth-popup-test.cjs", "account-dashboard-test.cjs");
tests.push("i18n-test.cjs");
tests.push("i18n-site-test.cjs");
tests.push("form-drafts-test.cjs");
// Teste care verifica fisiere media (imagini, fonturi, biblioteci externe) excluse din copia publica.
const NEEDS_MEDIA = new Set(["asset-version-test.cjs","public-assets-test.cjs","homepage-ux-test.cjs","warm-homepage-test.cjs","structure-test.cjs","excel-test.cjs","document-design-test.cjs","document-routes-test.cjs","homepage-design-test.cjs","homepage-polish-test.cjs","gradient-campaign-test.cjs","ecommerce-campaigns-test.cjs","mixed-cart-test.cjs","graphite-minis-test.cjs"]);
let failures = 0;
let skipped = 0;
for (const test of tests) {
  console.log(`\n${test}`);
  if (test === 'real-stock-test.cjs' && !fs.existsSync(path.join(root, 'output/real-stock-2026-10-01/staged.json'))) {
    console.log('SKIP: historical real-stock fixtures are not installed; no import validation performed.');
    skipped++;
    continue;
  }
  if (NEEDS_MEDIA.has(test) && !fs.existsSync(path.join(root, 'public/assets'))) {
    console.log('SKIP: imaginile, fonturile si bibliotecile externe nu sunt incluse in aceasta copie demonstrativa.');
    skipped++;
    continue;
  }
  const result = spawnSync(process.execPath, [path.join(root, "tests", test)], {
    cwd: root,
    stdio: "inherit",
    windowsHide: true,
    timeout: 60000,
  });
  if (result.status !== 0) failures++;
}
console.log(
  `\n${tests.length - failures - skipped} passed; ${skipped} skipped; ${failures} failed (${tests.length} registered).`,
);
process.exitCode = failures ? 1 : 0;
