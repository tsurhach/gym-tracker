import { test } from "node:test";
import assert from "node:assert/strict";

// Owner words: "I got the 'rest over' notification after I finished the workout and left the gym."
// Finishing must cancel everything: local timer, server alert (with retry), shown banner.
const calls = [];
let closed = 0;
let hangSchedule = false;
let online = true;
const mem = new Map();
const sub = {
  endpoint: "https://web.push.apple.com/x",
  toJSON: () => ({
    endpoint: "https://web.push.apple.com/x",
    keys: { p256dh: "a", auth: "b" },
  }),
};
const reg = {
  pushManager: { getSubscription: async () => sub },
  getNotifications: async () => [{ close: () => closed++ }],
};
Object.defineProperty(globalThis, "navigator", {
  value: { onLine: true, serviceWorker: { ready: Promise.resolve(reg) } },
  configurable: true,
});
Object.defineProperty(navigator, "onLine", {
  get: () => online,
  configurable: true,
});
globalThis.window = { PushManager: {}, Notification: {} };
globalThis.Notification = { permission: "granted" };
globalThis.document = { hidden: false, body: { classList: { toggle() {} } } };
globalThis.localStorage = {
  getItem: (k) => mem.get(k) ?? null,
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
};
mem.set("gymtracker.pushReg", sub.endpoint); // already registered
globalThis.fetch = (url) => {
  const path = url.replace(/^https:\/\/[^/]+/, "");
  calls.push(path);
  if (hangSchedule && path === "/rest/schedule") return new Promise(() => {});
  return Promise.resolve({ status: 200 });
};
let cleared = 0;
const realClear = globalThis.clearInterval;
globalThis.clearInterval = (id) => (cleared++, realClear(id));

const { startRest, endRest } = await import("../js/rest.js");
const push = await import("../js/push.js");
const wait = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const mkctx = (rest) => ({
  state: {
    settings: { notifyRest: true, restSeconds: 120 },
    active: { id: "a", entries: [], ...(rest ? { rest } : {}) },
  },
  save: () => {},
});

test("finish: stops the timer, cancels the server alert once, closes the banner", async () => {
  calls.length = 0;
  closed = 0;
  cleared = 0;
  const ctx = mkctx();
  startRest(ctx, {});
  await wait();
  assert.deepEqual(calls, ["/rest/schedule"]);
  endRest(ctx);
  await wait();
  assert.deepEqual(calls, ["/rest/schedule", "/rest/cancel"]);
  assert.ok(cleared >= 1, "interval cleared");
  assert.equal(ctx.state.active.rest, undefined);
  assert.ok(closed >= 1, "shown banner closed");
  assert.equal(
    mem.get(push.PENDING_KEY),
    undefined,
    "cancel confirmed, nothing pending",
  );
});

test("finish cancels even when the pushed flag is false or stale (server may still hold an alarm)", async () => {
  calls.length = 0;
  // a rest from before a reload: in state, but this page never scheduled it
  const ctx = mkctx({ endsAt: Date.now() + 60000, total: 60 });
  endRest(ctx);
  await wait();
  assert.deepEqual(calls, ["/rest/cancel"]);
});

test("a schedule that hangs forever does not hold back the cancel", async () => {
  calls.length = 0;
  hangSchedule = true;
  const ctx = mkctx();
  startRest(ctx, {});
  endRest(ctx);
  // JOB_MS is 15 s: poll instead of sleeping the whole time
  const t0 = Date.now();
  while (!calls.includes("/rest/cancel") && Date.now() - t0 < 20000)
    await wait(100);
  hangSchedule = false;
  assert.ok(
    calls.includes("/rest/cancel"),
    "cancel went out after the stuck schedule timed out",
  );
});

test("a cancel made offline is remembered and sent when back online", async () => {
  calls.length = 0;
  online = false;
  endRest(mkctx({ endsAt: Date.now() + 60000, total: 60 }));
  await wait();
  assert.deepEqual(calls, []);
  assert.equal(mem.get(push.PENDING_KEY), "1");
  online = true;
  push.retryCancel();
  await wait();
  assert.deepEqual(calls, ["/rest/cancel"]);
  assert.equal(mem.get(push.PENDING_KEY), undefined);
});

test("no notification setting: nothing is sent", async () => {
  calls.length = 0;
  const ctx = mkctx();
  ctx.state.settings.notifyRest = false;
  endRest(ctx);
  await wait();
  assert.deepEqual(calls, []);
});

test("last open set of the workout starts no rest (no 'next set' alert after you are done)", async () => {
  const { afterSupersetSet } = await import("../js/session.js");
  const a = {
    entries: [{ exerciseId: "x", sets: [{ done: true }, { done: true }] }],
    supersets: [],
  };
  assert.equal(afterSupersetSet(a, "x").rest, false);
  a.entries.push({ exerciseId: "y", sets: [{ done: false }] });
  assert.equal(afterSupersetSet(a, "x").rest, true);
});
