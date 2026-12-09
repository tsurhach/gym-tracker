import {
  advice,
  exerciseHistory,
  isPersonalBest,
  stuckNote,
  parseNum,
  gymPlates,
  muscleName,
  fmtTime,
  parseTime,
  isTimed,
  plateRule,
  plateText,
  validSet,
  bwMode,
  estimateMax,
  maxInUse,
  kgHtml,
  parseMax,
  percentTable,
  MAX_KG,
} from "../logic.js";
import { fmtDate, t, exTwo, exName, ltr } from "../i18n/index.js";
import {
  confirmSheet,
  esc,
  fmtKg,
  howtoHtml,
  photoHtml,
  armPhotos,
} from "../ui.js";
import { LIMITS } from "../planfile.js";
import { deleteMedia, getMedia, saveMedia } from "../media.js";
import { itemFor, lastSets, lastText } from "./workout.js";
import { cancelRest, startRest } from "../rest.js";
import { openSwap } from "../swapsheet.js";
import { addWarmSet, afterSupersetSet, carryWeight, nextEntryId, setWarmup, supersetOf } from "../session.js";

// Pure: a set plus the two input texts gives the updated set. A confirmed set whose
// values are no longer valid becomes unconfirmed; weight may stay null while unconfirmed.
export function applyInputs(set, weightText, repsText, timed = false) {
  const reps = timed ? parseTime(repsText) : parseNum(repsText);
  const next = {
    ...set,
    weight: parseNum(weightText),
    reps: Number.isInteger(reps) ? reps : null,
  };
  if (next.done && !validSet(next.weight, next.reps)) next.done = false;
  return next;
}

// The screen currently showing; the page-hide listeners below read it.
let current = null;

// Copy every row's typed values into the sets. iOS taps do not blur the input,
// so no change event can be relied on.
function syncAll() {
  if (!current?.root.isConnected) return;
  const { root, entry } = current;
  for (const row of root.querySelectorAll(".set[data-i]")) {
    const s = entry.sets[Number(row.dataset.i)];
    if (!s) continue;
    Object.assign(
      s,
      applyInputs(
        s,
        row.querySelector('[data-f="weight"]').value,
        row.querySelector('[data-f="reps"]').value,
        current.timed,
      ),
    );
    row.classList.toggle("done", !!s.done);
    row
      .querySelector(".confirm")
      .setAttribute("aria-pressed", String(!!s.done));
  }
  const n = root.querySelector("[data-note]");
  if (n) {
    const v = n.value.trim().slice(0, 200);
    if (v) entry.note = v;
    else delete entry.note;
  }
  paintBadges();
}

// The plate line follows the first unconfirmed set (the last set when all are done).
// Only its own element changes, never the inputs.
function paintPlates() {
  const el = current?.root.querySelector("[data-plates]");
  if (!el) return;
  const rows = [...current.root.querySelectorAll(".set[data-i]")];
  const row =
    rows.find((r) => !current.entry.sets[Number(r.dataset.i)]?.done) ??
    rows.at(-1);
  const w = row ? parseNum(row.querySelector('[data-f="weight"]').value) : null;
  const text = w
    ? plateText(w, current.rule.empty, gymPlates(current.ctx.state.settings))
    : "";
  el.style.visibility = text ? "visible" : "hidden"; // keeps its height: no layout jump
  el.textContent = text;
  el.setAttribute("aria-label", text.replaceAll(" + ", ", "));
}

// "New best" badges follow the typed values. Only the badge elements change, never the inputs.
function paintBadges() {
  if (!current?.root.isConnected) return;
  paintPlates();
  const { root, entry, past } = current;
  for (const row of root.querySelectorAll(".set[data-i]")) {
    const s = entry.sets[Number(row.dataset.i)];
    if (!s) continue;
    const cur = applyInputs(
      s,
      row.querySelector('[data-f="weight"]').value,
      row.querySelector('[data-f="reps"]').value,
      current.timed,
    );
    const badge = row.nextElementSibling?.matches(".pb")
      ? row.nextElementSibling
      : null;
    const want = cur.done && !s.warm && isPersonalBest(past, cur);
    if (want && !badge) row.insertAdjacentHTML("afterend", pbHtml());
    else if (!want && badge) badge.remove();
  }
}

function flush() {
  if (!current?.root.isConnected) return;
  syncAll();
  current.ctx.save({ render: false });
}
// Registered once for the page, not per render.
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", flush);
  // Capture phase: must run before the shell's render listener on hashchange, while the old screen is still connected.
  window.addEventListener("hashchange", flush, true);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
}

// Object URL of the custom exercise's photo or video; revoked when replaced or the screen goes.
let mediaUrl = null;
const revokeMedia = () => {
  if (mediaUrl) URL.revokeObjectURL(mediaUrl);
  mediaUrl = null;
};
if (typeof window !== "undefined")
  window.addEventListener("hashchange", revokeMedia);

// The set just confirmed: a second tap within 400 ms is a double-tap, not an undo.
let justConfirmed = null;

const base = new WeakMap();

const val = (n) => (n == null ? "" : fmtKg(n));

// Hold timer for timed exercises: state.active.hold = { exerciseId, i, startedAt } (ms timestamp), so it survives
// a lock screen or reload. Elapsed time is always Date.now() - startedAt; the interval only repaints.
let holdTimer = 0;
const heldHere = () => {
  const h = current?.ctx.state.active?.hold;
  return h && h.exerciseId === current.entry.exerciseId ? h : null;
};
function paintHold() {
  if (!current?.root.isConnected) {
    clearInterval(holdTimer);
    holdTimer = 0;
    return;
  }
  const h = heldHere();
  for (const row of current.root.querySelectorAll(".set[data-i]")) {
    const btn = row.querySelector('[data-act="hold"]');
    if (!btn) continue;
    const i = Number(row.dataset.i);
    const on = !!h && h.i === i;
    btn.classList.toggle("on", on);
    btn.textContent = on ? "■" : "▶";
    btn.setAttribute("aria-label", t(on ? "exercise.holdStop" : "exercise.holdStart", { n: i + 1 }));
    const inp = row.querySelector('[data-f="reps"]');
    if (on && document.activeElement !== inp) inp.value = fmtTime(Math.max(0, Math.floor((Date.now() - h.startedAt) / 1000)));
  }
  if (!h) {
    clearInterval(holdTimer);
    holdTimer = 0;
  }
}
function runHold() {
  clearInterval(holdTimer);
  holdTimer = heldHere() ? setInterval(paintHold, 250) : 0;
  paintHold();
}
// Stop the running hold: its elapsed seconds (at least 1) become the set's time.
function stopHold(a) {
  const h = a.hold;
  delete a.hold;
  const s = current?.entry.sets[h.i];
  if (s && h.exerciseId === current.entry.exerciseId) s.reps = Math.min(LIMITS.seconds[1], Math.max(1, Math.round((Date.now() - h.startedAt) / 1000)));
}
if (typeof document !== "undefined")
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && heldHere() && runHold());

export const pbHtml = () => `<div class="pb" role="note"><span aria-hidden="true">🏆</span> ${t("exercise.newBest")}</div>`;

// n: the number shown for a working set (warm-up rows show the W mark instead and do not take a number).
function setHtml(s, i, past, next, timed, n = i + 1) {
  const w = !!s.warm;
  const lab = (key, wkey) => (w ? t(wkey) : t(key, { n }));
  return `<div class="set${s.done ? " done" : ""}${next ? " next" : ""}${timed ? " timed" : ""}${w ? " warm" : ""}" data-i="${i}">
    <span class="set-n${w ? " warm" : ""}"${w ? ` title="${t("exercise.warmSet")}"` : ""}>${w ? t("exercise.warmMark") : n}</span>
    <input data-f="weight" inputmode="decimal" enterkeyhint="next" placeholder="${t("exercise.kg")}" aria-label="${lab("exercise.setWeight", "exercise.warmWeight")}" value="${esc(val(s.weight))}" />
    ${timed
      ? `<input data-f="reps" inputmode="numeric" enterkeyhint="done" placeholder="${t("exercise.timePh")}" aria-label="${t("exercise.setTime", { n })}" value="${esc(s.reps == null ? "" : fmtTime(s.reps))}" />
    <button class="hold" data-act="hold" aria-label="${t("exercise.holdStart", { n })}">▶</button>`
      : `<input data-f="reps" inputmode="numeric" enterkeyhint="done" placeholder="${t("exercise.repsPh")}" aria-label="${lab("exercise.setReps", "exercise.warmReps")}" value="${esc(s.reps ?? "")}" />`}
    <button class="confirm" data-act="confirm" aria-pressed="${!!s.done}" aria-label="${s.done ? lab("exercise.unconfirmSet", "exercise.unconfirmWarm") : lab("exercise.confirmSet", "exercise.confirmWarm")}">✓</button>
    <button class="icon-btn" data-act="remove" aria-label="${lab("exercise.removeSet", "exercise.removeWarm")}">✕</button>
  </div>${s.done && !w && isPersonalBest(past, s) ? pbHtml() : ""}`;
}

// Only this section is redrawn when sets change, so the photo is never touched.
const setsInner = (entry, past, timed) => {
  const lastWarm = entry.sets.map((x) => !!x.warm).lastIndexOf(true);
  const firstOpen = entry.sets.findIndex((x) => !x.done);
  let n = 0;
  const rows = entry.sets
    .map((s, i) => setHtml(s, i, past, i === firstOpen, timed, s.warm ? 0 : ++n) + (i === lastWarm ? `<div class="muted small warm-note">${t("exercise.warmNote")}</div>` : ""))
    .join("");
  // Warm-up switch: today only, the plan is not touched. Not for holds (seconds).
  const warmOpt = timed ? "" : `<label class="check warm-opt"><input type="checkbox" data-act="warm-toggle"${lastWarm >= 0 ? " checked" : ""} /> ${t("exercise.warmToggle")}</label>`;
  return `${warmOpt}<div class="set set-head muted small${timed ? " timed" : ""}"><span></span><span>${t("exercise.kg")}</span><span>${t(timed ? "exercise.timeHead" : "exercise.repsHead")}</span>${timed ? "<span></span>" : ""}<span></span><span></span></div>
      ${rows}
      <button class="btn" data-act="add" style="margin:8px 0 0">${t("exercise.addSet")}</button>
      ${timed ? "" : `<button class="btn dashed" data-act="add-warm" style="margin:8px 0 0">${t("exercise.addWarm")}</button>`}`;
};

// "Your max" panel (settings.showMax, not for timed moves): the typed or estimated max, and the percent table.
// Returns the summary line and the body; only these two are redrawn, so the panel stays open.
export function maxParts(ctx, entry, rule, item) {
  const { settings, sessions } = ctx.state;
  const id = entry.exerciseId;
  const typed = settings.maxes?.[id];
  const est = estimateMax(sessions, id);
  const m = maxInUse(settings, sessions, id);
  const kgT = (n) => kgHtml(fmtKg(n));
  const opts = rule.on ? { empty: rule.empty, plates: gymPlates(settings) } : { step: item.step > 0 ? item.step : 2.5 };
  const sum = m ? `${t("exercise.max.sum")} ${kgT(m.kg)}` : t("exercise.max.sumNone");
  const lines = [
    typed ? `<div>${t("exercise.max.typed", { kg: kgT(typed.kg), date: esc(fmtDate(typed.at)) })}</div>` : "",
    est
      ? `<div class="muted small">${t("exercise.max.est", { set: ltr(`${kgT(est.weight)} × ${est.reps}`), date: esc(fmtDate(est.at)) })}</div>`
      : `<div class="muted small">${t("exercise.max.none")}</div>`,
  ].join("");
  const table = m
    ? `<table class="max-table"><thead><tr><th>${t("exercise.max.pct")}</th><th>${t("exercise.max.weight")}</th><th>${t("exercise.max.reps")}</th></tr></thead><tbody>${percentTable(m.kg, opts)
        .map((r) => `<tr><td>${ltr(`${r.pct}%`)}</td><td>${kgT(r.kg)}</td><td>${r.reps}</td></tr>`)
        .join("")}</tbody></table><p class="muted small">${t("exercise.max.note")}</p>`
    : "";
  const body = `${lines}
    <div class="row max-in">
      <input data-max-in inputmode="decimal" enterkeyhint="done" placeholder="${t("exercise.max.ph")}" aria-label="${t("exercise.max.field")}" value="${typed ? esc(fmtKg(typed.kg)) : ""}" />
      <button class="btn" data-max-save>${t("exercise.max.save")}</button>
      ${typed ? `<button class="btn" data-max-clear>${t("exercise.max.clear")}</button>` : ""}
    </div>
    <div class="muted small" data-max-bad role="alert" hidden>${t("exercise.max.bad", { max: MAX_KG })}</div>
    ${table}`;
  return { sum, body };
}

export function render(root, ctx) {
  const { state } = ctx;
  const a = state.active;
  const entry = a?.entries.find((e) => e.exerciseId === ctx.params.id);
  if (!entry) {
    location.replace(a ? "#/workout" : "#/today");
    return;
  }
  const ex = ctx.lookup(entry.exerciseId);
  const item = itemFor(state, entry.exerciseId, ex);
  const timed = isTimed(ex);
  const hasPhotos = !!ex && ex.images > 0;
  const showPhotos = hasPhotos && state.settings.showPhotos;
  const prev = lastSets(state, entry.exerciseId);
  const adv = advice(prev, item, ex, state.settings);
  const hist = exerciseHistory(state.sessions, entry.exerciseId).filter(
    (x) => x.sets.length,
  );
  const stuck = stuckNote(
    hist.map((h) => h.sets),
    adv,
    state.settings,
    isTimed(ex),
  );
  const past = hist.flatMap((h) => h.sets);
  const tags = ex
    ? [ex.primary, ...ex.secondary]
    : [entry.primary].filter(Boolean);
  const rule = plateRule(item, ex);
  const isCustom = entry.exerciseId.startsWith("custom-");
  revokeMedia();

  root.innerHTML = `<div class="row topbar">
      <a class="back" href="#/workout"><span class="flip">‹</span> ${esc(a.workoutName)}</a>
    </div>
    <h1 class="title">${exTwo(entry.exerciseId, entry.name)}</h1>
    <p class="muted" data-ss-line hidden></p>
    <div class="tags">${tags.map((m) => `<span class="tag">${esc(muscleName(m))}</span>`).join(" ")}</div>
    <div class="view-opts">
      ${hasPhotos || isCustom ? `<label class="check" data-photo-opt${hasPhotos ? "" : " hidden"}><input type="checkbox" data-act="photos"${state.settings.showPhotos ? " checked" : ""} /> ${t("exercise.showPicture")}</label>` : ""}
      ${ex?.howto ? `<label class="check"><input type="checkbox" data-act="howto"${state.settings.showHowTo === true ? " checked" : ""} /> ${t("exercise.showHowto")}</label>` : ""}
    </div>
    ${showPhotos ? photoHtml(ex) : ""}
    ${howtoHtml(ex, state.settings)}
    ${isCustom ? `<div data-media></div>` : ""}
    <section class="card">
      <h3 style="margin-top:0">${hist.length ? t("exercise.lastTimeDate", { date: esc(fmtDate(hist[hist.length - 1].startedAt)) }) : t("exercise.lastTime")}</h3>
      ${prev ? `<div class="last-sets">${esc(lastText(prev, timed))}</div>` : ""}
      ${adv.message ? `<div class="advice ${adv.kind === "heavier" ? "up" : "muted"}">${esc(adv.message)}</div>` : ""}
      ${stuck ? `<div class="muted small" role="note">${esc(stuck)}</div>` : ""}
      ${rule.on ? `<div class="muted small" role="note" data-plates style="visibility:hidden"></div>` : ""}
      <input data-note dir="auto" maxlength="200" enterkeyhint="done" placeholder="${t("exercise.notePh")}" aria-label="${t("exercise.note")}" value="${esc(entry.note ?? "")}" style="margin-top:8px" />
    </section>
    <section class="card" data-sets>${setsInner(entry, past, timed)}</section>
    <div data-rest-slot></div>
    ${state.settings.showMax === true && !timed ? `<details class="card max" data-max><summary></summary><div data-max-body></div></details>` : ""}
    <a class="btn btn-primary" href="#/workout" data-primary>${t("exercise.done")}</a>
    <button class="btn" data-act="swap" style="margin-top:var(--gap)">${t("exercise.swap")}</button>`;

  armPhotos(root);
  entry.sets.forEach((x) => base.set(x, x.weight));
  current = { root, entry, ctx, past, rule, timed };
  paintPlates();
  runHold();

  // "Next: <exercise> ›" once every set here is ticked and another exercise still has open sets.
  function paintNext() {
    const link = root.querySelector("[data-primary]");
    const work = entry.sets.filter((s) => !s.warm); // a skipped warm-up does not hold back "Next"
    const id = work.length && work.every((s) => s.done) ? nextEntryId(a, entry.exerciseId) : null;
    const nx = id && a.entries.find((e) => e.exerciseId === id);
    link.innerHTML = nx ? `${t("exercise.next", { name: esc(exName(nx.exerciseId, nx.name)) })} <span class="flip">›</span>` : t("exercise.done");
    link.setAttribute("href", nx ? `#/exercise/${encodeURIComponent(id)}` : "#/workout");
  }
  paintNext();

  // "Superset with Barbell Row · round 2 of 3"
  function paintSs() {
    const el = root.querySelector("[data-ss-line]");
    const g = supersetOf(a, entry.exerciseId);
    el.hidden = !g;
    if (!g) return;
    const others = g.ids
      .filter((id) => id !== entry.exerciseId)
      .map((id) => `<b>${esc(exName(id, a.entries.find((e) => e.exerciseId === id).name))}</b>`);
    const work = entry.sets.filter((s) => !s.warm);
    const round = Math.min(work.filter((s) => s.done).length + 1, work.length);
    el.innerHTML = t("exercise.superset", { others: others.join(" + "), round, total: work.length });
  }
  paintSs();
  // Arriving mid-workout (superset partner, "Next"): bring the next set above the rest bar.
  if (entry.sets.some((s) => s.done) || supersetOf(a, entry.exerciseId))
    requestAnimationFrame(() => root.querySelector(".set.next")?.scrollIntoView({ block: "nearest" }));

  // "Your max": save or clear the typed max for this exercise (kept in settings.maxes, so backup and sync carry it).
  const maxBox = root.querySelector("[data-max]");
  function paintMax() {
    const { sum, body } = maxParts(ctx, entry, rule, item);
    maxBox.querySelector("summary").innerHTML = `<span>${sum}</span>`; // one span: the summary is a flex row, which would drop the space
    maxBox.querySelector("[data-max-body]").innerHTML = body;
  }
  if (maxBox) {
    paintMax();
    maxBox.addEventListener("click", (e) => {
      const b = e.target.closest("[data-max-save], [data-max-clear]");
      if (!b) return;
      if (b.hasAttribute("data-max-clear")) {
        delete state.settings.maxes?.[entry.exerciseId];
        if (!Object.keys(state.settings.maxes ?? {}).length) delete state.settings.maxes;
      } else {
        const kg = parseMax(maxBox.querySelector("[data-max-in]").value);
        if (kg === null) {
          maxBox.querySelector("[data-max-bad]").hidden = false;
          return;
        }
        (state.settings.maxes ??= {})[entry.exerciseId] = { kg, at: Date.now() };
      }
      paintMax();
      ctx.save({ render: false });
    });
  }

  // Tapping a number box selects it, so typing replaces the value (the timeout beats iOS undoing it on release).
  root.addEventListener("focusin", (e) => {
    const inp = e.target;
    if (!inp.matches?.(".set input")) return;
    inp.select();
    setTimeout(() => inp.setSelectionRange(0, inp.value.length), 0);
  });

  // Only the media area is redrawn, so typed set values are never disturbed.
  const mediaBox = root.querySelector("[data-media]");
  let mediaGen = 0;
  async function drawMedia() {
    const gen = ++mediaGen;
    const m = await getMedia(entry.exerciseId);
    if (gen !== mediaGen || !root.isConnected) return;
    revokeMedia();
    if (m) mediaUrl = URL.createObjectURL(m.blob);
    const opt = root.querySelector("[data-photo-opt]");
    if (opt) opt.hidden = !m;
    const shown = m && state.settings.showPhotos;
    mediaBox.innerHTML = `${shown ? `<div class="photo">${m.kind === "video" ? `<video src="${mediaUrl}" controls playsinline muted loop preload="metadata"></video>` : `<img src="${mediaUrl}" alt="" />`}</div>` : ""}
      <div class="row media-ctl">
        <label class="btn file-btn grow">${m ? t("exercise.mediaChange") : t("exercise.mediaAdd")}<input type="file" data-media accept="image/*,video/*" /></label>
        ${m ? `<button class="btn grow" data-act="media-remove">${t("exercise.mediaRemove")}</button>` : ""}
      </div>`;
  }
  if (mediaBox) drawMedia();

  root.addEventListener("input", (e) => e.target.dataset.f && paintBadges());

  // Typing saves on change without redrawing, so a tap that blurred the field is never lost.
  root.addEventListener("change", async (e) => {
    if (e.target.dataset.media !== undefined) {
      syncAll();
      ctx.save({ render: false });
      const f = e.target.files[0];
      if (f && (await saveMedia(entry.exerciseId, f))) drawMedia();
      return;
    }
    if (!e.target.dataset.f && e.target.dataset.note === undefined) return;
    syncAll();
    ctx.save({ render: false });
  });

  root.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-act], a");
    if (!btn) return;
    let goTo = null; // superset: the member to open after this tick
    syncAll();
    const f = document.activeElement; // iOS taps don't blur: close the keyboard before the redraw
    if (f?.matches?.("input")) f.blur();
    const act = btn.dataset.act;
    if (!act) {
      ctx.save({ render: false }); // plain links navigate on their own
      return;
    }
    const row = btn.closest(".set");
    const i = row ? Number(row.dataset.i) : -1;
    const s = entry.sets[i];
    if (act === "swap") {
      ctx.save({ render: false });
      return openSwap(ctx, entry, undefined, bwMode(state.workouts.find((x) => x.id === state.active?.workoutId)));
    }
    if (act === "photos") {
      state.settings.showPhotos = !state.settings.showPhotos;
    } else if (act === "howto") {
      state.settings.showHowTo = state.settings.showHowTo !== true;
    } else if (act === "media-remove") {
      if (await confirmSheet(t("exercise.mediaRemoveAsk"), t("exercise.remove"))) {
        await deleteMedia(entry.exerciseId);
        drawMedia();
      }
      ctx.save({ render: false });
      return;
    } else if (act === "hold") {
      if (a.hold?.exerciseId === entry.exerciseId && a.hold.i === i) stopHold(a);
      else {
        a.hold = { exerciseId: entry.exerciseId, i, startedAt: Date.now() }; // starting here replaces any other running hold
        cancelRest(ctx); // owner: starting a plank shuts down the rest timer, no Skip needed
      }
    } else if (act === "warm-toggle") {
      setWarmup(entry, entry.sets.some((x) => x.warm) ? 0 : item.warm || 1, item.step);
    } else if (act === "add-warm") {
      addWarmSet(entry, item.step);
    } else if (act === "add") {
      const last = [...entry.sets].reverse().find((x) => !x.warm);
      entry.sets.push(
        last
          ? { weight: last.weight, reps: last.reps, done: false }
          : { weight: null, reps: item.repMin, done: false },
      );
    } else if (act === "remove") {
      if (
        s.done &&
        !(await confirmSheet(t("exercise.removeSetAsk", { n: i + 1 }), t("exercise.remove")))
      ) {
        ctx.save({ render: false });
        return;
      }
      if (a.hold?.exerciseId === entry.exerciseId) delete a.hold; // set numbers shift
      entry.sets.splice(i, 1);
    } else if (act === "confirm") {
      if (a.hold?.exerciseId === entry.exerciseId && a.hold.i === i) stopHold(a); // ticking a running hold ends it
      if (
        s.done &&
        justConfirmed?.s === s &&
        Date.now() - justConfirmed.at < 400
      )
        return;
      if (s.done) {
        s.done = false;
        cancelRest(ctx);
      } else if (validSet(s.weight, s.reps)) {
        s.done = true;
        // base = each set's weight before the last carry: a change event may already have copied the typed one
        const old = base.get(s);
        if (old !== s.weight) carryWeight(entry.sets, i, old);
        entry.sets.forEach((x) => base.set(x, x.weight));
        justConfirmed = { s, at: Date.now() };
        const after = afterSupersetSet(a, entry.exerciseId);
        if (after.rest) startRest(ctx, item, !!s.warm);
        if (after.goTo && after.goTo !== entry.exerciseId) goTo = after.goTo;
      } else {
        row.classList.add("bad");
        row.classList.remove("shake");
        void row.offsetWidth;
        row.classList.add("shake");
        row
          .querySelector(
            s.weight == null ? '[data-f="weight"]' : '[data-f="reps"]',
          )
          .focus();
        ctx.save({ render: false });
        return;
      }
    } else return;
    if (act === "photos" || act === "howto") {
      ctx.save(); // the picture appears or disappears: redraw the whole screen
      return;
    }
    root.querySelector("[data-sets]").innerHTML = setsInner(entry, past, timed);
    runHold();
    paintPlates();
    paintNext();
    paintSs();
    if (act === "confirm") root.querySelector(".set.next")?.scrollIntoView({ block: "nearest" });
    ctx.save({ render: false });
    if (goTo) {
      const here = location.hash; // a moment later, so the tick is seen first; skipped if the user already left
      setTimeout(() => location.hash === here && ctx.go(`#/exercise/${encodeURIComponent(goTo)}`), 350);
    }
  });
}
