import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { alternatives, isBodyweight } from "../js/logic.js";
import { matchExercise } from "../js/planfile.js";

// Machine and cable batch: real library, real tags, real Hebrew file, real swap ranking, real plan-file matcher.
const J = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const LIB = J("../data/exercises.json");
const TAGS = J("../data/exercise-tags.json");
const HE = J("../data/exercises.he.json");
for (const e of LIB) Object.assign(e, TAGS[e.id]);
const get = (id) => LIB.find((e) => e.id === id);

// id -> [frames, a natural relative that must be among the swaps]
const ADDED = {
  "cable-standing-hip-adduction": [2, "hip-adduction-machine"],
  "smith-machine-split-squat": [2, "bulgarian-split-squat"],
  "smith-machine-reverse-lunge": [2, "forward-lunge"],
  "landmine-squat": [2, "smith-machine-squat"],
  "landmine-romanian-deadlift": [2, "romanian-deadlift"],
  "belt-squat": [1, "barbell-squat"],
  "smith-machine-bulgarian-split-squat": [1, "bulgarian-split-squat"],
  "smith-machine-deadlift": [1, "barbell-deadlift"],
  "smith-machine-row": [1, "bent-over-barbell-row"],
  "smith-machine-close-grip-bench-press": [1, "close-grip-barbell-bench-press"],
  "smith-machine-hack-squat": [1, "hack-squat"],
  "smith-machine-upright-row": [1, "upright-row"],
  "smith-machine-good-morning": [1, "good-morning"],
  "cable-preacher-curl": [1, "preacher-curl"],
  "incline-cable-triceps-extension": [
    1,
    "cable-rope-overhead-triceps-extension",
  ],
};
const EQUIP = (id) =>
  id.startsWith("cable") || id.startsWith("incline-cable")
    ? "cable"
    : id.startsWith("landmine")
      ? "barbell"
      : "machine";
const swaps = (id) =>
  alternatives(get(id), LIB, [], new Set(), 40).map((e) => e.id);

test("every added exercise has its pictures, Hebrew name + howto, tags and right equipment", () => {
  const missing = [];
  for (const [id, [frames]] of Object.entries(ADDED)) {
    const e = get(id);
    if (!e) {
      missing.push(id + ": not in library");
      continue;
    }
    if (e.images !== frames)
      missing.push(`${id}: images ${e.images}, wanted ${frames}`);
    for (let i = 0; i < frames; i++)
      if (!existsSync(new URL(`../img/ex/${id}/${i}.svg`, import.meta.url)))
        missing.push(`${id}: img ${i}.svg`);
    if (existsSync(new URL(`../img/ex/${id}/${frames}.svg`, import.meta.url)))
      missing.push(`${id}: extra picture ${frames}.svg`);
    if (!HE[id]?.he || !HE[id]?.howto) missing.push(id + ": Hebrew name/howto");
    if (!TAGS[id]?.region || !TAGS[id]?.pattern) missing.push(id + ": tags");
    if (!e.howto || !e.name) missing.push(id + ": english name/howto");
    if (e.equipment !== EQUIP(id))
      missing.push(`${id}: equipment ${e.equipment}`);
  }
  console.log(
    `${Object.keys(ADDED).length - new Set(missing.map((m) => m.split(":")[0])).size} added, ${new Set(missing.map((m) => m.split(":")[0])).size} missing${missing.length ? " -> " + missing.join("; ") : ""}`,
  );
  assert.deepEqual(missing, []);
});

test("swap list has the natural relative and never something absurd", () => {
  for (const [id, [, rel]] of Object.entries(ADDED)) {
    const s = swaps(id);
    assert.ok(s.includes(rel), `${id}: ${rel} not in ${s.join()}`);
    for (const x of s)
      assert.equal(get(x).primary, get(id).primary, `${id} offered ${x}`);
  }
  // squats and lunges never get pulls, deadlifts or presses; the deadlift family stays a hinge
  for (const id of [
    "belt-squat",
    "landmine-squat",
    "smith-machine-hack-squat",
    "smith-machine-split-squat",
    "smith-machine-reverse-lunge",
    "smith-machine-bulgarian-split-squat",
  ])
    for (const x of swaps(id))
      assert.ok(
        ["squat", "lunge"].includes(get(x).pattern),
        `${id} offered ${x}`,
      );
  for (const id of [
    "smith-machine-deadlift",
    "smith-machine-good-morning",
    "landmine-romanian-deadlift",
  ])
    for (const x of swaps(id))
      assert.equal(get(x).pattern, "hinge", `${id} offered ${x}`);
  assert.ok(!swaps("smith-machine-split-squat").includes("pull-up"));
  assert.ok(
    !swaps("smith-machine-deadlift").some((x) => /squat|pull-up|curl/.test(x)),
  );
});

test("the 4 new aliases resolve to their target through the plan-file matcher", () => {
  const A = {
    "High Cable Curl": "overhead-cable-curl",
    "Bent-Over Cable Lateral Raise": "cable-rear-delt-fly",
    "Seated Cable Rear Lateral Raise": "cable-rear-delt-fly",
    "Kneeling Cable Triceps Extension": "cable-rope-overhead-triceps-extension",
  };
  for (const [name, id] of Object.entries(A))
    assert.equal(matchExercise(name, LIB)?.id, id, name);
  // the new exercises are matched by their own names, and are not swallowed by an older one
  for (const id of Object.keys(ADDED))
    assert.equal(matchExercise(get(id).name, LIB)?.id, id, get(id).name);
});

test("none of the 15 is bodyweight", () => {
  for (const id of Object.keys(ADDED))
    assert.equal(isBodyweight(get(id)), false, id);
});
