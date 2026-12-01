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
  // 7-day strip = the current calendar week; days after today are future and never done
  const sess = s(at(2026, 12, 2), at(2026, 11, 30), at(2026, 12, 4));
  const mon = weekStrip(sess, now, 1); // Mon 30 Nov .. Sun 6 Dec
  assert.equal(mon.length, 7);
  assert.deepEqual(mon.map((d) => d.dow), [1, 2, 3, 4, 5, 6, 0]);
  assert.deepEqual(mon.map((d) => d.done), [true, false, true, false, false, false, false]); // Friday is after today
  assert.deepEqual(mon.map((d) => d.future), [false, false, false, true, true, true, true]);
  assert.equal(mon[2].today, true);
  const sun = weekStrip(sess, now, 0); // Sun 29 Nov .. Sat 5 Dec
  assert.deepEqual(sun.map((d) => d.dow), [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(sun.map((d) => d.done), [false, true, false, true, false, false, false]);
  assert.equal(sun[3].today, true);
});

test("fonts: Hebrew titles use Heebo with no uppercase or letter-spacing", () => {
  const rule = css.match(/:lang\(he\) \.title\s*\{([^}]*)\}/)[1];
  assert.match(rule, /Heebo/);
  assert.match(rule, /text-transform:\s*none/);
  assert.match(rule, /letter-spacing:\s*0/);
});

test("streak: raising the schedule from 3 to 4 days mid-streak does not break the past weeks that met 3", async () => {
  const { weekChip, goalAt, noteGoal } = await import("../js/logic.js");
  const at = (y, m, d) => new Date(y, m - 1, d, 10).getTime();
  const now = at(2026, 12, 2); // Wednesday
  const days = { 1: "next", 3: "next", 5: "next" };
  const state = { settings: { schedule: { days } }, workouts: [{}] };
  noteGoal(state, at(2026, 11, 2)); // goal 3 saved a month ago
  days[6] = "next"; // now 4 days a week
  assert.equal(noteGoal(state, at(2026, 12, 2)), true);
  assert.deepEqual(state.settings.goalLog, [{ from: "2026-11-02", goal: 3 }, { from: "2026-12-02", goal: 4 }]);
  const wk = (mon) => [mon, mon + 1, mon + 2].map((d) => ({ startedAt: at(2026, 11, d) }));
  const sessions = [...wk(9), ...wk(16), ...wk(23), { startedAt: at(2026, 12, 1) }];
  assert.deepEqual(weekChip(sessions, now, goalAt(state, 1), 1), { kind: "weeks", n: 3 });
  // the new goal of 4 applies to this week: 3 days is not enough yet, 4 is
  const three = [...sessions, { startedAt: at(2026, 12, 2) }, { startedAt: at(2026, 11, 30) }];
  assert.deepEqual(weekChip(three, now, goalAt(state, 1), 1), { kind: "weeks", n: 3 });
  assert.deepEqual(weekChip([...three, { startedAt: at(2026, 12, 3) }], at(2026, 12, 3), goalAt(state, 1), 1), { kind: "weeks", n: 4 });
});

test("week start: a Sunday-start locale counts Sun-Sat, a Monday-start locale Mon-Sun, the manual override wins over Auto", async () => {
  const { firstDayOf, weekChip } = await import("../js/logic.js");
  const at = (y, m, d) => new Date(y, m - 1, d, 10).getTime();
  assert.equal(firstDayOf({}, "he-IL"), 0);
  assert.equal(firstDayOf({}, "en-US"), 0);
  assert.equal(firstDayOf({}, "de-DE"), 1);
  assert.equal(firstDayOf({}, "en-GB"), 1);
  assert.equal(firstDayOf({}, ""), 1); // nothing known: Monday
  assert.equal(firstDayOf({ weekStart: "mon" }, "he-IL"), 1);
  assert.equal(firstDayOf({ weekStart: "sun" }, "de-DE"), 0);
  assert.equal(firstDayOf({ weekStart: "auto" }, "he-IL"), 0);
  // Sun 29 Nov, Mon 30 Nov, Tue 1 Dec with goal 3, now = Wed 2 Dec
  const s = [at(2026, 11, 29), at(2026, 11, 30), at(2026, 12, 1)].map((startedAt) => ({ startedAt }));
  const now = at(2026, 12, 2);
  assert.deepEqual(weekChip(s, now, 3, 0), { kind: "weeks", n: 1 }); // Sun-Sat: all three in this week
  assert.deepEqual(weekChip(s, now, 3, 1), { kind: "days", n: 2 }); // Mon-Sun: Sunday belongs to last week
});

test("sync: goalLog survives a merge from an older device", async () => {
  const { merge } = await import("../js/sync.js");
  const { emptyState } = await import("../js/store.js");
  const mk = (settings) => ({ ...emptyState(), settings: { ...emptyState().settings, ...settings } });
  const mine = mk({ updatedAt: 9, goalLog: [{ from: "2026-11-02", goal: 3 }, { from: "2026-12-02", goal: 4 }] });
  const older = mk({ updatedAt: 5 }); // never had a goalLog
  assert.deepEqual(merge(mine, older).state.settings.goalLog, mine.settings.goalLog);
  const olderBack = merge(older, mine).state.settings.goalLog; // the old device pulls from the new one
  assert.deepEqual(olderBack, mine.settings.goalLog);
  const other = mk({ updatedAt: 12, goalLog: [{ from: "2026-11-02", goal: 3 }, { from: "2026-11-20", goal: 2 }] });
  assert.deepEqual(merge(mine, other).state.settings.goalLog.map((e) => e.from), ["2026-11-02", "2026-11-20", "2026-12-02"]);
});
