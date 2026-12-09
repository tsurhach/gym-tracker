import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import en from "../js/i18n/en.js";
import he from "../js/i18n/he.js";
import { emptyState } from "../js/store.js";

// The in-app guide (Help) as plain text, per language.
const guide = (d) =>
  Object.entries(d)
    .filter(([k]) => /^help\.[a-z]+\.(title|sub|body)$/.test(k))
    .map(([, v]) => String(v))
    .join("\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ");
const G = { en: guide(en), he: guide(he) };

// Every key of the settings object -> the screen label(s) the guide must show for it (i18n keys), or a literal per language.
const DOC = {
  goal: ["plan.sec.goal"],
  schedule: ["plan.sec.schedule"],
  calendar: ["cal.show"],
  appearance: [
    "plan.set.appearance",
    "plan.app.t.lime",
    "plan.app.t.custom",
    "plan.app.reset",
  ],
  lang: { en: "Language", he: "שפה" },
  gender: ["settings.wording"],
  wording: ["settings.wording"],
  showPhotos: ["plan.set.photos", "exercise.showPicture"],
  showHowTo: ["exercise.showHowto"],
  bodyAdvice: ["plan.set.bodyadvice"],
  stuckNote: ["plan.set.stuck"],
  warmups: ["plan.set.warmups"],
  showMax: ["plan.set.max"],
  maxes: ["plan.set.max"],
  restSeconds: ["plan.set.rest"],
  notifyRest: ["plan.set.notify"],
  plates: ["plan.sec.plates"],
  shareName: ["people.yourName"],
  shareWeight: ["people.showWeight"],
  weekStart: ["plan.set.weekstart"],
  lastExportAt: ["plan.sec.backup"],
  backupNudgeDismissedAt: ["plan.sec.backup"],
};
// Not something the owner sets: bookkeeping or the old light/dark value (now appearance.mode).
const INTERNAL = new Set(["theme", "updatedAt", "timedFixed", "goalLog", "tourDone"]);

function settingsKeysInCode() {
  const keys = new Set(Object.keys(emptyState().settings));
  const walk = (d) =>
    readdirSync(new URL(d, import.meta.url), { withFileTypes: true }).forEach(
      (e) => {
        if (e.isDirectory()) return e.name !== "i18n" && walk(`${d}${e.name}/`);
        if (!e.name.endsWith(".js")) return;
        const src = readFileSync(
          new URL(`${d}${e.name}`, import.meta.url),
          "utf8",
        );
        for (const m of src.matchAll(/(?<!help\.)\bsettings\??\.([a-zA-Z]+)/g))
          keys.add(m[1]);
      },
    );
  walk("../js/");
  return keys;
}

test("guide: every settings key is either explained or marked internal", () => {
  const unexplained = [...settingsKeysInCode()].filter(
    (k) => !(k in DOC) && !INTERNAL.has(k),
  );
  assert.deepEqual(
    unexplained,
    [],
    "add the new setting to the guide and to DOC in tests/guide.test.mjs",
  );
});

for (const [name, dict] of [
  ["en", en],
  ["he", he],
]) {
  test(`guide (${name}): every setting's screen label appears in the guide`, () => {
    for (const [key, spec] of Object.entries(DOC)) {
      const labels = Array.isArray(spec)
        ? spec.map((k) => dict[k])
        : [spec[name]];
      for (const label of labels) {
        assert.ok(
          typeof label === "string" && label,
          `${name}: no label for ${key}`,
        );
        assert.ok(
          G[name].includes(label),
          `${name} guide does not mention "${label}" (setting ${key})`,
        );
      }
    }
  });
}

test("guide (en): appearance, lime default, language, rest bar under the sets, swaps, no rest after the last set, two frames", () => {
  const g = G.en;
  for (const w of [
    "Mode",
    "Match phone",
    "Violet",
    "Orange",
    "Custom",
    "colour picker",
    "default look",
    "any time",
    "Reset to Lime",
  ])
    assert.ok(g.includes(w), w);
  for (const w of ["Auto (phone)", "English", "עברית"])
    assert.ok(g.includes(w), w);
  assert.match(g, /under your sets/);
  assert.match(g, /up to 5 close matches/);
  assert.match(g, /Show all/);
  assert.match(g, /No rest starts after the (very )?last set/);
  assert.match(g, /two frames/);
});

test("guide (he): the same topics", () => {
  const g = G.he;
  for (const w of [
    "מצב",
    "כמו בטלפון",
    "סגול",
    "כתום",
    "משלך",
    "בורר הצבעים",
    "ליים הוא המראה שמוגדר מראש",
    "בכל רגע",
    "חזרה לליים",
    "אוטומטי",
    "עברית",
    "ניסוח",
  ])
    assert.ok(g.includes(w), w);
  assert.match(g, /מתחת לסטים/);
  assert.match(g, /עד 5 תרגילים קרובים/);
  assert.match(g, /הצגת הכול/);
  assert.match(g, /לא מתחילה מנוחה/);
  assert.match(g, /שני פריימים/);
});

test("guide: the settings section is shown on the Help screen, after the rest/photos section", () => {
  const src = readFileSync(
    new URL("../js/screens/help.js", import.meta.url),
    "utf8",
  );
  assert.ok(
    src.indexOf('"settings"') > src.indexOf('"extras"') &&
      src.indexOf('"settings"') < src.indexOf('"progress"'),
  );
});
