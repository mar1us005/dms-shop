const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// Structural guard, not a replacement for a complete CSS parser. Ignores quoted
// strings, escaped characters, comments and bracket characters inside url().
function checkCss(source, label) {
  let quote = "",
    comment = false;
  const stack = [];
  for (let i = 0; i < source.length; i++) {
    const c = source[i],
      next = source[i + 1];
    if (comment) {
      if (c === "*" && next === "/") {
        comment = false;
        i++;
      }
      continue;
    }
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = "";
      continue;
    }
    if (c === "/" && next === "*") {
      comment = true;
      i++;
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      continue;
    }
    if (c === "\\") {
      i++;
      continue;
    }
    if ("([{".includes(c)) stack.push(c);
    else if (")]}".includes(c))
      assert.equal(
        stack.pop(),
        { ")": "(", "]": "[", "}": "{" }[c],
        `${label}: unexpected ${c} at offset ${i}`,
      );
  }
  assert.ok(
    !quote && !comment && !stack.length,
    `${label}: unterminated CSS structure`,
  );
}

function checkHtml(source, label) {
  const ids = new Set(),
    assets = new Set();
  const markup = source
    .replace(/<!--[^]*?-->/g, "")
    .replace(
      /<(script|style)\b([^>]*?)>([^]*?)<\/\1\s*>/gi,
      (all, tag, attrs, body) => {
        if (tag.toLowerCase() === "style")
          checkCss(body, label + ":inline-style");
        else if (
          body.trim() &&
          !/\btype\s*=\s*["'](?:application\/ld\+json|application\/json|module)["']/i.test(
            attrs,
          )
        )
          new vm.Script(body, { filename: label + ":inline-script" });
        return `<${tag}${attrs}></${tag}>`;
      },
    );
  for (const [, id] of markup.matchAll(/\sid\s*=\s*["']([^"']+)["']/gi)) {
    assert.ok(!ids.has(id), `${label}: duplicate id ${id}`);
    ids.add(id);
  }
  for (const [tag] of markup.matchAll(/<(?:script|link)\b[^>]*>/gi)) {
    if (/^<link/i.test(tag) && !/\brel=["']stylesheet["']/i.test(tag)) continue;
    const url = tag
      .match(/\b(?:src|href)=["']([^"']+)["']/i)?.[1]
      ?.split(/[?#]/)[0];
    if (!url) continue;
    assert.ok(!assets.has(url), `${label}: duplicate loaded asset ${url}`);
    assets.add(url);
  }
}

function run(directory) {
  let css = 0,
    html = 0;
  for (const name of fs.readdirSync(directory)) {
    const file = path.join(directory, name);
    if (name.endsWith(".css")) {
      checkCss(fs.readFileSync(file, "utf8"), name);
      css++;
    }
    if (name.endsWith(".html")) {
      checkHtml(fs.readFileSync(file, "utf8"), name);
      html++;
    }
  }
  return { css, html };
}
module.exports = { checkCss, checkHtml, run };
