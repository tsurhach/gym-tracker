import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import en from "../js/i18n/en.js";
import he from "../js/i18n/he.js";
import { calHtml } from "../js/screens/calui.js";
import { installBtnHtml } from "../js/ui.js";

// Owner, 7 Dec: "Make sure everything also works for android, not only iPhone, and everything means the whole app".
const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url));

test("manifest has an id and a maskable icon that exists", () => {
  const m = JSON.parse(read("manifest.webmanifest"));
  assert.equal(m.id, "./");
  const mask = m.icons.find((i) => i.purpose === "maskable");
  assert.ok(mask, "maskable icon entry");
  assert.ok(read(mask.src).length > 1000, "maskable file exists");
  assert.ok(m.icons.some((i) => i.purpose === "any" && i.sizes === "512x512"));
});

// Keys that are meant to name iPhone: the iPhone/Android lists, the iPhone-only Home Screen hint, the per-phone calendar tip.
const IOS_ONLY = new Set([
  "tour.done.ios",
  "help.install.body",
  "plan.set.notify.sub",
  "cal.tip2",
  "fb.phone.iphone", // one of the answers to "Which phone do you use?", next to Android
]);
test("no text outside the iPhone-only keys names iPhone or Face ID", () => {
  const bad = /iPhone|Face ID|אייפון/i;
  const hits = [];
  for (const [lang, dict] of [
    ["en", en],
    ["he", he],
  ])
    for (const [k, v] of Object.entries(dict))
      if (!IOS_ONLY.has(k) && bad.test(JSON.stringify(v)))
        hits.push(`${lang}:${k}`);
  assert.deepEqual(hits, []);
});

test("Android calendar: no webcal button, Copy link is the primary button, Google help stays", () => {
  const state = {
    sessions: [],
    settings: {
      calendar: {
        id: "abc",
        time: null,
        mins: 60,
        autoMins: false,
        alarm: false,
      },
      schedule: { days: { 1: "a" } },
    },
  };
  const android = calHtml(state, { ios: false });
  const iphone = calHtml(state, { ios: true });
  assert.ok(!android.includes("webcal:"));
  assert.ok(/class="btn btn-primary" data-cal="copy"/.test(android));
  assert.ok(android.includes(en["cal.googleHelp"]));
  assert.ok(iphone.includes("webcal:"));
  assert.ok(/class="btn" data-cal="copy"/.test(iphone));
});

test("Install button only when the browser offered an install prompt", () => {
  assert.equal(installBtnHtml(null), "");
  assert.match(installBtnHtml({ prompt() {} }), /data-act="install"/);
});
