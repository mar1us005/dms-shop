const assert = require("node:assert/strict");
const { checkCss, checkHtml } = require("../scripts/source-quality.cjs");
checkCss(
  'a{content:"}";background:url("data:image/svg+xml,<svg>{}</svg>")}/* } */',
  "valid",
);
assert.throws(() => checkCss("a{color:red}}", "invalid"));
assert.throws(() => checkCss("a{color:red", "invalid"));
assert.throws(() => checkCss("/* incomplete", "invalid"));
checkHtml(
  '<style>a{color:red}</style><script>const x=1;</script><div id="a"></div>',
  "valid",
);
assert.throws(() =>
  checkHtml('<div id="a"></div><div id="a"></div>', "duplicate"),
);
assert.throws(() =>
  checkHtml(
    '<script src="a.js?v=1"></script><script src="a.js?v=2"></script>',
    "duplicate",
  ),
);
assert.throws(() => checkHtml("<script>const = ;</script>", "invalid"));
console.log("PASS source quality regression guards.");
