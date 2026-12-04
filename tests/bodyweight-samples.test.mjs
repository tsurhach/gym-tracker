import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { alternatives, libraryView } from "../js/logic.js";

// Owner words: swaps are filtered by pattern + muscle + region, never an unrelated lift.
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

const SAMPLES = {
  "hindu-push-up": "push-up",
  "forward-lunge": "walking-lunge",
  "assisted-dip": "seated-dip-machine",
};

for (const [id, relative] of Object.entries(SAMPLES)) {
  test(`${id}: 2 pictures, Hebrew name and howto exist`, () => {
    const e = byId.get(id);
    assert.ok(e, `${id} in library`);
    assert.equal(e.images, 2);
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
