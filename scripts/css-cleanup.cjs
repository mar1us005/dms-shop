// Read-only proposal generator. Pass an external PostCSS module path; no runtime dependency.
// Only redundant declarations with identical selector/property/value/priority in
// the SAME conditional block are removed. Different values/fallbacks are retained.
const fs = require("node:fs");
const path = require("node:path");
const postcss = require(process.argv[2] || "postcss");
const root = path.resolve(__dirname, "..");
const changes = [];
for (const name of fs
  .readdirSync(path.join(root, "public"))
  .filter(
    (n) => n.endsWith(".css") && (!process.argv[3] || n === process.argv[3]),
  )) {
  const file = path.join(root, "public", name);
  const before = fs.readFileSync(file, "utf8");
  const ast = postcss.parse(before, { from: file });
  let removed = 0;
  function clean(parent) {
    const seen = new Map();
    for (const rule of [...(parent.nodes || [])].reverse()) {
      if (rule.type === "atrule") {
        if (/^(media|supports|container|layer)$/.test(rule.name)) clean(rule);
        continue;
      }
      if (
        rule.type !== "rule" ||
        rule.nodes.some((n) => !["decl", "comment"].includes(n.type))
      )
        continue;
      for (const decl of [...rule.nodes].reverse()) {
        if (decl.type !== "decl") continue;
        const key = JSON.stringify([
          rule.selector,
          decl.prop,
          !!decl.important,
        ]);
        if (seen.get(key) === decl.value) {
          decl.remove();
          removed++;
        } else if (!seen.has(key)) seen.set(key, decl.value);
      }
      if (!rule.nodes.some((n) => n.type === "decl")) rule.remove();
    }
  }
  clean(ast);
  const after = ast.toString();
  if (removed)
    changes.push({
      file: "public/" + name,
      removed,
      bytesSaved: Buffer.byteLength(before) - Buffer.byteLength(after),
      before,
      after,
    });
}
console.log(
  JSON.stringify(
    process.argv.includes("--summary")
      ? changes.map(({ file, removed, bytesSaved }) => ({
          file,
          removed,
          bytesSaved,
        }))
      : changes,
  ),
);
