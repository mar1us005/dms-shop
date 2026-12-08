const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { spawnSync } = require("node:child_process");
const assert = require("node:assert/strict");
const root = path.resolve(__dirname, "..");
const quality = require("./source-quality.cjs").run(path.join(root, "public"));
const walk = (dir) =>
  fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) =>
      e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)],
    );
const files = ["src", "public", "scripts", "tests"]
  .flatMap((dir) => walk(path.join(root, dir)))
  .filter(
    (file) =>
      /\.(?:cjs|js)$/.test(file) &&
      !file.includes(`${path.sep}vendor${path.sep}`),
  );
for (const file of files) {
  const result = spawnSync(process.execPath, ["--check", file], {
    encoding: "utf8",
    windowsHide: true,
  });
  assert.equal(result.status, 0, `${file}\n${result.stderr}`);
  const text = fs.readFileSync(file, "utf8");
  for (const [, target] of text.matchAll(/require\(['"](\.[^'"]+)['"]\)/g)) {
    assert.ok(
      fs.existsSync(path.resolve(path.dirname(file), target)),
      `Missing import: ${file} -> ${target}`,
    );
  }
}
const server = fs.readFileSync(path.join(root, "src/server.cjs"), "utf8");
const allowed = vm.runInNewContext(
  server.match(/const allowed=new Set\((\[[^\n]+\])\);/)[1],
);
for (const file of allowed)
  assert.ok(
    fs.existsSync(path.join(root, "public", file)),
    `Missing allowed asset: ${file}`,
  );
for (const file of walk(path.join(root, "public")).filter((f) =>
  /\.(?:html|css)$/.test(f),
)) {
  const text = fs.readFileSync(file, "utf8");
  const refs = file.endsWith(".css")
    ? [...text.matchAll(/url\(['"]?([^)'"\s]+)['"]?\)/g)].map((m) => m[1])
    : [...text.matchAll(/(?:\s)(?:src|href)=["']([^"']+)["']/g)].map(
        (m) => m[1],
      );
  for (const ref of refs) {
    if (/^(?:[a-z]+:|\/\/|#)/i.test(ref)) continue;
    const clean = ref.split(/[?#]/)[0];
    if (!clean || clean === "/" || clean.startsWith("/media/")) continue;
    if (clean === "/storefront-theme.css") {
      assert.ok(server.includes("route==='/storefront-theme.css'"), "Theme route missing");
      continue;
    }
    if (clean === "/api/admin/audit-export") {
      assert.ok(
        server.includes("route==='/api/admin/audit-export'"),
        "Audit export route missing",
      );
      continue;
    }
    if (clean === "/api/products") {
      // Configuratorul preîncarcă catalogul încă din <head>; ruta e servită de server, nu e fișier.
      assert.ok(
        server.includes("route==='/api/products'"),
        "Products route missing",
      );
      continue;
    }
    const resolved = clean.startsWith("/")
      ? path.join(root, "public", clean)
      : path.resolve(path.dirname(file), clean);
    assert.ok(fs.existsSync(resolved), `Missing resource: ${file} -> ${ref}`);
    const url = path
      .relative(path.join(root, "public"), resolved)
      .replaceAll("\\", "/");
    assert.ok(allowed.includes(url), `Resource not served: ${url}`);
  }
}
console.log(
  `PASS syntax/imports: ${files.length} scripts; allowlist: ${allowed.length} files; HTML/CSS resource paths.`,
);
console.log(
  `PASS source quality: ${quality.css} stylesheets, ${quality.html} pages; inline scripts, CSS delimiters, unique IDs and asset includes.`,
);
