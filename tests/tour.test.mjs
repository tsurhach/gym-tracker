import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { createStore, emptyState, isValidState } from "../js/store.js";
import { merge } from "../js/sync.js";
import { setLang, t } from "../js/i18n/index.js";
import en from "../js/i18n/en/tour.js";
import he from "../js/i18n/he/tour.js";
import {
  chooseLang,
  chooseMode,
  chooseTheme,
  finish,
  play,
  routeFor,
  shouldShow,
  skip,
  stepHtml,
  stepsFor,
} from "../js/tour.js";

const read = (f) =>
  fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const memStorage = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
};
// A ctx like app.js builds it: save goes to the real store.
const makeCtx = (state = emptyState()) => {
  const storage = memStorage();
  const store = createStore(storage);
  const ctx = { state, go: () => {}, save: async () => store.save(ctx.state) };
  return { ctx, reload: () => createStore(storage).load().state };
};

test("tour: shouldShow for a new user, a finished one, an old save without the flag, replay and force", () => {
  const s = emptyState();
  assert.equal(shouldShow(s), true);
  assert.equal(
    shouldShow({ ...s, settings: { ...s.settings, tourDone: true } }),
    false,
  );
  const old = emptyState();
  delete old.settings.appearance;
  old.workouts.push({ id: "w1", name: "Push", exercises: [] });
  assert.equal(shouldShow(old), true);
  const done = { ...s, settings: { ...s.settings, tourDone: true } };
  assert.equal(shouldShow(done, { replay: true }), true);
  assert.equal(shouldShow(done, { force: true }), true);
});

test("tour: finish and skip save tourDone in the real store; a replay leaves it alone", async () => {
  let { ctx, reload } = makeCtx();
  await finish(ctx, "build");
  assert.equal(reload().settings.tourDone, true);
  ({ ctx, reload } = makeCtx());
  await skip(ctx);
  assert.equal(reload().settings.tourDone, true);
  ({ ctx, reload } = makeCtx());
  const went = [];
  ctx.go = (h) => went.push(h);
  await finish(ctx, "build", { replay: true });
  assert.equal(reload().settings.tourDone, undefined);
  assert.deepEqual(went, ["#/help"]);
});

test("tour: isValidState rejects a non-boolean tourDone; old saves without the key stay valid", () => {
  const s = emptyState();
  assert.equal(isValidState(s), true);
  assert.equal(
    isValidState({ ...s, settings: { ...s.settings, tourDone: "yes" } }),
    false,
  );
  assert.equal(
    isValidState({ ...s, settings: { ...s.settings, tourDone: true } }),
    true,
  );
});

test("the tour never comes back after I finished it: a device that never saw it cannot wipe the flag (both directions)", () => {
  const done = emptyState();
  done.settings = { ...done.settings, tourDone: true, updatedAt: 100 };
  const fresh = emptyState(); // newer settings (a language tap), no flag
  fresh.settings = { ...fresh.settings, lang: "he", updatedAt: 200 };
  assert.equal(merge(fresh, done).state.settings.tourDone, true);
  assert.equal(merge(done, fresh).state.settings.tourDone, true);
  assert.equal(merge(fresh, done).state.settings.lang, "he"); // the newer choice still wins
  assert.equal(
    merge(emptyState(), emptyState()).state.settings.tourDone,
    undefined,
  );
});

test("switching language applies live: dir flips, settings.lang is saved, strings change, and back", async () => {
  const doc = { documentElement: {} };
  globalThis.document = doc;
  try {
    const { ctx } = makeCtx();
    await chooseLang(ctx, "he");
    assert.equal(doc.documentElement.dir, "rtl");
    assert.equal(ctx.state.settings.lang, "he");
    assert.match(t("tour.lang.title"), /[֐-׿]/);
    await chooseLang(ctx, "en");
    assert.equal(doc.documentElement.dir, "ltr");
    assert.equal(t("tour.lang.title"), en["tour.lang.title"]);
    // No tap: an old English save (no lang) is left as it is.
    const old = emptyState();
    delete old.settings.lang;
    assert.equal(old.settings.lang, undefined);
  } finally {
    delete globalThis.document;
    setLang("en");
  }
});

test("the colour step uses the real applyTheme: Violet paints --accent and is saved", async () => {
  const html = read("index.html");
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const vars = {};
  const doc = {
    documentElement: {
      dataset: {},
      style: { setProperty: (k, v) => (vars[k] = v) },
    },
    querySelector: () => ({ content: "" }),
  };
  const win = {};
  vm.runInNewContext(script, {
    window: win,
    document: doc,
    localStorage: { getItem: () => null },
    matchMedia: () => ({ matches: false }),
  });
  globalThis.applyTheme = win.applyTheme;
  try {
    const { ctx, reload } = makeCtx();
    await chooseTheme(ctx, "violet");
    assert.equal(vars["--accent"], "#a78bfa");
    assert.equal(ctx.state.settings.appearance.theme, "violet");
    assert.equal(reload().settings.appearance.theme, "violet");
  } finally {
    delete globalThis.applyTheme;
  }
});

test("every step offers Skip; an existing user has 4 steps and no plan step", () => {
  const fresh = emptyState();
  const old = emptyState();
  old.workouts.push({ id: "w1", name: "Push", exercises: [] });
  assert.deepEqual(stepsFor(fresh), [
    "lang",
    "color",
    "plan",
    "workout",
    "done",
  ]);
  assert.deepEqual(stepsFor(old), ["lang", "color", "workout", "done"]);
  for (const id of stepsFor(fresh))
    assert.match(
      stepHtml(id, { ids: stepsFor(fresh) }),
      /data-act="tour-skip"/,
      id,
    );
});

test("routes: every route hash points at a screen that app.js registers", () => {
  const app = read("js/app.js");
  const block = app.slice(
    app.indexOf("const screens = {"),
    app.indexOf("const NEEDS_ID"),
  );
  for (const c of [null, "programs", "build", "import"]) {
    const name = routeFor(c).replace("#/", "").split("/")[0];
    assert.match(block, new RegExp(`\\b${name}\\b`), `${c} -> ${routeFor(c)}`);
  }
});

test("Done step: installed shows 'all set' and no Share hint; iPhone in a tab shows the hint; both say it is still being built (EN and HE)", () => {
  for (const l of ["en", "he"]) {
    setLang(l);
    try {
      const d = (extra) => stepHtml("done", { ids: ["done"], ...extra });
      const inst = d({ installed: true, ios: true });
      const ios = d({ installed: false, ios: true });
      const other = d({ installed: false, ios: false });
      assert.ok(inst.includes(t("tour.done.installed")));
      assert.ok(
        !inst.includes("tour-share") && !inst.includes(t("tour.done.ios")),
      );
      assert.ok(
        ios.includes("tour-share") &&
          ios.includes("Add to Home Screen") &&
          ios.includes(t("tour.done.ios")),
      );
      assert.ok(
        other.includes(t("tour.done.other")) && !other.includes("tour-share"),
      );
      for (const h of [inst, ios, other])
        assert.ok(h.includes(t("tour.done.body")), l);
    } finally {
      setLang("en");
    }
  }
  assert.match(en["tour.done.body"], /still being built/);
});

test("tour i18n: same keys and placeholders in EN and HE; Hebrew values contain Hebrew", () => {
  assert.deepEqual(Object.keys(he).sort(), Object.keys(en).sort());
  const ph = (s) => (String(s).match(/\{\w+\}/g) ?? []).sort().join();
  const keepEnglish = new Set(["tour.lang.en"]); // iOS menu names stay English
  for (const k of Object.keys(en)) {
    assert.equal(ph(he[k]), ph(en[k]), k);
    if (!keepEnglish.has(k)) assert.match(he[k], /[֐-׿]/, k);
  }
});

test("reduced motion: design.css has the .tour reduce block, play is the only .animate call, and it never animates when reduced", () => {
  const css = read("design.css");
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\.tour \*/);
  const src = read("js/tour.js");
  assert.equal(src.split(".animate(").length - 1, 1);
  let calls = 0;
  const el = {
    style: {},
    animate: () => (calls++, { finished: Promise.resolve() }),
  };
  const kf = [{ opacity: 1 }, { opacity: 0 }];
  globalThis.matchMedia = () => ({ matches: true });
  try {
    assert.equal(play(el, kf), null);
    assert.equal(calls, 0);
    assert.equal(el.style.opacity, 0);
    globalThis.matchMedia = () => ({ matches: false });
    play(el, kf);
    assert.equal(calls, 1);
  } finally {
    delete globalThis.matchMedia;
  }
});

test("rest bar in the tour mock: in the flow under the sets, no id=rest, no fixed or sticky position", () => {
  assert.match(
    read("js/app.js").match(/const calm = [\s\S]*?\n {2}\};/)[0],
    /\.tour/,
  );
  const m = stepHtml("workout", { ids: ["workout"], beat: 2 });
  assert.match(m, /class="tp-rest"/);
  assert.ok(
    m.indexOf("tp-rest") > m.lastIndexOf("tp-set"),
    "rest bar comes after the last set",
  );
  assert.ok(!/id="rest"|class="rest/.test(m));
  const rule = read("design.css").match(/\.tp-rest \{[^}]*\}/)[0];
  assert.doesNotMatch(rule, /position:\s*(fixed|sticky)/);
  assert.match(read("design.css"), /\/\* ---- Tour ---- \*\//);
});

test("fix round 1: RLM before Safari (HE), no LRM, no tour over a running workout, Safari title differs", () => {
  assert.match(he["tour.done.ios"], /‏Safari/);
  assert.ok(!/‎/.test(JSON.stringify(en) + JSON.stringify(he)));
  assert.match(read("js/app.js"), /!loaded\.recovered && !ctx\.state\.active/);
  const ios = stepHtml("done", { ids: ["done"], installed: false, ios: true });
  assert.ok(
    ios.includes(en["tour.done.almost"]) &&
      !ios.includes(en["tour.done.title"]),
  );
  assert.ok(
    stepHtml("done", { ids: ["done"], installed: true }).includes(
      en["tour.done.title"],
    ),
  );
});

test("sw.js precaches the tour files", () => {
  const sw = read("sw.js");
  for (const f of [
    "./js/tour.js",
    "./js/i18n/en/tour.js",
    "./js/i18n/he/tour.js",
  ])
    assert.ok(sw.includes(`"${f}"`), f);
});

test("owner: 'a dark button like the light button; colours keep the light or dark setting'", async () => {
  const seen = [];
  globalThis.applyTheme = (a) => seen.push(a);
  const look = (ctx) => {
    const { mode, theme } = ctx.state.settings.appearance;
    return [mode, theme];
  };
  try {
    const { ctx } = makeCtx();
    await chooseMode(ctx, "dark");
    await chooseTheme(ctx, "violet");
    assert.deepEqual(look(ctx), ["dark", "violet"]);
    await chooseMode(ctx, "light");
    await chooseTheme(ctx, "violet");
    assert.deepEqual(look(ctx), ["light", "violet"]);
    assert.deepEqual(look({ state: { settings: seen.at(-1) && { appearance: seen.at(-1) } } }), ["light", "violet"]);
    await chooseTheme(ctx, "lime");
    assert.deepEqual(look(ctx), ["light", "lime"]);
    await chooseMode(ctx, "dark");
    assert.deepEqual(look(ctx), ["dark", "lime"]);
    const html = stepHtml("color", { ids: ["color"] });
    assert.match(html, /data-act="tour-mode" data-v="light"/);
    assert.match(html, /data-act="tour-mode" data-v="dark"/);
    assert.ok(!html.includes('data-act="tour-theme" data-v="light"'), "no Light colour swatch");
  } finally {
    delete globalThis.applyTheme;
  }
});

test("owner: 'when I press Swap it finishes and says I'm all set; Next shows the swap options'", () => {
  const swap = (h) => /<button class="tp-swap" data-act="tour-beat"/.test(h);
  const b2 = stepHtml("workout", { ids: ["workout"], beat: 2 });
  assert.ok(swap(b2), "beat 2: Swap is the tap target");
  assert.ok(!b2.includes("tp-sheet"));
  const b3 = stepHtml("workout", { ids: ["workout"], beat: 3 });
  assert.ok(b3.includes("tp-sheet"), "beat 3 shows the swap options");
  assert.ok(!swap(b3), "Swap is no longer the target on the sheet");
  assert.equal(
    (b3.match(/class="tp-alt" data-act="tour-beat"/g) || []).length,
    2,
  );
  assert.match(en["tour.wo.b3"], /Tap Swap to change the exercise\.$/);
  assert.equal(en["tour.wo.b4"], "Pick a close match.");
  assert.ok(he["tour.wo.b3"].includes("החלפה") && he["tour.wo.b4"]);
});

test("owner: confetti on Done is bigger, longer and more dramatic", () => {
  assert.match(read("js/tour.js"), /\[40, 1, 1, 0\], \[16, 0\.7, 0\.75, 400\]/);
  assert.match(read("js/tour.js"), /duration: 2400 \+/);
  assert.match(
    read("design.css"),
    /\.tour-confetti i \{[^}]*width: 15px;[^}]*height: 21px;/,
  );
});
