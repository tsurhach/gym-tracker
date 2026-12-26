import { appearanceOf, createStore } from "./store.js";
import { libraryView, noteGoal } from "./logic.js";
import { fixTimedPlans, linkCustomsToLibrary } from "./migrate.js";
import { allMediaKeys } from "./media.js";
import { armBackClose, setInstallPrompt, confirmSheet, esc, preloadPictures, showBanner } from "./ui.js";
import * as setup from "./screens/setup.js";
import * as plan from "./screens/plan.js";
import * as settings from "./screens/settingstab.js";
import * as today from "./screens/today.js";
import * as workout from "./screens/workout.js";
import * as exercise from "./screens/exercise.js";
import * as history from "./screens/history.js";
import * as muscles from "./screens/muscles.js";
import * as weight from "./screens/weight.js";
import * as planimport from "./screens/planimport.js";
import * as help from "./screens/help.js";
import * as rest from "./rest.js";
import { checkOnForeground, reloadOnUpdate } from "./update.js";
import { SYNC_ENABLED, createSync } from "./sync.js";
import * as sync from "./screens/sync.js";
import * as people from "./screens/people.js";
import * as person from "./screens/person.js";
import { createShare } from "./share.js";
import { createCalSync } from "./calendar.js";
import * as passkey from "./passkey.js";
import { applyLang, exHint, exHowto, heEnabled, setExHe, t } from "./i18n/index.js";
import { closeTour, shouldShow, startTour } from "./tour.js";
import { maybeAskFeedback, sendPending } from "./feedback.js";

function storeError(info) {
  try {
    localStorage.setItem("gymtracker.lastError", JSON.stringify({ at: Date.now(), info }));
  } catch {}
}
window.addEventListener("error", (e) => storeError(`${e.message}\n${e.filename}:${e.lineno}`));
window.addEventListener("unhandledrejection", (e) => storeError(`${e.reason?.message ?? e.reason}\n${String(e.reason?.stack ?? "").split("\n").slice(0, 4).join("\n")}`));

const screens = {
  today,
  workout,
  exercise,
  history,
  progress: { render: history.renderProgress },
  muscles,
  weight,
  plan: { render: plan.renderPlan },
  settings,
  setup,
  import: planimport,
  help,
  ...(SYNC_ENABLED ? { sync, people, person, join: { render: people.renderJoin } } : {}),
};
const NEEDS_ID = new Set(["exercise", "progress", "person", "join"]);
const NO_TABS = new Set(["setup", "workout", "exercise"]);
const TAB_OF = {
  workout: "today",
  exercise: "today",
  progress: "history",
  muscles: "history",
  weight: "today",
  setup: "plan",
  import: "plan",
  help: "settings",
  sync: "settings",
  people: "settings",
  person: "settings",
  join: "settings",
};

// Tab labels live in index.html as English fallback; set them from the current language.
export function applyTabs() {
  const nav = document.getElementById("tabs");
  nav.setAttribute("aria-label", t("tab.aria"));
  const label = { today: t("tab.today"), history: t("tab.history"), plan: t("tab.plan"), settings: t("tab.settings") };
  for (const a of nav.querySelectorAll("a[data-tab]")) a.querySelector("span").textContent = label[a.dataset.tab];
}

function parseHash(hash) {
  try {
    const [name, id] = hash
      .replace(/^#\/?/, "")
      .split("/")
      .map(decodeURIComponent);
    if (!screens[name] || (NEEDS_ID.has(name) && !id)) return null;
    return { name, id, key: hash };
  } catch {
    return null;
  }
}

function browserStorage() {
  try {
    return localStorage;
  } catch {
    // Storage blocked (private mode): behave as unreadable and unsaveable.
    const fail = () => {
      throw new Error("storage unavailable");
    };
    return { getItem: fail, setItem: fail };
  }
}

// Sync (hidden unless SYNC_ENABLED). A pulled merge is applied only on a calm screen with no input
// focused, or on the next navigation (which redraws anyway), so typing is never lost to a redraw.
function startSync(ctx, store, render) {
  const calm = () => {
    const tag = document.activeElement?.tagName;
    const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || document.activeElement?.isContentEditable;
    return ["#/today", "#/history", "#/muscles"].includes(location.hash || "#/today") && !typing && !document.querySelector(".sheet") && !document.querySelector(".tour");
  };
  const s = createSync({
    getState: () => ctx.state,
    setState: (state) => {
      ctx.state = state;
      store.save(state, { resetSnapshot: true });
    },
    saveMedia: (media) => {
      ctx.state.mediaRefs = media;
      store.save(ctx.state); // normal save (stamps edits), no redraw
    },
    isSafe: calm,
    applied: () => {
      if (ctx.state.settings.tourDone) closeTour({ silent: true }); // finished on the other phone
      applyLang(ctx.state.settings); // a language change from the other phone
      globalThis.applyTheme?.(appearanceOf(ctx.state.settings)); // and a look change
      render();
      showBanner(t("app.updated"), { kind: "ok" });
    },
    storage: browserStorage(),
    passkey,
    afterSync: () => ctx.share.publish(), // sharing: send what changed to the people allowed to see it
    signedOut: () => ctx.share.forget(),
  });
  ctx.sync = s;
  ctx.share = createShare({ link: s.link, getState: () => ctx.state, storage: browserStorage() });
  // Navigation redraws anyway: merge first so the new screen shows the combined data.
  window.addEventListener("hashchange", () => s.applyHeld(true));
  setInterval(() => s.hasHeld() && s.applyHeld(), 5000);
  document.addEventListener("visibilitychange", () => (document.hidden ? s.flush() : s.syncNow()));
  s.syncNow();
}

async function main() {
  const app = document.getElementById("app");
  const tabs = document.getElementById("tabs");

  let library;
  try {
    library = await (await fetch("./data/exercises.json")).json();
  } catch {
    app.textContent = t("app.noLibrary");
    return;
  }
  try {
    const tags = await (await fetch("./data/exercise-tags.json")).json(); // region + pattern per id, used to rank swap suggestions
    for (const e of library) Object.assign(e, tags[e.id]);
  } catch {}
  const byId = new Map(library.map((e) => [e.id, e]));
  if (heEnabled()) {
    try {
      setExHe(await (await fetch("./data/exercises.he.json")).json()); // Hebrew names, aliases, how-to (search works in both languages)
    } catch {}
  }

  const store = createStore(browserStorage());
  const loaded = store.load();
  applyLang(loaded.state.settings);
  if (loaded.kept && !loaded.recovered && !loaded.state.settings.timedFixed) {
    fixTimedPlans(loaded.state, library);
    store.save(loaded.state);
  }
  // Customs an import made from a near-miss name become the library exercise (once; skipped if media is unreadable).
  if (loaded.kept && !loaded.recovered && loaded.state.customExercises.length) {
    try {
      const keys = new Set(await allMediaKeys());
      const links = linkCustomsToLibrary(loaded.state, library, keys);
      if (links.length && store.save(loaded.state)) {
        const list = links.slice(0, 5).map((l) => t("app.linkedItem", { from: l.from, to: l.to })).join(", ");
        const more = links.length > 5 ? t("app.linkedMore", { n: links.length - 5 }) : "";
        showBanner(t("app.linked", { n: links.length, list, more }), { sticky: true, kind: "ok" });
      }
    } catch {}
  }
  if (loaded.kept && !loaded.recovered && noteGoal(loaded.state)) store.save(loaded.state);
  let blocked = false; // unreadable data that could not be set aside: no save until confirmed

  const ctx = {
    state: loaded.state,
    library,
    params: {},
    lookup(id) {
      const e =
        byId.get(id) ?? ctx.state.customExercises.find((c) => c.id === id);
      return e && { ...libraryView(e, byId), hint: exHint(e.id, e.hint), howto: exHowto(e.id, e.howto) };
    },
    go(hash) {
      location.hash = hash;
    },
    // Resolves true only when the store actually saved.
    // { render: false } saves without redrawing (used when the page is being hidden).
    async save({ render: redraw = true, resetSnapshot = false } = {}) {
      if (blocked && !(await askOverwrite())) {
        showBanner(t("app.notSaved"), {
          sticky: true,
        });
        if (redraw) render();
        return false;
      }
      blocked = false;
      noteGoal(ctx.state);
      const saved = store.save(ctx.state, { resetSnapshot });
      if (!saved) {
        showBanner(
          t("app.saveFailed"),
          { sticky: true },
        );
      }
      if (saved) ctx.sync?.changed(); // schedules a push; never awaited, never redraws
      if (saved) ctx.cal?.changed(); // calendar feed: sends only if its content changed
      if (redraw) render();
      return saved;
    },
  };

  const askOverwrite = () =>
    confirmSheet(
      t("app.overwriteAsk"),
      t("app.overwrite"),
      t("app.notNow"),
    );

  let lastKey = null;
  function render() {
    const route = parseHash(location.hash);
    if (!route) return location.replace("#/today");
    if (
      route.name === "today" &&
      !ctx.state.workouts.length &&
      !ctx.state.active
    )
      return location.replace("#/setup");
    ctx.params = { id: route.id };
    const y = route.key === lastKey ? window.scrollY : 0;
    lastKey = route.key;

    const root = document.createElement("div");
    app.replaceChildren(root);
    try {
      screens[route.name].render(root, ctx);
    } catch (err) {
      console.error(err);
      const info = `${route.name}: ${err?.message ?? err}\n${String(err?.stack ?? "").split("\n").slice(0, 4).join("\n")}`;
      storeError(info);
      root.innerHTML = `<p>${t("app.screenError")}</p>
        <pre class="muted small" style="white-space:pre-wrap;user-select:text">${esc(info)}</pre>
        <button class="btn" data-act="copy-err">${t("app.copyError")}</button>
        <button class="btn btn-primary" data-act="reload">${t("app.reload")}</button>`;
      root.querySelector("[data-act=copy-err]").onclick = () => navigator.clipboard?.writeText(info).catch(() => {});
      root.querySelector("[data-act=reload]").onclick = () => location.reload();
    }

    applyTabs();
    const noTabs = NO_TABS.has(route.name);
    tabs.hidden = noTabs;
    document.body.classList.toggle("no-tabs", noTabs);
    const active = TAB_OF[route.name] ?? route.name;
    for (const a of tabs.querySelectorAll("a")) {
      if (a.dataset.tab === active) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    }
    window.scrollTo(0, y);
    rest.sync(route.name, ctx);
  }

  if (loaded.recovered && loaded.kept) {
    showBanner(
      t("app.recovered"),
      { sticky: true },
    );
  } else if (loaded.recovered) {
    blocked = true;
    askOverwrite().then((ok) => {
      if (ok) blocked = false;
      else
        showBanner(
          t("app.unreadable"),
          { sticky: true },
        );
    });
  }

  ctx.cal = createCalSync({ getState: () => ctx.state, storage: browserStorage(), onRefused: () => showBanner(t("app.calRefused"), { sticky: true }) });
  if (SYNC_ENABLED) startSync(ctx, store, () => (ctx.cal.changed(), render())); // sync may bring new calendar keys or days
  ctx.cal.changed(); // app start: send if the feed is out of date or old
  // First-run tour: once (?tour=1 forces it). With sync on, wait up to 2 s for the first sync so a tour finished on the other phone is not shown again.
  if (!loaded.recovered && !ctx.state.active) {
    const force = /[?&]tour=1(&|$)/.test(location.search);
    const go = () => (shouldShow(ctx.state, { force }) ? startTour(ctx, { force }) : maybeAskFeedback(ctx));
    if (ctx.sync?.active()) Promise.race([ctx.sync.syncNow(), new Promise((r) => setTimeout(r, 2000))]).catch(() => {}).then(go);
    else go();
  }
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    setInstallPrompt(e);
  });
  window.addEventListener("appinstalled", () => setInstallPrompt(null));
  window.addEventListener("hashchange", render);
  armBackClose();
  render();
  // The feedback page: once per phone, on the next calm moment. Answers given offline are sent now.
  if (!loaded.recovered) document.addEventListener("visibilitychange", () => maybeAskFeedback(ctx));
  sendPending();
  // A workout is already running (app reopened): make sure its pictures are on the phone.
  if (ctx.state.active && ctx.state.settings.showPhotos !== false) preloadPictures(ctx.state.active.entries.map((e) => e.exerciseId), ctx.lookup);
  // Ask the browser not to evict our data; the answer does not matter.
  try {
    navigator.storage?.persist?.()?.catch?.(() => {});
  } catch {}
}

// Offline support: https always; localhost only with ?sw=1 so dev servers never serve a stale shell.
if (
  "serviceWorker" in navigator &&
  (location.protocol === "https:" ||
    (location.hostname === "localhost" && location.search.includes("sw=1")))
) {
  reloadOnUpdate(!!navigator.serviceWorker.controller);
  navigator.serviceWorker
    .register("./sw.js")
    .then((reg) => {
      checkOnForeground(reg);
      return navigator.serviceWorker.ready;
    })
    .then((reg) => reg.active.postMessage("cache-images"))
    .catch(() => {});
}

main();
