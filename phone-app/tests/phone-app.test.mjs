// The phone app is made from the web app by tools/build.mjs. These run with the normal `npm test`, so a web change
// that would break the phone app shows up the same day. No phone and no npm install needed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { APP, PATCHES, REPLACED, WEB, build, patch } from "../tools/build.mjs";

const work = mkdtempSync(join(tmpdir(), "phone-app-"));
const cap = join(work, "capacitor.js");
writeFileSync(cap, "// stand-in\n");
writeFileSync(join(work, "package.json"), '{"type":"module"}');
const make = (name, opts = {}) => build({ out: join(work, name), capacitor: cap, ...opts });
const before = execFileSync("git", ["status", "--porcelain"], { cwd: WEB, encoding: "utf8" });
const { out, info } = make("www");
const load = (f, dir = out) => import(pathToFileURL(join(dir, f)));
const read = (f, dir = out) => readFileSync(join(dir, f), "utf8");

// The phone, faked: records every call.
const calls = [];
let phoneAnswer = {};
globalThis.Capacitor = {
  registerPlugin: (plugin) =>
    new Proxy({}, { get: (_, name) => async (arg) => (calls.push({ plugin, name, arg }), phoneAnswer[name] instanceof Error ? Promise.reject(phoneAnswer[name]) : (phoneAnswer[name] ?? {})) }),
};

class FakeStorage {
  #m = new Map();
  get length() { return this.#m.size; }
  key(i) { return [...this.#m.keys()][i] ?? null; }
  getItem(k) { return this.#m.has(k) ? this.#m.get(k) : null; }
  setItem(k, v) { this.#m.set(String(k), String(v)); }
  removeItem(k) { this.#m.delete(k); }
  clear() { this.#m.clear(); }
}
// A fresh class each time, because watch() changes its methods.
const newStorage = (items = {}) => {
  class S extends FakeStorage {}
  for (const m of ["setItem", "removeItem", "clear"]) S.prototype[m] = FakeStorage.prototype[m];
  const s = new S();
  for (const [k, v] of Object.entries(items)) s.setItem(k, v);
  return { s, proto: S.prototype };
};
const newDisk = (main = null, previous = null) => {
  const d = {
    main, previous, rescued: null, fail: false,
    async loadData() { if (d.fail) throw new Error("io"); return { main: d.main ?? undefined, previous: d.previous ?? undefined }; },
    async saveData({ text, before }) {
      if (d.fail) throw new Error("io");
      if (before === "previous") d.previous = d.main;
      if (before === "rescue") d.rescued = d.main;
      d.main = text;
    },
  };
  return d;
};
const DATA = "gymtracker.v1";

test("without changing what currently exists: making the phone app changes no web file", () => {
  assert.equal(execFileSync("git", ["status", "--porcelain"], { cwd: WEB, encoding: "utf8" }), before);
});

test("a duplicate of the whole setup: every web file is in the phone app, and only the listed ones differ", () => {
  const { files } = make("again");
  const differs = files.filter((f) => read(f, join(work, "again")) !== readFileSync(join(WEB, f), "utf8")).map((f) => f.slice(2)).sort();
  assert.deepEqual(differs, ["index.html", "js/share.js", "js/sync.js", ...REPLACED].sort());
  for (const f of REPLACED) assert.equal(read(f.replace(".js", ".web.js")), readFileSync(join(WEB, f), "utf8"));
});

test("0 pictures missing in the phone app", async () => {
  const lib = JSON.parse(read("data/exercises.json"));
  const { allPictureUrls } = await load("js/ui.js");
  assert.deepEqual(allPictureUrls(lib).filter((u) => !existsSync(join(out, u))), []);
});

test("every file the app imports is inside it", () => {
  const missing = [];
  const all = readdirSync(out, { recursive: true }).filter((f) => f.endsWith(".js") && !f.endsWith("capacitor.js"));
  for (const f of all)
    for (const [, spec] of read(f).matchAll(/(?:from|import)\s*\(?\s*"(\.[^"]+)"/g))
      if (!existsSync(join(out, f, "..", spec))) missing.push(`${f} -> ${spec}`);
  assert.deepEqual(missing, []);
});

test("a changed web line stops the build instead of making a broken app", () => {
  for (const p of PATCHES({ online: false, site: "x" })) {
    assert.throws(() => patch("", p), /found it 0 times/);
    assert.throws(() => patch(p.find + p.find, p), /found it 2 times/);
  }
});

test("the replaced files offer everything the web ones do", async () => {
  for (const f of REPLACED) {
    const [mine, web] = [await load(f), await load(f.replace(".js", ".web.js"))];
    assert.deepEqual(Object.keys(web).filter((k) => !(k in mine)), [], f);
  }
});

test("sync is hidden until switch day, and comes back with one word", async () => {
  assert.equal((await load("js/sync.js")).SYNC_ENABLED, false);
  assert.equal(info.online, false);
  make("online", { config: { online: true, site: "https://tsurhach.github.io/gym-tracker/" } });
  assert.match(read("js/sync.js", join(work, "online")), /SYNC_ENABLED = true/);
});

test("the self-test is never in a real build", () => {
  assert.ok(!existsSync(join(out, "native/smoke.js")));
  assert.doesNotMatch(read("index.html"), /smoke/);
});

test("invite links open the website, not the inside of the phone", () => {
  assert.match(read("js/share.js"), /"https:\/\/tsurhach\.github\.io\/gym-tracker\/"/);
});

// ---- Saved data ----
const quick = { delay: 0 };

test("iPhone cleared the app's web storage: my history comes back", async () => {
  const { restore, watch } = await load("native/mirror.js");
  const disk = newDisk();
  const a = newStorage();
  assert.equal((await restore(a.s, disk)).from, "new");
  const m = watch(a.s, disk, { proto: a.proto, ...quick });
  a.s.setItem(DATA, "my history");
  a.s.setItem("gymtracker.helpSeen", "{}");
  a.s.setItem("other", "not ours");
  await m.flush();
  const b = newStorage();
  assert.equal((await restore(b.s, disk)).from, "phone");
  assert.equal(b.s.getItem(DATA), "my history");
  assert.equal(b.s.getItem("gymtracker.helpSeen"), "{}");
  assert.equal(b.s.getItem("other"), null);
});

test("the app was killed before the copy was written: the newer data on the page wins", async () => {
  const { restore, watch } = await load("native/mirror.js");
  const disk = newDisk();
  const a = newStorage();
  const m = watch(a.s, disk, { proto: a.proto, ...quick });
  a.s.setItem(DATA, "set 1");
  await m.flush();
  FakeStorage.prototype.setItem.call(a.s, DATA, "set 1 and 2"); // saved on the page, never copied
  assert.equal((await restore(a.s, disk)).from, "page");
  assert.equal(a.s.getItem(DATA), "set 1 and 2");
});

test("the page went back to an older save: the newer copy wins", async () => {
  const { restore, watch } = await load("native/mirror.js");
  const disk = newDisk();
  const a = newStorage();
  const m = watch(a.s, disk, { proto: a.proto, ...quick });
  a.s.setItem(DATA, "old");
  await m.flush();
  const seq = a.s.getItem("gymtracker.nativeSeq");
  a.s.setItem(DATA, "new");
  await m.flush();
  const b = newStorage({ [DATA]: "old", "gymtracker.nativeSeq": seq });
  assert.equal((await restore(b.s, disk)).from, "phone");
  assert.equal(b.s.getItem(DATA), "new");
});

test("a copy that cannot be read never starts the app empty", async () => {
  const { restore } = await load("native/mirror.js");
  const disk = newDisk("{ half a file");
  await assert.rejects(restore(newStorage().s, disk), /damaged/);
  disk.fail = true;
  await assert.rejects(restore(newStorage().s, disk));
  assert.equal((await restore(newStorage({ [DATA]: "here" }).s, disk)).from, "page");
});

test("a damaged copy is set aside, and the one before it is used", async () => {
  const { restore, watch } = await load("native/mirror.js");
  const good = JSON.stringify({ format: 1, seq: 4, items: { [DATA]: "good" } });
  const disk = newDisk("broken", good);
  const a = newStorage();
  const back = await restore(a.s, disk);
  assert.deepEqual([back.from, a.s.getItem(DATA)], ["phone", "good"]);
  const m = watch(a.s, disk, { proto: a.proto, before: back.before, ...quick });
  await m.flush();
  assert.equal(disk.rescued, "broken");
  assert.equal(disk.previous, good); // not overwritten by the damaged one
});

test("a failed copy says so, and the next change tries again", async () => {
  const { watch, parseCopy } = await load("native/mirror.js");
  const disk = newDisk();
  disk.fail = true;
  let errors = 0;
  const a = newStorage();
  const m = watch(a.s, disk, { proto: a.proto, onError: () => errors++, ...quick });
  a.s.setItem(DATA, "1");
  await m.flush();
  assert.equal(errors, 1);
  assert.equal(a.s.getItem(DATA), "1");
  disk.fail = false;
  a.s.setItem(DATA, "2");
  await m.flush();
  assert.equal(parseCopy(disk.main).items[DATA], "2");
});

test("a change made while a copy is being written is copied too", async () => {
  const { watch, parseCopy } = await load("native/mirror.js");
  const disk = newDisk();
  const save = disk.saveData;
  const a = newStorage();
  let once = true;
  disk.saveData = async (x) => {
    if (once) (once = false), a.s.setItem(DATA, "second");
    return save(x);
  };
  const m = watch(a.s, disk, { proto: a.proto, ...quick });
  a.s.setItem(DATA, "first");
  await m.flush();
  assert.equal(parseCopy(disk.main).items[DATA], "second");
});

// ---- Rest alarm ----
test("rest over: the phone sets its own alarm, and Skip cancels it, in that order", async () => {
  const push = await load("js/push.js");
  calls.length = 0;
  const endsAt = Date.now() + 90000;
  push.schedule(endsAt);
  await push.cancel();
  assert.deepEqual(calls.map((c) => c.name), ["schedule", "cancel"]);
  const n = calls[0].arg.notifications[0];
  assert.equal(n.schedule.at.getTime(), endsAt);
  assert.equal(n.title, "Rest over");
  assert.equal(calls[1].arg.notifications[0].id, n.id);
});

test("the phone app never sends the rest to the server", () => {
  assert.doesNotMatch(read("js/push.js").replace(/^export \{.*$/m, ""), /fetch|SERVER/);
});

test("notifications not allowed: the switch goes back off", async () => {
  const push = await load("js/push.js");
  phoneAnswer = { requestPermissions: { display: "denied" } };
  assert.equal(await push.enable(), false);
  phoneAnswer = { requestPermissions: { display: "granted" } };
  assert.equal(await push.enable(), true);
  phoneAnswer = {};
});

// ---- Apple Health ----
test("Apple Health gets the workout I finished, and never an import, a discard or an edit", async () => {
  const { justFinished } = await load("native/health.js");
  const { finishSession, discardSession } = await load("js/session.js");
  const running = () => ({ sessions: [], active: { id: "a", workoutName: "Push", startedAt: 1000, entries: [{ exerciseId: "x", name: "X", sets: [{ weight: 1, reps: 1, done: true }] }] } });
  const j = JSON.stringify;
  assert.deepEqual(justFinished(j(running()), j(finishSession(running(), 5000))), { id: "a", name: "Push", start: 1000, end: 5000 });
  assert.equal(justFinished(j(running()), j(discardSession(running()))), null);
  assert.equal(justFinished(j({ sessions: [], active: null }), j(finishSession(running(), 5000))), null);
  assert.equal(justFinished(j(running()), j(running())), null);
  assert.equal(justFinished(null, j(running())), null);
});

// ---- Face ID ----
test("the public key iPhone hands over becomes the key the server checks", async () => {
  const { publicKeyFrom } = await load("js/passkey.js");
  for (const extra of [0, 100]) {
    const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const raw = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
    const cose = [0xa5, 1, 2, 3, 0x26, 0x20, 1, 0x21, 0x58, 0x20, ...raw.slice(1, 33), 0x22, 0x58, 0x20, ...raw.slice(33)];
    const id = new Uint8Array(20 + extra);
    const auth = [...new Uint8Array(32), 0x5d, 0, 0, 0, 0, ...new Uint8Array(16), 0, id.length, ...id, ...cose];
    const len = auth.length < 256 ? [0x58, auth.length] : [0x59, auth.length >> 8, auth.length & 255];
    const text = (s) => [0x60 + s.length, ...new TextEncoder().encode(s)];
    const att = Uint8Array.from([0xa3, ...text("fmt"), ...text("none"), ...text("attStmt"), 0xa0, ...text("authData"), ...len, ...auth]);
    assert.deepEqual(publicKeyFrom(att), new Uint8Array(await crypto.subtle.exportKey("spki", pair.publicKey)));
  }
  assert.throws(() => publicKeyFrom(new Uint8Array(50)));
});

test("closing the Face ID window shows no error", async () => {
  const pk = await load("js/passkey.js");
  const { friendlyError } = await load("js/friendly.js");
  phoneAnswer = { passkeyAssert: Object.assign(new Error("x"), { code: "CANCELED" }) };
  await assert.rejects(pk.assert({ challenge: "c" }), (e) => friendlyError(e) === "");
  phoneAnswer = {};
});

// ---- Words and settings that must agree ----
test("0 Hebrew sentences missing", async () => {
  const { WORDS } = await load("native/words.js");
  assert.deepEqual(Object.keys(WORDS.en).filter((k) => !WORDS.he[k]), []);
});

test("the Swift file has every feature the page calls", () => {
  const swift = readFileSync(join(APP, "ios/App/App/GymPhone.swift"), "utf8");
  const used = new Set();
  for (const f of ["native/boot.js", "native/mirror.js", "native/shims.js", "native/panel.js", "native/health.js", "js/passkey.js"])
    for (const [, name] of read(f).matchAll(/\b(?:phone|disk)\.(\w+)\(/g)) used.add(name);
  assert.ok(used.size >= 8, [...used].join());
  for (const name of used) {
    assert.ok(swift.includes(`CAPPluginMethod(name: "${name}"`), name);
    assert.ok(swift.includes(`@objc func ${name}(`), name);
  }
});

test("the phone app is named like the web app", () => {
  const { appName } = JSON.parse(readFileSync(join(APP, "capacitor.config.json"), "utf8"));
  assert.equal(appName, JSON.parse(readFileSync(join(WEB, "manifest.webmanifest"), "utf8")).name);
});

test("no link files in the repo: GitHub refuses to publish the website when one points nowhere", () => {
  const links = execFileSync("git", ["ls-files", "-s"], { cwd: WEB, encoding: "utf8" }).split("\n").filter((l) => l.startsWith("120000"));
  assert.deepEqual(links, []);
});
