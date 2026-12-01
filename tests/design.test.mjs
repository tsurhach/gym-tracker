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

test("today: week streak counts weeks in a row, an empty current week does not break it yet; 7-day strip marks trained days", async () => {
  const { weekStreak, weekStrip } = await import("../js/logic.js");
  const at = (y, m, d) => new Date(y, m - 1, d, 10).getTime();
  const now = at(2026, 12, 2); // Wednesday
  const s = (...ms) => ms.map((startedAt) => ({ startedAt }));
  assert.equal(weekStreak([], now), 0);
  assert.equal(weekStreak(s(at(2026, 12, 1)), now), 1);
  assert.equal(weekStreak(s(at(2026, 11, 26), at(2026, 11, 19)), now), 2); // this week empty so far
  assert.equal(
    weekStreak(s(at(2026, 12, 1), at(2026, 11, 24), at(2026, 11, 17)), now),
    3,
  );
  assert.equal(weekStreak(s(at(2026, 12, 1), at(2026, 11, 12)), now), 1); // a missed week breaks it
  assert.equal(weekStreak(s(at(2026, 11, 1)), now), 0);
  const strip = weekStrip(s(at(2026, 12, 2), at(2026, 11, 30)), now);
  assert.equal(strip.length, 7);
  assert.deepEqual(
    strip.map((d) => d.done),
    [false, false, false, false, true, false, true],
  );
  assert.equal(strip[6].today, true);
  assert.equal(strip[6].dow, 3);
});

test("fonts: Hebrew titles use Heebo with no uppercase or letter-spacing", () => {
  const rule = css.match(/:lang\(he\) \.title\s*\{([^}]*)\}/)[1];
  assert.match(rule, /Heebo/);
  assert.match(rule, /text-transform:\s*none/);
  assert.match(rule, /letter-spacing:\s*0/);
});
