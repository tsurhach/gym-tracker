import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { alternatives, libraryView } from "../js/logic.js";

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
  "commando-pull-up": "pull-up",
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
  sprawl: "burpee",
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
