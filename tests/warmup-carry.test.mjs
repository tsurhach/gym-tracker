// Owner words: "swapping keeps the warm-ups", "a shared plan keeps its warm-ups". Real session.js and share.js.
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

const { emptyState } = await import("../js/store.js");
const S = await import("../js/session.js");
const { buildView, cleanView, copyDay } = await import("../js/share.js");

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
const stateWith = (items) => {
  const s = emptyState();
  s.workouts = [{ id: "w1", name: "Push", muscles: ["Chest"], items }];
  return s;
};

test("swapping keeps the warm-ups: not-yet-done W rows carry over, done ones stay behind", () => {
  const st = stateWith([item({ warm: 2 })]);
  S.startSession(st, "w1", lookup, NOW);
  st.active.entries[0].sets[0].done = true; // first warm-up ticked, second still open
  S.swapEntry(st, "bench-press", "dumbbell-bench-press", lookup);
  const e = st.active.entries.find(
    (x) => x.exerciseId === "dumbbell-bench-press",
  );
  assert.equal(e.sets.filter((x) => x.warm).length, 1);
  assert.equal(e.sets[0].warm, true);
});

test("swapping keeps a warm-up I turned on today, and none stays none", () => {
  const st = stateWith([item()]);
  S.startSession(st, "w1", lookup, NOW);
  S.setWarmup(st.active.entries[0], 1, 2.5);
  S.swapEntry(st, "bench-press", "dumbbell-bench-press", lookup);
  assert.equal(st.active.entries[0].sets.filter((x) => x.warm).length, 1);
  const st3 = stateWith([item()]);
  S.startSession(st3, "w1", lookup, NOW);
  S.swapEntry(st3, "bench-press", "dumbbell-bench-press", lookup);
  assert.equal(
    st3.active.entries[0].sets.some((x) => x.warm),
    false,
  );
});

test("swapping in the plan keeps the exercise's warm-up setting", () => {
  const st = stateWith([item({ warm: 2 })]);
  S.startSession(st, "w1", lookup, NOW);
  S.swapEntry(st, "bench-press", "dumbbell-bench-press", lookup, {
    inPlan: true,
  });
  assert.equal(st.workouts[0].items[0].exerciseId, "dumbbell-bench-press");
  assert.equal(st.workouts[0].items[0].warm, 2);
});

test("a shared plan keeps its warm-ups; an old shared link without them gives no warm-up", () => {
  const st = stateWith([
    item({ warm: 2 }),
    item({ exerciseId: "dumbbell-bicep-curl" }),
  ]);
  const view = cleanView({
    ...buildView(st, { plan: true, copy: true }),
    canCopy: true,
  });
  assert.equal(view.workouts[0].items[0].warm, 2);
  assert.equal(view.workouts[0].items[1].warm, undefined);
  const has = (id) => byId.has(id);
  const got = copyDay(view, "w1", emptyState(), has);
  assert.equal(got.workout.items[0].warm, 2);
  assert.equal(got.workout.items[1].warm, undefined);
  const old = cleanView({
    ...view,
    workouts: [
      {
        ...view.workouts[0],
        items: view.workouts[0].items.map(({ warm, ...r }) => r),
      },
    ],
  });
  assert.equal(
    copyDay(old, "w1", emptyState(), has).workout.items[0].warm,
    undefined,
  );
});
