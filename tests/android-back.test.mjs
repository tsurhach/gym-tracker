import { test } from "node:test";
import assert from "node:assert/strict";
import { armBackClose } from "../js/ui.js";

// Owner, 7 Dec: "Make sure everything also works for android, not only iPhone, and everything means the whole app".
// Found on Android: Back with a sheet open changed the screen behind it and left the sheet on top.
function fakes() {
  let observer;
  const listeners = {};
  const keys = [];
  const doc = {
    body: {},
    open: false,
    querySelector: () => (doc.open ? {} : null),
    dispatchEvent: (e) => keys.push(e.key),
  };
  const win = {
    location: { href: "app/#/exercise/x" },
    history: {
      state: null,
      steps: [],
      pushState(s) { this.steps.push(s); this.state = s; },
      back() { this.steps.pop(); this.state = null; listeners.popstate?.(); },
    },
    MutationObserver: class { constructor(fn) { observer = fn; } observe() {} },
    addEventListener: (ev, fn) => (listeners[ev] = fn),
  };
  return { win, doc, keys, mutate: () => observer(), back: () => win.history.back() };
}
globalThis.KeyboardEvent ??= class { constructor(type, o) { this.key = o.key; } };

test("Android Back with a sheet open closes the sheet and stays on the screen", () => {
  const f = fakes();
  armBackClose(f.win, f.doc);
  f.doc.open = true;
  f.mutate();
  assert.equal(f.win.history.steps.length, 1, "opening adds one Back step");
  f.back();
  assert.deepEqual(f.keys, ["Escape"], "Back sends Escape, which closes every sheet");
  assert.equal(f.win.location.href, "app/#/exercise/x");
});

test("a sheet closed by tapping removes its Back step, so the next Back leaves normally", () => {
  const f = fakes();
  armBackClose(f.win, f.doc);
  f.doc.open = true;
  f.mutate();
  f.doc.open = false;
  f.mutate();
  assert.equal(f.win.history.steps.length, 0);
  assert.deepEqual(f.keys, []);
});

test("a sheet that moved to another screen keeps that screen (no Back is sent)", () => {
  const f = fakes();
  armBackClose(f.win, f.doc);
  f.doc.open = true;
  f.mutate();
  f.win.location.href = "app/#/exercise/y";
  f.win.history.state = null;
  f.doc.open = false;
  f.mutate();
  assert.equal(f.win.location.href, "app/#/exercise/y");
  assert.equal(f.win.history.steps.length, 1);
});
