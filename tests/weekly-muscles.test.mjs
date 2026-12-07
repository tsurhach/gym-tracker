// Owner, in his words: "maybe we can merge it in a nice way with muscles and then you would see which day you trained what as well"
import { test } from "node:test";
import assert from "node:assert/strict";
import { weekMuscles, muscleTallyWeek } from "../js/logic.js";

// Week of Sun 2026-01-04 .. Sat 2026-01-10 (local time). "now" = Thursday 8 Jan, 10:00.
const at = (d, h = 9) => new Date(2026, 0, d, h).getTime();
const NOW = at(8, 10);
const workouts = [
  { id: "push", name: "Push", items: [] },
  { id: "pull", name: "Pull", items: [] },
  { id: "legs", name: "Legs", items: [] },
];
const entry = (primary, ...done) => ({
  exerciseId: primary.toLowerCase(),
  name: primary,
  primary,
  sets: done.map((d) => ({ weight: 10, reps: 5, done: d })),
});
const sess = (day, workoutId, workoutName, entries, h = 9) => ({
  id: `s${day}${workoutId}`,
  workoutId,
  workoutName,
  startedAt: at(day, h),
  finishedAt: at(day, h + 1),
  entries,
});
const sessions = [
  sess(4, "push", "Push", [
    entry("Chest", true, true),
    entry("Triceps", true),
    entry("Shoulders", false),
  ]), // Sun; Shoulders not done
  sess(5, "pull", "Pull", [
    entry("Back", true, true, true),
    entry("Biceps", true),
  ]), // Mon
];
// Sun Push, Mon Pull, Wed Legs, Thu Push, Fri "next"
const schedule = {
  days: { 0: "push", 1: "pull", 3: "legs", 4: "push", 5: "next" },
};
const sun = { weekStart: "sun" };
const mon = { weekStart: "mon" };

test("week starts on Sunday or Monday by the setting", () => {
  assert.equal(weekMuscles(sessions, schedule, workouts, NOW, sun)[0].dow, 0);
  const m = weekMuscles(sessions, schedule, workouts, NOW, mon);
  assert.equal(m[0].dow, 1);
  assert.equal(m[0].date, "2026-01-05");
  assert.equal(m[6].dow, 0);
});

test("a trained day shows its workout and the muscles of done sets", () => {
  const [d0, d1] = weekMuscles(sessions, schedule, workouts, NOW, sun);
  assert.equal(d0.state, "trained");
  assert.equal(d0.workout, "Push");
  assert.deepEqual(d0.muscles, ["Chest", "Triceps"]); // Shoulders had no done set
  assert.deepEqual(d1.muscles, ["Back", "Biceps"]);
});

test("planned past day without a session is missed; today and later are planned; unplanned is rest", () => {
  const w = weekMuscles(sessions, schedule, workouts, NOW, sun);
  assert.equal(w[2].state, "rest"); // Tue
  assert.equal(w[3].state, "missed"); // Wed Legs
  assert.equal(w[3].workout, "Legs");
  assert.equal(w[4].state, "planned"); // Thu = today
  assert.equal(w[4].workout, "Push");
  assert.equal(w[5].state, "planned"); // Fri "next" = rotation: after Pull comes Legs
  assert.equal(w[5].workout, "Legs");
  assert.equal(w[6].state, "rest");
});

test("today is flagged exactly once", () => {
  const w = weekMuscles(sessions, schedule, workouts, NOW, sun);
  assert.deepEqual(
    w.filter((d) => d.isToday).map((d) => d.date),
    ["2026-01-08"],
  );
});

test("no schedule: trained days still show, everything else is rest, nothing is missed", () => {
  for (const sch of [undefined, {}, { days: {} }]) {
    const w = weekMuscles(sessions, sch, workouts, NOW, sun);
    assert.deepEqual(
      w.map((d) => d.state),
      ["trained", "trained", "rest", "rest", "rest", "rest", "rest"],
    );
  }
});

test("bars count this calendar week only, same week start as the strip", () => {
  const old = sess(3, "legs", "Legs", [entry("Quads", true, true)]); // Sat before the week (Sunday start)
  const all = [old, ...sessions];
  assert.equal(muscleTallyWeek(all, NOW, 0).Quads, 0);
  assert.equal(muscleTallyWeek(all, NOW, 0).Chest, 2);
  assert.equal(muscleTallyWeek(all, NOW, 0).Back, 3);
  // Monday start: Sunday's Push belongs to the week before, so the bars drop it and the strip starts at Mon.
  assert.equal(muscleTallyWeek(all, NOW, 1).Chest, 0);
  assert.equal(muscleTallyWeek(all, NOW, 1).Back, 3);
  assert.equal(
    weekMuscles(all, schedule, workouts, NOW, mon)[0].state,
    "trained",
  );
});
