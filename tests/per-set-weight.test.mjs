import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyState } from "../js/store.js";
import { finishSession, startSession } from "../js/session.js";

// Owner, 6 Dec: "for the new one it's offering the highest weight but for all the sets even if others
// were lighter after the heavy one but the same amount of reps.. that's not good."
const lookup = (id) => ({
  id,
  name: id,
  primary: "Quads",
  secondary: [],
  equipment: "machine",
});

function lastTime(sets) {
  const s = emptyState();
  s.workouts.push({
    id: "w",
    name: "A",
    muscles: [],
    items: [
      {
        exerciseId: "leg-press",
        sets: sets.length,
        repMin: 8,
        repMax: 12,
        step: 2.5,
      },
    ],
  });
  startSession(s, "w", lookup, 1);
  s.active.entries[0].sets = sets.map(([weight, reps]) => ({
    weight,
    reps,
    done: true,
  }));
  finishSession(s, 2);
  startSession(s, "w", lookup, 3);
  return s.active.entries[0].sets.map(({ weight, reps }) => [weight, reps]);
}

test("lighter sets after the heavy one are offered at their own weight, not the heaviest", () => {
  assert.deepEqual(
    lastTime([
      [100, 10],
      [90, 10],
      [80, 10],
    ]),
    [
      [100, 10],
      [90, 10],
      [80, 10],
    ],
  );
});

test("same weight every set still offers that weight", () => {
  assert.deepEqual(
    lastTime([
      [105, 10],
      [105, 10],
      [105, 10],
    ]),
    [
      [105, 10],
      [105, 10],
      [105, 10],
    ],
  );
});

test("each set keeps last time's own reps too (owner: \"number of reps for each same as last time\")", () => {
  assert.deepEqual(lastTime([[100, 8], [90, 10], [80, 11]]), [[100, 8], [90, 10], [80, 11]]);
});
