import { AREAS, CHOICES, NOTE_MAX, STATUS, TEXTS, TRIED, cleanAnswers, isComplete } from "./feedbackform.js";
import { lang, ltr, t } from "./i18n/index.js";
import { SERVER } from "./push.js";
import { isInstalled } from "./screens/help.js";
import { esc, isIos, showBanner } from "./ui.js";
import { runningVersion } from "./update.js";

// The feedback page. It opens by itself on every use until it was sent (never during a workout, the tour or on top of
// another sheet), and stays reachable from Settings. Kept outside the app data, so it never touches a backup or a sync:
// { done: ms (sent), id: random, draft: answers so far, pending: answers not delivered yet }.
export const FEEDBACK_KEY = "gymtracker.feedback";
export const NEW_USE_MS = 30 * 60 * 1000; // back after this long counts as a new use; a quick look at another app does not
const CALM = ["#/today", "#/history", "#/muscles", "#/plan", "#/settings"];

const isObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
export function readMem(storage = globalThis.localStorage) {
  try {
    const m = JSON.parse(storage.getItem(FEEDBACK_KEY));
    return isObj(m) ? m : {};
  } catch {
    return {};
  }
}
function writeMem(patch, storage = globalThis.localStorage) {
  const m = { ...readMem(storage), ...patch };
  for (const k of Object.keys(m)) if (m[k] === undefined) delete m[k];
  try {
    storage.setItem(FEEDBACK_KEY, JSON.stringify(m));
    return true;
  } catch {
    return false;
  }
}

// Should it open by itself now? `hash` is the screen, `busy` = something else is open or being typed.
export const shouldAsk = (state, mem, { hash = "#/today", busy = false } = {}) =>
  !mem.done && state.settings.tourDone === true && state.workouts.length > 0 && !state.active && !busy && CALM.includes(hash || "#/today");

const newId = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

// Sends what is waiting. Resolves true when nothing is left to send; on any failure it stays on the phone for the next app start.
export async function sendPending({ storage = globalThis.localStorage, fetchFn = (...a) => fetch(...a) } = {}) {
  const { id, pending } = readMem(storage);
  if (!pending || !id) return true;
  try {
    const r = await fetchFn(`${SERVER}/feedback`, { method: "POST", headers: { "content-type": "text/plain" }, body: JSON.stringify({ id, ...pending }) });
    if (!r.ok) return false;
  } catch {
    return false;
  }
  // Changed and sent again meanwhile: the newer answers are still waiting.
  if (JSON.stringify(readMem(storage).pending) === JSON.stringify(pending)) writeMem({ pending: undefined }, storage);
  return true;
}

// Saves the answers on the phone first, then tries to deliver them. The same id is used every time, so sending again replaces the old answer.
export async function submit(answers, { storage = globalThis.localStorage, fetchFn, version = null, now = Date.now() } = {}) {
  const a = cleanAnswers(answers);
  if (!isComplete(a)) return "incomplete";
  const pending = { answers: a, version, lang: lang() };
  const kept = writeMem({ done: now, id: readMem(storage).id ?? newId(), draft: a, pending }, storage);
  if (!kept) return "failed";
  return (await sendPending({ storage, fetchFn })) ? "sent" : "waiting";
}

// Things the phone already knows are filled in; the person can change them.
export function prefill(state, { ios = isIos(), android = /Android/i.test(globalThis.navigator?.userAgent ?? ""), installed = isInstalled() } = {}) {
  const n = state.sessions.length;
  return {
    phone: ios ? "iphone" : android ? "android" : undefined,
    home: installed ? "yes" : undefined,
    workouts: n > 3 ? "4+" : n > 1 ? "2-3" : String(n),
  };
}

// ---------- the page ----------

const chip = (q, v, on, label) => `<button type="button" class="chip" data-q="${q}" data-v="${v}" aria-pressed="${on}">${/^\d/.test(label) ? ltr(esc(label)) : esc(label)}</button>`;
const group = (q, title, html, cls = "chips") => `<div class="${cls}" data-g="${q}" role="group" aria-label="${esc(title)}">${html}</div>`;
const scale = (q, title, cur, low, high) =>
  `${group(q, title, CHOICES.overall.map((v) => chip(q, v, cur === v, v)).join(""), "seg")}
  <div class="rate-ends muted small"><span>${t(low)}</span><span>${t(high)}</span></div>`;
const choice = (k, a, hint = "") =>
  `<div class="card fb-q"><b>${t(`fb.${k}`)}</b>${hint}${group(k, t(`fb.${k}`), CHOICES[k].map((v) => chip(k, v, a[k] === v, t(`fb.${k}.${v}`))).join(""))}</div>`;
const area = (q, title, cur, max) =>
  `<label class="fb-text"><span>${t(title)}</span><textarea data-t="${q}" dir="auto" rows="3" maxlength="${max}">${esc(cur ?? "")}</textarea></label>`;
const line = (k, a) =>
  `<label class="fb-text"><span>${t(`fb.${k}`)}</span><input data-t="${k}" dir="auto" maxlength="${TEXTS[k]}" value="${esc(a[k] ?? "")}" /></label>`;

export function formHtml(a) {
  const areas = a.areas ?? {};
  return `<div class="overlay-head"><h1 class="title">${t("fb.title")}</h1>
      <button type="button" class="icon-btn" data-fb="close" aria-label="${t("fb.notNow")}">✕</button></div>
    <p class="muted fb-gap">${t("fb.lead")}</p>
    <div class="card fb-q"><b>${t("fb.overall")}</b>${scale("overall", t("fb.overall"), a.overall, "fb.overall.low", "fb.overall.high")}
      <p class="fb-err small" data-err role="alert" hidden>${t("fb.needRating")}</p></div>
    ${choice("keep", a)}
    <div class="card fb-q"><b>${t("fb.tried")}</b><p class="muted small">${t("fb.tried.hint")}</p>
      ${group("tried", t("fb.tried"), TRIED.map((k) => chip("tried", k, !!a.tried?.includes(k), t(`fb.tried.${k}`))).join(""))}</div>
    <h2>${t("fb.areas")}</h2>
    <p class="muted small">${t("fb.areas.hint")}</p>
    ${AREAS.map((k) => {
      const x = areas[k] ?? {};
      const title = t(`fb.area.${k}`);
      return `<details class="card sec"${areas[k] ? " open" : ""}><summary><span class="fb-area">${title}</span></summary><div class="sec-body fb-q">
        <b>${t("fb.how")}</b>${group(`${k}.status`, `${title}: ${t("fb.how")}`, STATUS.map((v) => chip(`${k}.status`, v, x.status === v, t(`fb.status.${v}`))).join(""))}
        <b>${t("fb.easy")}</b>${scale(`${k}.ease`, `${title}: ${t("fb.easy")}`, x.ease, "fb.easy.low", "fb.easy.high")}
        ${area(`${k}.note`, "fb.note", x.note, NOTE_MAX)}</div></details>`;
    }).join("")}
    <h2>${t("fb.next")}</h2>
    <p class="muted small">${t("fb.next.hint")}</p>
    ${choice("badges", a)}${choice("social", a)}
    <div class="card fb-q">${area("weekly", "fb.weekly", a.weekly, TEXTS.weekly)}${area("wish", "fb.wish", a.wish, TEXTS.wish)}</div>
    <h2>${t("fb.you")}</h2>
    ${choice("phone", a)}${choice("home", a)}${choice("workouts", a)}
    <div class="card fb-q">${line("name", a)}${line("ios", a)}</div>
    <p class="muted small fb-gap">${t("fb.privacy")}</p>
    <button type="button" class="btn btn-primary" data-fb="send">${t("fb.send")}</button>
    <button type="button" class="btn" data-fb="close">${t("fb.notNow")}</button>`;
}

// Records one tap or typed text in the answers. Tapping the chosen one again clears it.
export function setAnswer(a, q, v, { typed = false } = {}) {
  const [k, sub] = q.split(".");
  if (k === "tried" && !typed) {
    const s = new Set(a.tried ?? []);
    if (!s.delete(v)) s.add(v);
    a.tried = [...s];
    return;
  }
  const o = sub ? ((a.areas ??= {})[k] ??= {}) : a;
  const f = sub ?? k;
  if (!typed && o[f] === v) delete o[f];
  else o[f] = v;
}
const pressed = (a, q, v) => {
  const [k, sub] = q.split(".");
  return k === "tried" ? !!a.tried?.includes(v) : (sub ? a.areas?.[k]?.[sub] : a[k]) === v;
};

export function openFeedback(ctx) {
  if (document.querySelector("[data-feedback]")) return;
  const a = readMem().draft ?? prefill(ctx.state);
  const back = document.activeElement;
  const root = document.createElement("div");
  root.className = "overlay";
  root.dataset.feedback = "";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", t("fb.title"));
  root.innerHTML = `<div class="overlay-inner">${formHtml(a)}</div>`;

  const close = () => {
    document.removeEventListener("keydown", onKey);
    root.remove();
    back?.focus?.({ preventScroll: true });
  };
  // Closing only lasts for this use: it opens again next time, with what was filled in, until it is sent.
  const onKey = (e) => e.key === "Escape" && close();
  document.addEventListener("keydown", onKey);
  root.addEventListener("input", (e) => {
    const q = e.target.dataset?.t;
    if (!q) return;
    setAnswer(a, q, e.target.value, { typed: true });
    writeMem({ draft: a }); // the app may be closed or updated half way
  });
  root.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.fb === "close") return close();
    if (b.dataset.fb === "send") {
      const err = root.querySelector("[data-err]");
      if (!isComplete(cleanAnswers(a))) {
        err.hidden = false;
        err.parentNode.scrollIntoView({ block: "center" });
        err.parentNode.querySelector("button").focus({ preventScroll: true });
        return;
      }
      b.disabled = true;
      const r = await submit(a, { version: await runningVersion() });
      if (r === "failed") {
        b.disabled = false;
        return showBanner(t("fb.failed"), { sticky: true });
      }
      close();
      showBanner(t(r === "sent" ? "fb.sent" : "fb.waiting"), { kind: "ok" });
      return;
    }
    const q = b.dataset.q;
    if (!q) return;
    setAnswer(a, q, b.dataset.v);
    for (const c of b.parentNode.children) c.setAttribute("aria-pressed", String(pressed(a, q, c.dataset.v)));
    if (q === "overall") root.querySelector("[data-err]").hidden = true;
    writeMem({ draft: a });
  });
  document.body.append(root);
  root.querySelector("h1").tabIndex = -1;
  root.querySelector("h1").focus({ preventScroll: true });
}

export const isNewUse = (hiddenAt, now) => hiddenAt !== null && now - hiddenAt >= NEW_USE_MS;

// iPhone keeps a closed-looking app alive for days, so coming back after a while asks too, not only a fresh start.
export function askOnReturn(ctx) {
  let hiddenAt = null;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (isNewUse(hiddenAt, Date.now())) maybeAskFeedback(ctx);
  });
}

// Called when the app starts and when it is used again after a while.
export function maybeAskFeedback(ctx) {
  const el = document.activeElement;
  const busy = document.hidden || /^(INPUT|TEXTAREA|SELECT)$/.test(el?.tagName ?? "") || !!document.querySelector(".tour, body > .scrim, body > .overlay");
  if (shouldAsk(ctx.state, readMem(), { hash: location.hash, busy })) openFeedback(ctx);
}
