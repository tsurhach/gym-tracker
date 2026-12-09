import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { alternatives, libraryView, isBodyweight } from "../js/logic.js";
import { matchExercise } from "../js/planfile.js";

// Owner words: swaps are filtered by pattern + muscle + region, never an unrelated lift.
// Every bodyweight exercise added from the candidate list, with one natural swap relative each.
const read = (f) =>
  JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), "utf8"));
const LIB = read("exercises.json");
const TAGS = read("exercise-tags.json");
const HE = read("exercises.he.json");
for (const e of LIB) Object.assign(e, TAGS[e.id]);
const byId = new Map(LIB.map((e) => [e.id, e]));
const top = (id, n = 20) =>
  alternatives(libraryView(byId.get(id), byId), LIB, [], new Set(), n).map(
    (e) => e.id,
  );

const ADDED = {
  "hindu-push-up": "push-up",
  "forward-lunge": "walking-lunge",
  "knee-push-up": "push-up",
  "wall-push-up": "push-up",
  "push-up-shoulder-tap": "push-up",
  "explosive-push-up": "push-up",
  "wall-walk": "pike-push-up",
  "prone-y-raise": "rear-delt-fly",
  "towel-pull-up": "pull-up",
  "towel-row": "inverted-row",
  "cossack-squat": "lateral-lunge",
  "shrimp-squat": "pistol-squat",
  "single-leg-box-squat": "pistol-squat",
  "glute-bridge-march": "glute-bridge",
  "side-lying-hip-abduction": "banded-lateral-walk",
  "side-lying-leg-raise": "hip-abduction-machine",
  "lying-hamstring-walkout": "nordic-hamstring-curl",
  "plank-shoulder-tap": "plank",
  "seated-knee-tuck": "captains-chair-leg-raise",
  "dragon-flag": "lying-leg-raise",
  burpee: "jump-squat",
  "half-burpee": "burpee",
};

test("assisted-dip is not in the library (owner rejected it)", () => {
  assert.ok(!byId.has("assisted-dip"));
  assert.ok(!HE["assisted-dip"] && !TAGS["assisted-dip"]);
  assert.ok(!existsSync(new URL("../img/ex/assisted-dip", import.meta.url)));
});

test("missing-list for every added exercise: 0 missing", () => {
  const missing = [];
  for (const id of Object.keys(ADDED)) {
    const e = byId.get(id);
    if (!e) missing.push(`${id}: not in library`);
    if (!HE[id]?.he) missing.push(`${id}: Hebrew name`);
    if (!HE[id]?.howto) missing.push(`${id}: Hebrew howto`);
    if (!TAGS[id]?.region || !TAGS[id]?.pattern) missing.push(`${id}: tags`);
    for (const n of [0, 1])
      if (!existsSync(new URL(`../img/ex/${id}/${n}.svg`, import.meta.url)))
        missing.push(`${id}: ${n}.svg`);
  }
  assert.deepEqual(missing, []);
  console.log(`${Object.keys(ADDED).length} added, 0 missing`);
});

for (const [id, relative] of Object.entries(ADDED)) {
  test(`${id}: 2 pictures, Hebrew name and howto exist`, () => {
    const e = byId.get(id);
    assert.ok(e, `${id} in library`);
    assert.equal(e.images, 2);
    assert.ok(e.howto);
    for (const n of [0, 1])
      assert.ok(
        existsSync(new URL(`../img/ex/${id}/${n}.svg`, import.meta.url)),
      );
    assert.ok(HE[id]?.he && HE[id]?.howto);
  });
  test(`${id}: swaps include ${relative} and never a deadlift`, () => {
    const t = top(id);
    assert.ok(t.includes(relative), t.join());
    assert.ok(!t.some((x) => /deadlift/.test(x)), t.join());
  });
}

// Single-still batch (one picture each, images: 1). Same checks, one natural swap relative each.
const SINGLE = {
  "archer-push-up": "push-up",
  "handstand-push-up": "pike-push-up",
  "scapular-push-up": "push-up",
  "ninety-degree-push-up": "push-up",
  "one-arm-push-up": "push-up",
  "muscle-up": "pull-up",
  "ring-row": "inverted-row",
  "ring-dip": "triceps-dip",
  "l-sit-pull-up": "pull-up",
  "reverse-snow-angel": "superman",
  "jumping-jack": "jump-squat",
  "high-knees": "jump-squat",
  "plank-jack": "plank",
  "bear-plank": "plank",
  "frog-pump": "glute-bridge",
  "hamstring-bridge": "nordic-hamstring-curl",
  "decline-crunch": "crunch",
  "hanging-oblique-knee-raise": "hanging-knee-raise",
  "flat-bench-leg-raise": "lying-leg-raise",
  "v-sit": "l-sit",
  "typewriter-push-up": "push-up",
  "wall-handstand-push-up": "pike-push-up",
  "scapular-pull-up": "pull-up",
  "negative-pull-up": "pull-up",
  "sissy-squat": "bodyweight-squat",
  "donkey-kick": "glute-kickback",
  "fire-hydrant": "side-lying-hip-abduction",
  "clamshell": "side-lying-hip-abduction",
  "side-plank-hip-dip": "side-plank",
  "hollow-rock": "hollow-body-hold",
  "copenhagen-plank": "side-plank",
  "bear-crawl": "mountain-climber",
  "crab-walk": "glute-bridge",
  "neutral-grip-pull-up": "pull-up",
  "prone-t-raise": "rear-delt-fly",
  "towel-hamstring-curl": "nordic-hamstring-curl",
  "inchworm": "plank",
  "skater-squat": "pistol-squat"
};

// Later given a real second Workout Guide picture (images: 2, 1.svg present)
const TWO = new Set(["donkey-kick", "inchworm", "high-knees", "typewriter-push-up"]);

test("single-still batch: missing-list, 0 missing", () => {
  const missing = [];
  for (const id of Object.keys(SINGLE)) {
    const e = byId.get(id);
    if (!e) { missing.push(id + ": not in library"); continue; }
    if (e.images !== (TWO.has(id) ? 2 : 1)) missing.push(id + ": images is not " + (TWO.has(id) ? 2 : 1));
    if (!e.howto) missing.push(id + ": howto");
    if (!isBodyweight(e)) missing.push(id + ": not bodyweight");
    if (!HE[id]?.he) missing.push(id + ": Hebrew name");
    if (!HE[id]?.howto) missing.push(id + ": Hebrew howto");
    if (!TAGS[id]?.region || !TAGS[id]?.pattern) missing.push(id + ": tags");
    if (!existsSync(new URL("../img/ex/" + id + "/0.svg", import.meta.url))) missing.push(id + ": 0.svg");
    if (existsSync(new URL("../img/ex/" + id + "/1.svg", import.meta.url)) !== TWO.has(id)) missing.push(id + ": unexpected 1.svg");
  }
  assert.deepEqual(missing, []);
  console.log(Object.keys(SINGLE).length + " single-still added, " + missing.length + " missing");
});

for (const [id, relative] of Object.entries(SINGLE)) {
  test(id + ": single still, swaps include " + relative + " and never a deadlift", () => {
    const t = top(id);
    assert.ok(t.includes(relative), t.join());
    assert.ok(!t.some((x) => /deadlift/.test(x)), t.join());
  });
}

test("forward-lunge: standing picture and lunge picture are different drawings", () => {
  const a = readFileSync(new URL("../img/ex/forward-lunge/0.svg", import.meta.url), "utf8");
  const b = readFileSync(new URL("../img/ex/forward-lunge/1.svg", import.meta.url), "utf8");
  const d = (s) => s.match(/ d="([^"]+)"/)[1];
  assert.notEqual(d(a), d(b));
  assert.ok(Math.abs(d(a).length - d(b).length) > 1000, "frames must be clearly different, not near copies");
});

test("Chair Dip means Bench Dips (English and Hebrew)", () => {
  assert.equal(matchExercise("Chair Dip", LIB)?.id, "bench-dips");
  assert.ok(HE["bench-dips"].aliases.includes("מקבילים על כיסא"));
});

// Batch of 7 (reverse lunge, split squat, step-up, deficit lunge, heel tap, weighted push-up, ball back extension):
// id -> [frames, one natural swap relative]
const SEVEN = {
  "reverse-lunge": [1, "forward-lunge"],
  "front-foot-elevated-split-squat": [2, "bulgarian-split-squat"],
  "step-up": [2, "dumbbell-step-ups"],
  "deficit-reverse-lunge": [2, "forward-lunge"],
  "heel-tap": [2, "russian-twist"],
  "weighted-push-up": [1, "push-up"],
  "stability-ball-back-extension": [1, "back-extension"],
};

test("batch of 7: missing-list, 0 missing", () => {
  const missing = [];
  for (const [id, [frames]] of Object.entries(SEVEN)) {
    const e = byId.get(id);
    if (!e) { missing.push(id + ": not in library"); continue; }
    if (e.images !== frames) missing.push(`${id}: images ${e.images}, wanted ${frames}`);
    if (!e.howto) missing.push(id + ": howto");
    if (e.equipment !== "body only") missing.push(id + ": equipment " + e.equipment);
    if (!HE[id]?.he || !HE[id]?.howto) missing.push(id + ": Hebrew name/howto");
    if (!TAGS[id]?.region || !TAGS[id]?.pattern) missing.push(id + ": tags");
    for (let i = 0; i < frames; i++)
      if (!existsSync(new URL(`../img/ex/${id}/${i}.svg`, import.meta.url))) missing.push(`${id}: ${i}.svg`);
    if (existsSync(new URL(`../img/ex/${id}/${frames}.svg`, import.meta.url))) missing.push(id + ": extra picture");
  }
  assert.deepEqual(missing, []);
  console.log(Object.keys(SEVEN).length + " of 7 added, " + missing.length + " missing");
});

for (const [id, [, relative]] of Object.entries(SEVEN)) {
  test(id + ": swaps include " + relative + " and never a deadlift", () => {
    const t = top(id, 40);
    assert.ok(t.includes(relative), t.join());
    assert.ok(!t.some((x) => /deadlift/.test(x)), t.join());
  });
}
