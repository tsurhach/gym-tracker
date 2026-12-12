import { estimateMax, exerciseHistory, fmtTime, isPersonalBest, isStuck, kgHtml, kgText, minHtml, muscleName, validSet } from "../logic.js";
import { deleteSession, removeSet } from "../session.js";
import { confirmSheet, esc, fmtKg } from "../ui.js";
import { fmtDate, ltr, ltrText, t, exTwo, exName } from "../i18n/index.js";
import { applyInputs, pbHtml } from "./exercise.js";
import { afterOpen, anyRated, clean, recent, weakCause, weekly } from "../rating.js";
import { badgesHtml, openRating, takeRating } from "../ratesheet.js";

// Whole minutes, at least 1.
export const durationMin = (ses) =>
  Math.max(
    1,
    Math.floor(((ses.finishedAt ?? ses.startedAt) - ses.startedAt) / 60000),
  );

// Totals for the summary card, all computed from saved sets. One best per exercise: heaviest, then most reps.
// timedOf(id) -> true for a timed exercise: its sets hold seconds, so they add no lifted volume and show as times.
export function summary(ses, sessions, timedOf = () => false) {
  let sets = 0;
  let volume = 0;
  const bests = [];
  for (const en of ses.entries) {
    const work = en.sets.filter((s) => !s.warm); // warm-up sets are not counted
    sets += work.length;
    if (!timedOf(en.exerciseId)) volume += work.reduce((n, s) => n + s.weight * s.reps, 0);
    const past = earlier(sessions, ses, en.exerciseId);
    const top = work
      .filter((s) => isPersonalBest(past, s))
      .sort((a, b) => b.weight - a.weight || b.reps - a.reps)[0];
    if (top) bests.push({ name: exName(en.exerciseId, en.name), weight: top.weight, reps: timedOf(en.exerciseId) ? fmtTime(top.reps) : top.reps });
  }
  return { minutes: durationMin(ses), sets, volume, bests };
}

function summaryHtml(ses, sessions, timedOf) {
  const m = summary(ses, sessions, timedOf);
  const min = `<b>${minHtml(m.minutes)}</b>`;
  const line = m.volume > 0
    ? t("history.summaryLifted", { n: m.sets, min, kg: kgHtml(Math.round(m.volume).toLocaleString("en-US")) })
    : t("history.summary", { n: m.sets, min });
  return `<section class="card" aria-label="${t("history.summaryAria")}">
      <p class="stat" style="margin:0">${line}</p>
      ${m.bests.length ? `<p style="margin:8px 0 0">🏆 ${t("history.bests", { n: m.bests.length, list: m.bests.map((b) => `${esc(b.name)} ${ltr(`${fmtKg(b.weight)} × ${b.reps}`)}`).join(" · ") })}</p>` : ""}
    </section>`;
}

const heaviest = (sets) => Math.max(...sets.map((s) => s.weight));
const longest = (sets) => Math.max(...sets.map((s) => s.reps));
const timedOf = (ctx) => (id) => ctx.lookup(id)?.timed === true;

// One row per exercise ever logged, most recently trained first. Names come from the
// newest session's own snapshot, never from the plan or library.
export function exerciseRows(sessions, timedOf = () => false) {
  const newestFirst = [...sessions].sort((a, b) => b.startedAt - a.startedAt);
  const rows = [];
  const seen = new Set();
  for (const ses of newestFirst) {
    for (const e of ses.entries) {
      if (seen.has(e.exerciseId)) continue;
      seen.add(e.exerciseId);
      const hist = exerciseHistory(sessions, e.exerciseId).filter(
        (h) => h.sets.length,
      );
      if (!hist.length) continue;
      rows.push({
        exerciseId: e.exerciseId,
        name: e.name,
        sessions: hist.length,
        timed: timedOf(e.exerciseId),
        first: timedOf(e.exerciseId) ? longest(hist[0].sets) : heaviest(hist[0].sets),
        latest: timedOf(e.exerciseId) ? longest(hist[hist.length - 1].sets) : heaviest(hist[hist.length - 1].sets),
        stuck: isStuck(hist.map((h) => h.sets)),
      });
    }
  }
  return rows;
}

// "50 → 60 kg", "30 kg", "30 kg · stuck"
export function progressText(r) {
  if (r.timed) return r.sessions === 1 ? ltrText(fmtTime(r.latest)) : ltrText(`${fmtTime(r.first)} → ${fmtTime(r.latest)}`);
  if (r.stuck) return t("history.progStuck", { kg: kgText(fmtKg(r.latest)) });
  if (r.sessions === 1) return kgText(fmtKg(r.latest));
  return ltrText(t("history.progRange", { a: fmtKg(r.first), b: fmtKg(r.latest) }));
}

export const setsText = (sets, timed = false) =>
  ltrText(sets.map((s) => `${fmtKg(s.weight)} × ${timed ? fmtTime(s.reps) : s.reps}`).join(", "));

const CW = 320;
const CH = 120;
const CPAD = 28;

// Pure: values (oldest first) to chart coordinates. Sessions are spaced evenly, not by date.
// One point sits in the middle; equal values give a flat line in the middle.
export function chartPoints(values, w = CW, h = CH, pad = CPAD) {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  return values.map((v, i) => ({
    x: values.length === 1 ? w / 2 : pad + (i * (w - 2 * pad)) / (values.length - 1),
    y: hi === lo ? h / 2 : pad + ((hi - v) / (hi - lo)) * (h - 2 * pad),
  }));
}

// Inline SVG of the heaviest weight per session, for looking back only.
export function chartHtml(values, timed = false) {
  const pts = chartPoints(values);
  const n = values.length;
  const first = pts[0];
  const last = pts[n - 1];
  // Label sits on the side away from the line, so it never covers it.
  const label = (p, v, anchor, other) =>
    `<text x="${p.x}" y="${other && other.y < p.y ? p.y + 18 : p.y - 9}" text-anchor="${anchor}" fill="var(--muted)" font-size="12">${timed ? esc(fmtTime(v)) : t("logic.kg", { n: esc(fmtKg(v)) })}</text>`;
  const desc = timed
    ? n === 1
      ? t("history.chartTimeOne", { t: fmtTime(values[0]) })
      : t("history.chartTimeMany", { first: fmtTime(values[0]), last: fmtTime(values[n - 1]), n })
    : n === 1
      ? t("history.chartOne", { kg: kgText(fmtKg(values[0])) })
      : t("history.chartMany", { first: kgText(fmtKg(values[0])), last: kgText(fmtKg(values[n - 1])), n });
  return `<svg viewBox="0 0 ${CW} ${CH}" class="chart" role="img" aria-label="${esc(desc)}">
    ${n > 1 ? `<polyline points="${pts.map((p) => `${p.x},${p.y}`).join(" ")}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />` : ""}
    ${n <= 30 ? pts.map((p) => `<circle cx="${p.x}" cy="${p.y}" r="3.5" fill="var(--accent)" />`).join("") : ""}
    ${label(first, values[0], n === 1 ? "middle" : "start", pts[1])}${n > 1 ? label(last, values[n - 1], "end", pts[n - 2]) : ""}
  </svg>${n === 1 ? `<p class="muted small">${t("history.needTwo")}</p>` : ""}`;
}

// Badges and the note under a workout in the list; "" when not rated.
const rateLine = (r) => {
  const b = badgesHtml(r);
  return b ? `<div class="rate-line">${b}</div>${clean(r)?.note ? `<div class="muted small rate-note" dir="auto">${esc(clean(r).note)}</div>` : ""}` : "";
};

const avgText = (n) => ltrText(n.toFixed(1));
// "How workouts felt": weekly bars for effort and lifts felt, last 7 days against the 28-day average, the most common cause of weak days.
export function trendHtml(sessions, now = Date.now()) {
  if (!anyRated(sessions)) return "";
  const row = (field, name) => {
    const w = weekly(sessions, field, now);
    const desc = t("rate.trend.aria", { name, list: w.map((v) => (v === null ? "-" : v.toFixed(1))).join(", ") });
    return `<div class="trend-row"><span class="small">${esc(name)}</span><span class="bars" dir="ltr" role="img" aria-label="${esc(desc)}">${w
      .map((v) => (v === null ? '<i class="none"></i>' : `<i style="height:${Math.round((v / 5) * 100)}%"></i>`))
      .join("")}</span></div>`;
  };
  const names = { effort: t("rate.trend.effort"), lifts: t("rate.trend.lifts") };
  const parts = ["effort", "lifts"]
    .map((f) => [f, recent(sessions, f, now)])
    .filter(([, r]) => r)
    .map(([f, r]) => t("rate.trend.part", { name: names[f], a: avgText(r.last), b: avgText(r.avg28) }));
  const cause = weakCause(sessions, now);
  return `<section class="card" aria-label="${t("rate.trend.title")}">
    <b>${t("rate.trend.title")}</b>
    ${row("effort", names.effort)}${row("lifts", names.lifts)}
    <p class="muted small" style="margin:8px 0 0">${t("rate.trend.note")}</p>
    ${parts.length ? `<p style="margin:8px 0 0">${t("rate.trend.vs", { parts: parts.join(" · ") })}</p>` : ""}
    ${cause ? `<p style="margin:8px 0 0">${t("rate.trend.cause", { reason: t(`rate.why.${cause.reason}`), n: cause.n, total: cause.total })}</p>` : ""}
  </section>`;
}

function listHtml(state, ctx) {
  const sessions = [...state.sessions].sort(
    (a, b) => b.startedAt - a.startedAt,
  );
  if (!sessions.length) {
    return `<section class="card"><p><b>${t("history.none")}</b></p><p class="muted">${t("history.noneHint")}</p></section>`;
  }
  const rows = exerciseRows(state.sessions, timedOf(ctx));
  return `${trendHtml(state.sessions)}${sessions
    .map((s) => {
      const sets = s.entries.reduce((n, e) => n + e.sets.filter((x) => !x.warm).length, 0);
      return `<a class="card block" href="#/history/${encodeURIComponent(s.id)}">
        <div class="row"><b class="grow ex-name">${esc(s.workoutName)}</b><span class="muted nowrap">${esc(fmtDate(s.startedAt))}</span></div>
        <div class="muted small">${t("history.rowLine", { ex: t("history.exercises", { n: s.entries.length }), sets: t("history.sets", { n: sets }), min: minHtml(durationMin(s)) })}</div>${rateLine(s.rating)}
      </a>`;
    })
    .join("")}
    <h3>${t("history.tapExercise")}</h3>
    <section class="card list">${rows
      .map(
        (
          r,
        ) => `<a class="li" href="#/progress/${encodeURIComponent(r.exerciseId)}">
        <span class="grow ex-name">${exTwo(r.exerciseId, r.name)}</span>
        <span class="${r.stuck ? "stuck" : "up"}">${esc(progressText(r))}</span>
      </a>`,
      )
      .join("")}</section>`;
}

// The session screen showing now; the page-hide listeners below read it.
let current = null;

const badMsg = () => t("history.badSet");

// Rows showing a rejected edit when a set is deleted, so the redraw can put their
// typed text and error state back at their new positions.
let restore = null;

const findSession = (c) => c.ctx.state.sessions.find((s) => s.id === c.id);

// Copy every row's typed values into its set. A row that is not a valid set is not
// saved: it keeps its stored values and shows the error state. Returns false when
// no session screen is showing. iOS taps do not blur the input, so no change event
// can be relied on.
function syncAll() {
  if (!current?.root.isConnected) return false;
  const ses = findSession(current);
  if (!ses) return false;
  let bad = false;
  for (const row of current.root.querySelectorAll(".set[data-e]")) {
    const s = ses.entries[Number(row.dataset.e)]?.sets[Number(row.dataset.i)];
    if (!s) continue;
    const next = applyInputs(
      s,
      row.querySelector('[data-f="weight"]').value,
      row.querySelector('[data-f="reps"]').value,
      row.dataset.timed === "1",
    );
    const ok = validSet(next.weight, next.reps);
    if (ok) Object.assign(s, next);
    row.classList.toggle("bad", !ok);
    bad ||= !ok;
  }
  current.root.querySelector("[data-err]").textContent = bad
    ? badMsg()
    : "";
  paintBadges(ses);
  return true;
}

// Edits can add or remove "New best" on any set. Only the badge elements change, never the inputs.
function paintBadges(ses) {
  for (const row of current.root.querySelectorAll(".set[data-e]")) {
    const en = ses.entries[Number(row.dataset.e)];
    const s = en?.sets[Number(row.dataset.i)];
    if (!s) continue;
    const badge = row.nextElementSibling?.classList.contains("pb")
      ? row.nextElementSibling
      : null;
    const want = isPersonalBest(earlier(current.ctx.state.sessions, ses, en.exerciseId), s);
    if (want && !badge) row.insertAdjacentHTML("afterend", pbHtml());
    else if (!want && badge) badge.remove();
  }
}

function flush() {
  if (syncAll()) current.ctx.save({ render: false });
}
// Registered once for the page, not per render.
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", flush);
  // Capture phase: must run before the shell's render listener, while the old screen is still connected.
  window.addEventListener("hashchange", flush, true);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
}

function setRow(s, e, i, past, timed, n = i + 1) {
  return `<div class="set hist done" data-e="${e}" data-i="${i}"${timed ? ' data-timed="1"' : ""}>
    <span class="set-n${s.warm ? " warm" : ""}">${s.warm ? t("exercise.warmMark") : n}</span>
    <input data-f="weight" inputmode="decimal" enterkeyhint="next" placeholder="${t("exercise.kg")}" aria-label="${t("exercise.setWeight", { n: i + 1 })}" value="${esc(fmtKg(s.weight))}" />
    <input data-f="reps" inputmode="numeric" enterkeyhint="done" placeholder="${t(timed ? "exercise.timePh" : "exercise.repsPh")}" aria-label="${t(timed ? "exercise.setTime" : "exercise.setReps", { n: i + 1 })}" value="${esc(timed ? fmtTime(s.reps) : s.reps)}" />
    <button class="icon-btn" data-act="del-set" aria-label="${t("history.deleteSet", { n: i + 1 })}">✕</button>
  </div>${!s.warm && isPersonalBest(past, s) ? pbHtml() : ""}`;
}

// Every set of this exercise logged in workouts before ses.
const earlier = (sessions, ses, id) =>
  exerciseHistory(sessions.filter((x) => x.startedAt < ses.startedAt), id).flatMap((h) => h.sets);

// Opens the rating sheet: a button when not rated, the badges (tap to change) when rated.
function rateCard(ses) {
  const b = badgesHtml(ses.rating);
  if (!b) return `<button class="btn" data-act="rate">${t("rate.add")}</button>`;
  const hint = !ses.rating.after && afterOpen(ses, Date.now()) ? t("rate.addAfter") : t("rate.edit");
  return `<button class="card block rate-card" data-act="rate">
      <div class="rate-line">${b}</div>${clean(ses.rating)?.note ? `<p class="rate-note-full" dir="auto">${esc(clean(ses.rating).note)}</p>` : ""}
      <div class="muted small">${hint}</div>
    </button>`;
}

function sessionScreen(root, ctx) {
  const id = ctx.params.id;
  const ses = ctx.state.sessions.find((s) => s.id === id);
  if (!ses) {
    location.replace("#/history");
    return;
  }
  root.innerHTML = `<div class="row topbar"><a class="back" href="#/history"><span class="flip">‹</span> ${t("history.back")}</a></div>
    <h1 class="title">${esc(ses.workoutName)}</h1>
    <p class="subtitle">${esc(fmtDate(ses.startedAt))}</p>
    ${summaryHtml(ses, ctx.state.sessions, timedOf(ctx))}
    ${rateCard(ses)}
    ${ses.entries
      .map(
        (en, e) => `<section class="card">
      <div class="row"><a class="grow ex-name block ex-link" href="#/progress/${encodeURIComponent(en.exerciseId)}">${exTwo(en.exerciseId, en.name)}</a>${en.primary ? `<span class="tag">${esc(muscleName(en.primary))}</span>` : ""}</div>
      ${en.note ? `<p class="muted small">${esc(en.note)}</p>` : ""}
      <div class="set hist set-head muted small"><span></span><span>${t("exercise.kg")}</span><span>${t(timedOf(ctx)(en.exerciseId) ? "exercise.timeHead" : "exercise.repsHead")}</span><span></span></div>
      ${en.sets.map((s, i) => setRow(s, e, i, earlier(ctx.state.sessions, ses, en.exerciseId), timedOf(ctx)(en.exerciseId), en.sets.slice(0, i + 1).filter((x) => !x.warm).length)).join("")}
    </section>`,
      )
      .join("")}
    <p class="err" role="alert" data-err></p>
    <button class="btn btn-warn" data-act="del-ses">${t("history.deleteWorkout")}</button>`;

  current = { root, id, ctx };
  if (takeRating(id)) openRating(ctx, ses);

  if (restore) {
    for (const r of restore) {
      const row = root.querySelector(`.set[data-e="${r.e}"][data-i="${r.i}"]`);
      if (!row) continue;
      row.querySelector('[data-f="weight"]').value = r.w;
      row.querySelector('[data-f="reps"]').value = r.r;
      row.classList.add("bad");
    }
    if (restore.length)
      root.querySelector("[data-err]").textContent = badMsg();
    restore = null;
  }

  // Typing saves on change without redrawing, so a tap that blurred the field is never lost.
  root.addEventListener("change", (ev) => {
    if (!ev.target.dataset.f) return;
    if (syncAll()) ctx.save({ render: false });
  });

  root.addEventListener("click", async (ev) => {
    const btn = ev.target.closest("[data-act], a");
    if (!btn) return;
    syncAll();
    const act = btn.dataset.act;
    if (!act) {
      ctx.save({ render: false }); // plain links navigate on their own
      return;
    }
    if (act === "del-set") {
      const row = btn.closest(".set");
      const e = Number(row.dataset.e);
      const i = Number(row.dataset.i);
      const en = findSession(current)?.entries[e];
      const name = en ? exName(en.exerciseId, en.name) : t("history.thisExercise");
      if (!(await confirmSheet(t("history.deleteSetAsk", { n: i + 1, name }), t("history.delete")))) {
        ctx.save({ render: false });
        return;
      }
      const entryGone = findSession(current)?.entries[e]?.sets.length === 1;
      restore = [...current.root.querySelectorAll(".set.bad[data-e]")]
        .map((r) => ({
          e: Number(r.dataset.e),
          i: Number(r.dataset.i),
          w: r.querySelector('[data-f="weight"]').value,
          r: r.querySelector('[data-f="reps"]').value,
        }))
        .filter((r) => !(r.e === e && r.i === i))
        .map((r) => ({
          ...r,
          i: r.e === e && r.i > i ? r.i - 1 : r.i,
          e: entryGone && r.e > e ? r.e - 1 : r.e,
        }));
      removeSet(ctx.state, id, e, i);
      // a session left empty is gone; the redraw sends us back to History
      await ctx.save();
      restore = null;
    } else if (act === "rate") {
      const s = findSession(current);
      if (s) openRating(ctx, s);
    } else if (act === "del-ses") {
      if (
        !(await confirmSheet(
          t("history.deleteWorkoutAsk"),
          t("history.deleteWorkout"),
        ))
      ) {
        ctx.save({ render: false });
        return;
      }
      deleteSession(ctx.state, id);
      await ctx.save({ render: false });
      ctx.go("#/history");
    }
  });
}

export function renderProgress(root, ctx) {
  const id = ctx.params.id;
  const hist = exerciseHistory(ctx.state.sessions, id).filter(
    (h) => h.sets.length,
  );
  if (!hist.length) {
    location.replace("#/history");
    return;
  }
  const isT = timedOf(ctx)(id);
  const rows = exerciseRows(ctx.state.sessions, timedOf(ctx));
  const name = exName(id, rows.find((r) => r.exerciseId === id).name);
  const stuck = isStuck(hist.map((h) => h.sets));
  const byStart = new Map(ctx.state.sessions.map((s) => [s.startedAt, s.id]));
  const note = stuck
    ? t("history.noteStuck")
    : hist.length < 3
      ? t("history.noteFew")
      : t("history.noteOk");
  const est = ctx.state.settings.showMax === true && !isT ? estimateMax(ctx.state.sessions, id) : null;
  const maxLine = est
    ? `<p class="muted small">${t("history.max", { kg: kgHtml(fmtKg(est.kg)), set: ltr(kgHtml(fmtKg(est.weight)) + " × " + est.reps), date: esc(fmtDate(est.at)) })}</p>`
    : "";
  root.innerHTML = `<div class="row topbar"><a class="back" href="#/history"><span class="flip">‹</span> ${t("history.back")}</a></div>
    <h1 class="title">${esc(name)}</h1>
    <p class="${stuck ? "stuck" : "muted"}" style="margin-bottom:var(--gap)">${esc(note)}</p>
    <section class="card">${chartHtml(hist.map((h) => (isT ? longest(h.sets) : heaviest(h.sets))), isT)}</section>
    ${maxLine}
    ${[...hist]
      .reverse()
      .map((h) => {
        const sid = byStart.get(h.startedAt);
        return `<a class="card block" href="#/history/${encodeURIComponent(sid)}">
        <div class="muted small">${esc(fmtDate(h.startedAt))}</div>
        <div class="last-sets">${esc(setsText(h.sets, isT))}</div>
      </a>`;
      })
      .join("")}`;
}

// Progress tab: the title and the Workouts | Muscles switch (history and muscles are one tab). cur = "history" | "muscles".
export const progressHead = (cur) => `<h1 class="title">${t("history.title")}</h1>
    <div class="seg" role="group" aria-label="${t("history.switchAria")}">${[["history", "history.tabWorkouts"], ["muscles", "history.tabMuscles"]]
      .map(([k, s]) => `<a class="chip" href="#/${k}"${k === cur ? ' aria-current="page"' : ""}>${t(s)}</a>`)
      .join("")}</div>`;

export function render(root, ctx) {
  if (ctx.params.id) return sessionScreen(root, ctx);
  root.innerHTML = `${progressHead("history")}
    <p class="subtitle">${t("history.subtitle")}</p>${listHtml(ctx.state, ctx)}`;
}
