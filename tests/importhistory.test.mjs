// Import workout history from Strong and Hevy (owner idea, plan: docs/import-strong-hevy-plan.md). Synthetic rows only.
// Every test is in plain words, against the real isValidState, matchExercise and data/exercises.json.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const noop = () => {};
globalThis.window = { addEventListener: noop, dispatchEvent: noop };
globalThis.document = {
  addEventListener: noop,
  visibilityState: "visible",
  documentElement: { lang: "en", dir: "ltr" },
};
globalThis.localStorage = { getItem: () => null, setItem: noop };

const { emptyState, isValidState, exportCsv } = await import("../js/store.js");
const { MUSCLES } = await import("../js/constants.js");
const IH = await import("../js/importhistory.js");
const { finishSession } = await import("../js/session.js");
const { summary } = await import("../js/screens/history.js");
const { t, setLang } = await import("../js/i18n/index.js");
const en = (await import("../js/i18n/en.js")).default;
const he = (await import("../js/i18n/he.js")).default;

const lib = JSON.parse(
  fs.readFileSync(new URL("../data/exercises.json", import.meta.url)),
);
const byId = (id) => lib.find((e) => e.id === id);

const A = `Workout #,Date,Workout Name,Duration (sec),Exercise Name,Set Order,Weight (kg),Reps,RPE,Distance (meters),Seconds
1,2024-03-04 18:00:00,Test Upper,3000,Bench Press (Barbell),1,60.0,8,,,
1,2024-03-04 18:00:00,Test Upper,3000,Bench Press (Barbell),2,62.5,6,8,,
1,2024-03-04 18:00:00,Test Upper,3000,Plank,1,,,,,60
`;
const B = `Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE
2024-03-05 07:00:00,Test Legs,45m,Squat (Barbell),1,135,5,0,0,"felt good, easy","line one
line two",
`;
const C = `Date;Workout Name;Duration;Exercise Name;Set Order;Weight;Weight Unit;Reps;Distance;Distance Unit;Seconds;Notes;Workout Notes
2024-03-05 07:00:00;Test Legs;45m;Squat (Barbell);1;100;lb;5;0;;0;;
2024-03-05 07:00:00;Test Legs;45m;Squat (Barbell);2;60;kg;5;0;;0;;
`;
const HH =
  "title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe\n";
const HEVY =
  HH +
  `"Test Push","04 Mar 2024, 18:00","04 Mar 2024, 18:50","","Bench Press (Barbell)",,"",0,"warmup",20,10,,,
"Test Push","04 Mar 2024, 18:00","04 Mar 2024, 18:50","","Bench Press (Barbell)",,"",1,"normal",60,8,,,7
"Test Push","04 Mar 2024, 18:00","04 Mar 2024, 18:50","","Bench Press (Barbell)",,"",2,"drop_set",50,10,,,
"Test Cardio","Mar 5, 2024, 6:30 AM","Mar 5, 2024, 7:00 AM","","Running",,"",0,"normal",,,5,1500,
`;
const HEVY_LB = `title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_lbs,reps,distance_miles,duration_seconds,rpe
"Test Pull","04 Mar 2024, 18:00","04 Mar 2024, 18:50","","Lat Pulldown (Cable)",,"",0,"normal",100,10,,,
`;

const prev = (text, opts, state = emptyState()) =>
  IH.previewImport(IH.readHistory(text, opts), lib, state);
const sets = (p, i = 0, j = 0) => p.sessions[i].entries[j].sets;

test("Importing my Hevy file in pounds gives kilos", () => {
  const p = prev(HEVY_LB);
  assert.equal(sets(p)[0].weight, 45.36);
});

test("Warm-up sets from Hevy show in my history as warm-ups, not as work", () => {
  const p = prev(HEVY);
  assert.deepEqual(
    sets(p).map((s) => !!s.warm),
    [true, false, false],
  );
});

test("A Hevy exercise with only warm-up sets is not imported", () => {
  const only =
    HH +
    `"Test","04 Mar 2024, 18:00","04 Mar 2024, 18:50","","Bench Press (Barbell)",,"",0,"warmup",20,10,,,\n`;
  assert.equal(prev(only).sessions.length, 0);
});

test("Drop sets from Hevy stay as normal sets", () => {
  assert.equal(sets(prev(HEVY))[2].weight, 50);
  assert.ok(!sets(prev(HEVY))[2].warm);
});

test("Strong files of all three kinds read, and a file with no unit asks kg or lb", () => {
  assert.equal(sets(prev(A))[1].weight, 62.5);
  assert.throws(
    () => IH.readHistory(B),
    (e) => e.code === "unit",
  );
  assert.equal(sets(prev(B, { strongUnit: "lb" }))[0].weight, 61.23);
  assert.equal(sets(prev(B, { strongUnit: "kg" }))[0].weight, 135);
  const c = prev(C);
  assert.deepEqual(
    sets(c).map((s) => s.weight),
    [45.36, 60],
  ); // converted per row
});

test("Commas, semicolons and tabs between columns all read, a BOM is ignored and notes with commas and line breaks do not shift columns", () => {
  const tab = A.replaceAll(",", "\t");
  assert.equal(sets(prev(tab))[0].weight, 60);
  assert.equal(sets(prev("﻿" + A))[0].weight, 60);
  const b = IH.readHistory(B, { strongUnit: "kg" });
  assert.equal(b.sessions.length, 1);
  assert.equal(b.sessions[0].entries[0].sets[0].reps, 5);
  assert.deepEqual(IH.parseCsv('a,b\n"x, y","l1\nl2"\n'), [
    ["a", "b"],
    ["x, y", "l1\nl2"],
  ]);
});

test("Both Hevy date styles give the right local time, and a bad date skips that workout without a crash", () => {
  const r = IH.readHistory(HEVY);
  assert.equal(r.sessions[0].startedAt, new Date(2024, 2, 4, 18, 0).getTime());
  assert.equal(r.sessions[1].startedAt, new Date(2024, 2, 5, 6, 30).getTime());
  assert.equal(
    IH.parseDate("Mar 5, 2024, 6:30 PM"),
    new Date(2024, 2, 5, 18, 30).getTime(),
  );
  assert.equal(
    IH.parseDate("Mar 5, 2024, 12:05 AM"),
    new Date(2024, 2, 5, 0, 5).getTime(),
  );
  const bad = IH.readHistory(
    HH + `"X","not a date","","","Pull Up",,"",0,"normal",,5,,,\n`,
  );
  assert.equal(bad.sessions.length, 0);
  assert.equal(bad.badDates, 1);
});

test("A plank held 60 seconds is saved as 60 on a timed exercise, and running keeps its seconds and counts the dropped distance", () => {
  const p = prev(A);
  assert.equal(sets(p, 0, 1)[0].reps, 60);
  const r = IH.readHistory(HEVY);
  assert.equal(r.sessions[1].entries[0].sets[0].reps, 1500);
  assert.equal(r.droppedExtras, 1);
  const own = prev(HEVY).newExercises.find((n) => n.name === "Running");
  assert.equal(own.timed, true);
});

test("An exercise the app does not know becomes my own exercise, and importing again does not make a second copy", () => {
  const z =
    HH +
    `"T","04 Mar 2024, 18:00","04 Mar 2024, 18:50","","Zzyx Curl (Dumbbell)",,"",0,"normal",10,8,,,\n`;
  const state = emptyState();
  const p = prev(z, {}, state);
  assert.equal(p.newExercises.length, 1);
  assert.equal(p.newExercises[0].muscle, "Biceps");
  IH.applyImport(state, p);
  assert.equal(state.customExercises.length, 1);
  const z2 = z.replace("04 Mar 2024, 18:00", "11 Mar 2024, 18:00");
  const p2 = prev(z2, {}, state);
  assert.equal(p2.newExercises.length, 0);
  IH.applyImport(state, p2);
  assert.equal(state.customExercises.length, 1);
  assert.equal(
    state.sessions[1].entries[0].exerciseId,
    state.customExercises[0].id,
  );
});

test("Bench Press (Barbell) is the bench press and never the incline one", () => {
  assert.equal(IH.resolveName("Bench Press (Barbell)", lib).id, "bench-press");
  assert.notEqual(
    IH.resolveName("Incline Bench Press (Barbell)", lib)?.id,
    "bench-press",
  );
});

test("Importing the same file twice adds nothing the second time, and a workout I already logged by hand is skipped", () => {
  const state = emptyState();
  const p = prev(HEVY, {}, state);
  const n = p.sessions.length;
  assert.ok(n > 0);
  IH.applyImport(state, p);
  const again = prev(HEVY, {}, state);
  assert.equal(again.sessions.length, 0);
  assert.equal(again.skippedPresent, n);
  const hand = emptyState();
  hand.sessions.push({
    id: "mine",
    workoutId: "w",
    workoutName: "x",
    startedAt: new Date(2024, 2, 4, 18, 1).getTime(),
    finishedAt: 1,
    entries: [
      {
        exerciseId: "bench-press",
        name: "Bench Press",
        sets: [1, 2, 3].map(() => ({ weight: 1, reps: 1, done: true })),
      },
    ],
  });
  assert.equal(prev(HEVY, {}, hand).sessions.length, 1); // the push day (3 sets) is skipped, cardio stays
});

test("After importing my data is still valid, History and the CSV export still work, and my own exercises have a muscle", () => {
  const state = emptyState();
  const z =
    HH +
    `"T","04 Mar 2024, 18:00","04 Mar 2024, 18:50","","Mystery Move",,"",0,"normal",10,8,,,\n`;
  const p = prev(HEVY + z.split("\n").slice(1).join("\n"), {}, state);
  IH.applyImport(state, p, { mysterymove: "not a muscle" });
  assert.ok(isValidState(state));
  assert.ok(state.customExercises.every((c) => MUSCLES.includes(c.primary)));
  assert.ok(state.sessions.every((s) => s.imported));
  assert.ok(exportCsv(state).length > 0);
  assert.ok(summary(state.sessions[0], lib));
  const picked = emptyState();
  IH.applyImport(picked, prev(z, {}, picked), { mysterymove: "Calves" });
  assert.equal(picked.customExercises[0].primary, "Calves");
  assert.ok(isValidState(picked));
});

test("Garbage files give a plain message and change nothing", () => {
  for (const bad of [
    "",
    "%PDF-1.4 binary",
    JSON.stringify(emptyState()),
    "Datum;Training;Übung;Satz\n1;2;3;4",
    "a,b\n1,2",
  ])
    assert.throws(
      () => IH.readHistory(bad),
      (e) => e.message === t("ih.err.unknown"),
    );
  assert.throws(
    () => IH.readHistory("x".repeat(IH.MAX_BYTES + 1)),
    (e) => e.message === t("ih.err.big"),
  );
});

test("Rows with no weight, no reps and no seconds are skipped and counted", () => {
  const r = IH.readHistory(
    A + "1,2024-03-04 18:00:00,Test Upper,3000,Plank,2,,,,,\n",
  );
  assert.equal(r.skippedEmpty, 1);
  assert.equal(r.sessions[0].entries.length, 2);
});

test("Undo last import removes its workouts and the exercises it made, but not other workouts or older exercises", () => {
  const state = emptyState();
  state.sessions.push({
    id: "old",
    workoutId: "w",
    workoutName: "x",
    startedAt: 5,
    finishedAt: 6,
    entries: [
      {
        exerciseId: "bench-press",
        name: "B",
        sets: [{ weight: 1, reps: 1, done: true }],
      },
    ],
  });
  state.customExercises.push({
    id: "c1",
    name: "Mine",
    primary: "Back",
    secondary: [],
  });
  IH.applyImport(state, prev(HEVY, {}, state), {}, 1000);
  assert.ok(IH.hasImport(state));
  const made = state.customExercises.length;
  assert.ok(made > 1);
  assert.equal(IH.undoImport(state), 2);
  assert.equal(state.sessions.length, 1);
  assert.deepEqual(
    state.customExercises.map((c) => c.id),
    ["c1"],
  );
  assert.ok(isValidState(state));
});

test("An imported workout with a warm-up set does not count the warm-up in totals, like a workout I logged", () => {
  const state = emptyState();
  IH.applyImport(state, prev(HEVY, {}, state));
  const ses = state.sessions[0];
  assert.deepEqual(
    ses.entries[0].sets.map((s) => !!s.warm),
    [true, false, false],
  );
  const live = structuredClone(ses);
  state.active = { ...live, id: "live" };
  state.sessions = [];
  finishSession(state, 9);
  assert.equal(
    state.sessions[0].entries[0].sets.filter((s) => s.warm).length,
    1,
  ); // same shape finishSession keeps
});

const COMMON = [
  "Bench Press (Barbell)",
  "Incline Bench Press (Barbell)",
  "Incline Bench Press (Dumbbell)",
  "Bench Press (Dumbbell)",
  "Squat (Barbell)",
  "Deadlift (Barbell)",
  "Overhead Press (Barbell)",
  "Bent Over Row (Barbell)",
  "Lat Pulldown (Cable)",
  "Pull Up",
  "Chin Up",
  "Bicep Curl (Dumbbell)",
  "Hammer Curl (Dumbbell)",
  "Triceps Pushdown (Cable - Straight Bar)",
  "Leg Press",
  "Leg Extension (Machine)",
  "Seated Leg Curl (Machine)",
  "Lateral Raise (Dumbbell)",
  "Romanian Deadlift (Barbell)",
  "Hip Thrust (Barbell)",
  "Dip",
  "Barbell Curl",
  "Face Pull (Cable)",
  "Shoulder Press (Dumbbell)",
  "Chest Fly (Dumbbell)",
  "Calf Raise (Machine)",
  "Push Up",
  "Seated Row (Cable)",
  "Skullcrusher (Barbell)",
  "Front Squat (Barbell)",
];
test("About 30 common Strong and Hevy names find their library exercise; the rest are listed, never guessed", () => {
  const miss = COMMON.filter((n) => !IH.resolveName(n, lib));
  console.log(
    "name match: matched %d of %d; missing: %s",
    COMMON.length - miss.length,
    COMMON.length,
    miss.join(" | ") || "none",
  );
  assert.ok(
    COMMON.length - miss.length >= 29,
    `too many missing: ${miss.join(" | ")}`,
  );
  assert.equal(
    IH.resolveName("Triceps Pushdown (Cable - Straight Bar)", lib)?.id,
    "triceps-pushdown",
  );
  assert.equal(IH.resolveName("Dip", lib), null); // chest or triceps dip: not guessed, becomes my own exercise
  assert.equal(
    IH.resolveName("Incline Bench Press (Dumbbell)", lib)?.id,
    "incline-dumbbell-press",
  );
});

test("English and Hebrew both have every import and help line", () => {
  const keys = Object.keys(en).filter(
    (k) => k.startsWith("ih.") || k === "help.backup.import",
  );
  assert.ok(keys.length > 20);
  for (const k of keys) assert.ok(k in he, k);
  setLang("he");
  assert.ok(t("ih.go") !== "ih.go" && /[֐-׿]/.test(t("ih.go")));
  setLang("en");
});
