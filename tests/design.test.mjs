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

test("today chip: days trained this week until the week goal is hit, then weeks in a row; a missed past week goes back to days; 7-day strip marks trained days", async () => {
  const { weekChip, weeklyGoal, weekStrip } = await import("../js/logic.js");
  const at = (y, m, d) => new Date(y, m - 1, d, 10).getTime();
  const now = at(2026, 12, 2); // Wednesday
  const s = (...ms) => ms.map((startedAt) => ({ startedAt }));
  const chip = (list, goal = 3) => weekChip(s(...list), now, goal);
  // new user: nothing, or 2 days
  assert.deepEqual(chip([]), { kind: "days", n: 0 });
  assert.deepEqual(chip([at(2026, 11, 30), at(2026, 12, 1)]), { kind: "days", n: 2 });
  // two sessions the same day are one day
  assert.deepEqual(chip([at(2026, 12, 1), at(2026, 12, 1) + 3600e3]), { kind: "days", n: 1 });
  // goal reached this week: 1-week streak
  assert.deepEqual(chip([at(2026, 11, 30), at(2026, 12, 1), at(2026, 12, 2)]), { kind: "weeks", n: 1 });
  // 3 weeks met, then mid-week of the 4th: 3-week streak
  const met = (mon) => [mon, mon + 1, mon + 2].map((d) => at(2026, 11, d)); // Mondays: Nov 9, 16, 23
  assert.deepEqual(chip([...met(9), ...met(16), ...met(23), at(2026, 12, 1)]), { kind: "weeks", n: 3 });
  // a missed past week: back to days
  assert.deepEqual(chip([...met(9), at(2026, 11, 17), ...met(23).slice(0, 2), at(2026, 12, 1)]), { kind: "days", n: 1 });
  // plan says Mon/Wed/Fri, user trains Mon/Thu/Sat (rest day used): the weekday does not matter, the streak holds
  const plan = { settings: { schedule: { days: { 1: "next", 3: "next", 5: "next" } } }, workouts: [{}] };
  const monThuSat = (mon) => [mon, mon + 3, mon + 5].map((d) => at(2026, 11, d));
  assert.deepEqual(weekChip(s(...monThuSat(16), ...monThuSat(23), at(2026, 12, 1)), now, weeklyGoal(plan)), { kind: "weeks", n: 2 });
  // goal comes from the weekly schedule, else the plan
  assert.equal(weeklyGoal({ settings: { schedule: { days: { 1: "next", 3: "next", 5: "next" } } }, workouts: [{}, {}] }), 3);
  assert.equal(weeklyGoal({ settings: {}, workouts: [{}, {}] }), 2);
  assert.equal(weeklyGoal({}), 1);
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
