// First-run quick tour: an overlay with 4-5 short interactive steps (language, colour, plan, first workout, done).
// Shows once (settings.tourDone, synced and sticky), replay from the guide. Creates nothing in the user's data
// except the choices the person taps (language, look). Pure parts first (tested), DOM glue below.
import { applyLang, lang, ltr, t, weekday } from "./i18n/index.js";
import { appearanceOf } from "./store.js";
import { THEMES } from "./screens/appearance.js";
import { isInstalled } from "./screens/help.js";
import { exImageUrls } from "./ui.js";

// ---------- pure parts ----------

export const shouldShow = (state, { replay = false, force = false } = {}) =>
  replay || force || !state.settings.tourDone;

// Existing users already have a plan, so they skip the plan step.
export const stepsFor = (state) =>
  state.workouts.length
    ? ["lang", "color", "workout", "done"]
    : ["lang", "color", "plan", "workout", "done"];

const ROUTES = {
  programs: "#/import/programs",
  build: "#/setup",
  import: "#/import/file",
};
export const routeFor = (choice) => ROUTES[choice] ?? "#/today";

export const isIos = (nav = globalThis.navigator) => {
  const ua = nav?.userAgent ?? "";
  return (
    /iP(hone|ad|od)/.test(ua) || (nav?.maxTouchPoints > 1 && /Mac/.test(ua))
  );
};

const REDUCED = "(prefers-reduced-motion: reduce)";
const reduced = () => {
  try {
    return !!globalThis.matchMedia?.(REDUCED).matches;
  } catch {
    return false;
  }
};

// The only place that starts a Web Animation. With reduced motion it jumps to the end state instead.
const live = new Set();
export function play(el, kf, opts = {}) {
  if (reduced()) {
    Object.assign(el.style, kf[kf.length - 1]);
    return null;
  }
  const a = el.animate(kf, { fill: "forwards", ...opts });
  live.add(a);
  const drop = () => live.delete(a);
  a.finished?.then(drop, drop);
  return a;
}
const cancelAll = () => {
  for (const a of live) a.cancel();
  live.clear();
};

const ICON = {
  programs:
    '<path d="M4 6h16M4 12h16M4 18h10"/><circle cx="19" cy="18" r="2"/>',
  build:
    '<path d="M12 5v14M5 12h14"/><rect x="3" y="3" width="18" height="18" rx="5"/>',
  import: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
};
const icon = (k) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
const CHEVRON =
  '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
const SHARE =
  '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';

const dayLetter = (d) => {
  const s = weekday(d, "narrow");
  return /^[A-Za-z]+$/.test(s) ? s[0] : s;
};

const colorStep = (m) => {
  const week = [1, 0, 1, 1, 0, 0, 0]; // pretend week: done, rest, done, done(today), then later days
  const strip = week
    .map(
      (done, i) =>
        `<span class="day${done && i < 3 ? " done" : ""}${i === 3 ? " today" : ""}${i > 3 ? " future" : ""}"><i></i>${dayLetter(i)}</span>`,
    )
    .join("");
  const modes = ["light", "dark"]
    .map(
      (k) =>
        `<button class="chip" data-act="tour-mode" data-v="${k}" aria-pressed="${m.appearance.mode === k}">${t(`plan.theme.${k}`)}</button>`,
    )
    .join("");
  const dots = THEMES.filter(([n]) => n !== "custom" && n !== "light")
    .map(
      ([n, hex]) =>
        `<button class="theme-dot" data-act="tour-theme" data-v="${n}" data-hex="${hex}" aria-pressed="${m.appearance.theme === n}"><i style="background:${hex}"></i><span>${t(`plan.app.t.${n}`)}</span></button>`,
    )
    .join("");
  const acc = /^#[0-9a-f]{6}$/i.test(m.appearance.accent)
    ? m.appearance.accent.toLowerCase()
    : "#c8f04a";
  return `<h1 class="tour-title">${t("tour.color.title")}</h1>
    <p class="muted">${t("tour.color.sub")}</p>
    <div class="seg tour-modes">${modes}</div>
    <div class="hero tour-hero" aria-hidden="true">
      <div class="hero-top"><span class="streak">${t("today.streak", { n: 5 })}</span></div>
      <h2 class="hero-name">${t("tour.color.name")}</h2>
      <div class="strip">${strip}</div>
      <span class="btn">${t("tour.color.cta")}</span>
    </div>
    <div class="themes">${dots}<label class="theme-dot tour-custom" aria-pressed="${m.appearance.theme === "custom"}"><i style="background:conic-gradient(#ff4d5a,#ffd23f,#2ee6a6,#3d9bff,#a78bfa,#ff4d5a)"></i><span>${t("plan.app.t.custom")}</span><input class="tour-colorin" type="color" value="${acc}" aria-label="${t("tour.color.custom")}" /></label></div>`;
};

const langStep = (
  m,
) => `<div class="tour-art" aria-hidden="true"><b>A</b><b lang="he">א</b></div>
    <h1 class="tour-title">${t("tour.lang.title")}</h1>
    <p class="muted">${t("tour.lang.sub")}</p>
    <div class="tour-langs">
      <button class="tour-lang" data-act="tour-lang" data-v="en" lang="en" dir="ltr" aria-pressed="${m.lang === "en"}">${t("tour.lang.en")}</button>
      <button class="tour-lang" data-act="tour-lang" data-v="he" lang="he" dir="rtl" aria-pressed="${m.lang === "he"}">${t("tour.lang.he")}</button>
    </div>`;

const planStep = (m) => `<h1 class="tour-title">${t("tour.plan.title")}</h1>
    <p class="muted">${t("tour.plan.sub")}</p>
    <div class="tour-opts">${["programs", "build", "import"]
      .map(
        (k) =>
          `<button class="tour-opt" data-act="tour-choice" data-v="${k}" aria-pressed="${m.choice === k}">${icon(k)}<span><b>${t(`tour.plan.${k}`)}</b><small>${t(`tour.plan.${k}.sub`)}</small></span></button>`,
      )
      .join("")}</div>
    <p class="muted small">${t("tour.plan.more")}</p>`;

// The mock phone: fake data only. The rest bar sits in the page flow under the sets (it never floats or rises from the bottom).
const phone = (m) => {
  const beat = m.beat;
  const ring = (n, doneNow, target) =>
    `<button class="tp-ring${doneNow ? " done" : ""}${target ? " target" : ""}"${target ? ' data-act="tour-beat" aria-label="' + t("tour.wo.b1") + '"' : ' tabindex="-1" aria-hidden="true"'}>${doneNow ? `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>` : ""}${target ? '<span class="tp-ghost"></span>' : ""}</button>`;
  const set = (n, w, r, doneNow, target) =>
    `<div class="tp-set"><b>${t("tour.wo.set", { n })}</b><span>${ltr(`${w} × ${r}`)}</span>${ring(n, doneNow, target)}</div>`;
  const rest =
    beat === 2
      ? `<div class="tp-rest"><b>${t("tour.wo.rest")}</b><span>${ltr("1:30")}</span><u></u></div>`
      : "";
  const swapBtn = `<button class="tp-swap" ${beat === 2 ? 'data-act="tour-beat" ' : 'tabindex="-1" aria-hidden="true" '}>${t("tour.wo.swap")}${beat === 2 ? '<span class="tp-ghost"></span>' : ""}</button>`;
  const alt = (k, i) =>
    `<div class="tp-alt" data-act="tour-beat">${m.pics?.[i] ? `<img class="tp-img" src="${m.pics[i]}" alt="" width="56" height="42" decoding="async" />` : '<span class="tp-img"></span>'}<b>${t(k)}</b></div>`;
  const sheet =
    beat === 3
      ? `<div class="tp-sheet">${alt("tour.wo.alt1", 0)}${alt("tour.wo.alt2", 1)}</div>`
      : "";
  return `<div class="tour-phone"><div class="tp-head"><b>${t("tour.wo.ex1")}</b>${swapBtn}</div>
    <div class="tp-sets">${set(1, 60, 8, beat >= 1, beat === 0)}${set(2, 60, 8, false, beat === 1)}${set(3, 60, 8, false, false)}${rest}</div>${sheet}</div>`;
};
const workoutStep = (m) => `<h1 class="tour-title">${t("tour.wo.title")}</h1>
    <p class="tour-beat-text" aria-live="polite">${t(`tour.wo.b${m.beat + 1}`)}</p>
    ${phone(m)}
    <div class="tour-beats" aria-hidden="true">${[0, 1, 2, 3].map((i) => `<i class="${i === m.beat ? "on" : ""}"></i>`).join("")}</div>`;

const IOS_ADD = "Add to Home Screen"; // iOS's own menu text, shown as-is in the mock

const doneStep = (m) => {
  let hint = "";
  if (m.installed)
    hint = `<p class="tour-note">${t("tour.done.installed")}</p>`;
  else if (m.ios)
    hint = `<p class="tour-note">${t("tour.done.ios")}</p>
      <div class="tour-share" aria-hidden="true" dir="ltr">
        <div class="ts-bar"><span class="ts-glyph">${SHARE}</span></div>
        <div class="ts-menu"><span>${IOS_ADD}</span><b>+</b><i class="ts-tap"></i></div>
      </div>`;
  else hint = `<p class="tour-note">${t("tour.done.other")}</p>`;
  return `<div class="tour-confetti" aria-hidden="true"></div>
    <svg class="tour-check" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" fill="none" stroke="var(--accent)" stroke-width="6"/><path d="M30 52l14 14 27-30" fill="none" stroke="var(--accent)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>
    <h1 class="tour-title">${t(!m.installed && m.ios ? "tour.done.almost" : "tour.done.title")}</h1>
    <p>${t("tour.done.body")}</p>${hint}`;
};

const BODY = {
  lang: langStep,
  color: colorStep,
  plan: planStep,
  workout: workoutStep,
  done: doneStep,
};

// Whole dialog content for one step. model: { ids, i, choice, replay, lang, appearance, beat, installed, ios, pics, enter }.
export function stepHtml(id, m) {
  const m2 = {
    choice: null,
    beat: 0,
    replay: false,
    lang: lang(),
    appearance: appearanceOf({}),
    ...m,
  };
  const ids = m2.ids ?? [id];
  const i = Math.max(0, ids.indexOf(id));
  const last = id === "done";
  const label = last
    ? t(m2.replay ? "tour.done.replay" : `tour.done.${m2.choice ?? "go"}`)
    : t("tour.next");
  return `<div class="tour-top">
      <button class="tour-back" data-act="tour-back" aria-label="${t("tour.back")}"${i || m2.beat ? "" : " hidden"}>${CHEVRON}</button>
      <div class="tour-prog" role="img" aria-label="${t("tour.step", { n: i + 1, total: ids.length })}">${ids.map((_, k) => `<i class="${k <= i ? "on" : ""}"></i>`).join("")}</div>
      <button class="tour-skip" data-act="tour-skip" aria-label="${t("tour.skipAria")}">${t("tour.skip")}</button>
    </div>
    <div class="tour-stage">${BODY[id](m2)}</div>
    <div class="tour-foot"><button class="btn btn-primary tour-next" data-act="${last ? "tour-finish" : "tour-next"}">${label}</button></div>`;
}

// ---------- choices (exported so tests run the real code) ----------

// Language: set, apply at once (page lang/dir, strings), save without redrawing the screen under the tour.
export function chooseLang(ctx, l) {
  ctx.state.settings.lang = l;
  applyLang(ctx.state.settings);
  return ctx.save({ render: false });
}
// Look: always through the page's applyTheme (contrast guard, meta theme-color), never by hand.
export function setLook(ctx, next) {
  ctx.state.settings.appearance = next;
  globalThis.applyTheme?.(next);
}
export function chooseMode(ctx, mode) {
  const a = appearanceOf(ctx.state.settings);
  setLook(ctx, { ...a, mode, theme: a.theme === "light" ? "lime" : a.theme });
  return ctx.save({ render: false });
}
export function chooseTheme(ctx, theme) {
  const a = appearanceOf(ctx.state.settings);
  setLook(ctx, { ...a, theme, mode: theme === "light" ? "light" : a.mode });
  return ctx.save({ render: false });
}

function navigate(ctx, hash) {
  const same = (globalThis.location?.hash || "#/today") === hash;
  ctx.go(hash);
  if (same) globalThis.dispatchEvent?.(new Event("hashchange")); // same hash fires nothing: redraw (language may have changed)
}

// Done / Skip. A real run writes the flag (synced, only ever false -> true); a replay writes nothing and returns to the guide.
export async function finish(ctx, choice = null, { replay = false } = {}) {
  if (!replay) {
    ctx.state.settings.tourDone = true;
    await ctx.save({ render: false });
  }
  closeTour();
  navigate(ctx, replay ? "#/help" : routeFor(choice));
}
export const skip = (ctx, opts) => finish(ctx, null, opts);

// ---------- DOM glue ----------

let cur = null;

export function closeTour({ silent = false } = {}) {
  if (!cur) return;
  if (silent && cur.keep) return; // a sync must not close a replay or a forced tour
  const c = cur;
  cur = null;
  cancelAll();
  clearTimeout(c.timer);
  document.removeEventListener("keydown", c.onKey);
  document.removeEventListener("visibilitychange", c.onVis);
  c.root.remove();
  for (const el of c.inert) el.inert = false;
  if (!silent) c.prevFocus?.focus?.({ preventScroll: true });
}

const model = (c) => {
  const id = c.ids[c.i];
  const lib = c.ctx.library ?? [];
  const pics = ["dumbbell-bench-press", "push-up"].map((k) => {
    const ex = lib.find((e) => e.id === k);
    return ex && exImageUrls(ex)[0];
  });
  return {
    ids: c.ids,
    i: c.i,
    id,
    choice: c.choice,
    replay: c.replay,
    beat: c.beat,
    enter: c.enter,
    lang: lang(),
    appearance: appearanceOf(c.ctx.state.settings),
    installed: isInstalled(),
    ios: isIos(),
    pics,
  };
};

function burst(root) {
  const box = root.querySelector(".tour-confetti");
  if (!box) return;
  const colors = ["var(--accent)", "var(--text)", "#ffd23f", "#ff4fa3", "#3d9bff"];
  // Two waves from the check ring: a big one, then a smaller one 0.4 s later.
  for (const [n, size, push, wait] of [[40, 1, 1, 0], [16, 0.7, 0.75, 400]])
    for (let k = 0; k < n; k++) {
      const p = document.createElement("i");
      p.style.background = colors[k % 5];
      p.style.scale = String(size);
      box.append(p);
      const ang = (k / n) * 2 * Math.PI + wait;
      const d = (150 + (k % 5) * 40) * push;
      play(
        p,
        [
          { transform: "translate(0,0) rotate(0deg)", opacity: 1 },
          {
            transform: `translate(${Math.round(Math.cos(ang) * d)}px,${Math.round(Math.sin(ang) * d + 50)}px) rotate(${k * 47}deg)`,
            opacity: 0,
          },
        ],
        {
          duration: 2400 + (k % 4) * 200,
          delay: 150 + wait + k * 10,
          easing: "cubic-bezier(.2,.7,.3,1)",
        },
      );
    }
}

function ripple(c, x, y, color) {
  const d = Math.round(2 * Math.hypot(innerWidth, innerHeight)); // full size from the start: scaling a tiny element up goes blurry in WebKit
  const el = document.createElement("div");
  el.className = "tour-ripple";
  el.style.cssText = `width:${d}px;height:${d}px;left:${x - d / 2}px;top:${y - d / 2}px;background:${color}`;
  c.root.prepend(el);
  const a = play(
    el,
    [
      { transform: "scale(0)", opacity: 0.35 },
      { transform: "scale(1)", opacity: 0 },
    ],
    { duration: 450, easing: "ease-out" },
  );
  const gone = () => el.remove();
  a ? a.finished.then(gone, gone) : gone();
}

function render(c) {
  cancelAll();
  clearTimeout(c.timer);
  const id = c.ids[c.i];
  c.root.innerHTML = stepHtml(id, model(c));
  c.root.classList.toggle("enter", c.enter);
  c.enter = false;
  c.root.dataset.step = id;
  c.root.querySelector(".tour-next")?.focus({ preventScroll: true });
  if (id === "done") burst(c.root);
  if (id === "workout") c.timer = setTimeout(() => beatNext(c), 10000);
}

function beatNext(c) {
  if (c.ids[c.i] === "workout" && c.beat < 3) {
    c.beat++;
    render(c);
  } else if (c.ids[c.i] === "workout") next(c);
}
function next(c) {
  if (c.i < c.ids.length - 1) {
    c.i++;
    c.beat = 0;
    c.enter = true;
    render(c);
  }
}
function back(c) {
  if (c.ids[c.i] === "workout" && c.beat > 0) c.beat--;
  else if (c.i > 0) {
    c.i--;
    c.beat = 0;
    c.enter = true;
  } else return;
  render(c);
}

async function onClick(c, e) {
  const b = e.target.closest("[data-act]");
  if (!b || !c.root.contains(b)) return;
  const act = b.dataset.act;
  if (act === "tour-skip") await skip(c.ctx, { replay: c.replay });
  else if (act === "tour-finish")
    await finish(c.ctx, c.choice, { replay: c.replay });
  else if (act === "tour-back") back(c);
  else if (act === "tour-next") (c.ids[c.i] === "workout" ? beatNext : next)(c);
  else if (act === "tour-beat") beatNext(c);
  else if (act === "tour-lang") {
    const p = chooseLang(c.ctx, b.dataset.v);
    render(c);
    globalThis.dispatchEvent?.(new Event("hashchange")); // redraw the screen behind the tour in the new language
    await p;
  } else if (act === "tour-choice") {
    c.choice = c.choice === b.dataset.v ? null : b.dataset.v;
    for (const o of c.root.querySelectorAll("[data-act=tour-choice]"))
      o.setAttribute("aria-pressed", String(o.dataset.v === c.choice));
  } else if (act === "tour-mode") {
    await chooseMode(c.ctx, b.dataset.v);
    paintDots(c);
  } else if (act === "tour-theme") {
    ripple(c, e.clientX, e.clientY, b.dataset.hex);
    const p = chooseTheme(c.ctx, b.dataset.v);
    paintDots(c);
    await p;
  }
}
function paintDots(c) {
  const a = appearanceOf(c.ctx.state.settings);
  for (const d of c.root.querySelectorAll("[data-act=tour-theme]"))
    d.setAttribute("aria-pressed", String(d.dataset.v === a.theme));
  for (const d of c.root.querySelectorAll("[data-act=tour-mode]"))
    d.setAttribute("aria-pressed", String(d.dataset.v === a.mode));
  c.root
    .querySelector(".tour-custom")
    ?.setAttribute("aria-pressed", String(a.theme === "custom"));
}

export async function startTour(ctx, { replay = false, force = false } = {}) {
  if (cur) return;
  const c = (cur = {
    ctx,
    replay,
    keep: replay || force,
    ids: stepsFor(ctx.state),
    i: 0,
    beat: 0,
    choice: null,
    enter: true,
    timer: 0,
    root: document.createElement("div"),
    inert: [],
    prevFocus: document.activeElement,
  });
  try {
    await Promise.race([
      document.fonts?.ready,
      new Promise((r) => setTimeout(r, 300)),
    ]);
  } catch {}
  if (cur !== c) return;
  c.root.className = "tour";
  c.root.setAttribute("role", "dialog");
  c.root.setAttribute("aria-modal", "true");
  c.root.setAttribute("aria-label", t("tour.aria"));
  c.root.addEventListener("click", (e) => onClick(c, e));
  let frame = 0;
  c.root.addEventListener("input", (e) => {
    if (!e.target.matches?.(".tour-colorin") || frame) return;
    const v = e.target.value;
    frame = requestAnimationFrame(() => {
      frame = 0;
      globalThis.applyTheme?.({
        ...appearanceOf(ctx.state.settings),
        theme: "custom",
        accent: v,
      });
    });
  });
  c.root.addEventListener("change", async (e) => {
    if (!e.target.matches?.(".tour-colorin")) return;
    setLook(ctx, {
      ...appearanceOf(ctx.state.settings),
      theme: "custom",
      accent: e.target.value,
    });
    paintDots(c);
    await ctx.save({ render: false });
  });
  c.onKey = (e) => e.key === "Escape" && skip(ctx, { replay });
  c.onVis = () => c.root.classList.toggle("paused", document.hidden);
  document.addEventListener("keydown", c.onKey);
  document.addEventListener("visibilitychange", c.onVis);
  for (const el of [
    document.getElementById("app"),
    document.getElementById("tabs"),
  ])
    if (el) ((el.inert = true), c.inert.push(el));
  document.body.append(c.root);
  try {
    render(c);
  } catch (e) {
    closeTour();
    throw e;
  }
}
