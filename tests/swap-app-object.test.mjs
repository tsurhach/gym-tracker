import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { alternatives, libraryView } from "../js/logic.js";
import { matchExercise } from "../js/planfile.js";

// Owner words: "swaps are wrong for every muscle", "pull-up must never offer deadlift".
// These run against libraryView(): the object the app really hands to alternatives() (app.js ctx.lookup),
// not the raw library entry.
const read = (f) =>
  JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), "utf8"));
const LIB = read("exercises.json");
const TAGS = read("exercise-tags.json");
for (const e of LIB) Object.assign(e, TAGS[e.id]);
const byId = new Map(LIB.map((e) => [e.id, e]));
const get = (id) => byId.get(id);
const top = (id, n = 5) =>
  alternatives(libraryView(get(id), byId), LIB, [], new Set(), n).map(
    (e) => e.id,
  );

test("libraryView keeps region and pattern for every library exercise", () => {
  for (const e of LIB) {
    const v = libraryView(e, byId);
    assert.equal(v.region, e.region, e.id);
    assert.equal(v.pattern, e.pattern, e.id);
  }
});

test("pull-up swaps: only vertical pulls, never a deadlift or a row", () => {
  const t = top("pull-up", 8);
  assert.ok(t.length >= 2);
  assert.ok(
    t.every((id) => get(id).pattern === "vertical-pull"),
    t.join(),
  );
  assert.ok(!t.some((id) => /deadlift|rack-pull/.test(id)));
  assert.ok(
    t.includes("lat-pulldown-machine") || t.includes("wide-grip-lat-pulldown"),
  );
});

// one row per muscle group: [exercise, required pattern or region, field]
const GOLDEN = [
  ["bench-press", "press", "pattern"],
  ["leg-extension", "quad", "region"],
  ["lateral-raise", "side", "region"],
  ["bent-over-barbell-row", "horizontal-row", "pattern"],
  ["wide-grip-lat-pulldown", "vertical-pull", "pattern"],
  ["incline-bench-press", "upper", "region"],
  ["romanian-deadlift", "hinge", "pattern"],
];
for (const [id, want, field] of GOLDEN) {
  test(`${id}: every suggestion shares ${field} ${want}`, () => {
    const t = top(id, 8);
    assert.ok(t.length >= 1, "at least one suggestion");
    assert.ok(
      t.every((x) => get(x)[field] === want),
      t.join(),
    );
  });
}

test("same primary muscle always", () => {
  for (const e of LIB) {
    for (const id of top(e.id, 5))
      assert.equal(get(id).primary, e.primary, `${e.id} -> ${id}`);
  }
});

test("with 2+ same-pattern peers, every suggestion has that pattern (property)", () => {
  for (const e of LIB) {
    const peers = LIB.filter(
      (x) =>
        x.primary === e.primary && x.id !== e.id && x.pattern === e.pattern,
    );
    if (peers.length < 2) continue;
    for (const id of top(e.id, 5))
      assert.equal(get(id).pattern, e.pattern, `${e.id} -> ${id}`);
  }
});

test("plan import knows Pulldown (Machine) spellings", () => {
  for (const name of [
    "Pulldown (Machine)",
    "Pulldown - Machine",
    "Pulldown – machine",
    "Machine Pulldown",
  ]) {
    assert.equal(matchExercise(name, LIB)?.id, "lat-pulldown-machine", name);
  }
});
