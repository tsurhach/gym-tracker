import { GOALS, MUSCLES } from "../constants.js";
import { PLATE_SIZES, gymPlates, parseNum, plateRule } from "../logic.js";
import { blankWorkouts } from "../proposal.js";
import { applyGoal, deleteCustomExercise, setCustomTimed } from "../session.js";
import { exportCsv, exportJson } from "../store.js";
import { addBackup } from "../sync.js";
import { buildFullBackup, fmtSize, readBackup } from "../backup.js";
import { openPicker } from "../picker.js";
import { openSwap } from "../swapsheet.js";
import {
  addMany,
  duplicateWorkout,
  moveItem,
  orderItems,
  renameInSupersets,
  summaryText,
  supersetsOf,
} from "../planbuild.js";
import { openSuperset, ssLetter } from "../supersheet.js";
import { calHtml, bindCal } from "./calui.js";
import { appearanceHtml, bindAppearance } from "./appearance.js";
import {
  allMediaKeys,
  checkSound,
  deleteMedia,
  getBlob,
  readMedia,
  restoreMedia,
  SOUND_KEY,
} from "../media.js";
import {
  loadCustom,
  MAX_SOUND_SECONDS,
  parseRest,
  restLength,
  setCustomSound,
  testSound,
} from "../rest.js";
import * as push from "../push.js";
import { allPictureUrls, confirmSheet, esc, fmtKg, showBanner } from "../ui.js";
import {
  applyLang,
  heEnabled,
  lang,
  ltr,
  ltrText,
  t as tr,
  tk,
  weekday,
  exTwo,
} from "../i18n/index.js";
import { downloadPictures, runningVersion, savedPictureCount } from "../update.js";

const isoDay = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function download(filename, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a); // iOS Safari needs the link in the document
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// The one exercise line that is expanded (`dayId|exerciseId`). In memory only; opening one closes the other.
let openX = null;

function itemHtml(it, ctx, i, n, wid) {
  const ex = ctx.lookup(it.exerciseId);
  const name = ex ? ex.name : tr("plan.unknown");
  const open = openX === `${wid}|${it.exerciseId}`;
  const rule = plateRule(it, ex);
  const w = ctx.state.workouts.find((x) => x.id === wid);
  const L = w ? ssLetter(w, it.exerciseId) : "";
  return `<li class="item${L ? " ss" : ""}" data-x="${esc(it.exerciseId)}">
    <div class="xline">
      <button class="handle" data-handle aria-label="${tr("plan.handle.aria", { name: esc(name) })}">≡</button>
      <button class="xmain" data-act="x-toggle" aria-expanded="${open}">
        <span class="ex-name" dir="auto">${ex ? exTwo(it.exerciseId, name) : esc(name)}</span>
        <span class="xsum muted">${ltr(esc(summaryText(it, ex)))}</span><span class="xchev" aria-hidden="true">›</span>
      </button>
      ${L ? `<button class="tag ss-tag" data-act="ss-edit" aria-label="${tr("plan.ss.edit.aria", { letter: L })}">${L}</button>` : ""}
    </div>
    ${
      open
        ? `<div class="xbody">
    <div class="xbtns">
      <button class="icon-btn" data-act="x-up" aria-label="${tr("plan.x.up.aria")}"${i === 0 ? " disabled" : ""}>↑</button>
      <button class="icon-btn" data-act="x-down" aria-label="${tr("plan.x.down.aria")}"${i === n - 1 ? " disabled" : ""}>↓</button>
      <button class="btn" data-act="x-swap">${tr("plan.x.swap")}</button>
      <button class="icon-btn warn" data-act="x-del" aria-label="${tr("plan.x.del.aria")}">✕</button>
    </div>
    <div class="fields">
      <label>${tr("plan.f.sets")}<input data-field="sets" inputmode="numeric" value="${esc(it.sets)}" /></label>
      <label>${tr(ex?.timed === true ? "plan.f.secmin" : "plan.f.repmin")}<input data-field="repMin" inputmode="numeric" value="${esc(it.repMin)}" /></label>
      <label>${tr(ex?.timed === true ? "plan.f.secmax" : "plan.f.repmax")}<input data-field="repMax" inputmode="numeric" value="${esc(it.repMax)}" /></label>
      <label>${tr("plan.f.step")}<input data-field="step" inputmode="decimal" value="${esc(fmtKg(it.step))}" /></label>
    </div>
    <div class="setting">${tr("plan.x.rest")}
      <span class="rest-in">
        <input data-field="xRestMin" inputmode="numeric" aria-label="${tr("plan.x.restmin.aria")}" value="${it.restSec == null ? "" : Math.floor(it.restSec / 60)}" /> ${tr("plan.unit.min")}
        <input data-field="xRestSec" inputmode="numeric" aria-label="${tr("plan.x.restsec.aria")}" value="${it.restSec == null ? "" : it.restSec % 60}" /> ${tr("plan.unit.sec")}
      </span>
    </div>
    <label class="setting">${tr("plan.x.plates")}
      <input type="checkbox" data-field="uses"${rule.on ? " checked" : ""} />
    </label>
    ${
      rule.on
        ? `<div class="setting">${tr("plan.x.empty")}
      <span class="rest-in"><input data-field="emptyKg" inputmode="decimal" aria-label="${tr("plan.x.empty.aria")}" value="${esc(fmtKg(rule.empty))}" /> kg</span>
    </div>`
        : ""
    }
  </div>`
        : ""
    }
  </li>`;
}

const itemsHtml = (w, ctx) =>
  w.items.map((it, j) => itemHtml(it, ctx, j, w.items.length, w.id)).join("") ||
  `<li class="empty muted">${tr("plan.noex")}</li>`;

const countText = (k) =>
  `· ${k ? tr("plan.count", { n: k, num: ltrText(k) }) : tr("plan.count.none")}`;
const musclesText = (w) =>
  tr("plan.muscles", {
    list:
      w.muscles.map((m) => tk("muscle", m)).join(", ") ||
      tr("plan.muscles.any"),
  });
const dayEl = (root, wid) =>
  root.querySelector(`[data-w="${CSS.escape(wid)}"]`);
const itemEl = (day, id) => day?.querySelector(`[data-x="${CSS.escape(id)}"]`);

// Redraw one day's list and count in place (no full redraw, so nothing else loses focus or scroll).
function paintDay(root, ctx, w) {
  const d = dayEl(root, w.id);
  if (!d) return;
  d.querySelector(".xlist").innerHTML = itemsHtml(w, ctx);
  d.querySelector(".sec-count").textContent = countText(w.items.length);
}

// Redraw one exercise line in place (open or close it).
function paintItem(root, ctx, w, id) {
  const li = itemEl(dayEl(root, w.id), id);
  const i = w.items.findIndex((x) => x.exerciseId === id);
  if (li && i >= 0)
    li.outerHTML = itemHtml(w.items[i], ctx, i, w.items.length, w.id);
}

// Drag a line by its handle (Pointer Events: touch, pen and mouse). The line follows the finger and the
// others make room live; the new order is saved on release. Only the handle has touch-action:none, so the page still scrolls.
function startDrag(e, root, ctx) {
  const h = e.target.closest?.("[data-handle]");
  if (!h || (e.pointerType === "mouse" && e.button !== 0)) return;
  const li = h.closest(".item");
  const ul = li.parentElement;
  const { w } = findIn(ctx.state, li);
  if (!w || !ul) return;
  e.preventDefault();
  try {
    h.setPointerCapture(e.pointerId);
  } catch {} // no active pointer (never on a real touch or mouse)
  const grab = e.clientY - li.getBoundingClientRect().top;
  let y = e.clientY;
  let raf = 0;
  let done = false;
  li.classList.add("dragging");
  const mid = (el) => {
    const r = el.getBoundingClientRect();
    return r.top + r.height / 2;
  };
  const place = () => {
    li.style.transform = "";
    const top = y - grab;
    const center = top + li.getBoundingClientRect().height / 2;
    for (;;) {
      const p = li.previousElementSibling;
      const n = li.nextElementSibling;
      // Move the neighbour, never the dragged line, so it keeps its pointer capture.
      if (p && center < mid(p)) ul.insertBefore(p, li.nextSibling);
      else if (n && center > mid(n)) ul.insertBefore(n, li);
      else break;
    }
    li.style.transform = `translateY(${top - li.getBoundingClientRect().top}px)`;
  };
  const loop = () => {
    const edge = 90;
    const low = innerHeight - 150; // above the tab bar
    const dy =
      y < edge
        ? -Math.ceil((edge - y) / 6)
        : y > low
          ? Math.ceil((y - low) / 6)
          : 0;
    if (dy) {
      scrollBy(0, dy);
      place();
    }
    raf = requestAnimationFrame(loop);
  };
  const end = (commit) => {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    h.removeEventListener("pointermove", move);
    h.removeEventListener("pointerup", up);
    h.removeEventListener("pointercancel", cancel);
    li.classList.remove("dragging");
    li.style.transform = "";
    const id = li.dataset.x;
    if (commit) {
      const next = orderItems(
        w.items,
        [...ul.children].map((c) => c.dataset.x),
      );
      if (next.some((it, i) => it !== w.items[i])) {
        w.items.splice(0, w.items.length, ...next);
        ctx.save({ render: false });
      }
    }
    paintDay(root, ctx, w); // from the plan, so it also undoes a cancelled drag
    itemEl(dayEl(root, w.id), id)?.scrollIntoView({ block: "nearest" });
  };
  const move = (ev) => {
    y = ev.clientY;
    place();
  };
  const up = () => end(true);
  const cancel = () => end(false);
  h.addEventListener("pointermove", move);
  h.addEventListener("pointerup", up);
  h.addEventListener("pointercancel", cancel);
  raf = requestAnimationFrame(loop);
  place();
}

// Which sections are open is a per-viewer preference kept in localStorage (never in the plan data), so a redraw
// while editing keeps them open. Toggling only records the choice: it does not redraw.
const OPEN_KEY = "gymtracker.planOpen";
const openSet = (() => {
  try {
    const v = JSON.parse(localStorage.getItem(OPEN_KEY));
    return new Set(
      Array.isArray(v) ? v.filter((k) => typeof k === "string") : [],
    );
  } catch {
    return new Set();
  }
})();
function rememberOpen(key, on) {
  if (on) openSet.add(key);
  else openSet.delete(key);
  try {
    localStorage.setItem(OPEN_KEY, JSON.stringify([...openSet]));
  } catch {}
}
const section = (
  key,
  title,
  body,
  { count = "", attrs = "", force = false, auto = false } = {},
) =>
  `<details class="card sec" data-sec="${esc(key)}"${attrs}${force || openSet.has(key) ? " open" : ""}>
    <summary><span class="sec-title"${auto ? ' dir="auto"' : ""}>${esc(title)}</span>${count ? `<span class="sec-count muted">· ${esc(count)}</span>` : ""}</summary>
    <div class="sec-body">${body}</div>
  </details>`;

function workoutHtml(w, ctx, i, n) {
  const k = w.items.length;
  return section(
    `w:${w.id}`,
    w.name,
    `<input class="name-input" dir="auto" data-field="wname" value="${esc(w.name)}" aria-label="${tr("plan.w.name.aria")}" maxlength="40" />
    <div class="row" style="margin-top:8px">
      <button class="icon-btn" data-act="w-up" aria-label="${tr("plan.w.up.aria")}"${i === 0 ? " disabled" : ""}>↑</button>
      <button class="icon-btn" data-act="w-down" aria-label="${tr("plan.w.down.aria")}"${i === n - 1 ? " disabled" : ""}>↓</button>
      <button class="btn grow" style="min-height:44px;margin:0" data-act="w-copy">${tr("plan.w.copy")}</button>
      <button class="icon-btn warn" data-act="w-del" aria-label="${tr("plan.w.del.aria")}">✕</button>
    </div>
    <details class="muscles-line">
      <summary data-muscles>${esc(musclesText(w))}</summary>
      <div class="chips">${MUSCLES.map(
        (m) =>
          `<button class="chip" data-act="w-muscle" data-m="${esc(m)}" aria-pressed="${w.muscles.includes(m)}">${esc(tk("muscle", m))}</button>`,
      ).join("")}</div>
    </details>
    <button class="chip" data-act="w-noequip" aria-pressed="${w.noEquipment === true}">${tr("plan.w.noequip")}</button>
    <p class="muted small" style="margin:4px 0 var(--gap)">${tr("plan.w.noequip.hint")}</p>
    <ul class="items xlist">${itemsHtml(w, ctx)}</ul>
    ${k > 1 ? `<p class="muted small" style="margin-bottom:var(--gap)">${tr("plan.drag.hint")}</p>` : ""}
    <button class="btn" data-act="add-ex">${tr("plan.add.ex")}</button>
    ${k > 1 ? `<button class="btn" data-act="ss-new">${tr("plan.ss.new")}</button>` : ""}`,
    {
      count: countText(k).slice(2),
      attrs: ` data-w="${esc(w.id)}"`,
      auto: true,
    },
  );
}

// Weekly schedule (settings.schedule.days): chips pick the days, a select per day picks the workout.
function scheduleHtml(state) {
  const raw = state.settings.schedule?.days;
  const days = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const wd = [0, 1, 2, 3, 4, 5, 6];
  const on = wd.filter((d) => Object.hasOwn(days, d));
  return `<p class="muted small" style="margin-top:0">${tr("plan.sch.hint")}</p>
    <div class="seg" role="group" aria-label="${tr("plan.sch.days.aria")}">${wd.map((d) => `<button class="chip" data-sch="day" data-d="${d}" aria-pressed="${on.includes(d)}" aria-label="${weekday(d, "long")}">${weekday(d, "narrow")}</button>`).join("")}</div>
    ${on
      .map(
        (d) => `<label class="setting">${weekday(d)}
        <select data-sch="sel" data-d="${d}" aria-label="${tr("plan.sch.on.aria", { day: weekday(d) })}">
          <option value="next">${tr("plan.sch.next")}</option>
          ${state.workouts.map((w) => `<option value="${esc(w.id)}"${days[d] === w.id ? " selected" : ""}>${esc(w.name)}</option>`).join("")}
        </select></label>`,
      )
      .join("")}
    ${on.length ? `<button class="btn" data-sch="clear" style="margin-top:8px">${tr("plan.sch.clear")}</button>` : ""}
    <div data-calbox>${calHtml(state)}</div>`;
}

let versionText = ""; // last known, so a redraw does not blank the line
let picTimer = 0;

// "Pictures saved on this phone: N of M". Stops the 2 s re-count once all are saved or the line has left the page.
function paintPictures(root, urls) {
  const line = root.querySelector("[data-pics]");
  const btn = root.querySelector('[data-act="pics-dl"]');
  if (!line?.isConnected) return clearInterval(picTimer);
  return savedPictureCount(urls).then((n) => {
    if (!line.isConnected) return;
    btn.hidden = n === null;
    const note = root.querySelector("[data-pics-note]");
    if (n === null) {
      line.textContent = tr("plan.pics.na");
      note.hidden = true;
      return clearInterval(picTimer);
    }
    line.textContent = tr("plan.pics.line", { n: ltrText(String(n)), m: ltrText(String(urls.length)) });
    const all = n >= urls.length;
    note.hidden = all;
    btn.disabled = all;
    btn.textContent = tr(all ? "plan.pics.all" : "plan.pics.btn");
    if (all) clearInterval(picTimer);
  });
}

export function render(root, ctx) {
  const { state } = ctx;
  const { settings } = state;

  const none = !state.workouts.length;
  // With no plan yet, the way to get one starts open; otherwise everything starts closed.
  const goalHtml = `<div class="seg" role="group" aria-label="${tr("plan.goal.aria")}">${Object.keys(
    GOALS,
  )
    .map(
      (key) =>
        `<button class="chip" data-act="goal" data-goal="${key}" aria-pressed="${settings.goal === key}">${esc(tk("goal", key))}</button>`,
    )
    .join("")}</div>
      <p class="muted small" style="margin-top:8px">${tr("plan.goal.note", { sets: ltr(GOALS[settings.goal].sets), range: ltr(`${GOALS[settings.goal].repMin}–${GOALS[settings.goal].repMax}`) })}</p>`;
  root.innerHTML = `<h1 class="title">${tr("plan.title")}</h1>
    ${state.workouts.map((w, i) => workoutHtml(w, ctx, i, state.workouts.length)).join("") || `<section class="card empty"><b>${tr("plan.none.title")}</b><p class="muted">${tr("plan.none.sub")}</p></section>`}
    <button class="btn" data-act="add-workout">${tr("plan.add.workout")}</button>
    <a class="card weight-card" href="#/help"><span>${tr("plan.help.title")}</span><span class="muted small">${tr("plan.help.sub")}</span></a>
    ${ctx.sync ? `<a class="card weight-card" href="#/sync"><span>${tr("plan.sync.title")}</span><span class="muted small">${esc(ctx.sync.status())}</span></a>` : ""}
    ${ctx.share ? `<a class="card weight-card" href="#/people"><span>${tr("plan.people.title")}</span><span class="muted small">${tr("plan.people.sub")}</span></a>` : ""}
    ${section("g:goal", tr("plan.sec.goal"), goalHtml)}
    ${section("g:schedule", tr("plan.sec.schedule"), `<div data-schedule>${scheduleHtml(state)}</div>`)}
    ${section(
      "g:change",
      tr("plan.sec.change"),
      `<button class="btn" data-act="redo">${tr("plan.redo")}</button>
      <a class="btn" href="#/import/programs">${tr("plan.programs")}</a>
      <a class="btn" href="#/import/file">${tr("plan.file")}</a>
      <a class="btn" href="#/import/ai">${tr("plan.ai")}</a>`,
      { force: none },
    )}
    ${
      state.customExercises.length
        ? section(
            "g:own",
            tr("plan.sec.own"),
            `<ul class="items">${state.customExercises
              .map(
                (c) => `<li class="item"><div class="row">
        <div class="grow"><div class="ex-name" dir="auto">${esc(c.name)}</div><span class="tag">${esc(MUSCLES.includes(c.primary) ? tk("muscle", c.primary) : c.primary)}</span></div>
        <button class="btn" data-act="cx-timed" data-id="${esc(c.id)}" aria-pressed="${c.timed === true}" aria-label="${tr("plan.cx.timed.aria", { name: esc(c.name) })}">${tr(c.timed === true ? "plan.cx.byTime" : "plan.cx.byReps")}</button>
        <button class="btn" data-act="cx-del" data-id="${esc(c.id)}" aria-label="${tr("plan.cx.del.aria", { name: esc(c.name) })}">${tr("plan.cx.del")}</button>
      </div></li>`,
              )
              .join("")}</ul>`,
            { count: ltrText(String(state.customExercises.length)) },
          )
        : ""
    }
    ${section(
      "g:settings",
      tr("plan.sec.settings"),
      `<div class="setting-group" data-appearance role="group" aria-label="${tr("plan.set.appearance")}">${appearanceHtml(settings)}</div>
      ${languageHtml(settings)}
      ${weekStartHtml(settings)}
      <label class="setting">${tr("plan.set.photos")}
        <input type="checkbox" data-field="showPhotos"${settings.showPhotos ? " checked" : ""} />
      </label>
      <p class="muted small" data-pics>${tr("plan.pics.line", { n: "…", m: "…" })}</p>
      <button class="btn" data-act="pics-dl" hidden>${tr("plan.pics.btn")}</button>
      <p class="muted small" data-pics-note>${tr("plan.pics.note")}</p>
      <label class="setting">${tr("plan.set.bodyadvice")}
        <input type="checkbox" data-field="bodyAdvice"${settings.bodyAdvice === false ? "" : " checked"} />
      </label>
      <p class="muted small">${tr("plan.set.bodyadvice.sub")}</p>
      <label class="setting">${tr("plan.set.stuck")}
        <input type="checkbox" data-field="stuckNote"${settings.stuckNote === false ? "" : " checked"} />
      </label>
      <p class="muted small">${tr("plan.set.stuck.sub", { n: ltr(3) })}</p>
      <div class="setting" role="group" aria-label="${tr("plan.set.rest")}">${tr("plan.set.rest")}
        <span class="rest-in">
          <input data-field="restMin" inputmode="numeric" aria-label="${tr("plan.set.restmin.aria")}" value="${Math.floor(restLength(settings) / 60)}" /> ${tr("plan.unit.min")}
          <input data-field="restSec" inputmode="numeric" aria-label="${tr("plan.set.restsec.aria")}" value="${restLength(settings) % 60}" /> ${tr("plan.unit.sec")}
        </span>
      </div>
      <p class="muted small">${tr("plan.set.rest.off", { time: ltr("0:00") })}</p>
      <label class="setting">${tr("plan.set.notify")}
        <input type="checkbox" data-field="notifyRest"${settings.notifyRest ? " checked" : ""}${push.supported() ? "" : " disabled"} />
      </label>
      ${push.supported() ? "" : `<p class="muted small">${tr("plan.set.notify.sub")}</p>`}
      <div class="setting-group" id="rest-sound" role="group" aria-label="${tr("plan.snd.title")}">${soundHtml()}</div>
`,
    )}
    ${section(
      "g:plates",
      tr("plan.sec.plates"),
      `<div class="setting-group" role="group" aria-label="${tr("plan.plates.aria")}">
        <div class="muted small">${tr("plan.plates.label")}</div>
        <div class="plate-pick">${PLATE_SIZES.map((k) => `<label><input type="checkbox" data-field="plate" data-kg="${k}"${gymPlates(settings).includes(k) ? " checked" : ""} /> ${ltr(k)}</label>`).join("")}</div>
      </div>`,
    )}
    ${section(
      "g:backup",
      tr("plan.sec.backup"),
      `<button class="btn" data-act="export">${tr("plan.export")}</button>
      <button class="btn" data-act="export-full">${tr("plan.export.full")}</button>
      <p class="muted small">${tr("plan.export.full.note")}</p>
      <button class="btn" data-act="export-csv">${tr("plan.export.csv")}</button>
      <p class="muted small">${tr("plan.export.plain.note")}</p>
      <label class="btn file-btn">${tr("plan.import")}
        <input type="file" data-field="import" accept="application/json,.json" />
      </label>
      <p class="muted small" id="app-version">${versionText}</p>
      <p class="muted small" id="credits">${tr("plan.credits")}</p>`,
    )}`;
  runningVersion().then((v) => {
    versionText = v
      ? tr("plan.version", { v: ltrText(v) })
      : tr("plan.version.none");
    const el = root.querySelector("#app-version");
    if (el) el.textContent = versionText; // no redraw: typed values stay put
  });

  current = { root, ctx };
  const picUrls = allPictureUrls(ctx.library);
  clearInterval(picTimer);
  paintPictures(root, picUrls);
  picTimer = setInterval(() => paintPictures(root, picUrls), 2000);
  getBlob(SOUND_KEY).then((b) => {
    snd.custom = !!b;
    paintSound();
  });
  const find = (el) => findIn(state, el);

  // "toggle" does not bubble, so listen in the capture phase. Only remembers; never redraws.
  root.addEventListener(
    "toggle",
    (e) => {
      const k = e.target.dataset?.sec;
      if (k) rememberOpen(k, e.target.open);
    },
    true,
  );

  root.addEventListener("click", async (e) => {
    syncAll(); // iOS taps do not blur the field, so no change event can be relied on
    const t = e.target.closest("[data-act]");
    if (!t) return;
    const { w, xi } = find(t);
    switch (t.dataset.act) {
      case "pics-dl": {
        downloadPictures();
        return;
      }
      case "weekstart": {
        if (t.dataset.mode === "auto") delete settings.weekStart;
        else settings.weekStart = t.dataset.mode;
        await ctx.save();
        return;
      }
      case "lang":
      case "gender": {
        settings[t.dataset.act] = t.dataset.mode;
        applyLang(settings); // page language, direction and wording now; the screen redraws below
        await ctx.save();
        return;
      }
      case "goal": {
        const g = t.dataset.goal;
        if (g === settings.goal) return;
        const hasItems = state.workouts.some((x) => x.items.length);
        const all =
          hasItems &&
          (await confirmSheet(
            tr("plan.goal.apply", {
              range: ltrText(`${GOALS[g].repMin}–${GOALS[g].repMax}`),
              sets: ltrText(GOALS[g].sets),
            }),
            tr("plan.goal.apply.all"),
            tr("plan.goal.apply.new"),
          ));
        applyGoal(state, g, all);
        break;
      }
      case "w-up":
      case "w-down":
        moveItem(
          state.workouts,
          state.workouts.indexOf(w),
          t.dataset.act === "w-up" ? -1 : 1,
        );
        break;
      case "w-copy": {
        const copy = duplicateWorkout(state, w);
        rememberOpen(`w:${copy.id}`, true);
        await ctx.save();
        document
          .querySelector(`[data-w="${CSS.escape(copy.id)}"]`)
          ?.scrollIntoView({ block: "start" }); // the new screen, not the old root
        return;
      }
      case "w-del":
        if (
          !(await confirmSheet(
            tr("plan.w.del.confirm", { name: w.name }),
            tr("plan.cx.del"),
            tr("plan.cancel"),
            { danger: true },
          ))
        )
          return;
        state.workouts = state.workouts.filter((x) => x !== w);
        break;
      case "w-muscle":
        w.muscles = MUSCLES.filter((m) =>
          m === t.dataset.m ? !w.muscles.includes(m) : w.muscles.includes(m),
        );
        t.setAttribute("aria-pressed", String(w.muscles.includes(t.dataset.m)));
        dayEl(root, w.id).querySelector("[data-muscles]").textContent =
          musclesText(w);
        ctx.save({ render: false });
        return;
      case "w-noequip":
        if (w.noEquipment === true) delete w.noEquipment;
        else w.noEquipment = true;
        t.setAttribute("aria-pressed", String(w.noEquipment === true));
        ctx.save({ render: false });
        return;
      case "add-ex":
        openPicker(
          ctx,
          (ids) => {
            if (addMany(w, ids, settings.goal, ctx.lookup)) ctx.save();
          },
          {
            exclude: new Set(w.items.map((it) => it.exerciseId)),
            muscles: w.muscles,
            bodyweight: w.noEquipment === true,
            multi: true,
            title: tr("plan.add.to", { name: w.name }),
          },
        );
        return;
      case "x-toggle": {
        const it = w?.items[xi];
        if (!it) return;
        const key = `${w.id}|${it.exerciseId}`;
        const prev = openX?.split("|");
        openX = openX === key ? null : key;
        if (prev)
          paintItem(
            root,
            ctx,
            state.workouts.find((x) => x.id === prev[0]) ?? w,
            prev[1],
          );
        paintItem(root, ctx, w, it.exerciseId);
        if (openX)
          itemEl(dayEl(root, w.id), it.exerciseId)?.scrollIntoView({
            block: "nearest",
          });
        return;
      }
      case "x-up":
      case "x-down": {
        const id = w?.items[xi]?.exerciseId;
        moveItem(w.items, xi, t.dataset.act === "x-up" ? -1 : 1);
        paintDay(root, ctx, w);
        itemEl(dayEl(root, w.id), id)?.scrollIntoView({ block: "nearest" });
        ctx.save({ render: false });
        return;
      }
      case "x-del":
        if (openX === `${w.id}|${w.items[xi]?.exerciseId}`) openX = null;
        w.items.splice(xi, 1);
        paintDay(root, ctx, w);
        ctx.save({ render: false });
        return;
      case "ss-new":
      case "ss-edit": {
        const edit = t.dataset.act === "ss-edit";
        const id = w?.items[xi]?.exerciseId;
        const group =
          edit &&
          supersetsOf(
            w.supersets,
            w.items.map((it) => it.exerciseId),
          ).find((g) => g.ids.includes(id));
        if (!w || (edit && !group)) return;
        openSuperset(ctx, w, group || null, () => {
          paintDay(root, ctx, w);
          ctx.save({ render: false });
        });
        return;
      }
      case "x-swap": {
        const it = w?.items[xi];
        if (!it) return;
        const ex = ctx.lookup(it.exerciseId);
        openSwap(
          ctx,
          {
            exerciseId: it.exerciseId,
            name: ex?.name ?? tr("plan.swap.this"),
            primary: ex?.primary,
          },
          {
            taken: new Set(w.items.map((x) => x.exerciseId)),
            onSwap: (id) => {
              if (w.items.some((x) => x.exerciseId === id)) return;
              if (openX === `${w.id}|${it.exerciseId}`) openX = `${w.id}|${id}`;
              if (w.supersets)
                w.supersets = renameInSupersets(w.supersets, it.exerciseId, id);
              it.exerciseId = id;
              paintDay(root, ctx, w);
              itemEl(dayEl(root, w.id), id)?.scrollIntoView({
                block: "nearest",
              });
              ctx.save({ render: false });
            },
          },
          w.noEquipment === true,
        );
        return;
      }
      case "cx-timed": {
        const c = state.customExercises.find((x) => x.id === t.dataset.id);
        if (!c) return;
        if (
          !(await confirmSheet(
            tr("plan.cx.timed.confirm", { name: c.name }),
            tr("plan.cx.timed.go"),
          ))
        )
          return;
        setCustomTimed(state, c, c.timed !== true);
        await ctx.save();
        return;
      }
      case "cx-del": {
        const id = t.dataset.id;
        const c = state.customExercises.find((x) => x.id === id);
        if (!c) return;
        const n = state.workouts.filter((x) =>
          x.items.some((it) => it.exerciseId === id),
        ).length;
        if (
          !(await confirmSheet(
            n
              ? tr("plan.cx.confirm.some", { n, num: ltrText(n), name: c.name })
              : tr("plan.cx.confirm.none", { name: c.name }),
            tr("plan.cx.del"),
          ))
        )
          return;
        deleteCustomExercise(state, id);
        if (await ctx.save()) await deleteMedia(id);
        return;
      }
      case "add-workout":
        state.workouts.push({
          id: crypto.randomUUID(),
          name: blankWorkouts(state.workouts.length + 1).at(-1).name,
          muscles: [],
          items: [],
        });
        break;
      case "redo":
        if (await confirmSheet(tr("plan.redo.confirm"), tr("plan.redo")))
          ctx.go("#/setup");
        return;
      case "export": {
        settings.lastExportAt = Date.now();
        download(
          `gym-tracker-backup-${isoDay()}.json`,
          new Blob([exportJson(state)], { type: "application/json" }),
        );
        break;
      }
      case "export-full": {
        t.disabled = true;
        const before = settings.lastExportAt;
        settings.lastExportAt = Date.now(); // the file itself then records it, like the plain backup
        let size;
        try {
          const blob = await buildFullBackup(
            state,
            await allMediaKeys(),
            readMedia,
          );
          // Check the file would import, unless it is too big to read back safely on a phone.
          if (blob.size <= VERIFY_MAX) readBackup(await blob.text());
          size = blob.size;
          download(`gym-tracker-full-backup-${isoDay()}.json`, blob);
        } catch {
          settings.lastExportAt = before;
          t.disabled = false;
          showBanner(tr("plan.export.fail"));
          return;
        }
        await ctx.save({ render: false }); // no redraw: the owner may have started typing meanwhile
        t.disabled = false;
        showBanner(
          tr("plan.export.full.done", { size: ltrText(fmtSize(size)) }),
          { kind: "ok" },
        );
        return;
      }
      case "export-csv":
        download(
          `gym-tracker-sets-${isoDay()}.csv`,
          new Blob(
            [
              "\uFEFF",
              exportCsv(state, (id) => ctx.lookup(id)?.timed === true),
            ],
            { type: "text/csv;charset=utf-8" },
          ) /* BOM: Excel reads Hebrew names as UTF-8 */,
        );
        return;
      default:
        return;
    }
    const saved = await ctx.save();
    if (saved && t.dataset.act === "export")
      showBanner(tr("plan.export.done"), { kind: "ok" });
  });

  root.addEventListener("pointerdown", (e) => startDrag(e, root, ctx));
  // Tapping a number box selects its content, so typing replaces it.
  root.addEventListener(
    "focusin",
    (e) =>
      e.target.matches?.(".fields input, .rest-in input") && e.target.select(),
  );
  // Keyboard and screen reader fallback for the drag handle.
  root.addEventListener("keydown", (e) => {
    const h = e.target.closest?.("[data-handle]");
    if (!h || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
    e.preventDefault();
    const { w, xi } = find(h);
    const id = w?.items[xi]?.exerciseId;
    if (!id) return;
    moveItem(w.items, xi, e.key === "ArrowUp" ? -1 : 1);
    paintDay(root, ctx, w);
    itemEl(dayEl(root, w.id), id)?.querySelector("[data-handle]")?.focus();
    ctx.save({ render: false });
  });

  // Schedule: repaints only its own box, so no full redraw.
  const schedule = (e) => {
    const t = e.target.closest?.("[data-sch]");
    if (!t || (e.type === "click") === (t.dataset.sch === "sel")) return;
    const days = { ...settings.schedule?.days };
    if (t.dataset.sch === "day") {
      if (Object.hasOwn(days, t.dataset.d)) delete days[t.dataset.d];
      else days[t.dataset.d] = "next";
    } else if (t.dataset.sch === "sel") days[t.dataset.d] = t.value;
    if (t.dataset.sch === "clear" || !Object.keys(days).length)
      delete settings.schedule;
    else settings.schedule = { days };
    if (t.dataset.sch !== "sel")
      root.querySelector("[data-schedule]").innerHTML = scheduleHtml(state);
    ctx.save({ render: false });
  };
  root.addEventListener("click", schedule);
  root.addEventListener("change", schedule);
  bindCal(root, ctx);
  bindAppearance(root, ctx);

  root.addEventListener("click", (e) => {
    const b = e.target.closest("[data-snd]");
    if (!b || b.tagName !== "BUTTON") return;
    const k = b.dataset.snd;
    if (k === "test") testSound();
    else if (k === "rec") toggleRec();
    else if (k === "default") removeSound();
  });

  root.addEventListener("change", async (e) => {
    const t = e.target;
    if (t.dataset.snd === "file") return chooseSound(t);
    const field = t.dataset.field;
    if (!field) return;

    if (field === "showPhotos") settings.showPhotos = t.checked;
    else if (field === "bodyAdvice" || field === "stuckNote")
      settings[field] = t.checked;
    else if (field === "plate")
      settings.plates = PLATE_SIZES.filter((k) =>
        k === Number(t.dataset.kg)
          ? t.checked
          : gymPlates(settings).includes(k),
      );
    else if (field === "uses") {
      const { w, xi } = findIn(ctx.state, t);
      if (w?.items[xi]) {
        w.items[xi].plates = t.checked;
        paintItem(root, ctx, w, w.items[xi].exerciseId); // shows or hides "Empty weight"
        return ctx.save({ render: false });
      }
    } else if (field === "notifyRest") {
      // enable() must start inside this tap, so nothing is awaited before it.
      if (t.checked) {
        settings.notifyRest = await push.enable();
        if (!settings.notifyRest) showBanner(tr("plan.notify.blocked"));
      } else {
        settings.notifyRest = false;
        push.disable();
      }
    } else if (field === "restMin" || field === "restSec") syncRest(ctx);
    else if (field === "import") return importFile(t, ctx);
    else {
      const msg = applyField(ctx, t);
      if (msg) {
        showBanner(msg);
        t.value = shownValue(ctx, t); // put the old value back; no redraw, so the keyboard stays up
      }
      // No redraw while typing: moving to the next box must keep the keyboard open. Typed rest fields stay as typed.
      if (field === "wname") {
        const w = findIn(state, t).w;
        if (w) t.value = w.name; // blank keeps the old name
        dayEl(root, w?.id ?? "")
          ?.querySelector(".sec-title")
          ?.replaceChildren(w?.name ?? "");
      }
      paintSums();
      return ctx.save({ render: false });
    }
    ctx.save(); // re-renders
  });
}

// The screen currently showing; the page-hide listeners below read it.
let current = null;

// What a field should show, from the saved plan.
function shownValue(ctx, t) {
  const { w, xi } = findIn(ctx.state, t);
  const it = w?.items[xi];
  const f = t.dataset.field;
  if (f === "wname") return w?.name ?? "";
  if (!it) return t.value;
  if (f === "step") return fmtKg(it.step);
  if (f === "emptyKg")
    return fmtKg(plateRule(it, ctx.lookup(it.exerciseId)).empty);
  return String(it[f] ?? "");
}

// Update every exercise line's "3 × 8–12" from the plan.
function paintSums() {
  if (!current?.root.isConnected) return;
  for (const li of current.root.querySelectorAll(".xlist [data-x]")) {
    const { w, xi } = findIn(current.ctx.state, li);
    const sum = li.querySelector(".xsum");
    if (sum && w?.items[xi])
      sum.textContent = ltrText(
        summaryText(w.items[xi], current.ctx.lookup(w.items[xi].exerciseId)),
      );
  }
}

const findIn = (state, el) => {
  const w = state.workouts.find(
    (x) => x.id === el.closest("[data-w]")?.dataset.w,
  );
  const xid = el.closest("[data-x]")?.dataset.x;
  return {
    w,
    xi:
      w && xid != null ? w.items.findIndex((it) => it.exerciseId === xid) : -1,
  };
};

// Copy one editable field into the state. Returns an error message when the value is
// rejected (the stored value is then kept), otherwise null.
function applyField(ctx, t) {
  const field = t.dataset.field;
  const { w, xi } = findIn(ctx.state, t);
  if (!w) return null;
  if (field === "wname") {
    w.name = t.value.trim() || w.name;
    return null;
  }
  const it = w.items[xi];
  if (!it) return null;
  if (field === "xRestMin" || field === "xRestSec") {
    const q = (f) =>
      t.closest("[data-x]").querySelector(`[data-field="${f}"]`).value;
    if (!q("xRestMin").trim() && !q("xRestSec").trim()) delete it.restSec;
    else it.restSec = parseRest(q("xRestMin"), q("xRestSec"));
    return null;
  }
  const v = parseNum(t.value);
  const whole = Number.isInteger(v) && v >= 1;
  let ok = true;
  if (field === "emptyKg") {
    ok = v !== null && v <= 500;
    if (ok) it.emptyKg = v;
  } else if (field === "step") {
    ok = v !== null && v > 0;
    if (ok) it.step = v;
  } else if (!whole) ok = false;
  else if (field === "sets") it.sets = v;
  else if (field === "repMin" && v <= it.repMax) it.repMin = v;
  else if (field === "repMax" && v >= it.repMin) it.repMax = v;
  else ok = false;
  if (ok) return null;
  return field === "emptyKg"
    ? tr("plan.err.empty")
    : field === "step"
      ? tr("plan.err.step")
      : field === "sets"
        ? tr("plan.err.sets")
        : ctx.lookup(it.exerciseId)?.timed === true
          ? tr("plan.err.secs")
          : tr("plan.err.reps");
}

// Week start: Auto (phone region) / Sunday / Monday.
function weekStartHtml(settings) {
  const cur = settings.weekStart ?? "auto";
  return `<div class="setting-group" role="group" aria-label="${tr("plan.set.weekstart")}">
    <div>${tr("plan.set.weekstart")}</div>
    <div class="seg">${[["auto", "plan.set.weekstart.auto"], ["sun", "plan.set.weekstart.sun"], ["mon", "plan.set.weekstart.mon"]].map(([m, k]) => `<button class="chip" data-act="weekstart" data-mode="${m}" aria-pressed="${cur === m}">${tr(k)}</button>`).join("")}</div>
    <p class="muted small">${tr("plan.set.weekstart.sub")}</p>
  </div>`;
}

// Language (always bilingual, so a wrong language can be undone) and, in Hebrew, the wording choice. Hidden until Hebrew is enabled.
function languageHtml(settings) {
  if (!heEnabled()) return "";
  const seg = (act, cur, opts) =>
    `<div class="seg">${opts.map(([m, l]) => `<button class="chip" data-act="${act}" data-mode="${m}" aria-pressed="${cur === m}">${l}</button>`).join("")}</div>`;
  const langRow = `<div class="setting-group" role="group" aria-label="Language / שפה">
    <div>Language / שפה</div>
    ${seg("lang", settings.lang ?? "en", [
      ["auto", tr("settings.lang.auto")],
      ["en", "English"],
      ["he", "עברית"],
    ])}
  </div>`;
  if (lang() !== "he") return langRow;
  return `${langRow}<div class="setting-group" role="group" aria-label="${esc(tr("settings.wording"))}">
    <div>${esc(tr("settings.wording"))}</div>
    ${seg("gender", settings.gender ?? "neutral", [
      ["neutral", tr("settings.gender.neutral")],
      ["male", tr("settings.gender.male")],
      ["female", tr("settings.gender.female")],
    ])}
  </div>`;
}

const EDITABLE = new Set([
  "wname",
  "sets",
  "repMin",
  "repMax",
  "step",
  "emptyKg",
  "xRestMin",
  "xRestSec",
]);

// Rest length from its two fields (blank counts as 0).
function syncRest(ctx) {
  const v = (f) => current.root.querySelector(`[data-field="${f}"]`)?.value;
  if (v("restMin") === undefined) return;
  ctx.state.settings.restSeconds = parseRest(v("restMin"), v("restSec"));
}

function syncAll() {
  if (!current?.root.isConnected) return;
  syncRest(current.ctx);
  for (const el of current.root.querySelectorAll("input[data-field]"))
    if (EDITABLE.has(el.dataset.field)) applyField(current.ctx, el);
  paintSums();
}

function flush() {
  abortRec();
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

// ---- Rest-over sound: updates only its own group, never the whole screen ----
const snd = {
  custom: false,
  rec: null,
  secs: 0,
  discard: false,
  tick: 0,
  cap: 0,
};
const micMsg = () => tr("plan.mic");
const canRecord = () =>
  typeof MediaRecorder !== "undefined" &&
  !!navigator.mediaDevices?.getUserMedia;

function soundHtml() {
  return `<div class="row"><b class="grow">${tr("plan.snd.title")}</b><span class="muted small">${snd.custom ? tr("plan.snd.yours") : tr("plan.snd.chime")}</span></div>
    <div class="row">
      <button type="button" class="btn" data-snd="test">${tr("plan.snd.test")}</button>
      <label class="btn file-btn">${tr("plan.snd.choose")}<input type="file" accept="audio/*" data-snd="file" /></label>
      ${canRecord() ? `<button type="button" class="btn" data-snd="rec">${snd.rec ? tr("plan.snd.stop", { n: ltr(snd.secs) }) : tr("plan.snd.record")}</button>` : ""}
    </div>
    ${snd.custom ? `<button type="button" class="btn" data-snd="default">${tr("plan.snd.default")}</button>` : ""}
    <p class="muted small">${tr("plan.snd.note")}</p>`;
}

function paintSound() {
  const g = current?.root.querySelector("#rest-sound");
  if (g) g.innerHTML = soundHtml();
}

async function useSound(blob) {
  if (!(await setCustomSound(blob))) showBanner(tr("plan.snd.bad"));
  snd.custom = !!(await getBlob(SOUND_KEY));
  paintSound();
}

function chooseSound(input) {
  const file = input.files[0];
  input.value = ""; // allow choosing the same file again
  if (!file) return;
  const chk = checkSound(file);
  if (!chk.ok) return showBanner(chk.message);
  return useSound(file);
}

async function removeSound() {
  if (await confirmSheet(tr("plan.snd.reset"), tr("plan.snd.default")))
    useSound(null);
}

function endRec() {
  clearInterval(snd.tick);
  clearTimeout(snd.cap);
  snd.rec = null;
  paintSound();
}

// Leaving the screen mid-recording: stop and throw the recording away.
function abortRec() {
  if (!snd.rec) return;
  snd.discard = true;
  try {
    snd.rec.stop();
  } catch {}
}

async function toggleRec() {
  if (snd.rec) return snd.rec.stop();
  let stream;
  try {
    try {
      // The chime sets "ambient" (mix with music), a mode iOS cannot record in. The next tick or Test sets it back.
      if (navigator.audioSession) navigator.audioSession.type = "auto";
    } catch {}
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const rec = new MediaRecorder(stream);
    const chunks = [];
    const release = () => stream.getTracks().forEach((t) => t.stop()); // clears the iOS mic indicator
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onerror = () => {
      release();
      endRec();
      showBanner(micMsg());
    };
    rec.onstop = () => {
      release();
      const discard = snd.discard;
      snd.discard = false;
      endRec();
      if (!discard && chunks.length)
        useSound(new Blob(chunks, { type: rec.mimeType || chunks[0].type }));
    };
    snd.rec = rec;
    snd.secs = 0;
    snd.discard = false;
    rec.start();
    snd.tick = setInterval(() => {
      snd.secs++;
      paintSound();
    }, 1000);
    snd.cap = setTimeout(
      () => rec.state !== "inactive" && rec.stop(),
      MAX_SOUND_SECONDS * 1000,
    );
    paintSound();
  } catch {
    stream?.getTracks().forEach((t) => t.stop());
    snd.rec = null;
    showBanner(micMsg());
  }
}

const VERIFY_MAX = 50e6; // bytes: bigger full backups are not re-read to check them
const BIG_FILE = 150e6; // bytes: warn before reading a backup this big

async function importFile(input, ctx) {
  const file = input.files[0];
  input.value = ""; // allow choosing the same file again
  if (!file) return;
  if (
    file.size > BIG_FILE &&
    !(await confirmSheet(
      tr("plan.imp.big", { size: ltrText(fmtSize(file.size)) }),
      tr("plan.imp.try"),
    ))
  )
    return;
  let imported, media;
  try {
    ({ state: imported, media } = readBackup(await file.text()));
  } catch (err) {
    showBanner(err.message);
    return;
  }
  // With sync on, a replace would delete everything missing from the file on every device: add instead.
  const adding = !!ctx.sync?.active();
  if (
    !(await confirmSheet(
      adding
        ? tr("plan.imp.add")
        : ctx.state.active
          ? tr("plan.imp.replace.active")
          : tr("plan.imp.replace"),
      adding ? tr("plan.imp.add.label") : tr("plan.imp.replace.label"),
    ))
  )
    return;
  // Data first: it is the part that can fail on a full phone, and nothing else is touched until it is saved.
  current = null; // the old screen's fields must not be copied into the imported data
  const previous = ctx.state;
  ctx.state = adding ? addBackup(previous, imported).state : imported;
  if (!(await ctx.save({ render: false, resetSnapshot: true }))) {
    ctx.state = previous; // not saved: put the old data back so nothing later persists the import
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    showBanner(tr("plan.imp.fail"));
    return;
  }
  let mediaOk = true;
  try {
    if (media?.length) await restoreMedia(media); // one transaction: all or nothing
  } catch {
    mediaOk = false;
  }
  loadCustom(); // pick up a restored rest-over sound
  window.dispatchEvent(new HashChangeEvent("hashchange")); // app.js re-renders on this
  if (mediaOk) showBanner(tr("plan.imp.ok"), { kind: "ok" });
  else showBanner(tr("plan.imp.partial"));
}
