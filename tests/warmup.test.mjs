// Warm-up sets (owner, 8 Dec: "lets go with b, but have the option for it to be dynamic ... toggle on and off warm ups for each exercise").
// Every test is in his words, against the real functions and screens the app uses.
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
globalThis.CSS = { escape: (s) => s };

const { emptyState, isValidState, createStore, exportCsv, KEY } =
  await import("../js/store.js");
const L = await import("../js/logic.js");
const S = await import("../js/session.js");
const { buildPlan, proposeItems } = await import("../js/proposal.js");
const { planFromFile, applyPlan, validatePlanFile, buildAiPrompt } =
  await import("../js/planfile.js");
const { merge, addBackup } = await import("../js/sync.js");
const { readBackup } = await import("../js/backup.js");
const { summary } = await import("../js/screens/history.js");
const { buildView } = await import("../js/share.js");
const { setLang, t } = await import("../js/i18n/index.js");
const en = (await import("../js/i18n/en.js")).default;
const he = (await import("../js/i18n/he.js")).default;
const exerciseScreen = await import("../js/screens/exercise.js");
const planScreen = await import("../js/screens/plan.js");
const settingsTab = await import("../js/screens/settingstab.js");

const lib = JSON.parse(
  fs.readFileSync(new URL("../data/exercises.json", import.meta.url)),
);
const byId = new Map(lib.map((e) => [e.id, e]));
const lookup = (id) => byId.get(id);
const NOW = 1_700_000_000_000;
const item = (o = {}) => ({
  exerciseId: "bench-press",
  sets: 3,
  repMin: 8,
  repMax: 10,
  step: 2.5,
  ...o,
});
const ses = (id, at, sets, exerciseId = "bench-press") => ({
  id,
  workoutName: "Push",
  startedAt: at,
  finishedAt: at + 3600_000,
  entries: [{ exerciseId, name: "Bench Press", primary: "Chest", sets }],
});
const W = (weight, reps) => ({ weight, reps, done: true });
const warm = (weight, reps) => ({ weight, reps, done: true, warm: true });

function stateWith(sessions, items = [item()]) {
  const s = emptyState();
  s.workouts = [{ id: "w1", name: "Push", muscles: ["Chest"], items }];
  s.sessions = sessions;
  return s;
}

test("warm-up sets never change my advice or what is filled in next time", () => {
  const plain = [ses("a", 1, [W(60, 10), W(60, 10), W(60, 10)])];
  const withWarm = [
    ses("a", 1, [warm(20, 8), warm(40, 5), W(60, 10), W(60, 10), W(60, 10)]),
  ];
  const ex = lookup("bench-press");
  const lastOf = (ss) => L.exerciseHistory(ss, "bench-press").at(-1).sets;
  assert.deepEqual(lastOf(withWarm), lastOf(plain));
  const settings = emptyState().settings;
  assert.deepEqual(
    L.advice(lastOf(withWarm), item(), ex, settings),
    L.advice(lastOf(plain), item(), ex, settings),
  );
  assert.deepEqual(
    L.prefill(lastOf(withWarm), item(), ex, settings),
    L.prefill(lastOf(plain), item(), ex, settings),
  );
});

test("a heavy warm-up does not become 'last time' or my personal best", () => {
  // a 100 kg "warm-up" typed by mistake next to 60 kg work sets
  const hist = [
    ses("a", 1, [W(60, 8), W(60, 8)]),
    ses("b", 2, [warm(100, 3), W(60, 8), W(60, 8)]),
  ];
  const h = L.exerciseHistory(hist, "bench-press");
  assert.deepEqual(h.at(-1).sets, [
    { weight: 60, reps: 8 },
    { weight: 60, reps: 8 },
  ]);
  const past = h.flatMap((x) => x.sets);
  assert.equal(L.isPersonalBest(past, { weight: 100, reps: 3 }), true); // sanity: 100 would be a record if it counted
  assert.equal(Math.max(...past.map((p) => p.weight)), 60); // but it is not in the past list
  // a session that is only warm-ups has no history at all
  assert.deepEqual(
    L.exerciseHistory([ses("c", 3, [warm(20, 8)])], "bench-press")[0].sets,
    [],
  );
});

test("warm-ups are not in my muscle sets, my history volume or my set count", () => {
  const s = ses("a", NOW, [warm(30, 8), warm(45, 5), W(60, 8), W(60, 8)]);
  assert.equal(L.muscleTally([s], NOW + 1000).Chest, 2);
  const m = summary(s, [s]);
  assert.equal(m.sets, 2);
  assert.equal(m.volume, 960);
  assert.equal(m.bests.length, 0);
  // a day with only a warm-up does not mark the muscle as trained
  const only = ses("b", NOW, [warm(30, 8)]);
  assert.equal(L.muscleTally([only], NOW + 1000).Chest, 0);
});

test("typing a warm-up weight does not change my working weights", () => {
  const sets = [
    { weight: 30, reps: 8, done: false, warm: true },
    { weight: 60, reps: 8, done: false },
    { weight: 60, reps: 8, done: false },
  ];
  sets[0].weight = 35; // typed on the W row
  S.carryWeight(sets, 0, 30);
  assert.deepEqual(
    sets.map((x) => x.weight),
    [35, 60, 60],
  );
  // and a working weight typed on set 1 never rewrites the warm-up rows above it
  const s2 = [
    { weight: 30, reps: 8, done: false, warm: true },
    { weight: 60, reps: 8, done: false },
    { weight: 60, reps: 8, done: false },
  ];
  s2[1].weight = 70;
  S.carryWeight(s2, 1, 60);
  assert.deepEqual(
    s2.map((x) => x.weight),
    [30, 70, 70],
  );
});

test("a plan with 2 warm-up sets gives 2 W rows on top, about 50% and 75% of the working weight", () => {
  const st = stateWith(
    [ses("a", 1, [W(60, 8), W(60, 8), W(60, 8)])],
    [item({ warm: 2 })],
  );
  S.startSession(st, "w1", lookup, NOW);
  const rows = st.active.entries[0].sets;
  assert.equal(rows.length, 5);
  assert.deepEqual(
    rows.slice(0, 2).map((r) => [r.warm, r.weight, r.reps, r.done]),
    [
      [true, 30, 8, false],
      [true, 45, 5, false],
    ],
  );
  assert.ok(rows.slice(2).every((r) => !r.warm && r.weight === 60));
});

test("warm-up weights round to the plate step; first time (no weight yet) stays blank; body weight is 0", () => {
  const st = stateWith(
    [ses("a", 1, [W(62.5, 8), W(62.5, 8), W(62.5, 8)])],
    [item({ warm: 2, step: 2.5 })],
  );
  S.startSession(st, "w1", lookup, NOW);
  assert.deepEqual(
    st.active.entries[0].sets.slice(0, 2).map((r) => r.weight),
    [32.5, 47.5],
  );
  const fresh = stateWith([], [item({ warm: 1 })]);
  S.startSession(fresh, "w1", lookup, NOW);
  assert.deepEqual(fresh.active.entries[0].sets[0], {
    weight: null,
    reps: 8,
    done: false,
    warm: true,
  });
  const bw = stateWith([], [item({ exerciseId: "push-up", warm: 1 })]);
  S.startSession(bw, "w1", lookup, NOW);
  assert.equal(bw.active.entries[0].sets[0].weight, 0);
  assert.equal(bw.active.entries[0].sets[0].warm, true);
});

test("turning warm-up on or off for one exercise today does not change my plan", () => {
  const st = stateWith([ses("a", 1, [W(60, 8), W(60, 8), W(60, 8)])]);
  S.startSession(st, "w1", lookup, NOW);
  const plan = JSON.stringify(st.workouts);
  const entry = st.active.entries[0];
  assert.equal(entry.sets.length, 3);
  S.setWarmup(entry, 1, 2.5); // toggle on: 1 W row on top
  assert.deepEqual(
    entry.sets.map((x) => !!x.warm),
    [true, false, false, false],
  );
  assert.equal(entry.sets[0].weight, 30);
  S.addWarmSet(entry, 2.5); // "+ Add warm-up set": second row, 75%, under the first W row
  assert.deepEqual(
    entry.sets.slice(0, 2).map((x) => x.weight),
    [30, 45],
  );
  assert.equal(entry.sets.length, 5);
  entry.sets[0].done = true; // already done warm-up stays when turned off
  S.setWarmup(entry, 0, 2.5);
  assert.deepEqual(
    entry.sets.map((x) => !!x.warm),
    [true, false, false, false],
  );
  assert.equal(entry.sets[0].done, true);
  assert.equal(JSON.stringify(st.workouts), plan);
});

test("skipped (unticked) warm-up rows vanish when I finish, ticked ones are saved but never count", () => {
  const st = stateWith(
    [ses("a", 1, [W(60, 8), W(60, 8), W(60, 8)])],
    [item({ warm: 2 })],
  );
  S.startSession(st, "w1", lookup, NOW);
  const e = st.active.entries[0];
  e.sets[0].done = true; // W1 done, W2 skipped
  e.sets[2].done = true;
  S.finishSession(st, NOW + 1000);
  const saved = st.sessions.at(-1).entries[0].sets;
  assert.deepEqual(
    saved.map((x) => !!x.warm),
    [true, false],
  );
  assert.deepEqual(L.exerciseHistory(st.sessions, "bench-press").at(-1).sets, [
    { weight: 60, reps: 8 },
  ]);
});

test("the open sets of a workout are working sets: a skipped warm-up never keeps an exercise 'not done'", () => {
  const st = stateWith([ses("a", 1, [W(60, 8)])], [item({ warm: 1, sets: 1 })]);
  S.startSession(st, "w1", lookup, NOW);
  st.active.entries[0].sets[1].done = true; // working set ticked, warm-up skipped
  assert.equal(S.nextEntryId(st.active, "other"), null);
  assert.deepEqual(S.afterSupersetSet(st.active, "bench-press"), {
    rest: false,
    goTo: null,
  });
});

test("swapping an exercise counts only working sets already done", () => {
  const st = stateWith([], [item({ warm: 1 })]);
  S.startSession(st, "w1", lookup, NOW);
  st.active.entries[0].sets[0].done = true; // only the warm-up is done
  S.swapEntry(st, "bench-press", "dumbbell-bench-press", lookup);
  const e = st.active.entries.find(
    (x) => x.exerciseId === "dumbbell-bench-press",
  );
  assert.equal(e.sets.filter((x) => !x.warm).length, 3);
});

test("settings switch on: a proposed plan gives warm-up 1 to the first heavy exercise of each workout, off gives none", () => {
  const drafts = [
    { name: "Push", muscles: ["Chest", "Shoulders", "Triceps"] },
    { name: "Home", muscles: ["Chest", "Abs"], noEquipment: true },
  ];
  const on = buildPlan(drafts, lib, "muscle", true);
  const off = buildPlan(drafts, lib, "muscle");
  assert.ok(off.every((w) => w.items.every((it) => it.warm === undefined)));
  const push = on[0].items;
  assert.equal(push.filter((it) => it.warm).length, 1);
  assert.equal(push[0].warm, 1); // the first (heaviest) one
  for (const w of on)
    for (const it of w.items)
      if (it.warm)
        assert.ok(
          !L.isBodyweight(lookup(it.exerciseId)) &&
            !L.isTimed(lookup(it.exerciseId)),
        );
  assert.equal(on[1].items.filter((it) => it.warm).length, 0); // body weight day: nothing heavy
});

test('a plan file may say "warmup": 1 or 2; old files still work; ready-made programs follow the switch', () => {
  const file = (extra) => ({
    format: "gym-tracker-plan",
    version: 1,
    name: "P",
    goal: "muscle",
    days: [
      {
        name: "A",
        exercises: [
          { name: "Bench Press", sets: 3, reps: [8, 10], ...extra },
          { name: "Dumbbell Bicep Curl", sets: 3, reps: [8, 12] },
        ],
      },
    ],
  });
  assert.equal(validatePlanFile(file({})).ok, true);
  assert.equal(validatePlanFile(file({ warmup: 2 })).ok, true);
  assert.equal(validatePlanFile(file({ warmup: 5 })).ok, false);
  const apply = (f, warmups) => {
    const st = emptyState();
    applyPlan(st, planFromFile(f, lib, [], warmups ? L.isHeavy : null));
    return st.workouts[0].items;
  };
  assert.equal(apply(file({ warmup: 2 }), false)[0].warm, 2);
  assert.equal(apply(file({}), false)[0].warm, undefined);
  assert.equal(apply(file({}), true)[0].warm, 1);
  assert.equal(apply(file({}), true)[1].warm, undefined);
  assert.equal(apply(file({ warmup: 2 }), true)[0].warm, 2); // the file's own number wins
  const p = buildAiPrompt({ library: lib, custom: [], mode: "describe" });
  assert.ok(p.includes('"warmup"') && p.length < 11000, String(p.length));
});

test("old saved data without warm loads unchanged; data with warm survives save, sync and backup", () => {
  const old = stateWith([ses("a", 1, [W(60, 8)])]);
  assert.equal(isValidState(JSON.parse(JSON.stringify(old))), true);
  const mixed = stateWith(
    [ses("a", 1, [warm(30, 8), W(60, 8)])],
    [item({ warm: 2 })],
  );
  mixed.workouts[0].updatedAt = 5;
  mixed.sessions[0].updatedAt = 5;
  assert.equal(isValidState(mixed), true);
  // store round trip
  const m = new Map();
  const store = createStore({
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  });
  assert.equal(store.save(mixed), true);
  const back = store.load().state;
  assert.equal(back.sessions[0].entries[0].sets[0].warm, true);
  assert.equal(back.workouts[0].items[0].warm, 2);
  // sync: a second phone with an empty state receives both
  const r = merge(emptyState(), mixed);
  assert.equal(r.state.sessions[0].entries[0].sets[0].warm, true);
  assert.equal(r.state.workouts[0].items[0].warm, 2);
  const r2 = addBackup(emptyState(), mixed);
  assert.equal(r2.state.sessions[0].entries[0].sets[0].warm, true);
  // backup file
  const file = readBackup(JSON.stringify(mixed));
  assert.equal(file.state.sessions[0].entries[0].sets[0].warm, true);
  assert.equal(file.state.workouts[0].items[0].warm, 2);
  // old data through the same paths stays exactly as it was
  assert.deepEqual(merge(emptyState(), old).state.sessions, old.sessions);
});

test("warm-ups are not shared with friends and not in the spreadsheet export", () => {
  const st = stateWith([ses("a", NOW, [warm(30, 8), W(60, 8)])]);
  const view = buildView(st, { plan: false });
  assert.equal(view.sessions[0].entries[0].sets.length, 1);
  const csv = exportCsv(st).trim().split("\r\n");
  assert.equal(csv.length, 2); // header + the one working set
  assert.ok(csv[1].includes(",1,60,8,"));
});

// ---- the real screens ----
function fakeEl() {
  const el = {
    innerHTML: "",
    dataset: {},
    style: {},
    hidden: false,
    isConnected: true,
    classList: { toggle: noop, add: noop, remove: noop },
    setAttribute: noop,
    addEventListener: noop,
    scrollIntoView: noop,
    matches: () => false,
    querySelectorAll: () => [],
    querySelector: () => fakeEl(),
    insertAdjacentHTML: noop,
  };
  return el;
}
function drawExercise(state) {
  const root = fakeEl();
  const ctx = {
    state,
    library: lib,
    lookup,
    save: async () => true,
    go: noop,
    params: { id: "bench-press" },
    sync: { status: () => "off" },
  };
  try {
    exerciseScreen.render(root, ctx);
  } catch (e) {
    if (!root.innerHTML) throw e;
  }
  return root.innerHTML;
}

test("exercise screen shows W rows on top (ח in Hebrew), numbers working sets 1.., the Warm-up toggle and the add button", () => {
  const st = stateWith(
    [ses("a", 1, [W(60, 8), W(60, 8), W(60, 8)])],
    [item({ warm: 2 })],
  );
  S.startSession(st, "w1", lookup, NOW);
  setLang("en");
  const html = drawExercise(st);
  const marks = [...html.matchAll(/class="set-n[^"]*"[^>]*>([^<]*)</g)].map(
    (m) => m[1],
  );
  assert.deepEqual(marks, ["W", "W", "1", "2", "3"]);
  assert.match(html, /data-act="warm-toggle"[^>]*checked/);
  assert.ok(
    html.includes(t("exercise.warmToggle")) &&
      html.includes(t("exercise.addWarm")),
  );
  setLang("he");
  const heHtml = drawExercise(st);
  assert.deepEqual(
    [...heHtml.matchAll(/class="set-n[^"]*"[^>]*>([^<]*)</g)].map((m) => m[1]),
    ["ח", "ח", "1", "2", "3"],
  );
  assert.equal(he["exercise.warmMark"], "ח");
  assert.equal(he["exercise.warmToggle"], "חימום");
  assert.equal(en["exercise.warmMark"], "W");
  setLang("en");
  // no toggle without warm-up rows being on: unchecked
  const st2 = stateWith([ses("a", 1, [W(60, 8)])]);
  S.startSession(st2, "w1", lookup, NOW);
  assert.doesNotMatch(drawExercise(st2), /data-act="warm-toggle"[^>]*checked/);
});

test("plan: each exercise has Off / 1 / 2 warm-up sets; Settings has the switch", () => {
  const st = stateWith([], [item({ warm: 1 })]);
  const root = fakeEl();
  const ctx = {
    state: st,
    library: lib,
    lookup,
    save: async () => true,
    go: noop,
    sync: { status: () => "off" },
    share: {},
  };
  try {
    planScreen.render(root, ctx);
  } catch (e) {
    if (!root.innerHTML) throw e;
  }
  // the editor of an exercise is drawn only when it is open: look at its source helper instead
  assert.ok(planScreen.warmHtml, "plan.js exports warmHtml");
  const h = planScreen.warmHtml(item({ warm: 1 }));
  assert.equal([...h.matchAll(/data-act="x-warm"/g)].length, 3);
  assert.match(h, /data-n="1"[^>]*aria-pressed="true"/);
  assert.match(h, /data-n="0"[^>]*aria-pressed="false"/);
  const sroot = fakeEl();
  try {
    settingsTab.render(sroot, { ...ctx, params: {} });
  } catch (e) {
    if (!sroot.innerHTML) throw e;
  }
  assert.match(sroot.innerHTML, /data-field="warmups"/);
  assert.ok(sroot.innerHTML.includes(en["plan.set.warmups"]));
});
