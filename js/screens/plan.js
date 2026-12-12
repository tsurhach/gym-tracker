import { GOALS, MUSCLES } from "../constants.js";
import { bwMode, parseNum, plateRule, upNext, toggleHomeWeights, toggleNoEquip } from "../logic.js";
import { blankWorkouts } from "../proposal.js";
import { applyGoal, deleteCustomExercise, setCustomTimed } from "../session.js";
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
import { deleteMedia } from "../media.js";
import { parseRest } from "../rest.js";
import * as push from "../push.js";
import { confirmSheet, esc, fmtKg, showBanner } from "../ui.js";
import { ltr, ltrText, t as tr, tk, exTwo, exName } from "../i18n/index.js";




// The one exercise line that is expanded (`dayId|exerciseId`). In memory only; opening one closes the other.
let openX = null;

// Warm-up sets for one exercise: Off / 1 / 2 (the plan's number; a workout can still switch it on or off per exercise).
export const warmHtml = (it) => `<div class="setting" data-warm>${tr("plan.x.warm")}
      <span class="seg" role="group" aria-label="${tr("plan.x.warm")}">${[0, 1, 2].map((n) => `<button class="chip" data-act="x-warm" data-n="${n}" aria-pressed="${(it.warm ?? 0) === n}">${n ? ltrText(n) : tr("plan.x.warm.off")}</button>`).join("")}</span>
    </div>
    <p class="muted small">${tr("plan.x.warm.sub")}</p>`;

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
    ${ex?.timed === true ? "" : warmHtml(it)}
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
    <button class="chip" data-act="w-homew" aria-pressed="${w.homeWeights === true}">${tr("plan.w.homew")}</button>
    <p class="muted small" style="margin:4px 0 var(--gap)">${tr(w.homeWeights === true ? "plan.w.homew.hint" : "plan.w.noequip.hint")}</p>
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


// Plan opens on My program: read-only day cards, the workout Today would start highlighted. Editing is behind #/plan/edit.
export const renderPlan = (root, ctx) => (ctx.params?.id === "edit" ? render(root, ctx) : renderProgram(root, ctx));

export function renderProgram(root, ctx) {
  const { state } = ctx;
  const { sch, next } = upNext(state);
  const n = state.workouts.length;
  const cards = state.workouts
    .map((w) => {
      const now = w === next;
      return `<section class="card daycard${now ? " now" : ""}"><div class="hd"><h2 dir="auto">${esc(w.name)}</h2>${now ? `<span class="tag now">${tr(sch.kind === "train" ? "today.today" : "today.upNext")}</span>` : ""}</div>
        <ul>${w.items.map((it) => `<li dir="auto">${esc(exName(it.exerciseId, ctx.lookup(it.exerciseId)?.name ?? tr("plan.unknown")))}</li>`).join("")}</ul></section>`;
    })
    .join("");
  root.innerHTML = `<h1 class="title">${tr("plan.title")}</h1>
    <p class="subtitle">${tr("plan.programLine", { goal: tk("goal", state.settings.goal), n })}</p>
    ${cards || `<section class="card empty"><b>${tr("plan.none.title")}</b><p class="muted">${tr("plan.none.sub")}</p></section>`}
    <a class="btn outline wide" href="#/plan/edit">${tr("plan.edit")}</a>`;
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
  root.innerHTML = `<div class="row topbar"><a class="back" href="#/plan"><span class="flip">‹</span> ${tr("plan.editBack")}</a></div>
    <h1 class="title">${tr("plan.title")}</h1>
    ${state.workouts.map((w, i) => workoutHtml(w, ctx, i, state.workouts.length)).join("") || `<section class="card empty"><b>${tr("plan.none.title")}</b><p class="muted">${tr("plan.none.sub")}</p></section>`}
    <button class="btn" data-act="add-workout">${tr("plan.add.workout")}</button>
    ${section("g:goal", tr("plan.sec.goal"), goalHtml)}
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
    }`;

  current = { root, ctx };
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
        toggleNoEquip(w);
        ctx.save();
        return;
      case "w-homew":
        toggleHomeWeights(w);
        ctx.save();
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
            bodyweight: bwMode(w),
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
      case "x-warm": {
        const it = w?.items[xi];
        if (!it) return;
        const n = Number(t.dataset.n);
        if (n > 0) it.warm = n;
        else delete it.warm;
        paintItem(root, ctx, w, it.exerciseId);
        ctx.save({ render: false });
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
          bwMode(w),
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
      default:
        return;
    }
    await ctx.save();
  });

  root.addEventListener("pointerdown", (e) => startDrag(e, root, ctx));
  // Tapping a number box selects its content, so typing replaces it.
  root.addEventListener(
    "focusin",
    (e) =>
      e.target.matches?.(".fields input") && e.target.select(),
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

  root.addEventListener("change", async (e) => {
    const t = e.target;
    const field = t.dataset.field;
    if (!field) return;
    if (field === "uses") {
      const { w, xi } = findIn(ctx.state, t);
      if (w?.items[xi]) {
        w.items[xi].plates = t.checked;
        paintItem(root, ctx, w, w.items[xi].exerciseId); // shows or hides "Empty weight"
        return ctx.save({ render: false });
      }
    }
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


function syncAll() {
  if (!current?.root.isConnected) return;
  for (const el of current.root.querySelectorAll("input[data-field]"))
    if (EDITABLE.has(el.dataset.field)) applyField(current.ctx, el);
  paintSums();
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
