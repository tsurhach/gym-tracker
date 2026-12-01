import { test } from "node:test";
import assert from "node:assert/strict";
import { armPhotos, preloadPictures } from "../js/ui.js";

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

test("armPhotos: an already complete image counts as loaded", async () => {
  const [a, b] = [fakeImg(true), fakeImg(true)];
  const { box, root } = fakeRoot([a, b]);
  armPhotos(root);
  await tick();
  assert.equal(box.ready, true);
});

// Owner words: "the second picture is blank". A fade started against a frame still downloading shows blank.
test("armPhotos: frame 1 loaded, frame 2 not after 3 s -> no fade; frame 2 loads later -> fade", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const [a, b] = [fakeImg(), fakeImg()];
  const { box, root } = fakeRoot([a, b]);
  armPhotos(root);
  a.fire("load");
  t.mock.timers.tick(3000);
  for (let i = 0; i < 6; i++) await Promise.resolve();
  assert.equal(box.ready, false, "no blind 3 s start");
  b.fire("load");
  for (let i = 0; i < 6; i++) await Promise.resolve();
  assert.equal(box.ready, true);
});

test("armPhotos: a frame that fails to load never starts the fade", async () => {
  const [a, b] = [fakeImg(true), fakeImg()];
  const { box, root } = fakeRoot([a, b]);
  armPhotos(root);
  b.fire("error");
  await tick();
  assert.equal(box.ready, false);
});

test("preloadPictures requests both frames of every exercise in the workout", () => {
  const seen = [];
  class Img { set src(u) { seen.push(u); } }
  const lib = { a: { id: "a", images: 2 }, b: { id: "b", images: 1, ext: "png" }, c: { id: "c", images: 0 } };
  preloadPictures(["a", "b", "c", "gone"], (id) => lib[id], Img);
  assert.deepEqual(seen, ["./img/ex/a/0.svg", "./img/ex/a/1.svg", "./img/ex/b/0.png"]);
});
