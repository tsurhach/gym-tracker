import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { emptyState } from "../js/store.js";
import { AREAS, CHOICES, STATUS, TRIED, cleanAnswers, isComplete } from "../js/feedbackform.js";
import { FEEDBACK_KEY, NEW_USE_MS, formHtml, isNewUse, prefill, readMem, sendPending, setAnswer, shouldAsk, submit } from "../js/feedback.js";
import en from "../js/i18n/en/feedback.js";
import he from "../js/i18n/he/feedback.js";
import { FeedbackCore, MAX_ANSWERS, MAX_BODY, feedbackPage, feedbackRoute, pageHtml, parseFeedback } from "../server/src/feedback.js";

// Owner (26 Dec): "for anyone using the app next time the review page should come up inside the app itself so they would
// have to see it if they use the app." It can be closed with "Not now" and stays in Settings.
// Owner (26 Dec, later): "it should open up every use until they filled it out and then it doesnt appear anymore".

const mem = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)) };
};
const user = () => {
  const s = emptyState();
  s.settings.tourDone = true;
  s.workouts.push({ id: "w", name: "Push", muscles: [], items: [] });
  return s;
};

test("anyone using the app sees the review page every use until they filled it out, then never again", () => {
  assert.equal(shouldAsk(user(), {}), true);
  assert.equal(shouldAsk(user(), {}, { hash: "" }), true); // the app just started
  assert.equal(shouldAsk(user(), { draft: { overall: "4" } }), true); // started and closed with Not now: not filled out
  assert.equal(shouldAsk(user(), { done: 1 }), false);
});

test("coming back is a new use after 30 minutes, not after a quick look at another app", () => {
  assert.equal(isNewUse(null, 1e12), false);
  assert.equal(isNewUse(0, 60_000), false);
  assert.equal(isNewUse(0, NEW_USE_MS), true);
});

test("the review page never interrupts a workout, the tour, setup, typing or another sheet", () => {
  assert.equal(shouldAsk({ ...user(), active: { entries: [] } }, {}), false);
  const fresh = user();
  delete fresh.settings.tourDone;
  assert.equal(shouldAsk(fresh, {}), false);
  assert.equal(shouldAsk({ ...user(), workouts: [] }, {}), false);
  assert.equal(shouldAsk(user(), {}, { busy: true }), false);
  for (const hash of ["#/setup", "#/workout", "#/exercise/x", "#/join/abc", "#/import"]) assert.equal(shouldAsk(user(), {}, { hash }), false, hash);
});

test("app.js asks at the start and on a later return, and not when the saved data was unreadable", () => {
  const src = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  assert.match(src, /startTour\(ctx, \{ force \}\) : maybeAskFeedback\(ctx\)/);
  assert.match(src, /if \(!loaded\.recovered\) askOnReturn\(ctx\)/);
});

test("every question and answer has English and Hebrew words: 0 missing", () => {
  const need = [
    ...Object.entries(CHOICES).flatMap(([k, v]) => [`fb.${k}`, ...(k === "overall" ? [] : v.map((c) => `fb.${k}.${c}`))]),
    ...TRIED.map((k) => `fb.tried.${k}`),
    ...AREAS.map((k) => `fb.area.${k}`),
    ...STATUS.map((k) => `fb.status.${k}`),
    ...Object.keys(en),
  ];
  assert.deepEqual(need.filter((k) => !en[k] || !he[k]), []);
  assert.doesNotMatch(formHtml({}), />fb\.|"fb\./);
});

test("answers: tap picks, a second tap clears, only known values survive, the rating is required", () => {
  const a = {};
  setAnswer(a, "overall", "4");
  setAnswer(a, "keep", "yes");
  setAnswer(a, "keep", "yes");
  setAnswer(a, "tried", "plan");
  setAnswer(a, "tried", "hebrew");
  setAnswer(a, "tried", "plan");
  setAnswer(a, "rest.status", "broke");
  setAnswer(a, "rest.note", " no sound ", { typed: true });
  assert.deepEqual(cleanAnswers(a), { overall: "4", tried: ["hebrew"], areas: { rest: { status: "broke", note: "no sound" } } });
  assert.deepEqual(cleanAnswers({ overall: "9", keep: "<b>", tried: "x", areas: [], extra: 1, wish: 5 }), {});
  assert.equal(isComplete({ keep: "yes" }), false);
  assert.equal(cleanAnswers({ wish: "x".repeat(9999) }).wish.length, 2000);
});

test("typed text is escaped when the form is drawn again", () => {
  const html = formHtml({ wish: "</textarea><img src=x>", name: '"><i>' });
  assert.ok(!html.includes("<img src=x>") && !html.includes('"><i>'));
});

test("the phone fills in what it already knows", () => {
  const s = user();
  s.sessions = [{}, {}];
  assert.deepEqual(prefill(s, { ios: true, android: false, installed: true }), { phone: "iphone", home: "yes", workouts: "2-3" });
  s.sessions = [];
  assert.deepEqual(prefill(s, { ios: false, android: false, installed: false }), { phone: undefined, home: undefined, workouts: "0" });
});

// A Worker with the real route code, over a Map.
function worker({ key = "k".repeat(43), limit = true } = {}) {
  const m = new Map();
  const core = new FeedbackCore({ get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) }, { now: () => 1000 });
  const env = { FEEDBACK_KEY: key, RL: { limit: async () => ({ success: limit }) }, FEEDBACK: { idFromName: (n) => n, get: () => core } };
  const post = (body) => feedbackRoute(new Request("https://x/feedback", { method: "POST", body }), env, {});
  return { m, env, core, post, page: (k) => feedbackPage(new Request("https://x/"), env, `/feedback/${k}`), fetchFn: (_u, o) => post(o.body) };
}

test("an answer sent from the app reaches the owner's page; sending again replaces it", async () => {
  const w = worker();
  const storage = mem();
  assert.equal(await submit({ keep: "yes" }, { storage, fetchFn: w.fetchFn }), "incomplete");
  assert.equal(readMem(storage).done, undefined);
  assert.equal(await submit({ overall: "2", wish: "<script>x</script>" }, { storage, fetchFn: w.fetchFn }), "sent");
  assert.equal(await submit({ overall: "5", wish: "<script>x</script> עוד" }, { storage, fetchFn: w.fetchFn }), "sent");
  const html = await (await w.page("k".repeat(43))).text();
  assert.match(html, /1 answer · average 5\.0/);
  assert.match(html, /&lt;script&gt;x&lt;\/script&gt; עוד/);
  assert.ok(!html.includes("<script>"));
  assert.ok(readMem(storage).done);
  assert.equal(readMem(storage).pending, undefined);
});

test("no internet, or a server that does not know the page yet: the answer waits on the phone and goes out later", async () => {
  const storage = mem();
  assert.equal(await submit({ overall: "3" }, { storage, fetchFn: async () => { throw new Error("offline"); } }), "waiting");
  assert.equal(await sendPending({ storage, fetchFn: async () => new Response("", { status: 400 }) }), false);
  assert.ok(readMem(storage).pending);
  const w = worker();
  assert.equal(await sendPending({ storage, fetchFn: w.fetchFn }), true);
  assert.equal((await w.core.all()).length, 1);
  assert.equal(readMem(storage).pending, undefined);
});

test("a full phone is reported, and junk in the saved record is ignored", async () => {
  const full = { getItem: () => null, setItem: () => { throw new Error("quota"); } };
  assert.equal(await submit({ overall: "3" }, { storage: full }), "failed");
  assert.deepEqual(readMem(mem({ [FEEDBACK_KEY]: "[1]" })), {});
  assert.deepEqual(readMem(mem({ [FEEDBACK_KEY]: "{" })), {});
});

test("server: bad bodies, limits, a full box, and a wrong or missing key", async () => {
  const id = "a".repeat(22);
  for (const bad of ["", "null", "[]", "{}", JSON.stringify({ id, answers: {} }), JSON.stringify({ id: "x", answers: { overall: "3" } })]) assert.equal(parseFeedback(bad), null, bad);
  const w = worker();
  assert.equal((await w.post("nope")).status, 400);
  assert.equal((await w.post("x".repeat(MAX_BODY + 1))).status, 413);
  assert.equal((await worker({ limit: false }).post("{}")).status, 429);
  assert.equal((await w.page("wrong")).status, 404);
  assert.equal((await worker({ key: "" }).page("")).status, 404);
  const none = worker();
  delete none.env.FEEDBACK_KEY;
  assert.equal((await none.page("undefined")).status, 404);
  const good = JSON.stringify({ id, answers: { overall: "3" } });
  assert.equal((await w.post(good)).status, 200);
  w.m.set("count", MAX_ANSWERS);
  assert.equal((await w.post(good)).status, 200); // someone already in the box can still change their answer
  assert.equal((await w.post(JSON.stringify({ id: "b".repeat(22), answers: { overall: "3" } }))).status, 507);
  assert.match(pageHtml([]), /No answers yet/);
});

test("the largest form a person can fill in fits the server limit (Hebrew, every box full)", () => {
  const he1 = (n) => "ש".repeat(n);
  const a = { overall: "3", tried: TRIED, name: he1(80), ios: he1(40), weekly: he1(2000), wish: he1(2000), areas: Object.fromEntries(AREAS.map((k) => [k, { status: "confusing", ease: "3", note: he1(1000) }])) };
  assert.ok(new TextEncoder().encode(JSON.stringify({ id: "a".repeat(22), answers: cleanAnswers(a) })).length < MAX_BODY);
});
