import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MUSCLES } from "../js/constants.js";
import { inMuscleGroup, pickerExercises } from "../js/picker.js";

// Owner, 7 Dec: "when i add exercise to workout with only no equipment selected, biceps doesnt even appear
// in the muscles available.." The picker's muscle headings/chips are built from inMuscleGroup.
const library = JSON.parse(
  readFileSync(new URL("../data/exercises.json", import.meta.url), "utf8"),
);

const headings = (muscles, showAll, bw) => {
  const list = pickerExercises(library, muscles, showAll, bw);
  return MUSCLES.filter((m) => list.some((e) => inMuscleGroup(e, m, bw)));
};

test("No equipment only: Biceps appears in the muscles available when the workout has Biceps", () => {
  assert.ok(headings(["Biceps", "Back"], false, true).includes("Biceps"));
});

test("No equipment only, Show all: Biceps still appears", () => {
  assert.ok(headings([], true, true).includes("Biceps"));
});

test("with equipment nothing changes: chin-up is not filed under Biceps", () => {
  const chin = library.find((e) => e.id === "chin-up");
  assert.equal(inMuscleGroup(chin, "Biceps", false), false);
  assert.equal(inMuscleGroup(chin, "Back", false), true);
});
