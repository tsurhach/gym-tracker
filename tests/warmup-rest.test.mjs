// Owner words: "rest after a warm-up set is short, not the full rest". Against the real startRest.
import { test } from "node:test";
import assert from "node:assert/strict";

const noop = () => {};
Object.defineProperty(globalThis, "navigator", {
  value: { onLine: false },
  configurable: true,
});
globalThis.window = {};
globalThis.document = { hidden: false, body: { classList: { toggle: noop } } };
globalThis.localStorage = {
  getItem: () => null,
  setItem: noop,
  removeItem: noop,
};
const { startRest, endRest } = await import("../js/rest.js");

const run = (restSeconds, item, warm) => {
  const ctx = {
    state: { settings: { restSeconds }, active: { id: "a", entries: [] } },
    save: noop,
  };
  startRest(ctx, item, warm);
  const total = ctx.state.active.rest?.total;
  endRest(ctx);
  return total;
};

test("rest after a warm-up set is short (60 s), a normal set keeps the full rest", () => {
  assert.equal(run(120, {}, true), 60);
  assert.equal(run(120, {}, false), 120);
  assert.equal(run(120, {}), 120);
});
test("a rest already shorter than 60 s stays as it is after a warm-up; an exercise's own rest counts", () => {
  assert.equal(run(45, {}, true), 45);
  assert.equal(run(120, { restSec: 30 }, true), 30);
  assert.equal(run(30, { restSec: 180 }, true), 60);
});
test("rest turned off stays off after a warm-up set", () => {
  assert.equal(run(0, {}, true), undefined);
});
