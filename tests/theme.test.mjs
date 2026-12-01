import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { emptyState } from "../js/store.js";

const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

// Run the inline startup script against a fake page; returns what it picked.
function boot(localStorage, light = false) {
  const metas = {};
  const vars = {};
  const doc = {
    documentElement: {
      dataset: {},
      style: { setProperty: (k, v) => (vars[k] = v) },
    },
    querySelector: (q) => (metas[q] ??= { content: "" }),
  };
  const win = {};
  vm.runInNewContext(script, {
    window: win,
    document: doc,
    localStorage,
    matchMedia: () => ({ matches: light }),
  });
  return { theme: doc.documentElement.dataset.theme, metas, vars, win, doc };
}
const store = (v) => ({ getItem: () => v });
const withApp = (appearance) =>
  JSON.stringify({
    ...emptyState(),
    settings: { ...emptyState().settings, appearance },
  });

test("theme: default is dark Lime, and stays so for missing or corrupt storage", () => {
  assert.deepEqual(emptyState().settings.appearance, {
    mode: "dark",
    theme: "lime",
    accent: "#c8f04a",
  });
  for (const v of [
    null,
    JSON.stringify(emptyState()),
    "{not json",
    '{"version":1}',
    JSON.stringify({ settings: {} }),
  ]) {
    const b = boot(store(v));
    assert.equal(b.theme, "dark");
    assert.equal(b.vars["--accent"], "#c8f04a");
    assert.equal(b.vars["--bg"], "#0f1115");
  }
  assert.equal(
    boot({
      getItem: () => {
        throw new Error("blocked");
      },
    }).theme,
    "dark",
  );
  assert.equal(boot(undefined).theme, "dark");
});

test("theme: saved mode is applied, auto follows the phone, meta tags follow the background", () => {
  assert.equal(
    boot(store(withApp({ mode: "light", theme: "lime" }))).theme,
    "light",
  );
  assert.equal(
    boot(store(withApp({ mode: "dark", theme: "lime" })), true).theme,
    "dark",
  );
  assert.equal(
    boot(store(withApp({ mode: "auto", theme: "lime" })), true).theme,
    "light",
  );
  assert.equal(
    boot(store(withApp({ mode: "auto", theme: "lime" })), false).theme,
    "dark",
  );
  assert.equal(
    boot(store(withApp({ mode: "bogus", theme: "bogus" })), true).theme,
    "dark",
  );
  const { metas } = boot(store(withApp({ mode: "light", theme: "lime" })));
  assert.equal(metas['meta[name="theme-color"]'].content, "#f2f2f7");
  assert.equal(
    boot(store(withApp({ mode: "dark", theme: "violet" }))).metas[
      'meta[name="theme-color"]'
    ].content,
    "#110e19",
  );
});

test("theme: a phone that only saved the old light/dark setting keeps it", () => {
  const old = (theme) => JSON.stringify({ settings: { theme } });
  assert.equal(boot(store(old("light"))).theme, "light");
  assert.equal(boot(store(old("auto")), true).theme, "light");
  assert.equal(boot(store(old("dark")), true).theme, "dark");
});

test("applyTheme: each theme sets its own accent, the Light theme is light, custom uses the picked colour", () => {
  const { win, vars, doc } = boot(store(null));
  const accent = (a) => (win.applyTheme(a), vars["--accent"]);
  assert.equal(accent({ mode: "dark", theme: "violet" }), "#a78bfa");
  assert.equal(accent({ mode: "dark", theme: "red" }), "#ff4d5a");
  assert.equal(accent({ mode: "dark", theme: "blue" }), "#3d9bff");
  assert.equal(accent({ mode: "dark", theme: "orange" }), "#ff8a1f");
  assert.equal(vars["--surface"], "#1f1812");
  assert.equal(accent({ mode: "dark", theme: "light" }), "#6d3df0");
  assert.equal(doc.documentElement.dataset.theme, "light");
  assert.equal(vars["--bg"], "#f2f2f7");
  assert.equal(
    accent({ mode: "dark", theme: "custom", accent: "#FF4FA3" }),
    "#ff4fa3",
  );
  assert.equal(
    accent({ mode: "dark", theme: "custom", accent: "not a colour" }),
    "#c8f04a",
  );
  assert.equal(accent({ mode: "dark", theme: "custom" }), "#c8f04a");
  assert.equal(accent({ mode: "dark", theme: "lime" }), "#c8f04a");
  assert.equal(doc.documentElement.dataset.theme, "dark");
});

test("applyTheme: never throws on junk", () => {
  const { win } = boot(store(null));
  for (const v of [
    undefined,
    null,
    "light",
    5,
    { theme: {} },
    { accent: [] },
    { mode: "light", theme: "custom", accent: 7 },
  ])
    assert.doesNotThrow(() => win.applyTheme(v));
});

test("accent-text: near-black or white, whichever has more contrast, and it reads at 4.5:1 on every preset", () => {
  const { win } = boot(store(null));
  const { contrast, accentText, guard } = win.gymColor;
  assert.equal(accentText("#c8f04a"), "#10130a");
  assert.equal(accentText("#6d3df0"), "#ffffff");
  assert.equal(accentText("#ffffff"), "#10130a");
  assert.equal(accentText("#000000"), "#ffffff");
  assert.ok(Math.abs(contrast("#ffffff", "#000000") - 21) < 0.01);
  const other = (t) => (t === "#ffffff" ? "#10130a" : "#ffffff");
  for (const a of [
    "#c8f04a",
    "#a78bfa",
    "#ff4d5a",
    "#3d9bff",
    "#ff8a1f",
    "#6d3df0",
  ]) {
    const t = accentText(a);
    assert.ok(contrast(a, t) >= 4.5, a);
    assert.ok(contrast(a, t) >= contrast(a, other(t)), a);
  }
  for (let i = 0; i < 40; i++) {
    const a = "#" + ((i * 6700417) & 0xffffff).toString(16).padStart(6, "0");
    const t = accentText(a);
    assert.ok(contrast(a, t) >= contrast(a, other(t)) - 1e-9, a);
  }
  // Contrast guard: an accent too close to the background is nudged to 3:1 or more; a good one is left alone.
  assert.ok(contrast(guard("#101820", "#0f1115"), "#0f1115") >= 3);
  assert.ok(contrast(guard("#ffffcc", "#f2f2f7"), "#f2f2f7") >= 3);
  assert.equal(guard("#c8f04a", "#0f1115"), "#c8f04a");
});

test("applyTheme: every theme in both modes keeps the accent 3:1 on the background and readable text", () => {
  const { win, vars } = boot(store(null));
  const c = win.gymColor.contrast;
  for (const theme of [
    "lime",
    "violet",
    "red",
    "blue",
    "orange",
    "light",
    "custom",
  ])
    for (const mode of ["dark", "light"]) {
      win.applyTheme({ mode, theme, accent: "#f5f5a0" });
      assert.ok(c(vars["--accent"], vars["--bg"]) >= 3, `${theme}/${mode}`);
      assert.ok(
        c(vars["--accent"], vars["--on-accent"]) >= 4.5,
        `${theme}/${mode} button text`,
      );
      assert.ok(
        c(vars["--text"], vars["--bg"]) >= 7,
        `${theme}/${mode} body text`,
      );
    }
});

test("theme: the setting saves through the store and reloads", async () => {
  const { createStore } = await import("../js/store.js");
  const m = new Map();
  const s = createStore({
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => m.set(k, v),
  });
  const st = emptyState();
  st.settings.appearance = {
    mode: "light",
    theme: "violet",
    accent: "#a78bfa",
  };
  assert.equal(s.save(st), true);
  assert.equal(s.load().state.settings.appearance.theme, "violet");
  assert.equal(st.version, 1);
});

test("applyTheme: a near-black custom colour in dark mode keeps 3:1 against the card colour too", () => {
  const { win, vars } = boot(store(null));
  win.applyTheme({ mode: "dark", theme: "custom", accent: "#101010" });
  assert.ok(win.gymColor.contrast(vars["--accent"], vars["--surface2"]) >= 3);
  assert.ok(win.gymColor.contrast(vars["--accent"], vars["--surface"]) >= 3);
});
