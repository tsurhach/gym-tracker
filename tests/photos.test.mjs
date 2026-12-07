import { test } from "node:test";
import assert from "node:assert/strict";
import { allPictureUrls, armPhotos, exImageUrls, preloadPictures } from "../js/ui.js";
import { readFileSync } from "node:fs";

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

const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
const withSrc = (img, src) => ((img.src = src), img);

// Owner words (iPhone video, 4G): "picture 2 never shows".
test("armPhotos: picture 2 never shows if it fails once -> it is requested again and the box gets .ready", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const [a, b] = [fakeImg(true), withSrc(fakeImg(), "http://x.test/img/ex/leg/1.svg")];
  const { box, root } = fakeRoot([a, b]);
  armPhotos(root);
  b.fire("error");
  await flush();
  assert.equal(box.ready, false);
  t.mock.timers.tick(2000);
  assert.equal(b.src, "http://x.test/img/ex/leg/1.svg?r=1");
  b.fire("load");
  await flush();
  assert.equal(box.ready, true);
});

test("armPhotos: a request stuck for 8 s is repeated, at most 3 times, 8 s apart", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const [a, b] = [fakeImg(true), withSrc(fakeImg(), "http://x.test/1.svg")];
  const { box, root } = fakeRoot([a, b]);
  armPhotos(root);
  t.mock.timers.tick(7999);
  assert.equal(b.src, "http://x.test/1.svg");
  t.mock.timers.tick(1);
  assert.equal(b.src, "http://x.test/1.svg?r=1");
  t.mock.timers.tick(8000);
  assert.equal(b.src, "http://x.test/1.svg?r=2");
  t.mock.timers.tick(8000);
  assert.equal(b.src, "http://x.test/1.svg?r=3");
  t.mock.timers.tick(80000);
  assert.equal(b.src, "http://x.test/1.svg?r=3");
  assert.equal(box.ready, false);
});

test("armPhotos: no more retries once the box has left the page", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const [a, b] = [fakeImg(true), withSrc(fakeImg(), "http://x.test/1.svg")];
  const { box, root } = fakeRoot([a, b]);
  box.isConnected = true;
  armPhotos(root);
  box.isConnected = false;
  t.mock.timers.tick(30000);
  assert.equal(b.src, "http://x.test/1.svg");
});

test("picture count uses the same URL list as exImageUrls, including img and ext", () => {
  const lib = [
    { id: "a", images: 2 },
    { id: "b", images: 1, ext: "png" },
    { id: "c", images: 2, img: "a" }, // borrows a's folder: same URLs, counted once
    { id: "d", images: 0 },
  ];
  assert.deepEqual(allPictureUrls(lib), ["./img/ex/a/0.svg", "./img/ex/a/1.svg", "./img/ex/b/0.png"]);
  const real = JSON.parse(readFileSync(new URL("../data/exercises.json", import.meta.url), "utf8"));
  assert.deepEqual(allPictureUrls(real), [...new Set(real.flatMap(exImageUrls))]);
  // the service worker downloads the same files
  const swUrls = [...new Set(real.flatMap((e) => Array.from({ length: e.images || 0 }, (_, i) => `./img/ex/${e.img || e.id}/${i}.${e.ext || "svg"}`)))];
  assert.deepEqual(allPictureUrls(real), swUrls);
});

test("a picture that was loaded again keeps its colours: no CSS selector ends the src with .svg or .png", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.doesNotMatch(css, /src\$=/);
  assert.match(css, /\.photo img\[src\*="\.svg"\]/);
  assert.match(css, /\.photo img\[src\*="\.png"\]/);
});

// Owner, 7 Dec, after the iPhone test page: "probably D is the best ... it doesnt seem like the pictures switch but
// rather that there is movment". One visible picture swaps its file; frame 2's own <img> is never shown.
test("armPhotos: once both load, the one visible picture swaps between frame 1 and frame 2 every 1.2 s", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  const [a, b] = [fakeImg(true), fakeImg(true)];
  a.src = "x/0.svg";
  b.src = "x/1.svg";
  const { box, root } = fakeRoot([a, b]);
  armPhotos(root);
  await tick();
  assert.equal(box.ready, true);
  t.mock.timers.tick(1200);
  assert.equal(a.src, "x/1.svg");
  t.mock.timers.tick(1200);
  assert.equal(a.src, "x/0.svg");
  assert.match(readFileSync(new URL("../styles.css", import.meta.url), "utf8"), /\.photo \.b \{\s*display: none;/);
});
