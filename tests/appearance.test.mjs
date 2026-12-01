import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyState } from "../js/store.js";
import { appearanceHtml, bindAppearance } from "../js/screens/appearance.js";

const pressed = (html, act) =>
  [
    ...html.matchAll(
      new RegExp(
        `data-app="${act}" data-v="([^"]+)"[^>]*aria-pressed="true"`,
        "g",
      ),
    ),
  ].map((m) => m[1]);

test("appearance: every mode and theme is offered, the saved ones are pressed, and Lime is the default", () => {
  const html = appearanceHtml(emptyState().settings);
  for (const m of ["light", "dark", "auto"])
    assert.match(html, new RegExp(`data-app="mode" data-v="${m}"`));
  for (const th of [
    "lime",
    "violet",
    "red",
    "blue",
    "orange",
    "light",
    "custom",
  ])
    assert.match(html, new RegExp(`data-app="theme" data-v="${th}"`));
  assert.deepEqual(pressed(html, "mode"), ["dark"]);
  assert.deepEqual(pressed(html, "theme"), ["lime"]);
  assert.match(html, /<input type="color"/);
  assert.match(html, /data-app="reset"/);
  const s = {
    ...emptyState().settings,
    appearance: { mode: "auto", theme: "violet", accent: "#a78bfa" },
  };
  assert.deepEqual(pressed(appearanceHtml(s), "mode"), ["auto"]);
  assert.deepEqual(pressed(appearanceHtml(s), "theme"), ["violet"]);
  // Only the old light/dark setting saved: that mode shows, theme is Lime.
  const old = { goal: "muscle", theme: "light" };
  assert.deepEqual(pressed(appearanceHtml(old), "mode"), ["light"]);
  assert.deepEqual(pressed(appearanceHtml(old), "theme"), ["lime"]);
});

test("appearance: taps change the stored setting, apply it at once, save without a redraw; reset goes back to Lime", async () => {
  const applied = [];
  globalThis.applyTheme = (a) => applied.push(a);
  const state = emptyState();
  const saves = [];
  const ctx = { state, save: async (o) => saves.push(o) };
  const box = { innerHTML: "", contains: () => true };
  const handlers = {};
  const root = {
    addEventListener: (n, f) => (handlers[n] = f),
    querySelector: () => box,
  };
  bindAppearance(root, ctx);
  const tap = (act, v) =>
    handlers.click({
      target: { closest: () => ({ dataset: { app: act, v } }) },
    });
  await tap("theme", "red");
  assert.equal(state.settings.appearance.theme, "red");
  await tap("mode", "auto");
  assert.deepEqual(state.settings.appearance, {
    mode: "auto",
    theme: "red",
    accent: "#c8f04a",
  });
  await tap("accent", "#ff4fa3");
  assert.deepEqual(state.settings.appearance, {
    mode: "auto",
    theme: "custom",
    accent: "#ff4fa3",
  });
  await handlers.input({ target: { matches: () => true, value: "#123456" } });
  assert.equal(state.settings.appearance.accent, "#123456");
  assert.equal(saves.length, 3); // `input` only previews; `change` and taps save
  await handlers.change({ target: { matches: () => true, value: "#654321" } });
  assert.equal(state.settings.appearance.accent, "#654321");
  await tap("reset", undefined);
  assert.deepEqual(state.settings.appearance, {
    mode: "auto",
    theme: "lime",
    accent: "#c8f04a",
  });
  assert.ok(saves.every((o) => o.render === false));
  assert.equal(applied.at(-1).theme, "lime");
  assert.match(box.innerHTML, /data-app="reset"/);
  delete globalThis.applyTheme;
});

test("appearance: the Light theme and the mode buttons never contradict", async () => {
  globalThis.applyTheme = () => {};
  const state = emptyState();
  const ctx = { state, save: async () => {} };
  const box = { innerHTML: "", contains: () => true };
  const handlers = {};
  bindAppearance({ addEventListener: (n, f) => (handlers[n] = f), querySelector: () => box }, ctx);
  const tap = (act, v) => handlers.click({ target: { closest: () => ({ dataset: { app: act, v } }) } });
  await tap("theme", "light");
  assert.equal(state.settings.appearance.mode, "light");
  assert.equal(state.settings.appearance.theme, "light");
  await tap("mode", "dark");
  assert.equal(state.settings.appearance.theme, "violet");
  assert.equal(state.settings.appearance.mode, "dark");
  await tap("theme", "red");
  await tap("mode", "light"); // other themes keep their theme in light mode
  assert.deepEqual([state.settings.appearance.theme, state.settings.appearance.mode], ["red", "light"]);
  delete globalThis.applyTheme;
});
