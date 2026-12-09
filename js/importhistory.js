// Import workout history from Strong and Hevy CSV files (docs/import-strong-hevy-plan.md). Pure: no DOM, nothing saved here.
// Flow: readHistory(text) -> previewImport(read, library, state) -> applyImport(state, preview, muscles, now). undoImport(state) takes the last one back.
import { MUSCLES } from "./constants.js";
import { matchExercise, norm } from "./planfile.js";
import { t as tr } from "./i18n/index.js";

export const MAX_BYTES = 10e6;
export const MAX_ROWS = 200_000;
const LB = 0.45359237;
const DEFAULT_MUSCLE = "Abs"; // only when no word in the name says more; the preview lets the owner change it
const r2 = (x) => Math.round(x * 100) / 100;
const fail = (key, code) => Object.assign(new Error(tr(key)), { code });

// RFC 4180 rows (quotes, doubled quotes, line breaks inside quotes). Delimiter (, ; tab) is sniffed from the header line.
export function parseCsv(text) {
  text = String(text).replace(/^﻿/, "");
  const first = text.split(/\r?\n/, 1)[0];
  const d = [",", ";", "\t"]
    .map((c) => [c, first.split(c).length])
    .reduce((a, b) => (b[1] > a[1] ? b : a))[0];
  const rows = [];
  let row = [],
    cell = "",
    q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') ((cell += '"'), i++);
      else q = false;
    } else if (c === '"') q = true;
    else if (c === d) (row.push(cell), (cell = ""));
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.some((x) => x !== "")) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x !== "")) rows.push(row);
  return rows;
}

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
// Local time to ms. Strong "2024-03-04 18:00:00" / date only / "03/04/2024"; Hevy "04 Mar 2024, 18:00" and "Mar 5, 2024, 6:30 AM". NaN if unreadable.
export function parseDate(s) {
  s = String(s ?? "").trim();
  let m, y, mo, d, h, mi, sec, ap;
  if ((m = s.match(/^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d)(?::(\d\d))?)?/)))
    (([, y, mo, d, h, mi, sec] = m), (mo -= 1));
  else if (
    (m = s.match(
      /^(\d\d?)\/(\d\d?)\/(\d{4})(?:,? (\d\d?):(\d\d)(?::(\d\d))?)?/,
    ))
  )
    (([, mo, d, y, h, mi, sec] = m), (mo -= 1));
  else if (
    (m = s.match(
      /^(\d\d?) ([A-Za-z]{3})[a-z]*,? (\d{4}),? (\d\d?):(\d\d)(?::(\d\d))?\s*([AP]M)?$/i,
    ))
  )
    (([, d, mo, y, h, mi, sec, ap] = m),
      (mo = MONTHS.indexOf(mo.toLowerCase())));
  else if (
    (m = s.match(
      /^([A-Za-z]{3})[a-z]*\.? (\d\d?),? (\d{4}),? (\d\d?):(\d\d)(?::(\d\d))?\s*([AP]M)?$/i,
    ))
  )
    (([, mo, d, y, h, mi, sec, ap] = m),
      (mo = MONTHS.indexOf(mo.toLowerCase())));
  else return NaN;
  if (mo < 0) return NaN;
  h = +(h ?? 0);
  if (ap) h = (h % 12) + (/p/i.test(ap) ? 12 : 0);
  return new Date(+y, +mo, +d, h, +(mi ?? 0), +(sec ?? 0)).getTime();
}

// Strong "Duration": seconds, or "1h 5m" / "45m" / "30s". Anything else counts as 0.
function durationMs(s) {
  s = String(s ?? "").trim();
  if (/^\d+$/.test(s)) return +s * 1000;
  const g = (u) => +(s.match(new RegExp(`(\\d+)\\s*${u}`, "i"))?.[1] ?? 0);
  return (g("h") * 3600 + g("m") * 60 + g("s")) * 1000;
}

const num = (s) => {
  const x = parseFloat(
    String(s ?? "")
      .trim()
      .replace(",", "."),
  );
  return Number.isFinite(x) ? x : 0;
};
const unitOf = (s) => (/lb/i.test(s) ? "lb" : /kg/i.test(s) ? "kg" : null);

// Text -> { format, unit, sessions:[{ key, name, startedAt, finishedAt, entries:[{ name, timed, sets:[{ weight, reps, warm, raw, unit }] }] }], skippedEmpty, droppedExtras, badDates }
// Throws an Error with a plain message (err.code "unit" = Strong file without a unit: call again with { strongUnit: "kg" | "lb" }).
export function readHistory(text, { strongUnit } = {}) {
  if (typeof text !== "string" || text.length > MAX_BYTES)
    throw fail("ih.err.big");
  const rows = parseCsv(text);
  if (rows.length > MAX_ROWS) throw fail("ih.err.big");
  const head = (rows[0] ?? []).map((h) => h.trim().toLowerCase());
  const col = (...names) =>
    names.map((n) => head.indexOf(n)).find((i) => i >= 0) ?? -1;
  const hevy =
    col("exercise_title") >= 0 && col("weight_kg", "weight_lbs") >= 0;
  const strong = col("exercise name") >= 0 && col("set order") >= 0;
  if (!hevy && !strong) throw fail("ih.err.unknown");
  const c = hevy
    ? {
        name: col("title"),
        start: col("start_time"),
        end: col("end_time"),
        ex: col("exercise_title"),
        type: col("set_type"),
        w: col("weight_kg", "weight_lbs"),
        reps: col("reps"),
        secs: col("duration_seconds"),
        dist: col("distance_km", "distance_miles"),
      }
    : {
        no: col("workout #"),
        name: col("workout name"),
        start: col("date"),
        dur: col("duration", "duration (sec)"),
        ex: col("exercise name"),
        w: col("weight (kg)", "weight (lb)", "weight (lbs)", "weight"),
        wu: col("weight unit"),
        reps: col("reps"),
        secs: col("seconds"),
        dist: col("distance", "distance (meters)"),
      };
  let fileUnit = hevy
    ? head[c.w] === "weight_lbs"
      ? "lb"
      : "kg"
    : unitOf(head[c.w]);
  if (!hevy && !fileUnit && c.wu < 0) {
    if (strongUnit !== "kg" && strongUnit !== "lb")
      throw fail("ih.err.unit", "unit");
    fileUnit = strongUnit;
  }
  const out = new Map();
  let skippedEmpty = 0,
    droppedExtras = 0,
    badDates = 0;
  for (const r of rows.slice(1)) {
    const g = (i) => (i >= 0 ? (r[i] ?? "").trim() : "");
    const exName = g(c.ex);
    if (!exName) continue;
    const startedAt = parseDate(g(c.start));
    if (Number.isNaN(startedAt)) {
      badDates++;
      continue;
    }
    const wname = g(c.name) || tr("ih.session");
    const key = (!hevy && c.no >= 0 && g(c.no)) || `${g(c.start)}|${wname}`;
    const rawW = g(c.w);
    const unit = fileUnit ?? unitOf(g(c.wu)) ?? "kg";
    let weight = num(rawW),
      reps = Math.round(num(g(c.reps)));
    const secs = Math.round(num(g(c.secs)));
    const timed = reps === 0 && secs > 0;
    if (timed) reps = secs;
    if (weight === 0 && reps === 0) {
      skippedEmpty++;
      continue;
    }
    if (num(g(c.dist)) > 0) droppedExtras++;
    if (unit === "lb") weight *= LB;
    const set = {
      weight: r2(weight),
      reps,
      warm: hevy && g(c.type) === "warmup",
      raw: rawW,
      unit,
    };
    let s = out.get(key);
    if (!s) {
      const end = hevy ? parseDate(g(c.end)) : startedAt + durationMs(g(c.dur));
      s = {
        key,
        name: wname,
        startedAt,
        finishedAt: end >= startedAt ? end : startedAt,
        entries: [],
      };
      out.set(key, s);
    }
    let e = s.entries.find((x) => x.name === exName);
    if (!e) s.entries.push((e = { name: exName, timed: false, sets: [] }));
    e.timed ||= timed;
    e.sets.push(set);
  }
  // Like finishSession: an exercise with only warm-ups is not a logged exercise.
  const sessions = [...out.values()]
    .map((s) => ({
      ...s,
      entries: s.entries.filter((e) => e.sets.some((x) => !x.warm)),
    }))
    .filter((s) => s.entries.length);
  return {
    format: hevy ? "hevy" : "strong",
    unit: fileUnit,
    sessions,
    skippedEmpty,
    droppedExtras,
    badDates,
  };
}

// Library exercise for an export name like "Bench Press (Barbell)": full name, then "Barbell Bench Press", then (barbell/bodyweight only) "Bench Press".
// Never a guess between two: matchExercise already refuses those.
export function resolveName(name, library, customs = []) {
  const hit = matchExercise(name, library);
  if (hit) return hit;
  const own = customs.find((c) => norm(c.name) === norm(name));
  if (own) return own;
  const m = name.match(/^(.*?)\s*\((.*)\)\s*$/);
  if (!m) return null;
  const [, base, equip] = m;
  const kind = equip.split(/\s+-\s+|,/)[0].trim();
  return (
    matchExercise(`${kind} ${base}`, library) ??
    (/^(barbell|body ?weight|none|assisted|weighted)$/i.test(kind)
      ? matchExercise(base, library)
      : null)
  );
}

const GUESS = [
  [/leg curl|hamstring|romanian|stiff/i, "Hamstrings"],
  [/wrist|forearm/i, "Forearms"],
  [/curl|bicep/i, "Biceps"],
  [/tricep|pushdown|skull|dip\b/i, "Triceps"],
  [/squat|leg press|lunge|leg extension|quad/i, "Quads"],
  [/glute|hip thrust|kickback/i, "Glutes"],
  [/calf/i, "Calves"],
  [/crunch|plank|sit.?up|\bab\b|abs\b|leg raise|twist/i, "Abs"],
  [
    /shoulder|lateral raise|overhead|military|delt|shrug|face pull|arnold/i,
    "Shoulders",
  ],
  [/bench|chest|fly|flye|pec|push.?up/i, "Chest"],
  [/row|pull.?up|pulldown|chin|lat\b|deadlift|back/i, "Back"],
];
export const guessMuscle = (name) =>
  GUESS.find(([re]) => re.test(name))?.[1] ?? DEFAULT_MUSCLE;

// Short string hash for a stable session id: the same file imported twice gives the same ids.
const hash = (s) => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
};
const setCount = (s) => s.entries.reduce((n, e) => n + e.sets.length, 0);

// What would happen, changing nothing: { sessions (ready to save), newExercises [{ key, name, timed, muscle }], counts, sample, skipped... }
export function previewImport(
  read,
  library,
  { customExercises = [], sessions: existing = [] } = {},
) {
  const ids = new Map(); // export name -> known exercise, or null
  const fresh = new Map(); // norm(name) -> new exercise to be made
  const sessions = [];
  let skippedPresent = 0;
  for (const s of read.sessions) {
    const id = `import-${read.format}-${hash(`${s.startedAt}|${s.name}`)}`;
    const n = s.entries.reduce((a, e) => a + e.sets.length, 0);
    // Same id (imported before) or same start and set count (logged by hand in this app).
    if (
      existing.some(
        (x) =>
          x.id === id ||
          (Math.abs(x.startedAt - s.startedAt) <= 120000 && setCount(x) === n),
      )
    ) {
      skippedPresent++;
      continue;
    }
    const entries = s.entries.map((e) => {
      if (!ids.has(e.name))
        ids.set(e.name, resolveName(e.name, library, customExercises));
      let ex = ids.get(e.name);
      if (!ex) {
        const k = norm(e.name);
        if (!fresh.has(k))
          fresh.set(k, {
            key: k,
            name: e.name.trim(),
            timed: e.timed,
            muscle: guessMuscle(e.name),
          });
        ex = { id: `new:${k}`, name: fresh.get(k).name };
      }
      return {
        exerciseId: ex.id,
        name: ex.name,
        sets: e.sets.map((x) => ({
          weight: x.weight,
          reps: x.reps,
          done: true,
          ...(x.warm ? { warm: true } : {}),
        })),
      };
    });
    sessions.push({
      id,
      workoutId: null,
      workoutName: s.name,
      startedAt: s.startedAt,
      finishedAt: s.finishedAt,
      entries,
    });
  }
  const sample = read.sessions
    .flatMap((s) =>
      s.entries.flatMap((e) => e.sets.map((x) => ({ name: e.name, ...x }))),
    )
    .slice(0, 3);
  const known = [...ids.values()].filter(Boolean).length;
  return {
    sessions,
    newExercises: [...fresh.values()],
    sample,
    skippedPresent,
    unit: read.unit,
    skippedEmpty: read.skippedEmpty,
    droppedExtras: read.droppedExtras,
    badDates: read.badDates,
    counts: {
      workouts: sessions.length,
      exercises: ids.size,
      known,
      fresh: fresh.size,
    },
  };
}

// Saves the preview into state. `muscles` = { [key]: muscle } the owner picked. Returns the batch id, or null when nothing was new.
export function applyImport(state, preview, muscles = {}, now = Date.now()) {
  if (!preview.sessions.length) return null;
  const batch = `b${now}`;
  const made = new Map(
    preview.newExercises.map((n) => {
      const m =
        [muscles[n.key], n.muscle].find((x) => MUSCLES.includes(x)) ??
        DEFAULT_MUSCLE;
      let ex = state.customExercises.find((c) => norm(c.name) === n.key);
      if (!ex) {
        ex = {
          id: crypto.randomUUID(),
          name: n.name,
          primary: m,
          secondary: [],
          ...(n.timed ? { timed: true } : {}),
          importedBatch: batch,
        };
        state.customExercises.push(ex);
      }
      return [`new:${n.key}`, ex.id];
    }),
  );
  for (const s of preview.sessions)
    state.sessions.push({
      ...s,
      imported: batch,
      entries: s.entries.map((e) => ({
        ...e,
        exerciseId: made.get(e.exerciseId) ?? e.exerciseId,
      })),
    });
  return batch;
}

// Removes the newest import: its sessions, and the own exercises it made unless something else uses them. Returns how many sessions went.
export function undoImport(state) {
  const batch = state.sessions
    .map((s) => s.imported)
    .filter(Boolean)
    .sort()
    .at(-1);
  if (!batch) return 0;
  const before = state.sessions.length;
  state.sessions = state.sessions.filter((s) => s.imported !== batch);
  const used = new Set(
    state.sessions.flatMap((s) => s.entries.map((e) => e.exerciseId)),
  );
  for (const w of state.workouts)
    for (const i of w.items ?? []) used.add(i.exerciseId);
  state.customExercises = state.customExercises.filter(
    (c) => c.importedBatch !== batch || used.has(c.id),
  );
  return before - state.sessions.length;
}
export const hasImport = (state) => state.sessions.some((s) => s.imported);
