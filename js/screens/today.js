import { kgHtml, minHtml, muscleName, upNext, firstDayOf, goalAt, weekChip, weekStrip, weeklyGoal } from "../logic.js";
import { t, weekday } from "../i18n/index.js";
import { discardSession, startSession } from "../session.js";
import { confirmSheet, esc, fmtKg, preloadPictures } from "../ui.js";
import { dayNum, localDate } from "../weight.js";
import { isInstalled, markSeen, seen } from "./help.js";
import { endRest } from "../rest.js";

const DAY_MS = 24 * 60 * 60 * 1000;

const dayLetter = (d) => {
  const s = weekday(d, "narrow");
  return /^[A-Za-z]+$/.test(s) ? s[0] : s;
};

// Accent card: streak chip, the day's workout, this calendar week, and the start button inside it.
function hero(state, now, head, name, meta, action) {
  const chip = weekChip(state.sessions, now, goalAt(state, firstDayOf(state.settings)), firstDayOf(state.settings));
  const n = chip.n;
  const strip = weekStrip(state.sessions, now, firstDayOf(state.settings))
    .map(
      (d) =>
        `<span class="day${d.done ? " done" : ""}${d.today ? " today" : ""}${d.future ? " future" : ""}"><i role="img" aria-label="${t(d.done ? "today.dayDone" : d.future ? "today.dayLater" : "today.dayNone")}"></i>${dayLetter(d.dow)}</span>`,
    )
    .join("");
  return `<section class="hero">
      <div class="hero-top">${n ? `<span class="streak">${t(chip.kind === "days" ? "today.days" : "today.streak", { n })}</span>` : ""}<span class="hero-head">${head}</span></div>
      ${name}
      ${meta}
      <div class="strip" role="group" aria-label="${t("today.stripAria")}">${strip}</div>
      ${action}
    </section>`;
}

// "Friday · Workout 3 of 3 this week · Pull next": the number is this one (trained days + 1, or the count if today is done).
// Past the goal: "Workout 4 this week". One workout in the plan: no "next".
export function summaryLine(state, now = Date.now()) {
  const { next } = upNext(state);
  const days = weekStrip(state.sessions, now, firstDayOf(state.settings));
  const n = days.filter((d) => d.done).length + (days.some((d) => d.today && d.done) ? 0 : 1);
  const goal = weeklyGoal(state);
  const ws = state.workouts;
  const after = ws.length > 1 && next ? ws[(ws.indexOf(next) + 1) % ws.length] : null;
  return [
    weekday(new Date(now).getDay(), "long"),
    n > goal ? t("today.lineOver", { n }) : t("today.lineCount", { n, goal }),
    after && t("today.lineNext", { name: after.name }),
  ]
    .filter(Boolean)
    .join(" · ");
}

function startBtn(w, primary) {
  return `<button class="btn${primary ? " btn-primary start" : " outline"}" data-act="start" data-w="${esc(w.id)}">${t("today.start", { name: esc(w.name) })}</button>`;
}

const tags = (w) =>
  w.muscles.map((m) => `<span class="tag">${esc(muscleName(m))}</span>`).join(" ");

// "82.4 kg · 3 days ago", "Not logged yet"
function weightText(list) {
  const e = list?.at(-1);
  if (!e) return t("today.notLogged");
  const d = dayNum(localDate()) - dayNum(e.date);
  const ago = d <= 0 ? t("today.agoToday") : d === 1 ? t("today.agoYesterday") : t("today.agoDays", { n: d });
  return t("today.weightLine", { kg: kgHtml(fmtKg(e.kg)), ago });
}

export function render(root, ctx) {
  const { state } = ctx;
  const now = Date.now();
  const a = state.active;
  let main;

  if (a) {
    const all = a.entries.flatMap((e) => e.sets.filter((s) => !s.warm));
    const done = all.filter((s) => s.done).length;
    const mins = Math.max(0, Math.floor((now - a.startedAt) / 60000));
    main = `${hero(
        state,
        now,
        t("today.inProgress"),
        `<h2 class="hero-name">${esc(a.workoutName)}</h2>`,
        `<p class="hero-meta">${t("today.progressLine", { n: done, mins: minHtml(mins) })}</p>`,
        `<a class="btn btn-primary start" href="#/workout">${t("today.resume")}</a>`,
      )}
      <button class="btn btn-warn" data-act="discard">${t("today.discardBtn")}</button>`;
  } else {
    const { sch, next } = upNext(state);
    const others = state.workouts.filter((w) => w !== next);
    const heading = { none: t("today.upNext"), train: sch.done ? t("today.doneToday") : t("today.today"), rest: t("today.restDay") }[sch.kind];
    const count = t("today.exercises", { n: next.items.length });
    const action =
      sch.kind === "train" && sch.done
        ? ""
        : sch.kind === "rest"
          ? `<button class="btn" data-act="start" data-w="${esc(next.id)}">${t("today.trainAnyway", { name: esc(next.name) })}</button>`
          : startBtn(next, true);
    main = `${hero(
      state,
      now,
      heading,
      sch.kind === "rest"
        ? `<h2 class="hero-name">${t("today.nextOn", { name: esc(next.name), day: weekday(sch.next.weekday) })}</h2>`
        : `<h2 class="hero-name${sch.done ? " muted" : ""}">${esc(next.name)}</h2>`,
      sch.kind === "rest" ? "" : `<p class="hero-meta">${count} · ${next.muscles.map((m) => esc(muscleName(m))).join(", ")}</p>`,
      action,
    )}
      ${
        others.length
          ? `<h3>${t("today.another")}</h3>${others
              .map(
                (w) => `<div class="card row">
          <div class="grow"><div class="ex-name">${esc(w.name)}</div><div class="muted small">${t("today.exercises", { n: w.items.length })}</div></div>
          <button class="btn outline" data-act="start" data-w="${esc(w.id)}">${t("today.startShort")}</button>
        </div>`,
              )
              .join("")}`
          : ""
      }`;
  }

  const remind =
    (state.settings.backupNudgeDismissedAt == null ||
      now - state.settings.backupNudgeDismissedAt > 7 * DAY_MS) &&
    state.sessions.length > 0 &&
    !ctx.sync?.active() &&
    (state.settings.lastExportAt == null ||
      now - state.settings.lastExportAt > 30 * DAY_MS);

  const newHere = !state.sessions.length && !a && !seen("newCard");
  const addApp = !isInstalled() && !seen("installBanner");
  // The workout first; tips, reminders, body weight and the guide link below it.
  root.innerHTML = `<h1 class="title">${t("today.title")}</h1>
    ${a ? "" : `<p class="lead">${esc(summaryLine(state, now))}</p>`}
    ${main}
    <div class="below">
    ${
      addApp
        ? `<div class="card row remind"><a class="grow" href="#/help/install">${t("today.addApp")}</a>
          <button class="icon-btn" data-act="hide" data-k="installBanner" aria-label="${t("today.dismissTip")}">✕</button></div>`
        : ""
    }
    ${
      newHere
        ? `<div class="card row remind"><a class="grow" href="#/help"><b>${t("today.newHere")}</b><br><span class="muted small">${t("today.shortGuide")}</span></a>
          <button class="icon-btn" data-act="hide" data-k="newCard" aria-label="${t("today.dismissNew")}">✕</button></div>`
        : ""
    }
    ${
      remind
        ? `<div class="card row remind"><a class="grow" href="${ctx.sync ? "#/sync" : "#/settings"}">${ctx.sync ? t("today.remindSync") : t("today.remindBackup")}</a>
          <button class="icon-btn" data-act="dismiss" aria-label="${t("today.dismissReminder")}">✕</button></div>`
        : ""
    }
    <a class="card weight-card" href="#/weight"><span class="muted small">${t("today.bodyWeight")}</span> <span>${weightText(state.bodyWeights)}</span></a>
    <p class="small" style="text-align:center"><a href="#/help" class="muted" style="display:inline-block;padding:14px 12px">${t("today.howTo")}</a></p>
    </div>`;

  root.addEventListener("click", async (e) => {
    const el = e.target.closest("[data-act]");
    if (!el) return;
    if (el.dataset.act === "start") {
      startSession(state, el.dataset.w, ctx.lookup, Date.now());
      if (state.settings.showPhotos !== false) preloadPictures(state.active?.entries.map((x) => x.exerciseId) ?? [], ctx.lookup);
      ctx.go("#/workout");
      ctx.save();
    } else if (el.dataset.act === "discard") {
      if (
        !(await confirmSheet(
          t("today.discardAsk"),
          t("today.discard"),
        ))
      )
        return;
      endRest(ctx);
      discardSession(state);
      ctx.save();
    } else if (el.dataset.act === "hide") {
      markSeen(el.dataset.k);
      el.closest(".card").remove(); // no redraw
    } else if (el.dataset.act === "dismiss") {
      state.settings.backupNudgeDismissedAt = Date.now();
      ctx.save();
    }
  });
}
