// Rest timer: one bar that sits in the page flow, inside the screen's [data-rest-slot] (under the sets on the
// exercise screen, at the top of the workout screen). Never position: fixed. paint() moves it into the slot after
// every render, because a render replaces the screen root.
import * as push from "./push.js";
import { ltr, ltrText, t } from "./i18n/index.js";
import { deleteBlob, getBlob, putBlob, SOUND_KEY } from "./media.js";

// State lives in state.active.rest = { endsAt, total } (ms timestamp, seconds) so it survives a kill.
// Everything is drawn from endsAt vs Date.now(), never from counting ticks (iOS freezes timers in the background).
// Hook for a future server push: set in startRest() and adjust (click handler in build()); cleared in clear().
// push.schedule(endsAt) / push.cancel() are already called at exactly those points.

export const DEFAULT_REST = 90;
const WARM_REST = 60; // after a warm-up set. docs/warmup-research.md does not decide it, so: 60 s or the normal rest, whichever is shorter
const OVER_MS = 5000; // how long "Rest over" stays
const PUSH_CUT_MS = 3000; // visible this close to the end: the bar is enough, drop the push
const MAX_REST = 3600; // longest rest you can set: 60 minutes
const LATE_MS = 3000; // noticed this long after the end: show "Rest over", do not blast a late sound

// A rest that ended more than LATE_MS ago is only shown, never sounded.
export const isLate = (endsAt, now) => now - endsAt > LATE_MS;

// Minutes and seconds as typed -> whole seconds, 0..3600. Blank or junk counts as 0;
// seconds above 59 carry into minutes simply by being added.
export const parseRest = (minText, secText) => {
  const n = (t) => {
    const v = parseInt(String(t ?? "").trim(), 10);
    return v > 0 ? v : 0;
  };
  return Math.min(MAX_REST, n(minText) * 60 + n(secText));
};

// When "Rest over" goes away: normally OVER_MS after it ended; if we only notice later
// (back from the background), OVER_MS from now.
export const overDeadline = (endsAt, now) =>
  now >= endsAt + OVER_MS ? now + OVER_MS : endsAt + OVER_MS;

// Seconds to rest from settings: missing -> 90, 0 -> off.
// An exercise's own restSec (0..3600) wins over the setting.
export const restLength = (settings, item) =>
  Number.isFinite(item?.restSec) && item.restSec >= 0 && item.restSec <= MAX_REST
    ? item.restSec
    : Number.isFinite(settings?.restSeconds)
      ? settings.restSeconds
      : DEFAULT_REST;

export const remaining = (endsAt, now) =>
  Math.max(0, Math.ceil((endsAt - now) / 1000));

export const fmtRest = (s) =>
  `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

// +/- seconds on this rest only; never ends before now.
export const adjust = (rest, delta, now) => ({
  endsAt: Math.max(now, rest.endsAt + delta * 1000),
  total: Math.max(1, rest.total + delta),
});

export const MAX_SOUND_SECONDS = 6;
// How long a custom sound plays: its own length, at most 6 s.
export const playSeconds = (duration) =>
  Math.min(
    MAX_SOUND_SECONDS,
    Number.isFinite(duration) && duration > 0 ? duration : 0,
  );

// ---- DOM part (only runs in the browser) ----
let ctx = null;
let route = "";
let bar = null;
let timer = 0;
let lock = null;
let audio = null;
let beepedFor = 0; // endsAt that already beeped (or must not beep)
let graceFor = 0; // endsAt whose "Rest over" was first seen late, on return
let graceUntil = 0;
let pushed = false; // a "Rest over" push is scheduled on the server for the current rest

const SHOWN_ON = new Set(["workout", "exercise"]);
const rest = () => ctx?.state.active?.rest;
const save = () => ctx.save({ render: false });
const notify = () => ctx?.state.settings?.notifyRest === true;

// Keep the server's alert in step with the rest. Never redraws or waits.
function schedulePush(r) {
  if (!notify()) return;
  if (r.endsAt - Date.now() <= PUSH_CUT_MS) return cancelPush();
  pushed = true;
  push.schedule(r.endsAt);
}
function cancelPush() {
  if (!pushed) return;
  pushed = false;
  push.cancel();
}

// A "Rest over" banner already shown has done its job: take it out of Notification Center.
function closeShown() {
  navigator.serviceWorker?.ready
    .then((reg) => reg.getNotifications({ tag: "rest" }))
    .then((list) => list.forEach((n) => n.close()))
    .catch(() => {});
}

function build() {
  bar = document.createElement("div");
  bar.id = "rest";
  bar.hidden = true;
  bar.setAttribute("role", "region");
  bar.setAttribute("aria-label", t("rest.timer"));
  bar.innerHTML = `<div class="rest-prog"><i></i></div>
    <div class="rest-row">
      <div class="rest-time" aria-live="off">0:00</div>
      <div class="rest-msg" aria-live="polite"></div>
      <div class="rest-btns">
        <button type="button" data-d="-15">${t("rest.minus15")}</button>
        <button type="button" data-d="15">${t("rest.plus15")}</button>
        <button type="button" data-d="0">${t("rest.skip")}</button>
      </div>
    </div>`;
  bar.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || !rest()) return;
    const d = Number(b.dataset.d);
    if (d) {
      unlock(); // a tap: allowed to wake audio
      ctx.state.active.rest = adjust(rest(), d, Date.now());
      schedulePush(rest());
      arm(rest().endsAt);
    } else clear();
    save();
    tick();
  });
}

async function wake(on) {
  try {
    if (on) {
      if (!lock || lock.released)
        lock = await navigator.wakeLock?.request("screen");
      if (!rest()) wake(false); // ended while the request was pending
    } else {
      await lock?.release();
      lock = null;
    }
  } catch {} // unsupported or refused: the screen may sleep, nothing else changes
}

// Chime context. Creating it is allowed anywhere; resuming needs a tap (see unlock).
function context() {
  if (!audio) {
    try {
      // iOS 17+: let the sound mix with the user's music instead of pausing it.
      if (navigator.audioSession) navigator.audioSession.type = "ambient";
    } catch {}
    audio = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audio;
}

// The user's own sound, decoded; null -> play the chime.
let custom = null;
let loadId = 0;
export async function loadCustom() {
  const id = ++loadId;
  custom = null;
  try {
    const blob = await getBlob(SOUND_KEY);
    if (!blob) return;
    const buf = await context().decodeAudioData(await blob.arrayBuffer());
    if (id === loadId) {
      custom = buf;
      if (armed) arm(armed.endsAt); // the sound arrived after the rest was armed: swap it in
    }
  } catch {} // undecodable or no IndexedDB: the chime plays
}

// Call inside a tap: iOS only lets audio start from one.
function unlock() {
  try {
    const a = context();
    a.resume?.();
    // A silent blip started inside the tap is what really unlocks iOS audio.
    const src = a.createBufferSource();
    src.buffer = a.createBuffer(1, 1, 22050);
    src.connect(a.destination);
    src.start(0);
    if (!custom) loadCustom();
  } catch {}
}

// iOS suspends the context when the screen locks or the app is backgrounded; any tap or the return wakes it.
function wakeAudio() {
  try {
    if (audio && audio.state !== "running") audio.resume?.();
  } catch {}
}

// Save (blob) or remove (null) the custom sound. Resolves true when it is saved and playable.
export async function setCustomSound(blob) {
  try {
    // Decode first: an unplayable file must not replace a working sound.
    const buf = blob
      ? await context().decodeAudioData(await blob.arrayBuffer())
      : null;
    if (blob) await putBlob(SOUND_KEY, blob);
    else await deleteBlob(SOUND_KEY);
    loadId++; // a load still in flight must not overwrite this
    custom = buf;
    if (armed) arm(armed.endsAt);
    return true;
  } catch {
    return false;
  }
}

// Tap on "Test": plays the current sound, like the end of a rest.
export async function testSound() {
  unlock();
  if (!custom) await loadCustom();
  play();
}

// The notes, scheduled on audio clock `a` at time `when`. Returns the nodes so they can be stopped.
export function chimeAt(a, when) {
  // Owner-tuned: a square wave was irritating, a quiet beep was lost under music.
  // A rising three-note chime of pure tones with a soft start and a fading tail.
  return [784, 988, 1175].map((hz, i) => {
    const t = when + i * 0.4;
    const o = a.createOscillator();
    const g = a.createGain();
    o.frequency.value = hz; // sine by default
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.93, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + 0.52);
    return o;
  });
}

// The user's recording at `when`, at most 6 s, with a short fade when cut.
export function customAt(a, buf, when) {
  const d = playSeconds(buf.duration);
  const src = a.createBufferSource();
  const g = a.createGain();
  src.buffer = buf;
  const vol = 1.15; // owner-tuned: recordings come out quiet
  g.gain.setValueAtTime(vol, when);
  if (buf.duration > d) {
    g.gain.setValueAtTime(vol, when + d - 0.2);
    g.gain.linearRampToValueAtTime(0, when + d);
  }
  src.connect(g).connect(a.destination);
  src.start(when);
  src.stop(when + d);
  return [src];
}

function soundAt(a, when) {
  if (custom) {
    try {
      return customAt(a, custom, when);
    } catch {} // fall through to the chime
  }
  return chimeAt(a, when);
}

function play() {
  try {
    context(); // reloaded mid-rest: there is no context yet
    if (audio) soundAt(audio, audio.currentTime);
  } catch {}
}

// Put the end-of-rest sound on the audio clock, `endsAt - now` from the audio clock's now, plus an
// inaudible loop so iOS never idles the output before it. Null when there is nothing left to wait for.
// WebKit schedules from the audio thread, so no JS timer or resume() is needed at the end.
export function scheduleChime(a, endsAt, now, buf) {
  const lead = (endsAt - now) / 1000;
  if (lead < 0.05) return null;
  const when = a.currentTime + lead;
  const b = a.createBuffer(1, a.sampleRate, a.sampleRate);
  b.getChannelData(0).fill(1e-5); // not pure zeros, so WebKit sees the page as playing
  const keep = a.createBufferSource();
  keep.buffer = b;
  keep.loop = true;
  keep.connect(a.destination);
  keep.start();
  keep.stop(when + 7);
  const nodes = buf ? customAt(a, buf, when) : chimeAt(a, when);
  return { nodes, keep, t0a: a.currentTime };
}

export function stopNodes(list) {
  for (const n of list)
    try {
      n.stop();
      n.disconnect();
    } catch {}
}

// Armed chime for the current rest: { endsAt, nodes, keep, t0a, t0w }
let armed = null;
let noArmUntil = 0; // after a frozen-clock disarm, wait a bit before trying again
// Call inside a tap (start, +-15) or while visible with a running context.
function arm(endsAt) {
  disarm();
  const a = audio;
  if (!a || a.state === "closed") return;
  try {
    const s = scheduleChime(a, endsAt, Date.now(), custom);
    if (s) armed = { endsAt, nodes: s.nodes, keep: s.keep, t0a: s.t0a, t0w: performance.now() };
  } catch {}
}
function disarm() {
  if (armed) stopNodes([...armed.nodes, armed.keep]);
  armed = null;
}
// The audio clock must run at wall speed. Frozen or lagging: the chime would play late.
const clockOff = () =>
  audio.state !== "running"
    ? performance.now() - armed.t0w > 1500
    : Math.abs(audio.currentTime - armed.t0a - (performance.now() - armed.t0w) / 1000) > 0.25;

// Once, while visible. A suspended context is resumed first (its clock is frozen, so a sound
// scheduled on it would play late); if that takes too long the end is only shown.
async function beep(endsAt) {
  try {
    navigator.vibrate?.(200);
  } catch {}
  try {
    const a = context();
    if (a.state !== "running")
      await Promise.race([a.resume(), new Promise((r) => setTimeout(r, 800))]);
  } catch {}
  if (audio?.state !== "running" || isLate(endsAt, Date.now())) return; // frozen clock: the chime would play at the next tap
  play();
}

// Drop the rest from state (the caller saves) and stop everything that runs for it.
function clear() {
  if (ctx?.state.active) delete ctx.state.active.rest;
  stop();
}
function stop() {
  clearInterval(timer);
  timer = 0;
  cancelPush();
  disarm();
  wake(false);
  paint();
}

function tick() {
  const r = rest();
  if (!r) return stop();
  if (document.hidden) return; // away: keep the rest so the return can show it
  const now = Date.now();
  if (pushed && r.endsAt - now <= PUSH_CUT_MS) cancelPush(); // page is visible: no alert
  if (now < r.endsAt) {
    if (armed && (armed.endsAt !== r.endsAt || clockOff())) {
      disarm();
      noArmUntil = performance.now() + 2000;
    }
    if (!armed && audio?.state === "running" && performance.now() >= noArmUntil) arm(r.endsAt);
  }
  if (now >= (graceFor === r.endsAt ? graceUntil : r.endsAt + OVER_MS)) {
    clear();
    return save();
  }
  if (now >= r.endsAt && beepedFor !== r.endsAt) {
    beepedFor = r.endsAt;
    // armed: the sound is already on its way. Otherwise (reload mid-rest, no tap since) beep now.
    if (armed?.endsAt !== r.endsAt && !isLate(r.endsAt, now)) beep(r.endsAt);
  }
  paint();
}

function paint() {
  if (!bar) return;
  const r = rest();
  const slot = r && SHOWN_ON.has(route) ? document.querySelector("[data-rest-slot]") : null;
  if (slot && bar.parentNode !== slot) slot.append(bar);
  const show = !!slot;
  bar.hidden = !show;
  if (!show) return;
  const now = Date.now();
  const left = remaining(r.endsAt, now);
  const over = left === 0;
  bar.classList.toggle("over", over);
  bar.querySelector(".rest-time").textContent = ltrText(fmtRest(left));
  bar.querySelector(".rest-msg").textContent = over ? t("rest.over") : "";
  bar.querySelector("i").style.transform =
    `scaleX(${Math.min(1, Math.max(0, (r.endsAt - now) / (r.total * 1000)))})`;
}

function run() {
  if (!timer) timer = setInterval(tick, 250);
  wake(true);
}

// Leaving the app: the 3 s cut-off may already have dropped the push, so send it again (the server
// clamps a past time to now). Only while the rest runs or ended less than PUSH_CUT_MS ago.
function away() {
  disarm(); // the audio clock freezes while hidden: an armed chime would play late on return
  const r = rest();
  if (!r || !notify() || pushed || Date.now() - r.endsAt > PUSH_CUT_MS) return;
  pushed = true;
  push.schedule(r.endsAt);
}

// Back in the foreground (visibilitychange, pageshow, focus): re-read the clock and repaint now.
// A rest that ended while away shows "Rest over" for OVER_MS from now, without a late beep.
function resume() {
  closeShown();
  push.retryCancel(); // a cancel the server never confirmed is sent again
  const r = rest();
  if (!r) return;
  const now = Date.now();
  wakeAudio();
  if (graceFor !== r.endsAt && now >= r.endsAt + OVER_MS) {
    graceFor = r.endsAt;
    graceUntil = overDeadline(r.endsAt, now);
  }
  clearInterval(timer); // a frozen interval may never fire again: start a fresh one
  timer = 0;
  run();
  tick();
}

// Called by the shell after every render.
export function sync(name, shellCtx) {
  ctx = shellCtx;
  route = name;
  if (!bar) {
    build();
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") resume();
      else away();
    });
    window.addEventListener("online", push.retryCancel);
    push.retryCancel(); // launched with a cancel still unconfirmed from last time
    window.addEventListener("pagehide", away);
    document.addEventListener("freeze", away);
    // iOS standalone does not always fire visibilitychange.
    window.addEventListener("pageshow", (e) => e.persisted && resume());
    window.addEventListener("focus", resume);
    // pointerdown is not a user activation on iOS touch; pointerup / touchend are.
    for (const ev of ["pointerup", "touchend"])
      document.addEventListener(ev, wakeAudio, { capture: true, passive: true });
  }
  const r = rest();
  if (pushed && (!notify() || !restLength(ctx.state.settings))) cancelPush();
  if (r && !timer) {
    pushed = notify(); // reloaded mid-rest: a push may be waiting on the server; cancel is harmless
    wakeAudio();
    run();
  }
  if (!r && timer) stop();
  tick();
}

// Call inside the set-confirm tap: iOS only lets audio start from a tap.
// warm: a warm-up set was ticked, so the rest is short (never longer than WARM_REST or the normal rest).
export function startRest(shellCtx, item, warm = false) {
  ctx = shellCtx;
  const len = warm ? Math.min(WARM_REST, restLength(ctx.state.settings, item)) : restLength(ctx.state.settings, item);
  if (!len || !ctx.state.active) return;
  unlock();
  ctx.state.active.rest = { endsAt: Date.now() + len * 1000, total: len };
  schedulePush(rest());
  arm(rest().endsAt);
  run();
  paint();
}

// Finish or Discard workout: stop everything that belongs to the rest, whatever the flags say. The local timer,
// chime and wake lock stop; a cancel goes to the server even when `pushed` is false or stale (retried until
// confirmed, see push.js); a "Rest over" banner already shown is closed. The caller saves afterwards.
export function endRest(shellCtx) {
  ctx = shellCtx;
  if (notify()) pushed = true; // force: the server may hold an alarm the flag does not know about
  clear();
  closeShown();
}

// Un-ticked a set: the caller saves.
export function cancelRest(shellCtx) {
  ctx = shellCtx;
  clear();
}
