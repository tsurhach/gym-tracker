// Owner words: "insert an option of PR for the lifts and then also to calculate percentages out of it ... it should be
// an option available but not a must." Real logic.js, store.js, sync.js, backup and the real exercise screen.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const noop = () => {};
globalThis.window = { addEventListener: noop, dispatchEvent: noop };
globalThis.document = {
  addEventListener: noop,
  visibilityState: "visible",
  documentElement: { lang: "en", dir: "ltr" },
};
globalThis.localStorage = { getItem: () => null, setItem: noop };
globalThis.requestAnimationFrame = noop;

const L = await import("../js/logic.js");
const { emptyState, isValidState, createStore, exportJson, importJson, KEY } =
  await import("../js/store.js");
const { merge } = await import("../js/sync.js");
const { readBackup } = await import("../js/backup.js");
const ex = await import("../js/screens/exercise.js");
const { t } = await import("../js/i18n/index.js");

const lib = JSON.parse(
  fs.readFileSync(new URL("../data/exercises.json", import.meta.url)),
);
const byId = new Map(lib.map((e) => [e.id, e]));
const lookup = (id) => byId.get(id);

const ses = (id, startedAt, sets, exerciseId = "barbell-bench-press") => ({
  id,
  workoutName: "Push",
  startedAt,
  finishedAt: startedAt + 1000,
  entries: [
    {
      exerciseId,
      name: "x",
      primary: "Chest",
      sets: sets.map(([weight, reps, warm]) => ({
        weight,
        reps,
        done: true,
        ...(warm ? { warm: true } : {}),
      })),
    },
  ],
});
const withHistory = (showMax, sets, exerciseId) => {
  const s = emptyState();
  s.sessions = [ses("a", 1_700_000_000_000, sets, exerciseId)];
  if (showMax !== undefined) s.settings.showMax = showMax;
  return s;
};

// ---- the real exercise screen drawn into a stub page ----
function box() {
  return {
    innerHTML: "",
    hidden: false,
    value: "",
    style: {},
    handlers: {},
    addEventListener(n, f) {
      this.handlers[n] = f;
    },
    querySelector() {
      return null;
    },
    querySelectorAll() {
      return [];
    },
    setAttribute: noop,
    classList: { toggle: noop, add: noop, remove: noop },
  };
}
function drawScreen(state, exerciseId = "barbell-bench-press") {
  const where = {};
  const generic = box();
  const maxBox = box();
  maxBox.parts = { summary: box(), body: box() };
  maxBox.querySelector = (sel) =>
    sel === "summary"
      ? maxBox.parts.summary
      : sel === "[data-max-body]"
        ? maxBox.parts.body
        : sel === "[data-max-in]"
          ? where.input
          : sel === "[data-max-bad]"
            ? where.bad
            : null;
  where.input = box();
  where.bad = box();
  where.bad.hidden = true;
  const root = box();
  root.isConnected = true;
  root.querySelector = (sel) =>
    sel === "[data-max]"
      ? root.innerHTML.includes("data-max")
        ? maxBox
        : null
      : sel === "[data-media]" || sel === "[data-plates]"
        ? null
        : generic;
  state.active = {
    workoutName: "Push",
    workoutId: "w1",
    startedAt: 5,
    entries: [
      {
        exerciseId,
        name: "x",
        primary: "Chest",
        sets: [{ weight: 60, reps: 5, done: false }],
      },
    ],
  };
  state.workouts = [{ id: "w1", name: "Push", muscles: [], items: [] }];
  let saves = 0;
  const ctx = {
    state,
    lookup,
    params: { id: exerciseId },
    save: () => {
      saves++;
      return true;
    },
    go: noop,
  };
  ex.render(root, ctx);
  return { root, maxBox, where, ctx, saves: () => saves };
}
const click = (maxBox, attr) =>
  maxBox.handlers.click({
    target: { closest: () => ({ hasAttribute: (a) => a === attr }) },
  });

// ---- the switch ----
test("with the switch off (the default), the exercise screen shows no max", () => {
  assert.equal(emptyState().settings.showMax, undefined);
  const { root } = drawScreen(withHistory(undefined, [[80, 8]]));
  assert.doesNotMatch(root.innerHTML, /data-max/);
  const off = drawScreen(withHistory(false, [[80, 8]]));
  assert.doesNotMatch(off.root.innerHTML, /data-max/);
});

test("with the switch on, the exercise screen has a closed Your max panel showing the number", () => {
  const { root, maxBox } = drawScreen(withHistory(true, [[80, 8]]));
  assert.match(root.innerHTML, /<details class="card max" data-max>/);
  assert.doesNotMatch(root.innerHTML, /data-max[^>]*\bopen\b/);
  assert.equal(maxBox.parts.summary.innerHTML, "<span>Your max: 101.3 kg</span>");
  assert.match(maxBox.parts.body.innerHTML, /approximate/i);
});

test("timed exercises show no max, even with the switch on", () => {
  const s = withHistory(true, [[0, 60]], "plank");
  assert.equal(L.isTimed(lookup("plank")), true);
  assert.doesNotMatch(drawScreen(s, "plank").root.innerHTML, /data-max/);
});

test("the setting is in the Settings tab, off unless saved on", () => {
  const src = fs.readFileSync(
    new URL("../js/screens/settingstab.js", import.meta.url),
    "utf8",
  );
  assert.match(
    src,
    /data-field="showMax"\$\{settings\.showMax === true \? " checked" : ""\}/,
  );
  assert.equal(t("plan.set.max"), "Show my max and percentages");
});

// ---- the estimate ----
test("80 kg x 8 gives an estimated max of about 101 kg, from that set and its date", () => {
  const e = L.estimateMax(
    withHistory(true, [[80, 8]]).sessions,
    "barbell-bench-press",
  );
  assert.equal(Math.round(e.kg), 101);
  assert.deepEqual([e.weight, e.reps, e.at], [80, 8, 1_700_000_000_000]);
});

test("one rep is the weight itself; the best set of several wins", () => {
  assert.equal(
    L.estimateMax(withHistory(true, [[140, 1]]).sessions, "barbell-bench-press")
      .kg,
    140,
  );
  assert.equal(
    L.estimateMax(
      withHistory(true, [
        [100, 3],
        [60, 10],
        [90, 5],
      ]).sessions,
      "barbell-bench-press",
    ).kg,
    110,
  ); // 100 x 3
});

test("warm-up sets never count toward my max", () => {
  const e = L.estimateMax(
    withHistory(true, [
      [140, 1, true],
      [60, 5],
    ]).sessions,
    "barbell-bench-press",
  );
  assert.equal(e.kg, 70); // 60 x 5, not the 140 warm-up
  assert.equal(
    L.estimateMax(
      withHistory(true, [[140, 1, true]]).sessions,
      "barbell-bench-press",
    ),
    null,
  );
});

test("no estimate without a set of 1 to 10 reps, and none for body weight only", () => {
  assert.equal(
    L.estimateMax(
      withHistory(true, [
        [50, 12],
        [40, 20],
      ]).sessions,
      "barbell-bench-press",
    ),
    null,
  );
  assert.equal(
    L.estimateMax(withHistory(true, [[0, 8]]).sessions, "barbell-bench-press"),
    null,
  );
  assert.equal(L.estimateMax([], "barbell-bench-press"), null);
  const { maxBox } = drawScreen(withHistory(true, [[0, 8]]));
  assert.equal(maxBox.parts.summary.innerHTML, "<span>Your max</span>");
  assert.match(maxBox.parts.body.innerHTML, /No estimate yet/);
  assert.doesNotMatch(maxBox.parts.body.innerHTML, /<table/);
});

// ---- my own max ----
test("my typed max replaces the estimate, can be cleared, and only sane numbers are accepted", () => {
  const s = withHistory(true, [[80, 8]]);
  assert.equal(
    L.maxInUse(s.settings, s.sessions, "barbell-bench-press").kind,
    "estimate",
  );
  const { maxBox, where, ctx, saves } = drawScreen(s);
  where.input.value = "110";
  click(maxBox, "data-max-save");
  assert.equal(ctx.state.settings.maxes["barbell-bench-press"].kg, 110);
  assert.equal(
    L.maxInUse(ctx.state.settings, ctx.state.sessions, "barbell-bench-press")
      .kg,
    110,
  );
  assert.equal(maxBox.parts.summary.innerHTML, "<span>Your max: 110 kg</span>");
  assert.equal(saves(), 1);
  click(maxBox, "data-max-clear");
  assert.equal(ctx.state.settings.maxes, undefined);
  assert.equal(maxBox.parts.summary.innerHTML, "<span>Your max: 101.3 kg</span>");
  for (const bad of ["", "0", "-5", "abc", "1001", "1e3"])
    assert.equal(L.parseMax(bad), null, bad);
  assert.equal(L.parseMax("100,5"), 100.5);
  where.input.value = "abc";
  click(maxBox, "data-max-save");
  assert.equal(where.bad.hidden, false);
  assert.equal(ctx.state.settings.maxes, undefined);
});

// ---- percentages ----
test("the percent table runs 100 to 60 with 1, 2, 4, 6, 8, 10, 12, 15, 20 reps", () => {
  const rows = L.percentTable(100, { step: 2.5 });
  assert.deepEqual(
    rows.map((r) => r.pct),
    [100, 95, 90, 85, 80, 75, 70, 65, 60],
  );
  assert.deepEqual(
    rows.map((r) => r.reps),
    [1, 2, 4, 6, 8, 10, 12, 15, 20],
  );
  assert.deepEqual(
    rows.map((r) => r.kg),
    [100, 95, 90, 85, 80, 75, 70, 65, 60],
  );
});

test("percent weights are rounded to my plates (bar 20, plates 20 and 5 only: steps of 10)", () => {
  const plates = [20, 5];
  const rows = L.percentTable(101.3, { empty: 20, plates });
  for (const r of rows) {
    assert.equal(
      L.platesPerSide(r.kg, 20, plates).exact,
      true,
      `${r.pct}% -> ${r.kg} can be loaded`,
    );
    assert.equal((r.kg - 20) % 10, 0);
  }
  assert.equal(rows[0].kg, 100);
  // the standard plate set: steps of 2.5 above the bar
  assert.deepEqual(
    L.percentTable(100, { empty: 20 })
      .map((r) => r.kg)
      .slice(0, 3),
    [100, 95, 90],
  );
});

test("without plates the weights round to the step (2.5 by default)", () => {
  assert.deepEqual(
    L.percentTable(57, { step: 2.5 })
      .map((r) => r.kg)
      .slice(0, 2),
    [55, 52.5],
  );
  assert.equal(L.loadable(10.3), 10);
});

test("the panel table uses the real plate rule: barbell on the bar, dumbbell on steps", () => {
  const bar = drawScreen(withHistory(true, [[80, 8]]));
  assert.match(bar.maxBox.parts.body.innerHTML, /<td>100%<\/td><td><bdi dir="ltr">100 kg<\/bdi><\/td>|<td>100%<\/td><td>100 kg<\/td>/);
  const db = drawScreen(
    withHistory(true, [[30, 8]], "dumbbell-bench-press"),
    "dumbbell-bench-press",
  );
  assert.equal(db.maxBox.parts.summary.innerHTML, "<span>Your max: 38 kg</span>");
  assert.match(db.maxBox.parts.body.innerHTML, /<td>37\.5 kg<\/td>/); // 38 kg x 100% on a 2.5 step
});

// ---- old data, backup, sync ----
test("old saved data without the setting still loads, with the switch off", () => {
  const old = { ...emptyState(), settings: { goal: "strength", showPhotos: true, restSeconds: 90 } };
  assert.equal(isValidState(old), true);
  const m = new Map([[KEY, JSON.stringify(old)]]);
  const r = createStore({
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => m.set(k, v),
    removeItem: (k) => m.delete(k),
  }).load();
  assert.equal(r.recovered, false);
  assert.deepEqual(r.state.settings, old.settings);
  assert.doesNotMatch(drawScreen(r.state).root.innerHTML, /data-max/);
});

test("a bad switch or a bad typed max is not a valid state", () => {
  const ok = (settings) =>
    isValidState({
      ...emptyState(),
      settings: { ...emptyState().settings, ...settings },
    });
  assert.equal(ok({ showMax: true, maxes: { a: { kg: 100, at: 1 } } }), true);
  for (const bad of [
    { showMax: "yes" },
    { maxes: [] },
    { maxes: { a: { kg: -1, at: 1 } } },
    { maxes: { a: { kg: 5000, at: 1 } } },
    { maxes: { a: { kg: 100 } } },
    { maxes: { a: 5 } },
  ])
    assert.equal(ok(bad), false, JSON.stringify(bad));
});

test("backup and restore keep the switch and my typed maxes", () => {
  const s = emptyState();
  s.settings.showMax = true;
  s.settings.maxes = {
    "barbell-bench-press": { kg: 110, at: 1_700_000_000_000 },
    "barbell-squat": { kg: 160.5, at: 1_700_000_100_000 },
  };
  assert.deepEqual(importJson(exportJson(s)).settings, s.settings);
  assert.deepEqual(readBackup(exportJson(s)).state.settings, s.settings);
});

test("sync carries the switch and my typed maxes to the other phone (later settings win)", () => {
  const a = emptyState();
  a.settings.updatedAt = 1;
  const b = emptyState();
  b.settings.updatedAt = 2;
  b.settings.showMax = true;
  b.settings.maxes = { "barbell-squat": { kg: 160, at: 5 } };
  const r = merge(a, b);
  assert.equal(r.error, undefined);
  assert.equal(r.state.settings.showMax, true);
  assert.deepEqual(r.state.settings.maxes, b.settings.maxes);
});

test("Hebrew: every new panel string exists in Hebrew", async () => {
  const he = (await import("../js/i18n/he.js")).default;
  const en = (await import("../js/i18n/en.js")).default;
  const keys = Object.keys(en).filter((k) =>
    /^exercise\.max\.|^plan\.set\.max|^history\.max$/.test(k),
  );
  assert.ok(keys.length >= 14);
  for (const k of keys) assert.ok(typeof he[k] === "string" && he[k], k);
});

test("the table never tells me to lift more than my max", () => {
  for (const max of [101.3, 57, 100, 143.7, 38])
    for (const opts of [{ empty: 20 }, { empty: 20, plates: [20, 5] }, { step: 2.5 }, { step: 1.25 }])
      for (const r of L.percentTable(max, opts)) assert.ok(r.kg <= (max * r.pct) / 100 + 1e-9 || r.kg <= (opts.empty ?? opts.step), `${max} at ${r.pct}% shows ${r.kg}`);
  assert.equal(L.percentTable(101.3, { empty: 20 })[0].kg, 100);
  const { maxBox } = drawScreen(withHistory(true, [[80, 8]]));
  assert.match(maxBox.parts.body.innerHTML, /100 kg/);
  assert.doesNotMatch(maxBox.parts.body.innerHTML, /102\.5/);
});

test("Hebrew panel: weights are isolated left-to-right with the app's kg unit, a space after the colon", () => {
  const he = fs.readFileSync(new URL("../js/i18n/he/train.js", import.meta.url), "utf8");
  assert.doesNotMatch(he, /exercise\.max[^\n]*ק״ג/);
  const { maxBox } = drawScreen(withHistory(true, [[80, 8]]));
  assert.equal(maxBox.parts.summary.innerHTML, "<span>Your max: 101.3 kg</span>");
  assert.doesNotMatch(maxBox.parts.body.innerHTML, /about/);
});
