import { GOALS, DEFAULT_STEP } from "./constants.js";
import { prefill, exerciseHistory, pairKey, isTimed } from "./logic.js";
import { supersetsOf, renameInSupersets } from "./planbuild.js";

export function newItem(exerciseId, goalKey, ex) {
  if (ex?.timed === true) return { exerciseId, sets: 3, repMin: 30, repMax: 45, step: DEFAULT_STEP }; // seconds
  const { sets, repMin, repMax } = GOALS[goalKey];
  return { exerciseId, sets, repMin, repMax, step: DEFAULT_STEP };
}

// Flip a custom exercise between reps and seconds. Its plan items get the default range for the new type
// (past sets keep their numbers, which is why the screen asks first).
export function setCustomTimed(state, c, timed) {
  if (timed) c.timed = true;
  else delete c.timed;
  for (const w of state.workouts)
    for (const it of w.items)
      if (it.exerciseId === c.id) {
        const n = newItem(c.id, state.settings.goal, c);
        Object.assign(it, { sets: n.sets, repMin: n.repMin, repMax: n.repMax });
      }
}

// Set the goal; with applyToAll, also give every plan item the goal's sets and reps (step is kept).
export function applyGoal(state, goalKey, applyToAll) {
  state.settings.goal = goalKey;
  if (applyToAll) {
    const { sets, repMin, repMax } = GOALS[goalKey];
    for (const w of state.workouts)
      for (const it of w.items) Object.assign(it, { sets, repMin, repMax });
  }
  return state;
}

// Remove a custom exercise and every plan item that uses it. Sessions and the active
// workout keep their entries (name and primary are copied into each entry).
export function deleteCustomExercise(state, id) {
  state.customExercises = state.customExercises.filter((c) => c.id !== id);
  for (const w of state.workouts)
    w.items = w.items.filter((it) => it.exerciseId !== id);
  return state;
}

// Warm-up rows (set.warm = true) sit on top of an exercise: about 50% then 75% of the first working weight, rounded to the step.
// Blank weight when there is no working weight yet (first time); 0 for body weight. ponytail: fixed 50/75%, editable percentages only if asked.
const WARM = [{ f: 0.5, reps: 8 }, { f: 0.75, reps: 5 }];
export function warmRow(k, first, step) {
  const { f, reps } = WARM[Math.min(k, 1)];
  const w = first == null ? null : step > 0 ? Math.round((first * f) / step) * step : first * f;
  return { weight: w == null ? null : Math.round(w * 100) / 100, reps, done: false, warm: true };
}
const firstWork = (sets) => sets.find((s) => !s.warm)?.weight ?? null;

// Today only, never touches the plan: make this entry have n warm-up rows on top (done ones stay, the rest are redrawn). n = 0 removes the not-done ones.
export function setWarmup(entry, n, step) {
  const first = firstWork(entry.sets);
  entry.sets = entry.sets.filter((s) => !s.warm || s.done);
  const have = entry.sets.filter((s) => s.warm).length;
  const add = [];
  for (let k = have; k < n; k++) add.push(warmRow(k, first, step));
  entry.sets.splice(have, 0, ...add);
  return entry;
}

// "+ Add warm-up set": one more row under the existing warm-up rows.
export function addWarmSet(entry, step) {
  const k = entry.sets.filter((s) => s.warm).length;
  entry.sets.splice(k, 0, warmRow(k, firstWork(entry.sets), step));
  return entry;
}

function makeEntry(state, item, lookup, warm = item.warm) {
  const ex = lookup(item.exerciseId);
  if (!ex) return null;
  const history = exerciseHistory(state.sessions, item.exerciseId);
  const last = history.length ? history[history.length - 1].sets : null;
  const note = history.at(-1)?.note;
  const sets = prefill(last, item, ex, state.settings).map((s) => ({ ...s, done: false }));
  const entry = {
    exerciseId: ex.id,
    name: ex.name,
    primary: ex.primary,
    sets,
    ...(note ? { note } : {}),
  };
  if (warm > 0 && !isTimed(ex)) setWarmup(entry, warm, item.step);
  return entry;
}

export function startSession(state, workoutId, lookup, now) {
  const workout = state.workouts.find((w) => w.id === workoutId);
  if (state.active || !workout) return state;
  const entries = workout.items.map((it) => makeEntry(state, it, lookup)).filter(Boolean);
  const supersets = supersetsOf(workout.supersets, entries.map((e) => e.exerciseId)).map(({ ids, rest }) => ({ ids, rest }));
  state.active = {
    id: crypto.randomUUID(),
    workoutId,
    workoutName: workout.name,
    startedAt: now,
    finishedAt: null,
    entries,
    ...(supersets.length ? { supersets } : {}),
  };
  return state;
}

// The superset (present entries only, 2+) this exercise is in, or null. Old active workouts without the field: null.
export function supersetOf(active, exerciseId) {
  const ids = (active?.entries ?? []).map((e) => e.exerciseId);
  return supersetsOf(active?.supersets, ids).find((g) => g.ids.includes(exerciseId)) ?? null;
}

// An open set is a working set not yet ticked: a skipped warm-up never keeps an exercise or the workout waiting.
const open = (s) => !s.done && !s.warm;

// After a set is ticked: { rest: start the rest timer?, goTo: next exercise id or null }.
// Not in a superset: today's behaviour. Mid-round: go to the next member (rest only with "each").
// Round over: rest, then the first member with open sets (maybe this one), or null when the superset is finished.
export function afterSupersetSet(active, exerciseId) {
  // Last open set of the whole workout: no "next set" to wait for, so no rest and no "Rest over" alert.
  if (!active.entries.some((e) => e.sets.some(open))) return { rest: false, goTo: null };
  const g = supersetOf(active, exerciseId);
  if (!g) return { rest: true, goTo: null };
  const pending = (id) => active.entries.find((e) => e.exerciseId === id)?.sets.some(open);
  const after = g.ids.slice(g.ids.indexOf(exerciseId) + 1).find(pending);
  if (after) return { rest: g.rest === "each", goTo: after };
  return { rest: true, goTo: g.ids.find(pending) ?? null };
}

export function addEntry(state, exerciseId, lookup) {
  const a = state.active;
  if (!a || a.entries.some((e) => e.exerciseId === exerciseId)) return state;
  const entry = makeEntry(
    state,
    newItem(exerciseId, state.settings.goal, lookup(exerciseId)),
    lookup,
  );
  if (entry) a.entries.push(entry);
  return state;
}

// Swap an exercise in today's workout. The new entry takes the old one's plan targets (kept on
// entry.target, read by itemFor). Done sets stay on the old entry; the new one gets the remaining sets.
// inPlan: also replace the exercise in the workout's plan (unless the new one is already there).
export function swapEntry(state, oldId, newId, lookup, { inPlan = false } = {}) {
  const a = state.active;
  const i = a?.entries.findIndex((e) => e.exerciseId === oldId) ?? -1;
  if (i < 0 || oldId === newId || a.entries.some((e) => e.exerciseId === newId)) return state;
  const old = a.entries[i];
  const w = state.workouts.find((x) => x.id === a.workoutId);
  const pi = w?.items.find((it) => it.exerciseId === oldId);
  let { sets, repMin, repMax, step } = old.target ?? pi ?? newItem(oldId, state.settings.goal, lookup(oldId));
  // Reps to seconds or back: the old range means nothing, take the new exercise's own.
  if ((lookup(oldId)?.timed === true) !== (lookup(newId)?.timed === true))
    ({ repMin, repMax } = newItem(newId, state.settings.goal, lookup(newId)));
  const done = old.sets.filter((s) => s.done);
  const doneWork = done.filter((s) => !s.warm).length;
  const left = doneWork ? Math.max(1, sets - doneWork) : sets;
  // not-yet-done W rows carry over to the new exercise (done ones stay with the old one)
  const entry = makeEntry(state, { exerciseId: newId, sets: left, repMin, repMax, step }, lookup, old.sets.filter((s) => s.warm && !s.done).length);
  if (!entry) return state;
  entry.target = { sets, repMin, repMax, step };
  if (done.length) a.entries.splice(i, 1, { ...old, sets: done }, entry);
  else a.entries[i] = entry;
  const k = pairKey(oldId, newId);
  state.swapCounts = { ...state.swapCounts, [k]: (state.swapCounts?.[k] ?? 0) + 1 };
  if (a.supersets) a.supersets = renameInSupersets(a.supersets, oldId, newId);
  if (inPlan && pi && !w.items.some((it) => it.exerciseId === newId)) {
    pi.exerciseId = newId;
    if (w.supersets) w.supersets = renameInSupersets(w.supersets, oldId, newId);
  }
  return state;
}

// Weight typed on set i fills later unticked sets whose weight is blank or still the old value.
export function carryWeight(sets, i, oldWeight) {
  if (sets[i]?.weight == null || sets[i].warm) return sets; // a typed warm-up weight never overwrites working weights
  for (let j = i + 1; j < sets.length; j++)
    if (!sets[j].done && !sets[j].warm && (sets[j].weight == null || sets[j].weight === oldWeight))
      sets[j].weight = sets[i].weight;
  return sets;
}

// First entry after the current one (wrapping, never the current) with an unticked set, or null.
export function nextEntryId(active, currentId) {
  const es = active?.entries ?? [];
  const k = es.findIndex((e) => e.exerciseId === currentId);
  for (let n = 1; n < es.length; n++) {
    const e = es[(k + n) % es.length];
    if (e.exerciseId !== currentId && e.sets.some(open)) return e.exerciseId;
  }
  return null;
}

export function finishSession(state, now) {
  const a = state.active;
  if (!a) return state;
  delete a.rest; // the rest timer is not part of a saved session
  delete a.hold; // nor a running hold timer
  delete a.jam; // nor the Spotify Jam link
  a.entries = a.entries
    .map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) }))
    .filter((e) => e.sets.some((s) => !s.warm)); // warm-ups alone are not a logged exercise
  if (a.entries.length > 0) {
    a.finishedAt = now;
    state.sessions.push(a);
  }
  state.active = null;
  return state;
}

export function discardSession(state) {
  state.active = null;
  return state;
}

export function deleteSession(state, sessionId) {
  state.sessions = state.sessions.filter((s) => s.id !== sessionId);
  return state;
}

// Delete one logged set. An entry left with no sets is removed; a session left with
// no entries is deleted. Unknown ids or indexes change nothing.
export function removeSet(state, sessionId, entryIndex, setIndex) {
  const ses = state.sessions.find((s) => s.id === sessionId);
  const entry = ses?.entries[entryIndex];
  if (!entry?.sets[setIndex]) return state;
  entry.sets.splice(setIndex, 1);
  if (entry.sets.length === 0) ses.entries.splice(entryIndex, 1);
  if (ses.entries.length === 0) deleteSession(state, sessionId);
  return state;
}
