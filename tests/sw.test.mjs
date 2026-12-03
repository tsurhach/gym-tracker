import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync, existsSync, readdirSync, mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { precacheList, computeVersion, computeImageVersion } from "../tools/stamp-sw.mjs";

const root = new URL("../", import.meta.url);
const sw = readFileSync(new URL("sw.js", root), "utf8");
const listed = precacheList(sw);

function jsFiles(dir) {
  return readdirSync(new URL(dir, root), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? jsFiles(`${dir}${e.name}/`)
      : e.name.endsWith(".js")
        ? [`./${dir}${e.name}`]
        : [],
  );
}

test("every precached file exists", () => {
  for (const u of listed) {
    assert.ok(existsSync(new URL(u === "./" ? "index.html" : u, root)), u);
  }
});

test("every js file is precached", () => {
  for (const f of jsFiles("js/")) assert.ok(listed.includes(f), `missing ${f}`);
});

test("every static file the page loads is precached", () => {
  for (const f of [
    "./index.html",
    "./styles.css",
    "./manifest.webmanifest",
    "./data/exercises.json",
    "./icons/icon-192.png",
    "./icons/icon-512.png",
    "./icons/apple-touch-icon.png",
  ])
    assert.ok(listed.includes(f), `missing ${f}`);
});

test("sw.js VERSION matches the precached files", () => {
  const version = sw.match(/const VERSION = "([^"]*)";/)[1];
  assert.equal(
    version,
    computeVersion(sw),
    "sw.js VERSION is stale: run `npm run stamp` and commit sw.js",
  );
});

test("sw.js IMG_VERSION matches the exercise drawings", () => {
  assert.equal(sw.match(/const IMG_VERSION = "([^"]*)";/)[1], computeImageVersion(), "run `npm run stamp` and commit sw.js");
});

test("changing a drawing changes VERSION and IMG_VERSION", () => {
  const dir = mkdtempSync(join(tmpdir(), "stamp-"));
  mkdirSync(join(dir, "img/ex/a"), { recursive: true });
  writeFileSync(join(dir, "index.html"), "x");
  writeFileSync(join(dir, "img/ex/a/0.svg"), "<svg/>");
  const root = pathToFileURL(dir + "/");
  const swText = `const PRECACHE = ["./"];`;
  const [v1, i1] = [computeVersion(swText, root), computeImageVersion(root)];
  writeFileSync(join(dir, "img/ex/a/0.svg"), "<svg>2</svg>");
  assert.notEqual(computeVersion(swText, root), v1);
  assert.notEqual(computeImageVersion(root), i1);
});

// --- behaviour, run against sw.js in a vm with in-memory caches and no network ---
function boot({ failOn } = {}) {
  const stores = new Map();
  const net = [];
  let offline = false;
  const keyOf = (r, search = true) => {
    const u = new URL(typeof r === "string" ? r : r.url, "http://x.test/app/");
    return search ? u.href : u.origin + u.pathname;
  };
  const makeCache = (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const m = stores.get(name);
    return {
      addAll: async (reqs) => {
        for (const r of reqs) {
          if (failOn && keyOf(r).endsWith(failOn)) throw new TypeError("fail");
        }
        for (const r of reqs) m.set(keyOf(r), new Response("body of " + keyOf(r)));
      },
      put: async (r, res) => void m.set(keyOf(r), res),
      match: async (r, o) => {
        const k = keyOf(r, !o?.ignoreSearch);
        for (const [mk, v] of m) if (o?.ignoreSearch ? mk.split("?")[0] === k : mk === k) return v.clone();
      },
    };
  };
  const listeners = {};
  const shown = [];
  const skipped = { n: 0 };
  const clients = { list: [], opened: [] };
  const ctx = {
    self: {
      addEventListener: (t, f) => (listeners[t] = f),
      clients: {
        claim: async () => {},
        matchAll: async () => clients.list,
        openWindow: async (u) => void clients.opened.push(u),
      },
      skipWaiting: async () => void skipped.n++,
      registration: { showNotification: async (t, o) => void shown.push([t, o]) },
    },
    location: { origin: "http://x.test" },
    caches: {
      open: async (n) => makeCache(n),
      keys: async () => [...stores.keys()],
      delete: async (n) => stores.delete(n),
    },
    fetch: async (r) => {
      net.push(keyOf(r));
      if (offline) throw new TypeError("offline");
      return new Response("net " + keyOf(r));
    },
    Request: class { constructor(url, init) { this.url = new URL(url, "http://x.test/app/").href; this.init = init; } },
    Response, URL, Promise, JSON, Array, Error, TypeError, RegExp,
  };
  vm.createContext(ctx);
  vm.runInContext(sw, ctx);
  const fire = async (type, ev = {}) => {
    const waits = [];
    let response;
    await listeners[type]({ ...ev, waitUntil: (p) => waits.push(p), respondWith: (p) => (response = p) });
    await Promise.all(waits);
    return response && (await response);
  };
  return { skipped, stores, net, fire, listeners, shown, clients, setOffline: (v) => (offline = v) };
}
const VERSION = sw.match(/const VERSION = "([^"]*)";/)[1];
const IMG_VERSION = sw.match(/const IMG_VERSION = "([^"]*)";/)[1];
const req = (path, mode = "no-cors", method = "GET") => ({ url: "http://x.test/app/" + path, method, mode });

test("install caches every PRECACHE url into the versioned shell cache", async () => {
  const w = boot();
  await w.fire("install");
  assert.equal(w.stores.get(`gym-tracker-shell-${VERSION}`).size, new Set(listed.map((u) => new URL(u, "http://x.test/app/").href)).size);
});

test("install fails if any precached file fails", async () => {
  const w = boot({ failOn: "/js/store.js" });
  await assert.rejects(w.fire("install"));
});

test("activate deletes only old gym-tracker shell and image caches", async () => {
  const w = boot();
  for (const n of ["gym-tracker-shell-old", "gym-tracker-img-v1", "gym-tracker-img-v2", `gym-tracker-img-${IMG_VERSION}`, "other-app-v1", `gym-tracker-shell-${VERSION}`])
    w.stores.set(n, new Map());
  await w.fire("activate");
  assert.deepEqual([...w.stores.keys()].sort(), [`gym-tracker-img-${IMG_VERSION}`, `gym-tracker-shell-${VERSION}`, "other-app-v1"].sort());
});

test("shell requests come from the cache without touching the network", async () => {
  const w = boot();
  await w.fire("install");
  const res = await w.fire("fetch", { request: req("js/app.js") });
  assert.match(await res.text(), /js\/app\.js/);
  const nav = await w.fire("fetch", { request: req("?sw=1", "navigate") });
  assert.ok(nav);
  assert.deepEqual(w.net, []);
});

test("offline navigation falls back to index.html; cross-origin and POST pass through", async () => {
  const w = boot();
  await w.fire("install");
  w.setOffline(true);
  const res = await w.fire("fetch", { request: req("somewhere", "navigate") });
  assert.match(await res.text(), /index\.html/);
  assert.equal(await w.fire("fetch", { request: { url: "https://other.test/a.js", method: "GET", mode: "cors" } }), undefined);
  assert.equal(await w.fire("fetch", { request: req("js/app.js", "cors", "POST") }), undefined);
});

test("images are cached on first fetch in the unversioned image cache", async () => {
  const w = boot();
  await w.fire("fetch", { request: req("img/ex/a/0.svg") });
  assert.ok(w.stores.get(`gym-tracker-img-${IMG_VERSION}`).size === 1);
  await w.fire("fetch", { request: req("img/ex/a/0.svg") });
  assert.equal(w.net.length, 1);
});

test("two cache-images messages at once start one download run, not two", async () => {
  const w = boot();
  const waits = [];
  const ev = { waitUntil: (p) => waits.push(p) };
  w.listeners.message(ev);
  w.listeners.message(ev);
  await Promise.all(waits);
  assert.equal(w.net.filter((u) => u.endsWith("data/exercises.json")).length, 1);
  w.listeners.message(ev); // after the first run ended, a new one may start
  await Promise.all(waits);
  assert.equal(w.net.filter((u) => u.endsWith("data/exercises.json")).length, 2);
});

test("a new worker skips waiting only after the whole shell is cached", async () => {
  const w = boot();
  await w.fire("install");
  assert.equal(w.skipped.n, 1);
  const bad = boot({ failOn: "/js/store.js" });
  await assert.rejects(bad.fire("install"));
  assert.equal(bad.skipped.n, 0);
});

test("icons come from the versioned shell cache, not the image cache", async () => {
  const w = boot();
  await w.fire("install");
  const res = await w.fire("fetch", { request: req("icons/icon-192.png") });
  assert.match(await res.text(), /icons\/icon-192\.png/);
  assert.deepEqual(w.net, []);
  assert.equal(w.stores.has(`gym-tracker-img-${IMG_VERSION}`), false);
});

test("a push shows one 'Rest over' notification, replacing the last", async () => {
  const w = boot();
  await w.fire("push");
  assert.equal(w.shown.length, 1);
  const [title, opts] = w.shown[0];
  assert.equal(title, "Rest over");
  assert.equal(opts.tag, "rest");
  assert.equal(opts.renotify, true);
  assert.equal(opts.icon, "./icons/icon-192.png");
});

test("tapping the notification closes it and focuses the app, or opens it", async () => {
  const w = boot();
  let closed = 0;
  const n = { close: () => closed++ };
  await w.fire("notificationclick", { notification: n });
  assert.equal(closed, 1);
  assert.deepEqual(w.clients.opened, ["./"]);
  let focused = 0;
  w.clients.list = [{ focus: async () => focused++ }];
  await w.fire("notificationclick", { notification: n });
  assert.equal(focused, 1);
  assert.deepEqual(w.clients.opened, ["./"]);
});

test("imageFirst ignores the query and stores a ?r= retry under the plain URL", async () => {
  assert.match(sw, /cache\.match\(event\.request, \{ ignoreSearch: true \}\)/);
  const w = boot();
  await w.fire("fetch", { request: req("img/ex/a/1.svg?r=1") });
  const keys = [...w.stores.get(`gym-tracker-img-${IMG_VERSION}`).keys()];
  assert.deepEqual(keys, ["http://x.test/app/img/ex/a/1.svg"]);
  await w.fire("fetch", { request: req("img/ex/a/1.svg?r=2") });
  await w.fire("fetch", { request: req("img/ex/a/1.svg") });
  assert.equal(w.net.length, 1, "later requests come from the stored copy");
});
