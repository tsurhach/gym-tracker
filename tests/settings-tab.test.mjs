import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// The real screens (js/screens/plan.js and settingstab.js) drawn into a stub page, then read as text.
const noop = () => {};
globalThis.window = { addEventListener: noop, dispatchEvent: noop };
globalThis.document = {
  addEventListener: noop,
  visibilityState: "visible",
  documentElement: { lang: "en", dir: "ltr" },
};
globalThis.localStorage = { getItem: () => null, setItem: noop };
globalThis.CSS = { escape: (s) => s };
const { emptyState } = await import("../js/store.js");
const plan = await import("../js/screens/plan.js");
const settingsTab = await import("../js/screens/settingstab.js");
const { t } = await import("../js/i18n/index.js");

function draw(screen) {
  const root = {
    innerHTML: "",
    addEventListener: noop,
    querySelector: () => null,
    querySelectorAll: () => [],
    isConnected: true,
  };
  const state = emptyState();
  state.workouts = [{ id: "w1", name: "Push", muscles: [], items: [] }];
  state.customExercises = [{ id: "c1", name: "My move", primary: "chest" }];
  const ctx = {
    state,
    library: [],
    lookup: () => null,
    save: async () => true,
    go: noop,
    sync: { status: () => "off" },
    share: {},
  };
  try {
    screen.render(root, ctx);
  } catch (e) {
    if (!root.innerHTML) throw e; // the page is drawn before the screen reaches the browser-only parts
  }
  return root.innerHTML;
}

const planHtml = draw(plan);
const setHtml = draw(settingsTab);
const secs = (html) =>
  [...html.matchAll(/data-sec="([^"]+)"/g)].map((m) => m[1]);

test("Plan has only the plan: workouts, default sets and reps, change the whole plan, custom exercises", () => {
  assert.deepEqual(secs(planHtml), ["w:w1", "g:goal", "g:change", "g:own"]);
  assert.match(planHtml, /data-act="add-workout"/);
  for (const gone of [
    "data-schedule",
    "data-appearance",
    "rest-sound",
    'href="#/help"',
    'href="#/sync"',
    'href="#/people"',
    'data-act="export"',
    "app-version",
    'data-field="plate"',
    'data-field="restMin"',
    "data-pics",
  ])
    assert.ok(!planHtml.includes(gone), `Plan must not have ${gone}`);
});

test("everything else is in Settings: settings, plates, backup, sync, people, guide, pictures, version, credits, weekly schedule", () => {
  assert.deepEqual(secs(setHtml), [
    "g:schedule",
    "g:settings",
    "g:plates",
    "g:backup",
  ]);
  for (const need of [
    "data-schedule",
    "data-calbox",
    "data-appearance",
    "rest-sound",
    'href="#/help"',
    'href="#/sync"',
    'href="#/people"',
    'data-act="export"',
    'data-act="export-full"',
    'data-act="export-csv"',
    "app-version",
    "credits",
    'data-field="plate"',
    'data-field="restMin"',
    "data-pics",
    'data-act="pics-dl"',
    'data-act="weekstart"',
  ])
    assert.ok(setHtml.includes(need), `Settings must have ${need}`);
  assert.ok(
    !setHtml.includes('data-act="add-workout"') &&
      !setHtml.includes('data-act="redo"'),
  );
});

test("the bottom bar has a fifth tab, Settings, after Plan; sync, people, guide and backup screens highlight it", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const tabs = [...html.matchAll(/<a href="#\/(\w+)" data-tab="(\w+)">/g)].map(
    (m) => m[2],
  );
  assert.deepEqual(tabs, ["today", "history", "muscles", "plan", "settings"]);
  assert.equal(t("tab.settings"), "Settings");
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const map = app.slice(
    app.indexOf("const TAB_OF"),
    app.indexOf("};", app.indexOf("const TAB_OF")),
  );
  for (const r of ["help", "sync", "people", "person", "join"])
    assert.match(map, new RegExp(`${r}: "settings"`));
  for (const r of ["setup", "import"])
    assert.match(map, new RegExp(`${r}: "plan"`));
});

test("no screen sends the owner back to Plan for a Settings thing", () => {
  for (const f of ["sync", "people"])
    assert.doesNotMatch(
      readFileSync(new URL(`../js/screens/${f}.js`, import.meta.url), "utf8"),
      /#\/plan/,
    );
});
