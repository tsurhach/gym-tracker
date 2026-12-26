// "This phone" on the Settings screen: the switches only the phone app has. Added after the screen is drawn, so
// the web app's own settings file stays as it is.
import { phone } from "./bridge.js";
import { healthOn, setHealth } from "./health.js";
import { w } from "./words.js";
import { showBanner } from "../js/ui.js";

let open = false;

function panel() {
  const d = document.createElement("details");
  d.className = "card sec";
  d.id = "this-phone";
  d.open = open;
  d.innerHTML = `<summary><span class="sec-title">${w("title")}</span></summary>
    <div class="sec-body">
      <label class="setting">${w("health")}<input type="checkbox"${healthOn() ? " checked" : ""} /></label>
      <p class="muted small">${w("healthSub")}</p>
    </div>`;
  d.addEventListener("toggle", () => (open = d.open));
  d.querySelector("input").addEventListener("change", async (e) => {
    const box = e.target;
    if (!box.checked) return setHealth(false);
    try {
      const { allowed } = await phone.askHealth();
      if (!allowed) throw new Error("not allowed");
      setHealth(true);
    } catch {
      box.checked = false;
      showBanner(w("healthNo"));
    }
  });
  return d;
}

export function armPanel(app = document.getElementById("app")) {
  const add = () => {
    if (!/^#\/settings\b/.test(location.hash) || app.querySelector("#this-phone")) return;
    const before = app.querySelector('[data-sec="g:backup"]');
    if (before) before.before(panel());
    else app.firstElementChild?.append(panel());
  };
  new MutationObserver(add).observe(app, { childList: true });
  add();
}
