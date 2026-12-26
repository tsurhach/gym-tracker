// Starts the phone app: bring the data back, connect the phone's own features, then start the normal app.
import { INFO } from "./info.js";
import { phone } from "./bridge.js";
import { restore, watch } from "./mirror.js";
import { resolveLang } from "../js/i18n/index.js";
import { w } from "./words.js";

const DATA = "gymtracker.v1";

// The look and language are set in index.html before the data is back, so set them again.
function repaint() {
  try {
    const st = JSON.parse(localStorage.getItem(DATA)).settings;
    applyTheme(st.appearance || { mode: st.theme });
    gymLang(st.lang == null ? "en" : st.lang);
  } catch {}
}

function stopped() {
  const l = resolveLang("auto", navigator.language);
  const box = document.createElement("div");
  box.id = "boot-stop";
  box.innerHTML = `<p>${w("unreadable", l)}</p><button class="btn btn-primary">${w("retry", l)}</button>`;
  box.querySelector("button").onclick = () => location.reload();
  document.getElementById("tabs").hidden = true;
  document.getElementById("app").replaceChildren(box);
}

async function boot() {
  document.documentElement.classList.toggle("offline-build", !INFO.online);
  let back;
  try {
    back = await restore(localStorage, phone);
  } catch (e) {
    console.error(e);
    return stopped();
  }
  globalThis.gymBoot = back;
  if (back.from === "phone") repaint();

  const [{ armShims }, { armDownloads }, { armPanel }, { onSaved }, { showBanner }] = await Promise.all([
    import("./shims.js"),
    import("./files.js"),
    import("./panel.js"),
    import("./health.js"),
    import("../js/ui.js"),
  ]);
  let warned = false;
  const mirror = watch(localStorage, phone, {
    proto: Storage.prototype,
    before: back.before,
    onSave: (key, old, text) => key === DATA && onSaved(old, text, () => showBanner(w("healthFail"))),
    onError: (e) => {
      console.error(e);
      if (!warned) showBanner(w("copyFail"), { sticky: true });
      warned = true;
    },
  });
  document.addEventListener("visibilitychange", () => document.hidden && mirror.flush());
  window.addEventListener("pagehide", () => mirror.flush());
  armShims();
  armDownloads();
  await import("../js/app.js");
  armPanel();
}

boot();
