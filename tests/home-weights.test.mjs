import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  alternatives,
  libraryView,
  homeOk,
  bwMode,
  toggleNoEquip,
  toggleHomeWeights,
} from "../js/logic.js";
import { pickerExercises } from "../js/picker.js";
import { buildView, cleanView, copyDay } from "../js/share.js";
import { duplicateWorkout } from "../js/planbuild.js";
import { emptyState, isValidState } from "../js/store.js";
import en from "../js/i18n/en.js";
import he from "../js/i18n/he.js";

// Owner (7 Dec): "Add an option for non-gym-workout, aka at home, to still add weights that are from home (random altered things)".
// Home weights is a second switch next to No equipment: bodyweight PLUS dumbbell/kettlebell moves, never barbell/machine/cable.
const read = (f) =>
  JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), "utf8"));
const LIB = read("exercises.json");
const TAGS = read("exercise-tags.json");
for (const e of LIB) Object.assign(e, TAGS[e.id]);
const byId = new Map(LIB.map((e) => [e.id, e]));
const isDb = (e) => ["dumbbell", "kettlebells"].includes(e.equipment);

test("Home weights offers dumbbell curls for Biceps; No equipment alone offers no dumbbell moves", () => {
  const home = pickerExercises(LIB, ["Biceps"], false, "home");
  assert.ok(
    home.some((e) => e.primary === "Biceps" && e.equipment === "dumbbell"),
  );
  assert.ok(
    !home.some((e) => ["barbell", "machine", "cable"].includes(e.equipment)),
  );
  const plain = pickerExercises(LIB, [], true, true);
  assert.equal(plain.filter(isDb).length, 0);
  assert.ok(pickerExercises(LIB, [], true, "home").length > plain.length);
});

test("swaps list home-weight moves first only when Home weights is on", () => {
  const cur = libraryView(byId.get("dumbbell-bicep-curl"), byId);
  const top = (mode) =>
    alternatives(cur, LIB, [], new Set(), 8, {}, mode).map((e) =>
      byId.get(e.id),
    );
  assert.ok(
    top("home")
      .slice(0, 2)
      .every((e) => homeOk(e, true)),
  );
  assert.ok(!homeOk(LIB.find(isDb), false));
});

test("No equipment off clears Home weights; Home weights on turns No equipment on", () => {
  const w = {};
  toggleHomeWeights(w);
  assert.deepEqual(w, { homeWeights: true, noEquipment: true });
  assert.equal(bwMode(w), "home");
  toggleNoEquip(w);
  assert.deepEqual(w, {});
  assert.equal(bwMode(w), false);
  toggleNoEquip(w);
  assert.equal(bwMode(w), true);
});

test("share, copy and duplicate keep Home weights", () => {
  const day = {
    id: "d1",
    name: "Home",
    muscles: ["Biceps"],
    noEquipment: true,
    homeWeights: true,
    items: [
      {
        exerciseId: "dumbbell-bicep-curl",
        sets: 3,
        repMin: 8,
        repMax: 12,
        step: 2,
      },
    ],
  };
  const s = { ...emptyState(), workouts: [day] };
  const v = cleanView({
    ...buildView(s, { plan: true, copy: true }),
    canCopy: true,
  });
  assert.equal(v.workouts[0].homeWeights, true);
  const one = copyDay(v, "d1", emptyState(), (id) => byId.has(id));
  assert.equal(one.workout.homeWeights, true);
  assert.equal(duplicateWorkout(s, day).homeWeights, true);
  assert.equal(
    isValidState({ ...emptyState(), workouts: [one.workout] }),
    true,
  );
});

test("new Home weights texts exist in English and Hebrew", () => {
  for (const k of ["plan.w.homew", "plan.w.homew.hint"])
    assert.ok(en[k] && he[k] && he[k] !== en[k], k);
});

// Setup step 3 (owner: "Add an option for non-gym-workout, aka at home, to still add weights that are from home").
test("setup: a workout with Home weights proposes a dumbbell curl for Biceps; No equipment alone proposes no dumbbell moves", async () => {
  const { buildPlan } = await import("../js/proposal.js");
  const { readFileSync: rf } = await import("node:fs");
  const L = JSON.parse(rf(new URL("../data/exercises.json", import.meta.url), "utf8"));
  const by = new Map(L.map((e) => [e.id, e]));
  const [home, bw] = buildPlan(
    [
      { name: "Home", muscles: ["Biceps", "Shoulders"], noEquipment: true, homeWeights: true },
      { name: "BW", muscles: ["Biceps", "Shoulders"], noEquipment: true },
    ],
    L,
    "muscle",
  );
  assert.equal(home.homeWeights, true);
  assert.equal(by.get(home.items[0].exerciseId).equipment, "dumbbell");
  assert.match(home.items[0].exerciseId, /curl/);
  assert.equal(bw.homeWeights, undefined);
  assert.ok(bw.items.every((it) => by.get(it.exerciseId).equipment !== "dumbbell"));
  const src = rf(new URL("../js/screens/setup.js", import.meta.url), "utf8");
  assert.match(src, /data-homew/);
});
