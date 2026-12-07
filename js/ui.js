import { round2 } from "./logic.js";
import { fmtDate as fmtDateLang, t } from "./i18n/index.js";

const ENT = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

// Escape any user or imported text before it goes into HTML.
export const esc = (text) =>
  String(text ?? "").replace(/[&<>"']/g, (c) => ENT[c]);

// Picture files for a library exercise: 0, 1 or 2 drawings (ext defaults to svg). `img` = borrow another exercise's drawing folder.
export const exImageUrls = (ex) =>
  Array.from(
    { length: ex?.images ?? 0 },
    (_, i) => `./img/ex/${encodeURIComponent(ex.img ?? ex.id)}/${i}.${ex.ext ?? "svg"}`,
  );

// Every distinct drawing URL in the library (the same list the service worker downloads).
export const allPictureUrls = (library) => [...new Set(library.flatMap(exImageUrls))];

// The written how-to, a compact block under the picture. Only when the setting is on (missing = off).
export const howtoHtml = (ex, settings) =>
  settings?.showHowTo === true && ex?.howto
    ? `<div class="howto muted small"><b>${t("ui.howto")}</b><br />${esc(ex.howto)}</div>`
    : "";

// 2 pictures cross-fade, 1 stays still, 0 gives "". The optional hint sits under the picture.
export function photoHtml(ex) {
  const urls = exImageUrls(ex);
  if (!urls.length) return "";
  const imgs = urls
    .map((u, i) => `<img class="${i ? "b" : "a"}" src="${u}" alt="" width="4" height="3" decoding="async" />`)
    .join("");
  const hint = ex.hint ? `<p class="muted small photo-hint">${esc(ex.hint)}</p>` : "";
  return `<div class="photo${urls.length === 1 ? " still" : ""}">${imgs}</div>${hint}`;
}

// Movement: once both drawings have loaded, however late, the one visible picture swaps its file between
// frame 1 and frame 2 every 1.2 s (frame 2's own <img> is never shown, so iPhone never has a hidden drawing to
// drop: owner, 6 Dec "the second picture isn't loading"). Until then frame 1 stays still. No swap with Reduce Motion. A drawing that errors
// (retried after 2 s) or has not loaded after 8 s is requested again as the same URL plus ?r=<n>, up to 3
// times, 8 s apart; the service worker ignores the query. The retries stop when the box leaves the page.
// Not img.decode(): WebKit never settles it for SVG (bug 198527).
export function armPhotos(root) {
  for (const box of root.querySelectorAll(".photo:not(.still)")) {
    const loaded = (img) =>
      img.complete
        ? Promise.resolve()
        : new Promise((resolve) => {
            const base = img.src;
            let tries = 0;
            let timer;
            const retry = () => {
              if (box.isConnected === false || tries >= 3) return;
              img.src = `${base}?r=${++tries}`;
              timer = setTimeout(retry, 8000);
            };
            img.addEventListener("load", () => (clearTimeout(timer), resolve()), { once: true });
            img.addEventListener("error", () => (clearTimeout(timer), (timer = setTimeout(retry, 2000))));
            timer = setTimeout(retry, 8000);
          });
    const [a, b] = box.querySelectorAll("img");
    Promise.all([a, b].map(loaded)).then(() => {
      box.classList.add("ready");
      if (globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
      const files = [a.src, b.src];
      let k = 0;
      const iv = setInterval(() => {
        if (box.isConnected === false) return clearInterval(iv);
        a.src = files[(k = 1 - k)];
      }, 1200);
      iv?.unref?.();
    });
  }
}

// Start downloading every picture of these exercises (a workout that is starting), so each exercise screen
// finds both frames already on the phone. Best effort; the service worker keeps what arrives.
export function preloadPictures(ids, lookup, Img = globalThis.Image) {
  try {
    for (const id of ids)
      for (const u of exImageUrls(lookup(id))) {
        const im = new Img();
        im.src = u;
      }
  } catch {}
}

// 57.5 -> "57.5", 50 -> "50", 1.25 -> "1.25"
export const fmtKg = (n) => String(round2(Number(n)));

// "Thu 12 Nov" (local time)
export const fmtDate = fmtDateLang;

// The DOM is only touched inside functions below, so this file imports cleanly in Node.

let bannerTimer = 0;

// One banner at a time. sticky: stays until dismissed. kind: "error" | "ok".
export function showBanner(text, { sticky = false, kind = "error" } = {}) {
  const el = document.getElementById("banner");
  clearTimeout(bannerTimer);
  el.className = kind === "ok" ? "ok" : "";
  el.replaceChildren();
  const msg = document.createElement("span");
  msg.textContent = text;
  const close = document.createElement("button");
  close.className = "icon-btn";
  close.setAttribute("aria-label", t("ui.dismiss"));
  close.textContent = "✕";
  close.onclick = () => (el.hidden = true);
  el.append(msg, close);
  el.hidden = false;
  if (!sticky) bannerTimer = setTimeout(() => (el.hidden = true), 7000);
}

// A short notice with one OK button. `lines` are paragraphs. Resolves when closed.
export function infoSheet(lines) {
  return new Promise((resolve) => {
    const scrim = document.createElement("div");
    scrim.className = "scrim";
    const sheet = document.createElement("div");
    sheet.className = "sheet";
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    for (const l of lines) {
      const p = document.createElement("p");
      p.textContent = l;
      sheet.append(p);
    }
    const ok = document.createElement("button");
    ok.className = "btn btn-primary";
    ok.textContent = t("ui.ok");
    const done = () => (scrim.remove(), resolve());
    ok.onclick = done;
    scrim.onclick = (e) => e.target === scrim && done();
    sheet.append(ok);
    scrim.append(sheet);
    document.body.append(scrim);
    ok.focus();
  });
}

// In-page replacement for window.confirm. Resolves true on confirm, false otherwise.
export function confirmSheet(
  message,
  confirmLabel = t("ui.confirm"),
  cancelLabel = t("ui.cancel"),
  { danger = false } = {},
) {
  return new Promise((resolve) => {
    const scrim = document.createElement("div");
    scrim.className = "scrim";
    const sheet = document.createElement("div");
    sheet.className = "sheet";
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    const p = document.createElement("p");
    p.textContent = message;
    const ok = document.createElement("button");
    ok.className = danger ? "btn btn-warn" : "btn btn-primary";
    ok.textContent = confirmLabel;
    const no = document.createElement("button");
    no.className = "btn";
    no.textContent = cancelLabel;
    sheet.append(p, ok, no);
    scrim.append(sheet);

    const done = (v) => {
      document.removeEventListener("keydown", onKey);
      scrim.remove();
      resolve(v);
    };
    const onKey = (e) => e.key === "Escape" && done(false);
    ok.onclick = () => done(true);
    no.onclick = () => done(false);
    scrim.onclick = (e) => e.target === scrim && done(false);
    document.addEventListener("keydown", onKey);
    document.body.append(scrim);
    no.focus();
  });
}

// Android Back (gesture or button) closes an open sheet or picker instead of leaving the screen behind it.
// Opening one adds a history step on the same URL; Back pops it and sends Escape, which every sheet closes on.
// A sheet closed by tapping removes its step again, unless the app moved to another screen meanwhile.
// iPhone Home Screen apps have no Back, so nothing changes there.
const SHEET = "body > .scrim, body > .overlay";
export function armBackClose(win = window, doc = document) {
  let openedAt = null;
  new win.MutationObserver(() => {
    const open = !!doc.querySelector(SHEET);
    if (open && openedAt === null) {
      openedAt = win.location.href;
      win.history.pushState({ sheet: 1 }, "");
    } else if (!open && openedAt !== null) {
      const same = win.location.href === openedAt && win.history.state?.sheet;
      openedAt = null;
      if (same) win.history.back();
    }
  }).observe(doc.body, { childList: true });
  win.addEventListener("popstate", () => {
    if (openedAt !== null && doc.querySelector(SHEET)) {
      openedAt = null; // this Back already removed the step
      doc.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    }
  });
}

// Same phone check the tour always used (iPad on iPadOS 13+ reports as a Mac with touch).
export const isIos = (nav = globalThis.navigator) => {
  const ua = nav?.userAgent ?? "";
  return /iP(hone|ad|od)/.test(ua) || (nav?.maxTouchPoints > 1 && /Mac/.test(ua));
};

// Chrome's install prompt, kept here once. Only set when the browser offers it; cleared after use or install.
let deferred = null;
export const setInstallPrompt = (e) => (deferred = e);
export const installBtnHtml = (e = deferred) =>
  e ? `<button class="btn btn-primary" data-act="install">${t("install.btn")}</button>` : "";
export async function runInstall() {
  const e = deferred;
  deferred = null;
  await e?.prompt?.();
}
