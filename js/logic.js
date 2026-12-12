import { MUSCLES, MAJOR_MUSCLES } from "./constants.js";
import { localDate } from "./weight.js";
import { LIMITS } from "./planfile.js";
import { ltr, ltrText, t, tk } from "./i18n/index.js";

// Number + unit chunks that keep their left-to-right order inside a sentence (no-ops in English).
// n is already formatted. *Text for textContent / aria-label, *Html for html (n holds no markup).
export const kgText = (n) => ltrText(t("logic.kg", { n }));
export const kgHtml = (n) => ltr(t("logic.kg", { n }));
export const minText = (n) => t("logic.min", { n: ltrText(String(n)) });
export const minHtml = (n) => t("logic.min", { n: ltr(String(n)) });
// Equipment name for display ("body only" etc.); anything else stays as stored.
export const equipName = (v) => {
  const s = tk("equip", v);
  return s === "equip." + v ? v : s;
};
// Muscle name for display; a name that is not one of the 11 stays as typed.
export const muscleName = (m) => {
  const s = tk("muscle", m);
  return s === "muscle." + m ? m : s;
};

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export function parseNum(text) {
  const t = String(text ?? "")
    .trim()
    .replace(",", ".");
  if (!/^\d+(\.\d+)?$|^\.\d+$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

// A timed exercise (plank, dead hang, wall sit) logs seconds in the set's `reps` field, so every
// reps rule (valid set, new best, charts, sync, sharing) works unchanged. Missing flag = reps.
export const isTimed = (ex) => ex?.timed === true;

// "45" -> 45 s, "1:30" -> 90 s. Anything else (or over 60:00) -> null. Plain digits suit the numeric keypad.
export function parseTime(text) {
  const m = /^(?:(\d{1,2}):([0-5]?\d)|(\d{1,4}))$/.exec(
    String(text ?? "").trim(),
  );
  if (!m) return null;
  const s =
    m[3] !== undefined ? Number(m[3]) : Number(m[1]) * 60 + Number(m[2]);
  return s <= LIMITS.seconds[1] ? s : null;
}

// 45 -> "0:45", 90 -> "1:30"
export const fmtTime = (s) =>
  `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export const validSet = (weight, reps) =>
  typeof weight === "number" &&
  Number.isFinite(weight) &&
  weight >= 0 &&
  Number.isInteger(reps) &&
  reps >= 1;

export function exerciseHistory(sessions, exerciseId) {
  const out = [];
  for (const ses of sessions) {
    const entry = ses.entries.find((e) => e.exerciseId === exerciseId);
    if (!entry) continue;
    out.push({
      startedAt: ses.startedAt,
      sets: entry.sets
        .filter((x) => x.done && !x.warm) // warm-up sets never count: not in advice, prefill, bests, history
        .map(({ weight, reps }) => ({ weight, reps })),
      note: typeof entry.note === "string" ? entry.note : "",
    });
  }
  return out.sort((a, b) => a.startedAt - b.startedAt);
}

// Swap candidates: same main muscle, not the current one, not in excludeIds.
// Ranked: swapped to before (counts, most first; state.swapCounts "idA|idB" sorted, created on first swap), then fit from data/exercise-tags.json
// (same pattern + same region, same pattern, same region, rest; untagged = rest), done before, different equipment (custom counts as different), shared secondary muscles; ties keep list order.
export const pairKey = (a, b) => [a, b].sort().join("|");

// Bodyweight = your body plus something to hang from, lean on or sit on (bar, dip bars, bench, wall, towel, straps).
// Not weights, machines, cables, bands, balls, rollers, sleds or ropes. Library "body only", minus the ones loaded with
// weight, plus a few "other" ones that are only a bar, bench or straps. Custom exercises have no equipment choice: never bodyweight.
const BW_OUT = new Set(["weighted-pull-up", "weighted-triceps-dip", "weighted-push-up"]); // "body only" in the data, but done with a weight
const BW_IN = new Set(["chest-dip", "captains-chair-leg-raise", "trx-push-up", "trx-row", "towel-pull-up", "towel-row", "lying-hamstring-walkout", "seated-knee-tuck", "dragon-flag", "ring-row", "ring-dip", "towel-hamstring-curl"]);
// A muscle with no bodyweight exercise of its own: these bodyweight moves train it hard as a secondary (owner, 7 Dec).
export const BW_STAND_IN = { Biceps: ["chin-up", "inverted-row", "towel-row", "ring-row", "trx-row"] };

export const isBodyweight = (e) => !!e && !BW_OUT.has(e.id) && (e.equipment === "body only" || BW_IN.has(e.id));

// A move worth a warm-up: loaded (not body weight, not timed) and one of the big muscle groups.
export const isHeavy = (e) => !!e && !isBodyweight(e) && e.timed !== true && MAJOR_MUSCLES.includes(e.primary);

// Home weights: a "No equipment" workout may also use free weights you can improvise at home (bottles, a backpack, a rice bag).
// ponytail: every dumbbell/kettlebell move counts, some need a bench; add a per-exercise "needs bench" tag if that bites.
export const homeOk = (e, homeWeights) => isBodyweight(e) || (!!homeWeights && ["dumbbell", "kettlebells"].includes(e?.equipment));
// The one value screens pass around for a workout: false (gym), true (No equipment), "home" (No equipment + Home weights).
// Plan chips: Home weights needs No equipment, so each switch drags the other along.
export function toggleNoEquip(w) {
  if (w.noEquipment === true) { delete w.noEquipment; delete w.homeWeights; } else w.noEquipment = true;
}
export function toggleHomeWeights(w) {
  if (w.homeWeights === true) delete w.homeWeights; else { w.homeWeights = true; w.noEquipment = true; }
}
export const bwMode = (w) => (w?.noEquipment === true ? (w.homeWeights === true ? "home" : true) : false);

export function alternatives(
  current,
  all,
  sessions,
  excludeIds = new Set(),
  limit = 5,
  counts = {},
  bodyweightFirst = false, // a No-equipment workout: bodyweight ones rank first, the filter below is unchanged
) {
  const sec = new Set(current.secondary ?? []);
  const used = (e) => counts[pairKey(current.id, e.id)] ?? 0;
  const fit = (e) => {
    const p = !!current.pattern && e.pattern === current.pattern;
    const r = !!current.region && e.region === current.region;
    return p && r ? 0 : p ? 1 : r ? 2 : 3;
  };
  const rank = (e) => [
    exerciseHistory(sessions, e.id).some((h) => h.sets.length) ? 0 : 1,
    e.equipment && e.equipment === current.equipment ? 1 : 0,
    -(e.secondary ?? []).filter((m) => sec.has(m)).length,
  ];
  const pool = all
    .filter(
      (e) =>
        e.primary === current.primary &&
        e.id !== current.id &&
        !excludeIds.has(e.id),
    )
    .map((e, i) => ({ e, i, r: rank(e), f: fit(e), u: used(e) }));
  // Close matches only (owner: "not the same back muscles"). Same pattern + region if 3+ exist, else same pattern; same region only if fewer than 2
  // pattern matches; anything else only if nothing closer exists. Pairs the owner swapped before always stay.
  // Untagged current (custom exercise): no filter.
  const tagged = !!(current.pattern || current.region);
  const n = (f) => pool.filter((x) => x.f <= f).length;
  const maxFit = !tagged
    ? 3
    : n(0) >= 3
      ? 0
      : n(1) >= 2
        ? 1
        : n(2) >= 1
          ? 2
          : 3;
  return pool
    .filter((x) => x.f <= maxFit || x.u > 0)
    .sort(
      (a, b) =>
        (bodyweightFirst ? +homeOk(b.e, bodyweightFirst === "home") - +homeOk(a.e, bodyweightFirst === "home") : 0) ||
        b.u - a.u ||
        a.f - b.f ||
        a.r[0] - b.r[0] ||
        a.r[1] - b.r[1] ||
        a.r[2] - b.r[2] ||
        a.i - b.i,
    )
    .slice(0, limit)
    .map((x) => x.e);
}

// What the screens and swap sheet see of a library or custom entry. Keeps region + pattern: the swap ranking
// needs them, and dropping them here once made every swap list wrong. The caller adds hint/howto.
export function libraryView(e, byId) {
  return (
    e && {
      id: e.id,
      name: e.name,
      primary: e.primary,
      secondary: e.secondary ?? [],
      images: e.images ?? 0,
      img: byId.get(e.id)?.img,
      ext: e.ext,
      equipment: e.equipment,
      timed: e.timed === true,
      region: e.region,
      pattern: e.pattern,
    }
  );
}

const topWeight = (sets) => Math.max(...sets.map((x) => x.weight));

// Heaviest weight W, and whether every planned set was done at W with reps >= repMax.
function analyse(prevSets, item) {
  const W = topWeight(prevSets);
  const atW = prevSets.filter((x) => x.weight === W);
  const heavier =
    atW.length >= item.sets && atW.every((x) => x.reps >= item.repMax);
  return { W, heavier };
}

// Body weight: library equipment "body only" (first time, no history yet), or last time's
// heaviest set was 0 kg (also covers custom exercises). A session mixing 0 and 5 kg is weighted.
const isBodyOnly = (ex) => ex?.equipment === "body only";

// settings.bodyAdvice === false: body-weight moves get no sentence (missing setting = on).
export function advice(prevSets, item, ex, settings) {
  const quiet = settings?.bodyAdvice === false;
  const timed = isTimed(ex);
  if (!prevSets || prevSets.length === 0) {
    if (timed)
      return {
        kind: "first",
        weight: 0,
        message: quiet ? "" : t("logic.firstTimed"),
      };
    if (isBodyOnly(ex))
      return quiet
        ? { kind: "first", weight: 0, message: "" }
        : {
            kind: "first",
            weight: 0,
            message: t("logic.firstBody"),
          };
    return {
      kind: "first",
      weight: null,
      message: t("logic.firstPick"),
    };
  }
  const { W, heavier } = analyse(prevSets, item);
  if (W === 0) {
    if (quiet) return { kind: "stay", weight: 0, message: "" };
    if (timed)
      return heavier
        ? {
            kind: "heavier",
            weight: 0,
            message: t("logic.hitAddSec", {
              sec: t("logic.sec", { n: item.repMax }),
              kg: kgText(round2(item.step)),
            }),
          }
        : { kind: "stay", weight: 0, message: t("logic.beatTime") };
    return heavier
      ? {
          kind: "heavier",
          weight: 0,
          message: t("logic.hitAddRep", {
            reps: item.repMax,
            kg: kgText(round2(item.step)),
          }),
        }
      : { kind: "stay", weight: 0, message: t("logic.beatReps") };
  }
  if (heavier) {
    const weight = round2(W + item.step);
    return {
      kind: "heavier",
      weight,
      message: timed
        ? t("logic.hitTryTimed", {
            sec: t("logic.sec", { n: item.repMax }),
            kg: kgText(weight),
          })
        : t("logic.hitTry", { reps: item.repMax, kg: kgText(weight) }),
    };
  }
  return {
    kind: "stay",
    weight: W,
    message: t(timed ? "logic.stayTimed" : "logic.stay", {
      kg: kgText(round2(W)),
    }),
  };
}

export function prefill(prevSets, item, ex, settings) {
  const rows = Array.from({ length: item.sets }, (_, i) => i);
  if (!prevSets || prevSets.length === 0) {
    return rows.map(() => ({
      weight: isBodyOnly(ex) || isTimed(ex) ? 0 : null,
      reps: item.repMin,
    }));
  }
  const a = advice(prevSets, item, ex, settings);
  if (a.kind === "heavier" && a.weight === 0) {
    // Body weight at the top of the range: same weight, one more rep than last time.
    return rows.map((i) => ({
      weight: 0,
      reps:
        (prevSets[i] ?? prevSets[prevSets.length - 1]).reps +
        (isTimed(ex) ? 5 : 1),
    }));
  }
  if (a.kind === "heavier") {
    return rows.map(() => ({ weight: a.weight, reps: item.repMin }));
  }
  // Each set keeps last time's own weight (lighter back-off sets stay lighter); extra sets get the heaviest.
  return rows.map((i) => ({
    weight: prevSets[i] ? prevSets[i].weight : a.weight,
    reps: prevSets[i] ? prevSets[i].reps : item.repMin,
  }));
}

export function beats(curr, prev) {
  const cw = topWeight(curr);
  const pw = topWeight(prev);
  if (cw !== pw) return cw > pw;
  const total = (sets) => sets.reduce((n, x) => n + x.reps, 0);
  return total(curr) > total(prev);
}

// No past sets, no record.
// Heavier than ever, or more reps than ever at a weight used before (so warm-ups and back-off sets get no badge).
export const isPersonalBest = (pastSets, { weight, reps }) =>
  pastSets.length > 0 &&
  (weight > Math.max(...pastSets.map((p) => p.weight)) ||
    (pastSets.some((p) => p.weight === weight) &&
      !pastSets.some((p) => p.weight >= weight && p.reps >= reps)));

export function isStuck(history) {
  if (history.length < 3) return false;
  const [a, b, c] = history.slice(-3);
  return !beats(b, a) && !beats(c, b);
}

// One gentle sentence for the exercise screen, or null. Advice only: nothing else changes.
// "Go heavier" wins over stuck.
export function stuckNote(history, adv, settings, timed = false) {
  if (settings?.stuckNote === false) return null;
  if (adv?.kind === "heavier" || !isStuck(history)) return null;
  return t(timed ? "logic.stuckTimed" : "logic.stuck");
}

export function nextWorkoutId(workouts, sessions) {
  if (workouts.length === 0) return null;
  if (sessions.length === 0) return workouts[0].id;
  const last = sessions.reduce((m, x) => (x.startedAt > m.startedAt ? x : m));
  const i = workouts.findIndex((w) => w.id === last.workoutId);
  return i === -1 ? workouts[0].id : workouts[(i + 1) % workouts.length].id;
}

// Weekly schedule: settings.schedule = { days: { 1: "<workoutId>", 3: "next" } } (key = JS weekday 0 Sun..6 Sat).
// "next", an unknown id or junk = the next day in rotation. No usable days = { kind: "none" } (rotation UI as before).
// -> none | { kind: "train", workoutId, done } | { kind: "rest", next: { workoutId, weekday } }
export function scheduleToday(state, date = new Date()) {
  const raw = state?.settings?.schedule?.days;
  const days = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const set = new Set(
    Object.keys(days)
      .filter((k) => /^[0-6]$/.test(k))
      .map(Number),
  );
  const ws = Array.isArray(state?.workouts) ? state.workouts : [];
  const sessions = Array.isArray(state?.sessions) ? state.sessions : [];
  if (!set.size || !ws.length) return { kind: "none" };
  const rotation = () => nextWorkoutId(ws, sessions);
  const resolve = (wd) =>
    ws.some((w) => w.id === days[wd]) ? days[wd] : rotation();
  const wd = date.getDay();
  if (set.has(wd)) {
    const today = localDate(date);
    const did = sessions.filter(
      (s) => localDate(new Date(s.startedAt)) === today,
    );
    const fixed = ws.some((w) => w.id === days[wd]);
    const hit = fixed ? did.find((s) => s.workoutId === days[wd]) : did.at(-1);
    return {
      kind: "train",
      workoutId: hit ? hit.workoutId : resolve(wd),
      done: !!hit,
    };
  }
  for (let n = 1; n <= 7; n++) {
    const d = (wd + n) % 7;
    if (set.has(d))
      return { kind: "rest", next: { workoutId: resolve(d), weekday: d } };
  }
  return { kind: "none" };
}

// The workout Today puts in the card: { sch, next } (next = the plan's workout, or undefined with an empty plan). Plan highlights the same one.
export function upNext(state) {
  const sch = scheduleToday(state);
  const id = sch.kind === "train" ? sch.workoutId : sch.kind === "rest" ? sch.next.workoutId : nextWorkoutId(state.workouts, state.sessions);
  return { sch, next: state.workouts.find((w) => w.id === id) ?? state.workouts[0] };
}

// The current calendar week, first = first day of the week (0 Sun .. 6 Sat): { dow, today, done, future }.
// Days after today are future: shown dimmed and never done.
export function weekStrip(sessions, now, first = 1) {
  const days = new Set(sessions.map((s) => localDate(new Date(s.startedAt))));
  const today = localDate(new Date(now));
  const start = new Date(now);
  start.setHours(12, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() - first + 7) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    const k = localDate(d);
    const future = k > today;
    return { dow: d.getDay(), today: k === today, done: !future && days.has(k), future };
  });
}

// First day of the week (0 Sun .. 6 Sat): the Settings choice, else the phone's region (Intl weekInfo), else by region, else Monday.
// A web app cannot read iOS Calendar's own "Start week on" setting, so Auto follows the phone's region.
const SUN_REGIONS = "US CA MX BR JP IL KR TW HK IN PH ZA SA CO PE VE PA DO GT HN NI SV PR".split(" ");
export function firstDayOf(settings, locale = globalThis.navigator?.language) {
  if (settings?.weekStart === "sun") return 0;
  if (settings?.weekStart === "mon") return 1;
  try {
    const loc = new Intl.Locale(locale);
    const info = loc.getWeekInfo?.() ?? loc.weekInfo;
    if (info && Number.isInteger(info.firstDay)) return info.firstDay % 7;
    const region = loc.maximize().region;
    if (["EG", "AF", "IR"].includes(region)) return 6;
    if (SUN_REGIONS.includes(region)) return 0;
  } catch {}
  return 1;
}

const goalEntries = (state) =>
  (Array.isArray(state?.settings?.goalLog) ? state.settings.goalLog : [])
    .filter((e) => e && /^\d{4}-\d\d-\d\d$/.test(e.from) && Number.isInteger(e.goal) && e.goal > 0)
    .sort((p, q) => p.from.localeCompare(q.from));

// Remember a change of the weekly goal (settings.goalLog = [{ from: "YYYY-MM-DD", goal }]). Call before every save; true when it wrote.
export function noteGoal(state, now = Date.now()) {
  if (!state?.settings) return false;
  const g = weeklyGoal(state);
  const log = goalEntries(state);
  const today = localDate(new Date(now));
  const last = log[log.length - 1];
  if (last?.goal === g) return false;
  if (last?.from === today) {
    last.goal = g;
    if (log.length > 1 && log[log.length - 2].goal === g) log.pop();
  } else log.push({ from: today, goal: g });
  state.settings.goalLog = log;
  return true;
}

const weekStartOf = (ms, first) => {
  const d = new Date(ms);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() - first + 7) % 7));
  return d;
};

// goalOf(weekStart "YYYY-MM-DD") = the goal in force when that week started. A change counts from the week it was made in,
// so earlier weeks keep the goal they had. Weeks before the first entry use the first entry's goal.
export function goalAt(state, first = 1) {
  const log = goalEntries(state);
  if (!log.length) return () => weeklyGoal(state);
  return (ws) => {
    let g = log[0].goal;
    for (const e of log) {
      const [y, m, d] = e.from.split("-").map(Number);
      if (localDate(weekStartOf(new Date(y, m - 1, d).getTime(), first)) <= ws) g = e.goal;
    }
    return g;
  };
}

// Weekly goal = training days in the weekly schedule; no schedule = one per workout in the plan (max 7); none = 1.
export function weeklyGoal(state) {
  const raw = state?.settings?.schedule?.days;
  const sched =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? Object.keys(raw).filter((k) => /^[0-6]$/.test(k)).length
      : 0;
  const plan = Array.isArray(state?.workouts) ? state.workouts.length : 0;
  return Math.max(1, Math.min(7, sched || plan));
}

// Today chip. Days trained this week until the goal is hit; then weeks in a row (first = first day of the week, local) that met the goal.
// goal = a number or goalAt(...). The current week only counts once it is met, but is never "broken" while it is still running.
// A past week below its goal ends the run. -> { kind: "days" | "weeks", n } (n 0 = show nothing)
export function weekChip(sessions, now, goal, first = 1) {
  const goalOf = typeof goal === "function" ? goal : () => goal;
  const perWeek = new Map();
  for (const s of sessions) {
    const k = localDate(weekStartOf(s.startedAt, first));
    if (!perWeek.has(k)) perWeek.set(k, new Set());
    perWeek.get(k).add(localDate(new Date(s.startedAt)));
  }
  const days = (d) => perWeek.get(localDate(d))?.size || 0;
  const met = (d) => days(d) >= goalOf(localDate(d));
  const d = weekStartOf(now, first);
  const thisWeek = days(d);
  const thisMet = met(d);
  let n = 0;
  d.setDate(d.getDate() - 7);
  while (met(d)) {
    n++;
    d.setDate(d.getDate() - 7);
  }
  if (thisMet) return { kind: "weeks", n: n + 1 };
  return n ? { kind: "weeks", n } : { kind: "days", n: thisWeek };
}

export function muscleTally(sessions, now) {
  const tally = Object.fromEntries(MUSCLES.map((m) => [m, 0]));
  for (const ses of sessions) {
    if (ses.startedAt < now - WEEK_MS) continue;
    for (const e of ses.entries) {
      if (!(e.primary in tally)) continue;
      tally[e.primary] += e.sets.filter((x) => x.done && !x.warm).length;
    }
  }
  return tally;
}

// Same as muscleTally but for the current calendar week (week start = firstDayOf), so the Muscles bars match weekMuscles().
export function muscleTallyWeek(sessions, now, first = 1) {
  const wk = localDate(weekStartOf(now, first));
  return muscleTally(
    sessions.filter((s) => localDate(weekStartOf(s.startedAt, first)) === wk),
    -Infinity,
  );
}

// The Muscles-tab week row: 7 days from the week start, each
// { date "YYYY-MM-DD", dow, isToday, state: "trained" | "missed" | "planned" | "rest", workout (name or null), muscles [primary of done sets] }.
// missed = planned day in the past with no session. Planned = today/future with a plan. No plan and no session = rest.
export function weekMuscles(sessions, schedule, workouts, now, settings) {
  const raw = schedule?.days;
  const plan = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const ws = Array.isArray(workouts) ? workouts : [];
  const today = localDate(new Date(now));
  const d = weekStartOf(now, firstDayOf(settings));
  return Array.from({ length: 7 }, () => {
    const date = localDate(d);
    const dow = d.getDay();
    d.setDate(d.getDate() + 1);
    const did = sessions.filter((s) => localDate(new Date(s.startedAt)) === date);
    const muscles = [...new Set(did.flatMap((s) => s.entries.filter((e) => e.sets.some((x) => x.done && !x.warm)).map((e) => e.primary)))].filter((m) => MUSCLES.includes(m));
    const planned = Object.hasOwn(plan, dow) && /^[0-6]$/.test(String(dow));
    const w = ws.find((x) => x.id === plan[dow]) ?? (planned && date >= today ? ws.find((x) => x.id === nextWorkoutId(ws, sessions)) : undefined);
    const state = did.length ? "trained" : !planned ? "rest" : date < today ? "missed" : "planned";
    const name = did.length ? did[0].workoutName ?? null : w?.name ?? null;
    return { date, dow, isToday: date === today, state, workout: name, muscles };
  });
}

// ---- Plate calculator (kg, pairs, unlimited count; whole grams so sums stay exact) ----
export const PLATE_SIZES = [25, 20, 15, 10, 5, 2.5, 1.25];

// Plate sizes the gym has; defaults keep data saved before this existed working.
export function gymPlates(settings) {
  const p = settings?.plates;
  return Array.isArray(p) && p.every((x) => Number.isFinite(x) && x > 0)
    ? p
    : PLATE_SIZES;
}

// Library exercises loaded with plates, by equipment (empty weight in kg). Only a standard bar is 20;
// everything else defaults to 0 and the owner types the real figure in Plan.
const EMPTY_BY_EQUIPMENT = { barbell: 20, "e-z curl bar": 0, "trap bar": 0 };
const PLATE_MACHINES = new Set([
  "leg-press",
  "hack-squat",
  "calf-press-on-the-leg-press-machine",
]);

// Default empty weight for an exercise, or null when it is not plate-loaded (custom: null).
export function plateDefault(ex) {
  if (!ex) return null;
  if (/smith/i.test(ex.name ?? "")) return 0;
  if (PLATE_MACHINES.has(ex.id)) return 0;
  return Object.hasOwn(EMPTY_BY_EQUIPMENT, ex.equipment)
    ? EMPTY_BY_EQUIPMENT[ex.equipment]
    : null; // own keys only: "constructor" is not an equipment
}

// Per-item overrides (it.plates, it.emptyKg) on top of the equipment default.
export function plateRule(item, ex) {
  const d = plateDefault(ex);
  const on = typeof item?.plates === "boolean" ? item.plates : d !== null;
  const e = item?.emptyKg;
  return { on, empty: Number.isFinite(e) && e >= 0 ? e : (d ?? 0) };
}

// Plates for ONE side, largest first. Greedy: fine for normal plate sets, but an odd set
// (say only 20 and 15) can miss a closer total. ponytail: switch to a small DP if ever needed.
// Not reachable exactly: the closest total at or below the target. null for no usable target.
export function platesPerSide(target, bar, plates) {
  const g = (x) => Math.round(x * 1000);
  const t = g(target);
  const b = g(bar);
  if (!(t > 0 && t <= 1e6) || !(b >= 0)) return null;
  if (t < b) return { each: [], total: bar, exact: false, below: true };
  let side = Math.floor((t - b) / 2);
  const each = [];
  for (const p of [...new Set(plates.map(g))]
    .filter((x) => x > 0)
    .sort((x, y) => y - x))
    for (let n = Math.floor(side / p); n > 0; n--) {
      each.push(p / 1000);
      side -= p;
    }
  const total = (b + 2 * (Math.floor((t - b) / 2) - side)) / 1000;
  return { each, total, exact: g(total) === t, below: false };
}

// The one quiet line on the exercise screen; "" when there is nothing to say.
export function plateText(target, empty, plates) {
  const r = platesPerSide(target, empty, plates);
  if (!r) return "";
  if (r.below) return t("logic.plateBelow", { kg: kgText(round2(empty)) });
  const list = ltrText(r.each.join(" + "));
  if (r.exact)
    return r.each.length
      ? t("logic.plateEachCap", { plates: list })
      : empty > 0
        ? t("logic.plateBarCap")
        : t("logic.plateNoneCap");
  const side = r.each.length
    ? t("logic.plateEach", { plates: list })
    : empty > 0
      ? t("logic.plateBar")
      : t("logic.plateNone");
  return t("logic.plateClosest", { kg: kgText(round2(r.total)), side });
}

// ---------- calendar subscription (settings.calendar) ----------

const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

// Typical workout length in minutes: median of your last 8 finished workouts, skipping ones under 10 min or over 5 h,
// rounded to 5 and kept within 20-180. Fewer than 3 usable workouts -> null (the chosen minutes stay).
export function avgMins(sessions) {
  const last = (Array.isArray(sessions) ? sessions : [])
    .filter(
      (s) =>
        typeof s?.finishedAt === "number" && typeof s.startedAt === "number",
    )
    .sort((a, b) => b.startedAt - a.startedAt)
    .slice(0, 8)
    .map((s) => (s.finishedAt - s.startedAt) / 60000)
    .filter((m) => m >= 10 && m <= 300);
  if (last.length < 3) return null;
  return Math.min(180, Math.max(20, Math.round(median(last) / 5) * 5));
}

// The minutes the calendar uses: the workout-length average when asked for (and enough data), else the chosen value.
export const calMins = (state) => {
  const c = state.settings.calendar;
  return (c.autoMins && avgMins(state.sessions)) || c.mins;
};

// What the phone sends: names + training days + the time choice. Nothing else leaves the phone.
// `today` = local date "YYYY-MM-DD". A day that is "next in rotation" (or a deleted workout) is just "Workout".
export function calendarBody(
  state,
  today,
  tz = Intl.DateTimeFormat().resolvedOptions().timeZone,
) {
  const c = state.settings.calendar;
  const raw = state.settings.schedule?.days;
  const days = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const name = (id) => {
    const w = (state.workouts ?? []).find((x) => x.id === id);
    return (
      Array.from(String(w?.name ?? "").trim())
        .slice(0, 60)
        .join("") || t("cal.fallback")
    );
  };
  return {
    from: today,
    tz: tz || null,
    time: c.time ?? null,
    mins: calMins(state),
    alarm: c.alarm === true,
    days: Object.keys(days)
      .filter((k) => /^[0-6]$/.test(k))
      .map(Number)
      .sort((a, b) => a - b)
      .map((d) => ({ d, t: name(days[d]) })),
  };
}

// ---- "Your max" (optional, settings.showMax): estimated and typed one-rep max, and a percent table ----
export const MAX_KG = 1000; // upper bound for a typed max
// Percent of max -> reps you can do at it (common NSCA-style approximation, so always shown as "approximate").
export const PERCENT_ROWS = [[100, 1], [95, 2], [90, 4], [85, 6], [80, 8], [75, 10], [70, 12], [65, 15], [60, 20]];

// Epley: weight x (1 + reps / 30). One rep is the weight itself.
export const epley = (weight, reps) => (reps === 1 ? weight : weight * (1 + reps / 30));

// Best estimate from logged sets of 1 to 10 reps (warm-ups are already left out by exerciseHistory).
// { kg (1 decimal), weight, reps, at } or null: no qualifying set, or body weight only (weight 0).
export function estimateMax(sessions, exerciseId) {
  let best = null;
  for (const h of exerciseHistory(sessions, exerciseId))
    for (const s of h.sets) {
      if (!Number.isFinite(s.weight) || s.weight <= 0 || !Number.isInteger(s.reps) || s.reps < 1 || s.reps > 10) continue;
      const v = epley(s.weight, s.reps);
      if (!best || v > best.v) best = { v, weight: s.weight, reps: s.reps, at: h.startedAt };
    }
  return best && { kg: Math.round(best.v * 10) / 10, weight: best.weight, reps: best.reps, at: best.at };
}

// A typed max: a positive number up to MAX_KG, else null.
export function parseMax(text) {
  const n = parseNum(text);
  return n !== null && 0 < n && n <= MAX_KG ? n : null;
}

// The max the panel uses: the typed one (settings.maxes[id] = { kg, at }) beats the estimate. null when neither.
export function maxInUse(settings, sessions, exerciseId) {
  const m = settings?.maxes?.[exerciseId];
  if (m && m.kg > 0) return { kind: "typed", kg: m.kg, at: m.at };
  const e = estimateMax(sessions, exerciseId);
  return e && { kind: "estimate", ...e };
}

// Weight rounded DOWN to what can be loaded (never above the max). Plate-loaded (empty = bar weight): the largest total at or below it that the smallest pair of
// plates allows, then checked against the plates (the closest one at or below if not reachable). Otherwise the step at or below.
export function loadable(kg, { empty = null, plates = PLATE_SIZES, step = 2.5 } = {}) {
  if (empty !== null && plates.length) {
    const inc = 2 * Math.min(...plates);
    const w = round2(Math.max(empty, empty + Math.floor((kg - empty) / inc + 1e-9) * inc));
    return platesPerSide(w, empty, plates)?.total ?? w;
  }
  return round2(Math.max(step, Math.floor(kg / step + 1e-9) * step));
}

// [{ pct, reps, kg }] for a max. opts as for loadable.
export const percentTable = (maxKg, opts) => PERCENT_ROWS.map(([pct, reps]) => ({ pct, reps, kg: loadable((maxKg * pct) / 100, opts) }));
