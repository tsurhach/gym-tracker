import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { precacheList } from "../tools/stamp-sw.mjs";

const root = new URL("../", import.meta.url);
const read = (f) => readFileSync(new URL(f, root), "utf8");
const sw = read("sw.js");
const listed = precacheList(sw);
const css = read("design.css");

test("fonts: every font the CSS loads is a real local file and is precached (works offline)", () => {
  const urls = [...css.matchAll(/url\("\.\/(fonts\/[^"]+)"\)/g)].map(
    (m) => m[1],
  );
  assert.ok(urls.length >= 5);
  for (const u of urls) {
    assert.ok(existsSync(new URL(u, root)), u);
    assert.ok(listed.includes(`./${u}`), `not precached: ${u}`);
  }
  assert.ok(
    !/https?:\/\//.test(css),
    "design.css must not load anything from the web",
  );
});

test("fonts: the shell cache serves woff2, and design.css is linked and precached", () => {
  assert.match(sw, /woff2\)\$/);
  assert.ok(listed.includes("./design.css"));
  assert.match(read("index.html"), /href="\.\/design\.css"/);
});

test("fonts: Hebrew titles use Heebo with no uppercase or letter-spacing", () => {
  const rule = css.match(/:lang\(he\) \.title\s*\{([^}]*)\}/)[1];
  assert.match(rule, /Heebo/);
  assert.match(rule, /text-transform:\s*none/);
  assert.match(rule, /letter-spacing:\s*0/);
});
