// Apple Health: one finished workout = one strength workout in Health. Off until switched on (Settings, This phone).
// The switch belongs to this phone, not to the synced settings, because the permission does too.
import { phone } from "./bridge.js";

export const HEALTH_KEY = "gymtracker.health";
export const healthOn = () => localStorage.getItem(HEALTH_KEY) === "1";
export const setHealth = (on) => (on ? localStorage.setItem(HEALTH_KEY, "1") : localStorage.removeItem(HEALTH_KEY));

// Pure: the workout that this save finished, or null. Only a workout that was running here and is now in the
// history counts, so an import, a restored backup or a synced workout is never sent.
export function justFinished(oldText, newText) {
  try {
    const was = JSON.parse(oldText)?.active;
    if (!was) return null;
    const now = JSON.parse(newText);
    if (now.active) return null;
    const s = now.sessions.find((x) => x.startedAt === was.startedAt);
    return s && s.finishedAt > s.startedAt ? { id: s.id, name: s.workoutName, start: s.startedAt, end: s.finishedAt } : null;
  } catch {
    return null;
  }
}

export async function onSaved(oldText, newText, failed) {
  if (!healthOn()) return;
  const w = justFinished(oldText, newText);
  if (!w) return;
  try {
    await phone.saveWorkout(w);
  } catch {
    failed();
  }
}
