// Appearance setting (Settings > Settings): mode, theme, custom accent. Stored in settings.appearance = { mode, theme, accent },
// so it saves and syncs like every other setting. applyTheme() (index.html) paints it before first paint and on every change.
import { t } from "../i18n/index.js";
import { appearanceOf } from "../store.js";

export const THEMES = [
  ["lime", "#c8f04a"],
  ["violet", "#a78bfa"],
  ["red", "#ff4d5a"],
  ["blue", "#3d9bff"],
  ["orange", "#ff8a1f"],
  ["light", "#6d3df0"],
  ["custom", null],
];
export const SWATCHES = [
  "#ff4fa3",
  "#ff4d5a",
  "#ff8a1f",
  "#ffd23f",
  "#c8f04a",
  "#2ee6a6",
  "#3d9bff",
  "#a78bfa",
  "#e5e7eb",
];
const MODES = [
  ["light", "plan.theme.light"],
  ["dark", "plan.theme.dark"],
  ["auto", "plan.theme.auto"],
];

const cssVar = (n) =>
  globalThis.document?.documentElement?.style?.getPropertyValue(n).trim() ?? "";

export function appearanceHtml(settings) {
  const a = appearanceOf(settings);
  const custom = a.theme === "custom";
  // The accent applyTheme really used; when it differs from the picked one, the contrast guard nudged it.
  const used = cssVar("--accent");
  const nudged =
    custom &&
    used &&
    /^#[0-9a-f]{6}$/i.test(a.accent) &&
    used.toLowerCase() !== a.accent.toLowerCase();
  return `<div>${t("plan.set.appearance")}</div>
    <div class="muted small">${t("plan.app.mode")}</div>
    <div class="seg">${MODES.map(([m, k]) => `<button class="chip" data-app="mode" data-v="${m}" aria-pressed="${a.mode === m}">${t(k)}</button>`).join("")}</div>
    <div class="muted small">${t("plan.app.theme")}</div>
    <div class="themes">${THEMES.map(
      ([n, hex]) =>
        `<button class="theme-dot" data-app="theme" data-v="${n}" aria-pressed="${a.theme === n}"><i style="${hex ? `background:${hex}` : "background:conic-gradient(#ff4d5a,#ffd23f,#2ee6a6,#3d9bff,#a78bfa,#ff4d5a)"}"></i><span>${t(`plan.app.t.${n}`)}</span></button>`,
    ).join("")}</div>
    <div class="muted small">${t("plan.app.custom")}</div>
    <div class="swatches">${SWATCHES.map((hex) => `<button class="swatch" data-app="accent" data-v="${hex}" style="background:${hex}" aria-label="${t("plan.app.swatch", { hex })}" aria-pressed="${custom && a.accent.toLowerCase() === hex}"></button>`).join("")}
      <input type="color" data-app-color value="${/^#[0-9a-f]{6}$/i.test(a.accent) ? a.accent.toLowerCase() : "#c8f04a"}" aria-label="${t("plan.app.pick")}" />
    </div>
    ${nudged ? `<p class="muted small">${t("plan.app.adjusted")}</p>` : ""}
    <div class="app-preview" aria-hidden="true"><span class="muted small">${t("plan.app.preview")}</span><b>${t("plan.app.previewBtn")}</b></div>
    <button class="btn" data-app="reset">${t("plan.app.reset")}</button>
    <p class="muted small">${t("plan.app.note")}</p>`;
}

// Wires the group inside `root`; every change applies at once, saves without redrawing the screen, then redraws just this group.
export function bindAppearance(root, ctx) {
  const { settings } = ctx.state;
  const box = () => root.querySelector("[data-appearance]");
  const apply = (next) => {
    settings.appearance = next;
    globalThis.applyTheme?.(next);
  };
  const repaint = () => {
    const b = box();
    if (b) b.innerHTML = appearanceHtml(settings);
  };
  root.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-app]");
    if (!b || !box()?.contains(b)) return;
    const a = appearanceOf(settings);
    const v = b.dataset.v;
    const act = b.dataset.app;
    if (act === "mode") apply({ ...a, mode: v, theme: a.theme === "light" && v !== "light" ? "lime" : a.theme });
    else if (act === "theme") apply({ ...a, theme: v, mode: v === "light" ? "light" : a.mode });
    else if (act === "accent") apply({ ...a, theme: "custom", accent: v });
    else if (act === "reset")
      apply({ mode: a.mode, theme: "lime", accent: "#c8f04a" });
    repaint();
    await ctx.save({ render: false }); // no redraw: the owner may be typing in a field
  });
  // The colour picker fires `input` while dragging (live preview) and `change` when it closes (save).
  root.addEventListener("input", (e) => {
    if (e.target.matches?.("[data-app-color]"))
      apply({
        ...appearanceOf(settings),
        theme: "custom",
        accent: e.target.value,
      });
  });
  root.addEventListener("change", async (e) => {
    if (!e.target.matches?.("[data-app-color]")) return;
    apply({
      ...appearanceOf(settings),
      theme: "custom",
      accent: e.target.value,
    });
    repaint();
    await ctx.save({ render: false });
  });
}
