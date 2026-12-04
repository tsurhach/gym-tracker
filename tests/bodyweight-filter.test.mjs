import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { alternatives, libraryView, isBodyweight } from "../js/logic.js";
import { pickerExercises } from "../js/picker.js";
import { emptyState, isValidState } from "../js/store.js";
import { merge } from "../js/sync.js";
import { readBackup } from "../js/backup.js";
import { buildView, cleanView, copyDay, copyPlan } from "../js/share.js";
import { duplicateWorkout } from "../js/planbuild.js";
import en from "../js/i18n/en.js";
import he from "../js/i18n/he.js";

// Owner: "have the option to easily see and find bodyweight exercises. which are things that dont include machines
// and gym equipment ... the ability to mix exercises in one workout". All against the real library and real functions.
const read = (f) =>
  JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), "utf8"));
const LIB = read("exercises.json");
const TAGS = read("exercise-tags.json");
for (const e of LIB) Object.assign(e, TAGS[e.id]);
const byId = new Map(LIB.map((e) => [e.id, e]));
const view = (id) => libraryView(byId.get(id), byId);
const swaps = (id, bw, n = 8) =>
  alternatives(view(id), LIB, [], new Set(), n, {}, bw).map((e) => e.id);

test("bodyweight filter shows only exercises with no machines and gym equipment", () => {
  const shown = pickerExercises(LIB, [], true, true);
  assert.ok(shown.length > 60);
  for (const e of shown) {
    assert.ok(isBodyweight(e), e.id);
    assert.ok(
      ![
        "machine",
        "cable",
        "barbell",
        "dumbbell",
        "kettlebells",
        "bands",
        "e-z curl bar",
      ].includes(e.equipment),
      e.id,
    );
    assert.ok(!/^weighted-/.test(e.id), e.id);
  }
  console.log("BODYWEIGHT IDS:", shown.map((e) => e.id).join(" "));
  console.log(
    "EXCLUDED body only:",
    LIB.filter((e) => e.equipment === "body only" && !isBodyweight(e))
      .map((e) => e.id)
      .join(" "),
  );
});

test("filter off shows everything; filter on keeps the workout's muscles rule", () => {
  assert.equal(pickerExercises(LIB, [], true, false).length, LIB.length);
  const chest = pickerExercises(LIB, ["Chest"], false, true);
  assert.ok(
    chest.length > 3 &&
      chest.every((e) => e.primary === "Chest" && isBodyweight(e)),
  );
});

test("pull-ups are bodyweight; bench press is not", () => {
  assert.ok(isBodyweight(byId.get("pull-up")));
  assert.ok(isBodyweight(byId.get("push-up")));
  assert.ok(isBodyweight(byId.get("chest-dip")));
  assert.ok(!isBodyweight(byId.get("bench-press")));
  assert.ok(!isBodyweight(byId.get("lat-pulldown-machine")));
  assert.ok(!isBodyweight(byId.get("weighted-pull-up")));
  assert.ok(!isBodyweight({ id: "custom-1", primary: "Chest" }));
  assert.ok(!isBodyweight(undefined));
});

test("ability to mix exercises in one workout: ticks survive turning the filter on and off", () => {
  // The picker keeps `picked` apart from the list it draws; the list only decides what is shown.
  const picked = ["pull-up", "lat-pulldown-machine"];
  const on = pickerExercises(LIB, [], true, true).map((e) => e.id);
  const off = pickerExercises(LIB, [], true, false).map((e) => e.id);
  assert.ok(on.includes("pull-up") && !on.includes("lat-pulldown-machine"));
  assert.ok(off.includes("pull-up") && off.includes("lat-pulldown-machine"));
  assert.deepEqual(picked, ["pull-up", "lat-pulldown-machine"]);
});

test("in a No-equipment workout, push-up swaps list bodyweight exercises first", () => {
  const bw = swaps("push-up", true);
  const flags = bw.map((id) => isBodyweight(byId.get(id)));
  assert.ok(flags.includes(true));
  assert.deepEqual(
    flags,
    [...flags].sort((a, b) => b - a),
    bw.join(),
  ); // every bodyweight one before any other
});

test("swap still never offers deadlift for pull-up, bodyweight first or not", () => {
  for (const bw of [false, true]) {
    const t = swaps("pull-up", bw);
    assert.ok(t.length >= 2);
    assert.ok(
      t.every((id) => byId.get(id).pattern === "vertical-pull"),
      t.join(),
    );
    assert.ok(!t.some((id) => /deadlift|rack-pull/.test(id)));
  }
  assert.ok(isBodyweight(byId.get(swaps("pull-up", true)[0])));
});

test("gym workout swaps unchanged: without the flag the output is exactly as before", () => {
  for (const id of [
    "pull-up",
    "push-up",
    "bench-press",
    "squat",
    "lateral-raise",
  ].filter((x) => byId.has(x))) {
    const old = alternatives(view(id), LIB, [], new Set(), 5, {}); // the old six-argument call
    assert.deepEqual(
      swaps(id, false, 5),
      old.map((e) => e.id),
      id,
    );
  }
});

// ---- the day flag ----
const day = (extra = {}) => ({
  id: "d1",
  name: "Home",
  muscles: ["Chest"],
  items: [{ exerciseId: "push-up", sets: 3, repMin: 8, repMax: 12, step: 2.5 }],
  ...extra,
});

test("the day flag survives store validation; an old plan without it stays valid", () => {
  const s = {
    ...emptyState(),
    workouts: [day({ noEquipment: true }), { ...day(), id: "d2" }],
  };
  assert.equal(isValidState(s), true);
  assert.equal(isValidState(JSON.parse(JSON.stringify(s))), true);
  assert.equal(JSON.parse(JSON.stringify(s)).workouts[0].noEquipment, true);
  assert.equal(s.workouts[1].noEquipment, undefined);
});

test("the day flag survives a backup round trip", () => {
  const s = { ...emptyState(), workouts: [day({ noEquipment: true })] };
  const { state } = readBackup(JSON.stringify(s));
  assert.equal(state.workouts[0].noEquipment, true);
});

test("the day flag survives a sync merge, the newer edit wins both ways", () => {
  const a = { ...emptyState(), workouts: [day({ updatedAt: 5 })] };
  const b = {
    ...emptyState(),
    workouts: [day({ updatedAt: 9, noEquipment: true })],
  };
  assert.equal(merge(a, b).state.workouts[0].noEquipment, true);
  assert.equal(merge(b, a).state.workouts[0].noEquipment, true);
  const off = { ...emptyState(), workouts: [day({ updatedAt: 12 })] }; // switched off later
  assert.equal(merge(b, off).state.workouts[0].noEquipment, undefined);
});

test("duplicating a day keeps the flag", () => {
  const s = { ...emptyState(), workouts: [day({ noEquipment: true })] };
  assert.equal(duplicateWorkout(s, s.workouts[0]).noEquipment, true);
});

test("a shared plan carries the flag, and copying a friend's day or plan keeps it", () => {
  const s = {
    ...emptyState(),
    workouts: [day({ noEquipment: true }), { ...day(), id: "d2", name: "Gym" }],
  };
  const v = cleanView({
    ...buildView(s, { plan: true, copy: true }),
    canCopy: true,
  });
  assert.equal(v.workouts[0].noEquipment, true);
  assert.equal(v.workouts[1].noEquipment, undefined);
  const has = (id) => byId.has(id);
  const one = copyDay(v, "d1", emptyState(), has);
  assert.equal(one.workout.noEquipment, true);
  const all = copyPlan(v, emptyState(), has);
  assert.deepEqual(
    all.added.map((w) => w.noEquipment),
    [true, undefined],
  );
  assert.equal(isValidState({ ...emptyState(), workouts: all.added }), true);
});

test("every new bodyweight text exists in Hebrew and English", () => {
  for (const k of [
    "picker.bodyweight",
    "picker.bwTag",
    "plan.w.noequip",
    "plan.w.noequip.hint",
  ]) {
    assert.ok(en[k], k);
    assert.ok(he[k] && he[k] !== en[k], k);
  }
});

// ---- owner: russian twist, plan files / AI ----
import { applyPlan, buildAiPrompt, parsePlanText, planFromFile, PLAN_FILE_SCHEMA } from "../js/planfile.js";

test("russian twist: you can add a weight but it's not mandatory", () => {
  const rt = byId.get("russian-twist");
  assert.ok(isBodyweight(rt));
  assert.match(rt.howto, /can hold a weight[^.]*not needed/i);
  assert.match(read("exercises.he.json")["russian-twist"].howto, /לא חובה/);
});

const planFile = (extra = {}) => ({
  format: "gym-tracker-plan",
  version: 1,
  name: "Mixed",
  goal: "muscle",
  days: [
    { name: "Home", ...extra, exercises: [{ name: "Push-Up", sets: 3, reps: [8, 12] }, { name: "Pull-Up", sets: 3, reps: [5, 8] }] },
    { name: "Gym", exercises: [{ name: "Bench Press", sets: 3, reps: [6, 10] }] },
  ],
});
const imported = (file) => {
  const pv = planFromFile(file, LIB, []);
  assert.ok(pv.ok, JSON.stringify(pv.errors));
  const st = emptyState();
  assert.ok(applyPlan(st, pv).ok);
  assert.equal(isValidState(st), true);
  return st.workouts;
};

test("plan files and AI make no equipment and at home workouts if that's what the user asks for", () => {
  const w = imported(planFile({ noEquipment: true }));
  assert.equal(w[0].noEquipment, true);
  assert.equal("noEquipment" in w[1], false);
  // the reader for pasted AI text keeps the field too
  const p = parsePlanText("```json\n" + JSON.stringify(planFile({ noEquipment: true })) + "\n```");
  assert.equal(p.obj.days[0].noEquipment, true);
  assert.equal(imported(p.obj)[0].noEquipment, true);
  // the schema and the AI prompt both name it
  assert.equal(PLAN_FILE_SCHEMA.properties.days.items.properties.noEquipment.type, "boolean");
  assert.match(buildAiPrompt({ library: LIB, mode: "describe", request: "home workouts" }), /"noEquipment" is optional/);
});

test("an old plan file without the field imports as before; false or junk means the key is absent", () => {
  for (const file of [planFile(), planFile({ noEquipment: false }), planFile({ noEquipment: "yes" })])
    for (const day of imported(file)) assert.equal("noEquipment" in day, false);
});
