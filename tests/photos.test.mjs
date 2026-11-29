import { test } from "node:test";
import assert from "node:assert/strict";
import { armPhotos } from "../js/ui.js";

// Fakes: decode() never settles, like WebKit on SVG.
const fakeImg = (complete = false) => {
  const l = {};
  return {
    complete,
    decode: () => new Promise(() => {}),
    addEventListener: (ev, fn) => (l[ev] = fn),
    fire: (ev) => l[ev]?.(),
  };
};
const fakeRoot = (imgs) => {
  const box = {
    ready: false,
    classList: {
      add(c) {
        box.ready = c === "ready";
      },
    },
    querySelectorAll: () => imgs,
  };
  return { box, root: { querySelectorAll: () => [box] } };
};
const tick = () => new Promise((r) => setTimeout(r, 0));

test("armPhotos: ready once both load, although decode never settles", async () => {
  const [a, b] = [fakeImg(), fakeImg()];
  const { box, root } = fakeRoot([a, b]);
  armPhotos(root);
  a.fire("load");
  await tick();
  assert.equal(box.ready, false);
  b.fire("load");
  await tick();
  assert.equal(box.ready, true);
});

test("armPhotos: an error or an already complete image also counts", async () => {
  const [a, b] = [fakeImg(true), fakeImg()];
  const { box, root } = fakeRoot([a, b]);
  armPhotos(root);
  b.fire("error");
  await tick();
  assert.equal(box.ready, true);
});

test("armPhotos: gives up waiting after 3 s", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { box, root } = fakeRoot([fakeImg(), fakeImg()]);
  armPhotos(root);
  t.mock.timers.tick(3000);
  for (let i = 0; i < 4; i++) await Promise.resolve();
  assert.equal(box.ready, true);
});
