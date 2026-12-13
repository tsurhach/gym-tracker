import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Owner's words, run against the real screens (drawn into a stub page and read as text) and the real files.
const noop = () => {};
globalThis.window = { addEventListener: noop, dispatchEvent: noop };
globalThis.document = { addEventListener: noop, visibilityState: "visible", documentElement: { lang: "en", dir: "ltr" } };
globalThis.localStorage = { getItem: () => null, setItem: noop };
globalThis.CSS = { escape: (s) => s };
const { emptyState } = await import("../js/store.js");
const today = await import("../js/screens/today.js");
const plan = await import("../js/screens/plan.js");
const history = await import("../js/screens/history.js");
const muscles = await import("../js/screens/muscles.js");
const { t, setLang } = await import("../js/i18n/index.js");
const file = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

const wk = (id, name) => ({ id, name, muscles: ["Chest"], items: [{ exerciseId: `${id}-ex`, sets: 3, repMin: 8, repMax: 10, step: 2.5 }] });
function stateOf(n = 3) {
  const s = emptyState();
  s.workouts = [wk("push", "Push"), wk("pull", "Pull"), wk("legs", "Legs")].slice(0, n);
  s.settings.weekStart = "mon";
  return s;
}
function draw(screen, state, params = {}) {
  const root = { innerHTML: "", addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], isConnected: true };
  const ctx = { state, library: [], lookup: (id) => ({ id, name: id.replace("-ex", " exercise") }), save: async () => true, go: noop, params, sync: { status: () => "off", active: () => false }, share: {} };
  try {
    (screen.renderPlan ?? screen.render)(root, ctx);
  } catch (e) {
    if (!root.innerHTML) throw e;
  }
  return root.innerHTML;
}
const drawToday = (state) => draw(today, state);
const startButtons = (html) => [...html.matchAll(/<button class="([^"]*)" data-act="start"/g)].map((m) => m[1]);

test("The bottom bar has 4 tabs: Today, Progress, Plan, Settings", () => {
  const tabs = [...file("index.html").matchAll(/<a href="#\/(\w+)" data-tab="(\w+)">/g)].map((m) => m[2]);
  assert.deepEqual(tabs, ["today", "history", "plan", "settings"]);
  assert.equal(t("tab.history"), "Progress");
  setLang("he");
  assert.equal(t("tab.history"), "התקדמות");
  setLang("en");
  const app = file("js/app.js");
  const fn = app.slice(app.indexOf("export function applyTabs"), app.indexOf("function parseHash"));
  assert.doesNotMatch(fn, /muscles/);
});

test("History and Muscles are one tab", () => {
  const app = file("js/app.js");
  const map = app.slice(app.indexOf("const TAB_OF"), app.indexOf("};", app.indexOf("const TAB_OF")));
  assert.match(map, /muscles: "history"/);
  assert.match(app, /muscles,/); // the #/muscles route still exists
  for (const [name, html] of [["history", draw(history, stateOf())], ["muscles", draw(muscles, stateOf())]]) {
    const seg = html.match(/<div class="seg[^"]*"[^>]*>[\s\S]*?<\/div>/)?.[0] ?? "";
    assert.match(seg, new RegExp(`href="#/history"[^>]*>${t("history.tabWorkouts")}`), `${name}: Workouts link`);
    assert.match(seg, new RegExp(`href="#/muscles"[^>]*>${t("history.tabMuscles")}`), `${name}: Muscles link`);
    assert.match(html, /<h1 class="title">Progress<\/h1>/, `${name}: title Progress`);
    const cur = [...seg.matchAll(/href="#\/(\w+)"[^>]*aria-current="page"|aria-current="page"[^>]*href="#\/(\w+)"/g)].map((m) => m[1] ?? m[2]);
    assert.deepEqual(cur, [name], `${name}: only its own segment is selected`);
  }
});

test("Start Workout is the only filled button on Today", () => {
  const html = drawToday(stateOf());
  const cls = startButtons(html);
  assert.equal(cls.length, 3, "hero Start + 2 others");
  assert.equal(cls.filter((c) => /btn-primary/.test(c)).length, 1);
  assert.equal(cls.filter((c) => /\boutline\b/.test(c)).length, 2);
  assert.match(html, /<button class="btn btn-primary start" data-act="start" data-w="push">Start Push/);
  const css = file("design.css") + file("styles.css");
  assert.match(css, /\.btn\.outline\s*\{[^}]*background:\s*transparent/);
  assert.match(css, /\.btn\.outline\s*\{[^}]*border:\s*1px solid/);
});

test("Filled buttons on the Up next card have white text", () => {
  const css = file("design.css");
  const block = css.match(/\n\.hero \.btn \{[^}]*\}/)?.[0] ?? "";
  assert.match(block, /color:\s*#fff/);
  assert.doesNotMatch(block, /color:\s*var\(--accent\)/);
});

test("No Start button during a workout", () => {
  const s = stateOf();
  s.active = { workoutId: "push", workoutName: "Push", startedAt: Date.now() - 600000, entries: [{ exerciseId: "push-ex", name: "x", sets: [{ weight: 1, reps: 1, done: true }] }] };
  const html = drawToday(s);
  assert.equal(startButtons(html).length, 0);
  assert.doesNotMatch(html, /data-act="start"/);
  assert.match(html, /href="#\/workout"/); // Resume stays
});

// Wed 7 Jan 2026, 12:00; the week starts on Monday.
const NOW = new Date(2026, 0, 7, 12).getTime();
const sess = (day, workoutId, h = 9) => ({ id: `s${day}${h}`, workoutId, workoutName: workoutId, startedAt: new Date(2026, 0, day, h).getTime(), finishedAt: new Date(2026, 0, day, h + 1).getTime(), entries: [] });

test("Today says the day, which workout number this week, and what's next", () => {
  assert.equal(today.summaryLine(stateOf(), NOW), "Wednesday · Workout 1 of 3 this week · Pull next");
  const s = stateOf();
  s.sessions = [sess(5, "push")];
  assert.equal(today.summaryLine(s, NOW), "Wednesday · Workout 2 of 3 this week · Legs next");
  s.sessions = [sess(5, "push"), sess(6, "pull"), sess(7, "legs", 8)]; // today already trained
  assert.equal(today.summaryLine(s, NOW), "Wednesday · Workout 3 of 3 this week · Pull next");
  // The line is on the screen, under the title, and not while a workout runs.
  assert.match(drawToday(stateOf()), /<h1 class="title">Today<\/h1>\s*<p class="lead">[^<]*Workout 1 of 3 this week/);
});

test("Today's line past the goal says 'Workout 4 this week'; one workout has no 'next'", () => {
  const thu = new Date(2026, 0, 8, 12).getTime();
  const s = stateOf();
  s.sessions = [sess(5, "push"), sess(6, "pull"), sess(7, "legs")];
  assert.equal(today.summaryLine(s, thu), "Thursday · Workout 4 this week · Pull next");
  const one = stateOf(1);
  assert.equal(today.summaryLine(one, NOW), "Wednesday · Workout 1 of 1 this week");
});

test("Today's line in Hebrew", () => {
  setLang("he");
  try {
    const line = today.summaryLine(stateOf(), NOW);
    assert.match(line, /^יום רביעי · אימון 1 מתוך 3 השבוע · הבא: .+$/);
  } finally {
    setLang("en");
  }
});

test("Today: banners, body weight and the guide link come after 'Or start another'; no 'Last 7 days'", () => {
  const html = drawToday(stateOf());
  const i = html.indexOf(t("today.another"));
  assert.ok(i > 0);
  assert.ok(html.indexOf('class="card weight-card"') > i);
  assert.ok(html.indexOf('href="#/help"') > i);
  assert.ok(html.indexOf("remind") === -1 || html.indexOf("remind") > i, "banners below the list");
  assert.doesNotMatch(html, /Last 7 days/);
});

test("Plan opens on My program with today's workout highlighted; editing is behind Edit program", () => {
  const html = draw(plan, stateOf(), {}); // no sub-route
  assert.match(html, /My program · Build muscle · 3 workouts/);
  assert.equal([...html.matchAll(/class="card daycard"/g)].length + [...html.matchAll(/class="card daycard now"/g)].length, 3);
  const now = html.match(/class="card daycard now"[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.match(now, /<h2 dir="auto">Push<\/h2>/);
  assert.match(now, /<span class="tag now">Up next<\/span>/);
  assert.match(html, /<a class="btn outline wide" href="#\/plan\/edit">Edit program<\/a>/);
  assert.doesNotMatch(html, /data-act="add-workout"/);
  const edit = draw(plan, stateOf(), { id: "edit" });
  assert.match(edit, /data-act="add-workout"/);
  assert.match(edit, /data-act="redo"/);
  assert.match(edit, /href="#\/import\/file"/);
  assert.match(file("js/app.js"), /plan: \{ render: plan\.renderPlan \}/);
});

test("During a workout there is a way back to Today (the workout keeps running)", async () => {
  const workout = await import("../js/screens/workout.js");
  const s = stateOf();
  s.active = { id: "a1", workoutId: "push", workoutName: "Push", startedAt: Date.now(), finishedAt: null, entries: [] };
  const html = draw(workout, s);
  assert.match(html, /<a class="back" href="#\/today">/);
  assert.ok(s.active, "going back does not end the workout");
});
