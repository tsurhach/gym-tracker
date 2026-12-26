import { MUSCLES } from "../constants.js";
import { PLATE_SIZES, gymPlates } from "../logic.js";
import { exportCsv, exportJson } from "../store.js";
import { addBackup } from "../sync.js";
import { applyImport, hasImport, previewImport, readHistory, undoImport } from "../importhistory.js";
import { buildFullBackup, fmtSize, readBackup } from "../backup.js";
import { calHtml, bindCal } from "./calui.js";
import { appearanceHtml, bindAppearance } from "./appearance.js";
import { allMediaKeys, checkSound, getBlob, readMedia, restoreMedia, SOUND_KEY } from "../media.js";
import {
  loadCustom,
  MAX_SOUND_SECONDS,
  parseRest,
  restLength,
  setCustomSound,
  testSound,
} from "../rest.js";
import * as push from "../push.js";
import { allPictureUrls, confirmSheet, esc, showBanner } from "../ui.js";
import { applyLang, heEnabled, lang, ltr, ltrText, t as tr, tk, weekday } from "../i18n/index.js";
import { openFeedback } from "../feedback.js";
import { downloadPictures, runningVersion, savedPictureCount } from "../update.js";

// Settings screen (#/settings): everything that used to sit under the plan on the Plan screen.
// Typed boxes (rest length) are never redrawn on input; they save on change and flush on pagehide, visibilitychange and hashchange.
const isoDay = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function download(filename, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a); // iOS Safari needs the link in the document
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// Which sections are open is a per-viewer preference kept in localStorage (never in the plan data), so a redraw
// while editing keeps them open. Toggling only records the choice: it does not redraw.
const OPEN_KEY = "gymtracker.settingsOpen";
const openSet = (() => {
  try {
    const v = JSON.parse(localStorage.getItem(OPEN_KEY));
    return new Set(
      Array.isArray(v) ? v.filter((k) => typeof k === "string") : [],
    );
  } catch {
    return new Set();
  }
})();
function rememberOpen(key, on) {
  if (on) openSet.add(key);
  else openSet.delete(key);
  try {
    localStorage.setItem(OPEN_KEY, JSON.stringify([...openSet]));
  } catch {}
}
const section = (
  key,
  title,
  body,
  { count = "", attrs = "", force = false, auto = false } = {},
) =>
  `<details class="card sec" data-sec="${esc(key)}"${attrs}${force || openSet.has(key) ? " open" : ""}>
    <summary><span class="sec-title"${auto ? ' dir="auto"' : ""}>${esc(title)}</span>${count ? `<span class="sec-count muted">· ${esc(count)}</span>` : ""}</summary>
    <div class="sec-body">${body}</div>
  </details>`;

// Weekly schedule (settings.schedule.days): chips pick the days, a select per day picks the workout.
function scheduleHtml(state) {
  const raw = state.settings.schedule?.days;
  const days = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const wd = [0, 1, 2, 3, 4, 5, 6];
  const on = wd.filter((d) => Object.hasOwn(days, d));
  return `<p class="muted small" style="margin-top:0">${tr("plan.sch.hint")}</p>
    <div class="seg" role="group" aria-label="${tr("plan.sch.days.aria")}">${wd.map((d) => `<button class="chip" data-sch="day" data-d="${d}" aria-pressed="${on.includes(d)}" aria-label="${weekday(d, "long")}">${weekday(d, "narrow")}</button>`).join("")}</div>
    ${on
      .map(
        (d) => `<label class="setting">${weekday(d)}
        <select data-sch="sel" data-d="${d}" aria-label="${tr("plan.sch.on.aria", { day: weekday(d) })}">
          <option value="next">${tr("plan.sch.next")}</option>
          ${state.workouts.map((w) => `<option value="${esc(w.id)}"${days[d] === w.id ? " selected" : ""}>${esc(w.name)}</option>`).join("")}
        </select></label>`,
      )
      .join("")}
    ${on.length ? `<button class="btn" data-sch="clear" style="margin-top:8px">${tr("plan.sch.clear")}</button>` : ""}
    <div data-calbox>${calHtml(state)}</div>`;
}

let versionText = ""; // last known, so a redraw does not blank the line
let picTimer = 0;

// "Pictures saved on this phone: N of M". Stops the 2 s re-count once all are saved or the line has left the page.
function paintPictures(root, urls) {
  const line = root.querySelector("[data-pics]");
  const btn = root.querySelector('[data-act="pics-dl"]');
  if (!line?.isConnected) return clearInterval(picTimer);
  return savedPictureCount(urls).then((n) => {
    if (!line.isConnected) return;
    btn.hidden = n === null;
    const note = root.querySelector("[data-pics-note]");
    if (n === null) {
      line.textContent = tr("plan.pics.na");
      note.hidden = true;
      return clearInterval(picTimer);
    }
    line.textContent = tr("plan.pics.line", { n: ltrText(String(n)), m: ltrText(String(urls.length)) });
    const all = n >= urls.length;
    note.hidden = all;
    btn.disabled = all;
    btn.textContent = tr(all ? "plan.pics.all" : "plan.pics.btn");
    if (all) clearInterval(picTimer);
  });
}

export function render(root, ctx) {
  const { state } = ctx;
  const { settings } = state;

  root.innerHTML = `<h1 class="title">${tr("tab.settings")}</h1>
    <a class="card weight-card" href="#/help"><span>${tr("plan.help.title")}</span><span class="muted small">${tr("plan.help.sub")}</span></a>
    ${ctx.sync ? `<a class="card weight-card" href="#/sync"><span>${tr("plan.sync.title")}</span><span class="muted small">${esc(ctx.sync.status())}</span></a>` : ""}
    ${ctx.share ? `<a class="card weight-card" href="#/people"><span>${tr("plan.people.title")}</span><span class="muted small">${tr("plan.people.sub")}</span></a>` : ""}
    <button class="card weight-card fb-open" data-act="feedback"><span>${tr("fb.open")}</span><span class="muted small">${tr("fb.open.sub")}</span></button>
    ${section("g:schedule", tr("plan.sec.schedule"), `<div data-schedule>${scheduleHtml(state)}</div>`)}
    ${section(
      "g:settings",
      tr("plan.sec.settings"),
      `<div class="setting-group" data-appearance role="group" aria-label="${tr("plan.set.appearance")}">${appearanceHtml(settings)}</div>
      ${languageHtml(settings)}
      ${weekStartHtml(settings)}
      <label class="setting">${tr("plan.set.photos")}
        <input type="checkbox" data-field="showPhotos"${settings.showPhotos ? " checked" : ""} />
      </label>
      <p class="muted small" data-pics>${tr("plan.pics.line", { n: "…", m: "…" })}</p>
      <button class="btn" data-act="pics-dl" hidden>${tr("plan.pics.btn")}</button>
      <p class="muted small" data-pics-note>${tr("plan.pics.note")}</p>
      <label class="setting">${tr("plan.set.bodyadvice")}
        <input type="checkbox" data-field="bodyAdvice"${settings.bodyAdvice === false ? "" : " checked"} />
      </label>
      <p class="muted small">${tr("plan.set.bodyadvice.sub")}</p>
      <label class="setting">${tr("plan.set.warmups")}
        <input type="checkbox" data-field="warmups"${settings.warmups === true ? " checked" : ""} />
      </label>
      <p class="muted small">${tr("plan.set.warmups.sub")}</p>
      <label class="setting">${tr("plan.set.stuck")}
        <input type="checkbox" data-field="stuckNote"${settings.stuckNote === false ? "" : " checked"} />
      </label>
      <p class="muted small">${tr("plan.set.stuck.sub", { n: ltr(3) })}</p>
      <label class="setting">${tr("plan.set.max")}
        <input type="checkbox" data-field="showMax"${settings.showMax === true ? " checked" : ""} />
      </label>
      <p class="muted small">${tr("plan.set.max.sub")}</p>
      <div class="setting" role="group" aria-label="${tr("plan.set.rest")}">${tr("plan.set.rest")}
        <span class="rest-in">
          <input data-field="restMin" inputmode="numeric" aria-label="${tr("plan.set.restmin.aria")}" value="${Math.floor(restLength(settings) / 60)}" /> ${tr("plan.unit.min")}
          <input data-field="restSec" inputmode="numeric" aria-label="${tr("plan.set.restsec.aria")}" value="${restLength(settings) % 60}" /> ${tr("plan.unit.sec")}
        </span>
      </div>
      <p class="muted small">${tr("plan.set.rest.off", { time: ltr("0:00") })}</p>
      <label class="setting">${tr("plan.set.notify")}
        <input type="checkbox" data-field="notifyRest"${settings.notifyRest ? " checked" : ""}${push.supported() ? "" : " disabled"} />
      </label>
      ${push.supported() ? "" : `<p class="muted small">${tr("plan.set.notify.sub")}</p>`}
      <div class="setting-group" id="rest-sound" role="group" aria-label="${tr("plan.snd.title")}">${soundHtml()}</div>
`,
    )}
    ${section(
      "g:plates",
      tr("plan.sec.plates"),
      `<div class="setting-group" role="group" aria-label="${tr("plan.plates.aria")}">
        <div class="muted small">${tr("plan.plates.label")}</div>
        <div class="plate-pick">${PLATE_SIZES.map((k) => `<label><input type="checkbox" data-field="plate" data-kg="${k}"${gymPlates(settings).includes(k) ? " checked" : ""} /> ${ltr(k)}</label>`).join("")}</div>
      </div>`,
    )}
    ${section(
      "g:backup",
      tr("plan.sec.backup"),
      `<button class="btn" data-act="export">${tr("plan.export")}</button>
      <button class="btn" data-act="export-full">${tr("plan.export.full")}</button>
      <p class="muted small">${tr("plan.export.full.note")}</p>
      <button class="btn" data-act="export-csv">${tr("plan.export.csv")}</button>
      <p class="muted small">${tr("plan.export.plain.note")}</p>
      <label class="btn file-btn">${tr("plan.import")}
        <input type="file" data-field="import" accept="application/json,.json" />
      </label>
      <label class="btn file-btn">${tr("ih.btn")}
        <input type="file" data-field="history" accept=".csv,.tsv,.txt,text/csv,text/comma-separated-values,text/tab-separated-values,text/plain" />
      </label>
      <p class="muted small">${tr("ih.note")}</p>
      ${hasImport(state) ? `<button class="btn" data-act="undo-import">${tr("ih.undo")}</button>` : ""}
      <p class="muted small" id="app-version">${versionText}</p>
      <p class="muted small" id="credits">${tr("plan.credits")}</p>`,
    )}`;
  runningVersion().then((v) => {
    versionText = v
      ? tr("plan.version", { v: ltrText(v) })
      : tr("plan.version.none");
    const el = root.querySelector("#app-version");
    if (el) el.textContent = versionText; // no redraw: typed values stay put
  });

  current = { root, ctx };
  const picUrls = allPictureUrls(ctx.library);
  clearInterval(picTimer);
  paintPictures(root, picUrls);
  picTimer = setInterval(() => paintPictures(root, picUrls), 2000);
  getBlob(SOUND_KEY).then((b) => {
    snd.custom = !!b;
    paintSound();
  });

  // "toggle" does not bubble, so listen in the capture phase. Only remembers; never redraws.
  root.addEventListener(
    "toggle",
    (e) => {
      const k = e.target.dataset?.sec;
      if (k) rememberOpen(k, e.target.open);
    },
    true,
  );

  root.addEventListener("click", async (e) => {
    syncRest(ctx); // iOS taps do not blur the field, so no change event can be relied on
    const t = e.target.closest("[data-act]");
    if (!t) return;
    switch (t.dataset.act) {
      case "feedback":
        return openFeedback(ctx);
      case "pics-dl": {
        downloadPictures();
        return;
      }
      case "weekstart": {
        if (t.dataset.mode === "auto") delete settings.weekStart;
        else settings.weekStart = t.dataset.mode;
        await ctx.save();
        return;
      }
      case "lang":
      case "gender": {
        settings[t.dataset.act] = t.dataset.mode;
        applyLang(settings); // page language, direction and wording now; the screen redraws below
        await ctx.save();
        return;
      }
      case "undo-import": {
        if (!(await confirmSheet(tr("ih.undo.ask"), tr("ih.undo.label"), undefined, { danger: true }))) return;
        const before = structuredClone(ctx.state);
        const n = undoImport(ctx.state);
        if (await ctx.save()) showBanner(tr("ih.undone", { n }), { kind: "ok" });
        else ctx.state = before;
        return;
      }
      case "export": {
        settings.lastExportAt = Date.now();
        download(
          `gym-tracker-backup-${isoDay()}.json`,
          new Blob([exportJson(state)], { type: "application/json" }),
        );
        break;
      }
      case "export-full": {
        t.disabled = true;
        const before = settings.lastExportAt;
        settings.lastExportAt = Date.now(); // the file itself then records it, like the plain backup
        let size;
        try {
          const blob = await buildFullBackup(
            state,
            await allMediaKeys(),
            readMedia,
          );
          // Check the file would import, unless it is too big to read back safely on a phone.
          if (blob.size <= VERIFY_MAX) readBackup(await blob.text());
          size = blob.size;
          download(`gym-tracker-full-backup-${isoDay()}.json`, blob);
        } catch {
          settings.lastExportAt = before;
          t.disabled = false;
          showBanner(tr("plan.export.fail"));
          return;
        }
        await ctx.save({ render: false }); // no redraw: the owner may have started typing meanwhile
        t.disabled = false;
        showBanner(
          tr("plan.export.full.done", { size: ltrText(fmtSize(size)) }),
          { kind: "ok" },
        );
        return;
      }
      case "export-csv":
        download(
          `gym-tracker-sets-${isoDay()}.csv`,
          new Blob(
            [
              "\uFEFF",
              exportCsv(state, (id) => ctx.lookup(id)?.timed === true),
            ],
            { type: "text/csv;charset=utf-8" },
          ) /* BOM: Excel reads Hebrew names as UTF-8 */,
        );
        return;
      default:
        return;
    }
    const saved = await ctx.save();
    if (saved && t.dataset.act === "export")
      showBanner(tr("plan.export.done"), { kind: "ok" });
  });

  // Tapping a number box selects its content, so typing replaces it.
  root.addEventListener(
    "focusin",
    (e) => e.target.matches?.(".rest-in input") && e.target.select(),
  );

  // Schedule: repaints only its own box, so no full redraw.
  const schedule = (e) => {
    const t = e.target.closest?.("[data-sch]");
    if (!t || (e.type === "click") === (t.dataset.sch === "sel")) return;
    const days = { ...settings.schedule?.days };
    if (t.dataset.sch === "day") {
      if (Object.hasOwn(days, t.dataset.d)) delete days[t.dataset.d];
      else days[t.dataset.d] = "next";
    } else if (t.dataset.sch === "sel") days[t.dataset.d] = t.value;
    if (t.dataset.sch === "clear" || !Object.keys(days).length)
      delete settings.schedule;
    else settings.schedule = { days };
    if (t.dataset.sch !== "sel")
      root.querySelector("[data-schedule]").innerHTML = scheduleHtml(state);
    ctx.save({ render: false });
  };
  root.addEventListener("click", schedule);
  root.addEventListener("change", schedule);
  bindCal(root, ctx);
  bindAppearance(root, ctx);

  root.addEventListener("click", (e) => {
    const b = e.target.closest("[data-snd]");
    if (!b || b.tagName !== "BUTTON") return;
    const k = b.dataset.snd;
    if (k === "test") testSound();
    else if (k === "rec") toggleRec();
    else if (k === "default") removeSound();
  });

  root.addEventListener("change", async (e) => {
    const t = e.target;
    if (t.dataset.snd === "file") return chooseSound(t);
    const field = t.dataset.field;
    if (!field) return;

    if (field === "showPhotos") settings.showPhotos = t.checked;
    else if (field === "bodyAdvice" || field === "stuckNote" || field === "warmups" || field === "showMax")
      settings[field] = t.checked;
    else if (field === "plate")
      settings.plates = PLATE_SIZES.filter((k) =>
        k === Number(t.dataset.kg)
          ? t.checked
          : gymPlates(settings).includes(k),
      );
    else if (field === "notifyRest") {
      // enable() must start inside this tap, so nothing is awaited before it.
      if (t.checked) {
        settings.notifyRest = await push.enable();
        if (!settings.notifyRest) showBanner(tr("plan.notify.blocked"));
      } else {
        settings.notifyRest = false;
        push.disable();
      }
    } else if (field === "restMin" || field === "restSec") syncRest(ctx);
    else if (field === "import") return importFile(t, ctx);
    else if (field === "history") return importHistory(t, ctx);
    ctx.save(); // re-renders
  });
}

// The screen currently showing; the page-hide listeners below read it.
let current = null;

// Week start: Auto (phone region) / Sunday / Monday.
function weekStartHtml(settings) {
  const cur = settings.weekStart ?? "auto";
  return `<div class="setting-group" role="group" aria-label="${tr("plan.set.weekstart")}">
    <div>${tr("plan.set.weekstart")}</div>
    <div class="seg">${[["auto", "plan.set.weekstart.auto"], ["sun", "plan.set.weekstart.sun"], ["mon", "plan.set.weekstart.mon"]].map(([m, k]) => `<button class="chip" data-act="weekstart" data-mode="${m}" aria-pressed="${cur === m}">${tr(k)}</button>`).join("")}</div>
    <p class="muted small">${tr("plan.set.weekstart.sub")}</p>
  </div>`;
}

// Language (always bilingual, so a wrong language can be undone) and, in Hebrew, the wording choice. Hidden until Hebrew is enabled.
function languageHtml(settings) {
  if (!heEnabled()) return "";
  const seg = (act, cur, opts) =>
    `<div class="seg">${opts.map(([m, l]) => `<button class="chip" data-act="${act}" data-mode="${m}" aria-pressed="${cur === m}">${l}</button>`).join("")}</div>`;
  const langRow = `<div class="setting-group" role="group" aria-label="Language / שפה">
    <div>Language / שפה</div>
    ${seg("lang", settings.lang ?? "en", [
      ["auto", tr("settings.lang.auto")],
      ["en", "English"],
      ["he", "עברית"],
    ])}
  </div>`;
  if (lang() !== "he") return langRow;
  return `${langRow}<div class="setting-group" role="group" aria-label="${esc(tr("settings.wording"))}">
    <div>${esc(tr("settings.wording"))}</div>
    ${seg("gender", settings.gender ?? "neutral", [
      ["neutral", tr("settings.gender.neutral")],
      ["male", tr("settings.gender.male")],
      ["female", tr("settings.gender.female")],
    ])}
  </div>`;
}

// Rest length from its two fields (blank counts as 0).
function syncRest(ctx) {
  const v = (f) => current.root.querySelector(`[data-field="${f}"]`)?.value;
  if (v("restMin") === undefined) return;
  ctx.state.settings.restSeconds = parseRest(v("restMin"), v("restSec"));
}

function flush() {
  abortRec();
  if (!current?.root.isConnected) return;
  syncRest(current.ctx);
  current.ctx.save({ render: false });
}
// Registered once for the page, not per render.
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", flush);
  // Capture phase: must run before the shell's render listener on hashchange, while the old screen is still connected.
  window.addEventListener("hashchange", flush, true);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
}

// ---- Rest-over sound: updates only its own group, never the whole screen ----
const snd = {
  custom: false,
  rec: null,
  secs: 0,
  discard: false,
  tick: 0,
  cap: 0,
};
const micMsg = () => tr("plan.mic");
const canRecord = () =>
  typeof MediaRecorder !== "undefined" &&
  !!navigator.mediaDevices?.getUserMedia;

function soundHtml() {
  return `<div class="row"><b class="grow">${tr("plan.snd.title")}</b><span class="muted small">${snd.custom ? tr("plan.snd.yours") : tr("plan.snd.chime")}</span></div>
    <div class="row">
      <button type="button" class="btn" data-snd="test">${tr("plan.snd.test")}</button>
      <label class="btn file-btn">${tr("plan.snd.choose")}<input type="file" accept="audio/*" data-snd="file" /></label>
      ${canRecord() ? `<button type="button" class="btn" data-snd="rec">${snd.rec ? tr("plan.snd.stop", { n: ltr(snd.secs) }) : tr("plan.snd.record")}</button>` : ""}
    </div>
    ${snd.custom ? `<button type="button" class="btn" data-snd="default">${tr("plan.snd.default")}</button>` : ""}
    <p class="muted small">${tr("plan.snd.note")}</p>`;
}

function paintSound() {
  const g = current?.root.querySelector("#rest-sound");
  if (g) g.innerHTML = soundHtml();
}

async function useSound(blob) {
  if (!(await setCustomSound(blob))) showBanner(tr("plan.snd.bad"));
  snd.custom = !!(await getBlob(SOUND_KEY));
  paintSound();
}

function chooseSound(input) {
  const file = input.files[0];
  input.value = ""; // allow choosing the same file again
  if (!file) return;
  const chk = checkSound(file);
  if (!chk.ok) return showBanner(chk.message);
  return useSound(file);
}

async function removeSound() {
  if (await confirmSheet(tr("plan.snd.reset"), tr("plan.snd.default")))
    useSound(null);
}

function endRec() {
  clearInterval(snd.tick);
  clearTimeout(snd.cap);
  snd.rec = null;
  paintSound();
}

// Leaving the screen mid-recording: stop and throw the recording away.
function abortRec() {
  if (!snd.rec) return;
  snd.discard = true;
  try {
    snd.rec.stop();
  } catch {}
}

async function toggleRec() {
  if (snd.rec) return snd.rec.stop();
  let stream;
  try {
    try {
      // The chime sets "ambient" (mix with music), a mode iOS cannot record in. The next tick or Test sets it back.
      if (navigator.audioSession) navigator.audioSession.type = "auto";
    } catch {}
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const rec = new MediaRecorder(stream);
    const chunks = [];
    const release = () => stream.getTracks().forEach((t) => t.stop()); // clears the iOS mic indicator
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onerror = () => {
      release();
      endRec();
      showBanner(micMsg());
    };
    rec.onstop = () => {
      release();
      const discard = snd.discard;
      snd.discard = false;
      endRec();
      if (!discard && chunks.length)
        useSound(new Blob(chunks, { type: rec.mimeType || chunks[0].type }));
    };
    snd.rec = rec;
    snd.secs = 0;
    snd.discard = false;
    rec.start();
    snd.tick = setInterval(() => {
      snd.secs++;
      paintSound();
    }, 1000);
    snd.cap = setTimeout(
      () => rec.state !== "inactive" && rec.stop(),
      MAX_SOUND_SECONDS * 1000,
    );
    paintSound();
  } catch {
    stream?.getTracks().forEach((t) => t.stop());
    snd.rec = null;
    showBanner(micMsg());
  }
}

const VERIFY_MAX = 50e6; // bytes: bigger full backups are not re-read to check them
const BIG_FILE = 150e6; // bytes: warn before reading a backup this big

async function importFile(input, ctx) {
  const file = input.files[0];
  input.value = ""; // allow choosing the same file again
  if (!file) return;
  if (
    file.size > BIG_FILE &&
    !(await confirmSheet(
      tr("plan.imp.big", { size: ltrText(fmtSize(file.size)) }),
      tr("plan.imp.try"),
    ))
  )
    return;
  let imported, media;
  try {
    ({ state: imported, media } = readBackup(await file.text()));
  } catch (err) {
    showBanner(err.message);
    return;
  }
  // With sync on, a replace would delete everything missing from the file on every device: add instead.
  const adding = !!ctx.sync?.active();
  if (
    !(await confirmSheet(
      adding
        ? tr("plan.imp.add")
        : ctx.state.active
          ? tr("plan.imp.replace.active")
          : tr("plan.imp.replace"),
      adding ? tr("plan.imp.add.label") : tr("plan.imp.replace.label"),
    ))
  )
    return;
  // Data first: it is the part that can fail on a full phone, and nothing else is touched until it is saved.
  current = null; // the old screen's fields must not be copied into the imported data
  const previous = ctx.state;
  ctx.state = adding ? addBackup(previous, imported).state : imported;
  if (!(await ctx.save({ render: false, resetSnapshot: true }))) {
    ctx.state = previous; // not saved: put the old data back so nothing later persists the import
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    showBanner(tr("plan.imp.fail"));
    return;
  }
  let mediaOk = true;
  try {
    if (media?.length) await restoreMedia(media); // one transaction: all or nothing
  } catch {
    mediaOk = false;
  }
  loadCustom(); // pick up a restored rest-over sound
  window.dispatchEvent(new HashChangeEvent("hashchange")); // app.js re-renders on this
  if (mediaOk) showBanner(tr("plan.imp.ok"), { kind: "ok" });
  else showBanner(tr("plan.imp.partial"));
}

// Strong/Hevy CSV -> a sheet with the summary; nothing is saved until "Import" is tapped.
async function importHistory(input, ctx) {
  const file = input.files[0];
  input.value = ""; // allow choosing the same file again
  if (!file) return;
  let text = "";
  try {
    text = file.size > 10e6 ? "x".repeat(10e6 + 1) : await file.text(); // too big: readHistory refuses with its plain message
  } catch {}
  let strongUnit;
  for (;;) {
    try {
      const read = readHistory(text, { strongUnit });
      const preview = previewImport(read, ctx.library, ctx.state);
      return historySheet(preview, ctx);
    } catch (err) {
      if (err.code !== "unit") return showBanner(`${err.message} ${tr("ih.err.nothing")}`);
      strongUnit = await askUnit();
      if (!strongUnit) return;
    }
  }
}

// A Strong file with no unit in it: the owner must say kg or lb (no default).
function askUnit() {
  return sheetOf(`<p>${tr("ih.unit.ask")}</p><button class="btn btn-primary" data-v="kg">${tr("ih.unit.kg")}</button> <button class="btn btn-primary" data-v="lb">${tr("ih.unit.lb")}</button> <button class="btn" data-v="">${tr("ui.cancel")}</button>`, (v) => v || null);
}

// One sheet; resolves with the data-v of the tapped button (mapped by `pick`). Escape or a tap outside = pick("").
function sheetOf(html, pick, onOpen) {
  return new Promise((resolve) => {
    const scrim = document.createElement("div");
    scrim.className = "scrim";
    scrim.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" style="max-height:85vh;overflow:auto">${html}</div>`;
    const done = (v) => {
      document.removeEventListener("keydown", onKey);
      scrim.remove();
      resolve(pick(v, scrim));
    };
    const onKey = (e) => e.key === "Escape" && done("");
    scrim.onclick = (e) => {
      const b = e.target.closest("[data-v]");
      if (b) done(b.dataset.v);
      else if (e.target === scrim) done("");
    };
    document.addEventListener("keydown", onKey);
    document.body.append(scrim);
    onOpen?.(scrim);
  });
}

async function historySheet(p, ctx) {
  const c = p.counts;
  const rows = p.sample.map((x) => `<li>${esc(tr("ih.sample.row", { name: x.name, raw: x.raw || "0", unit: x.unit, kg: x.weight, reps: x.reps }))}</li>`).join("");
  const fresh = p.newExercises
    .map((n) => `<li><label>${esc(n.name)} <select data-key="${esc(n.key)}">${MUSCLES.map((m) => `<option value="${m}"${m === n.muscle ? " selected" : ""}>${esc(tk("muscle", m))}</option>`).join("")}</select></label></li>`)
    .join("");
  const go = c.workouts > 0;
  const muscles = await sheetOf(
    `<h2>${tr("ih.title")}</h2>
    <p>${tr("ih.sum", { w: c.workouts, e: c.exercises, k: c.known, f: c.fresh })}</p>
    <p class="muted small">${tr("ih.skip", { p: p.skippedPresent, m: p.skippedEmpty, d: p.badDates })}</p>
    ${rows ? `<p class="small">${tr("ih.sample")}</p><ul class="small">${rows}</ul>` : ""}
    ${fresh ? `<p class="small">${tr("ih.new.title")}</p><ul class="small" style="list-style:none;padding:0">${fresh}</ul>` : ""}
    ${go ? "" : `<p>${tr("ih.none")}</p>`}
    ${go ? `<button class="btn btn-primary" data-v="go">${tr("ih.go")}</button>` : ""}
    <button class="btn" data-v="">${tr("ui.cancel")}</button>`,
    (v, scrim) => (v === "go" ? Object.fromEntries([...scrim.querySelectorAll("select[data-key]")].map((s) => [s.dataset.key, s.value])) : null),
  );
  if (!muscles) return;
  applyImport(ctx.state, p, muscles);
  if (await ctx.save()) showBanner(tr("ih.done", { n: c.workouts }), { kind: "ok" });
  else {
    undoImport(ctx.state); // not saved: take the batch back out of memory too
    showBanner(tr("ih.fail"));
  }
}
