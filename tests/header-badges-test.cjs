"use strict";
const fs = require("node:fs"),
  vm = require("node:vm"),
  assert = require("node:assert/strict");
const source = fs.readFileSync(
  require.resolve("../public/shared-header.js"),
  "utf8",
);
const saved = new Map(),
  badge = () => ({ textContent: "0", hidden: false, setAttribute() {} }),
  favorite = badge(),
  compare = badge(),
  cart = badge();
const nodes = {
  "[data-favorites-count]": favorite,
  "[data-compare-count]": compare,
  "#cart-count": cart,
};
const header = {
  querySelector: () => ({ querySelector: () => compare, setAttribute: (name,value)=>{header[name]=value;} }),
  querySelectorAll: (s) => [nodes[s]],
};
const window = { addEventListener() {} },
  document = { querySelector: () => header, addEventListener() {} };
vm.runInNewContext(source.slice(source.indexOf("/* Keep all three counters")), {
  window,
  document,
  localStorage: { getItem: (k) => saved.get(k) || null },
});
window.DMSHeaderSync();
assert.ok(favorite.hidden && compare.hidden && cart.hidden);
saved.set('dms-favorite-bundles','["PK-a","PK-a"]');
saved.set('dms-compare-bundles','["PK-b"]');
window.DMSHeaderSync();
assert.equal(favorite.textContent,'1');assert.equal(compare.textContent,'1');
assert.equal(header.href,'compare.html?bundles=1');
saved.clear();window.DMSHeaderSync();
saved.set("demotrade-favorites", "[2,2,3]");
saved.set("demotrade-compare", '[{"id":2,"type":"cpu"}]');
saved.set("demotrade-demo-cart", '{"2":3}');
saved.set("dms-cart-bundles", '{"PK-test":2}');
window.DMSHeaderSync();
assert.equal(favorite.textContent, "2");
assert.equal(compare.textContent, "1");
assert.equal(cart.textContent, "5");
assert.ok(!favorite.hidden && !compare.hidden && !cart.hidden);
saved.set("dms-cart-bundles", '["a","a","b"]');
window.DMSHeaderSync();
assert.equal(cart.textContent, "5");
saved.set("dms-cart-bundles", '{"bad":101,"":2,"valid":2}');
window.DMSHeaderSync();
assert.equal(cart.textContent, "5");
saved.set("dms-cart-bundles", '["","a","a"]');
window.DMSHeaderSync();
assert.equal(cart.textContent, "4");
window.DMSBundleCart = { quantities: () => ({ canonical: 4 }) };
window.DMSHeaderSync();
assert.equal(cart.textContent, "7");
delete window.DMSBundleCart;
saved.clear();
saved.set("demotrade-favorites", "invalid");
window.DMSHeaderSync();
assert.ok(favorite.hidden && compare.hidden && cart.hidden);
const css = fs.readFileSync(
  require.resolve("../public/shared-chrome-final.css"),
  "utf8",
);
assert.match(css, /\[hidden\]\s*\{\s*display:\s*none\s*!important;?\s*\}/);
assert.match(css, /position:\s*sticky\s*!important/);
assert.match(css, /top:\s*50%\s*!important/);
assert.match(css, /\.header \.brand img\s*\{[^}]*margin:\s*0\s*!important/);
assert.match(css, /\.header \.brand\s*\{[^}]*overflow:\s*visible\s*!important/);
assert.match(css, /#search:is\(:focus, :focus-visible\)\s*\{[^}]*outline:\s*none\s*!important/);
for (const file of ["shared-chrome.css", "home-design.css"]) {
  const legacyCss = fs.readFileSync(require.resolve(`../public/${file}`), "utf8");
  assert.doesNotMatch(
    legacyCss,
    /#mobile-menu\[aria-expanded="true"\]\s*\{[^}]*box-shadow/,
    `${file}: Catalog must not acquire a second shadow when opened`,
  );
}
console.log(
  "PASS header: zero counters hidden; favorites/comparison/cart updates; bundle quantities and legacy carts; invalid storage; sticky and centered-search rules.",
);
