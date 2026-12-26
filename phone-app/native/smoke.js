// Self-test for the simulator (tools/simulator.sh). Only in `npm run build -- --smoke`, never in a real build.
// First run on an empty phone: put in one plan and one workout, reload. Then check, and write the answers to
// Documents/smoke.json.
import { files, notices, phone } from "./bridge.js";

const KEY = "gymtracker.v1";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms = 15000) => {
  for (const end = Date.now() + ms; Date.now() < end; await wait(100)) if (await f()) return true;
  return false;
};

async function seed() {
  const st = JSON.parse(localStorage.getItem(KEY)) ?? { version: 1, customExercises: [], workouts: [], active: null, sessions: [] };
  const [ex] = await (await fetch("./data/exercises.json")).json();
  const at = Date.now() - 3600e3;
  st.settings = { goal: "muscle", showPhotos: true, lastExportAt: null, lang: "en", tourDone: true, appearance: { mode: "dark", theme: "lime", accent: "#c8f04a" } };
  st.workouts = [{ id: "w1", name: "Self-test day", muscles: [], items: [{ exerciseId: ex.id, sets: 3, repMin: 8, repMax: 12, step: 2.5 }] }];
  st.sessions = [{ id: "s1", workoutName: "Self-test day", startedAt: at, finishedAt: at + 1800e3, entries: [{ exerciseId: ex.id, name: ex.name, sets: [{ weight: 50, reps: 10, done: true }] }] }];
  localStorage.setItem("gymtracker.feedback", JSON.stringify({ done: at })); // the feedback page would cover the pictures
  localStorage.setItem(KEY, JSON.stringify(st));
  await wait(1500); // the safety copy is written
  location.reload();
}

async function checks() {
  const out = { startedFrom: gymBoot.from };
  const note = async (name, f) => {
    try {
      out[name] = await Promise.race([f(), wait(20000).then(() => Promise.reject(new Error("no answer in 20 s")))]);
    } catch (e) {
      out[name] = `ERROR ${e?.message ?? e}`;
    }
    console.log("self-test", name, JSON.stringify(out[name])); // simulator.sh keeps the log
  };
  await note("sessions", () => JSON.parse(localStorage.getItem(KEY)).sessions.length);
  await note("safetyCopySessions", async () => JSON.parse(JSON.parse((await phone.loadData()).main).items[KEY]).sessions.length);
  await note("screens", async () => {
    const bad = [];
    for (const h of ["today", "history", "muscles", "weight", "plan", "help", "settings"]) {
      location.hash = `#/${h}`;
      await wait(500);
      const app = document.getElementById("app");
      if (!app.innerText.trim() || app.querySelector("[data-act=copy-err]")) bad.push(h);
    }
    return bad.length ? `ERROR ${bad}` : "ok";
  });
  await note("thisPhonePanel", () => !!document.querySelector("#this-phone"));
  await note("version", () => document.querySelector("#app-version")?.textContent);
  await note("homeScreenHintHidden", async () => {
    location.hash = "#/help";
    await wait(300);
    return getComputedStyle(document.querySelector("#help-install")).display === "none";
  });
  await note("picture", () => new Promise((ok) => {
    const i = new Image();
    i.onload = () => ok(i.naturalWidth > 0);
    i.onerror = () => ok(false);
    fetch("./data/exercises.json").then((r) => r.json()).then((l) => {
      const e = l.find((x) => x.images === 2);
      i.src = `./img/ex/${e.img ?? e.id}/1.${e.ext ?? "svg"}`;
    });
  }));
  await note("alarmSet", async () => {
    await phone.quietNotices();
    const push = await import("../js/push.js");
    await push.schedule(Date.now() + 60000);
    const n = (await notices.getPending()).notifications.length;
    await push.cancel();
    return `${n} then ${(await notices.getPending()).notifications.length}`;
  });
  await note("exportFile", async () => {
    const data = btoa("hello");
    await files.writeFile({ path: "export/t.txt", directory: "CACHE", data, recursive: true });
    await files.appendFile({ path: "export/t.txt", directory: "CACHE", data });
    return atob((await files.readFile({ path: "export/t.txt", directory: "CACHE" })).data);
  });
  await note("keepAwake", async () => (await navigator.wakeLock.request("screen")).release().then(() => "ok"));
  await note("mediaStore", async () => {
    const m = await import("../js/media.js");
    await m.putBlob("smoke", new Blob(["x"]));
    const ok = (await m.getBlob("smoke"))?.size === 1;
    await m.deleteMedia("smoke", false);
    return ok;
  });
  out.browser = {
    secure: isSecureContext,
    crypto: !!crypto.subtle,
    share: !!navigator.share,
    clipboard: !!navigator.clipboard,
    audioSession: !!navigator.audioSession,
    microphone: !!navigator.mediaDevices?.getUserMedia,
    recorder: typeof MediaRecorder !== "undefined",
    agent: navigator.userAgent,
  };
  await note("lastError", () => localStorage.getItem("gymtracker.lastError"));
  location.hash = "#/today";
  await files.writeFile({ path: "smoke.json", directory: "DOCUMENTS", data: JSON.stringify(out, null, 1), encoding: "utf8" });
}

await until(() => globalThis.gymBoot && document.getElementById("app").childElementCount);
if (JSON.parse(localStorage.getItem(KEY) ?? "{}").sessions?.length) await checks();
else await seed();
