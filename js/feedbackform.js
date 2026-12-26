// What the feedback form asks, and what a valid answer looks like. Pure: the app and the Worker (server/src/feedback.js) both import it.
// Answers are stored as these short codes, so an answer given in Hebrew and one given in English look the same.
export const CHOICES = {
  overall: ["1", "2", "3", "4", "5"],
  keep: ["yes", "maybe", "no"],
  phone: ["iphone", "android", "other"],
  home: ["yes", "failed", "no"],
  workouts: ["0", "1", "2-3", "4+"],
  badges: ["love", "maybe", "no"],
  social: ["love", "maybe", "no"],
};
export const TRIED = ["plan", "program", "schedule", "workout", "warmup", "sound", "alert", "timed", "home", "rating", "search", "swap", "superset", "together", "calendar", "import", "sync", "invite", "hebrew"];
export const AREAS = ["plan", "workout", "rest", "timed", "home", "rating", "drawings", "calendar", "sync", "sharing", "import", "hebrew"];
export const STATUS = ["fine", "confusing", "broke", "none"];
export const TEXTS = { name: 80, ios: 40, weekly: 2000, wish: 2000 };
export const NOTE_MAX = 1000;

const isObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const text = (x, max) => (typeof x === "string" ? x.trim().slice(0, max) : "");

// Only known fields and known codes survive; empty ones are left out.
export function cleanAnswers(raw) {
  const out = {};
  if (!isObj(raw)) return out;
  for (const [k, codes] of Object.entries(CHOICES)) if (codes.includes(raw[k])) out[k] = raw[k];
  for (const [k, max] of Object.entries(TEXTS)) if (text(raw[k], max)) out[k] = text(raw[k], max);
  const tried = Array.isArray(raw.tried) ? TRIED.filter((k) => raw.tried.includes(k)) : [];
  if (tried.length) out.tried = tried;
  const areas = {};
  for (const k of AREAS) {
    const a = isObj(raw.areas) && isObj(raw.areas[k]) ? raw.areas[k] : {};
    const c = {};
    if (STATUS.includes(a.status)) c.status = a.status;
    if (CHOICES.overall.includes(a.ease)) c.ease = a.ease;
    if (text(a.note, NOTE_MAX)) c.note = text(a.note, NOTE_MAX);
    if (Object.keys(c).length) areas[k] = c;
  }
  if (Object.keys(areas).length) out.areas = areas;
  return out;
}

// The 1-5 rating is the only required answer.
export const isComplete = (a) => CHOICES.overall.includes(a?.overall);
