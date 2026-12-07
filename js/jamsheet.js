import { t } from "./i18n/index.js";
import { esc, showBanner } from "./ui.js";

// "Workout together" sheet: open Spotify, paste the Jam link, send it to a friend.
// A web app cannot start or join a Spotify Jam (no API), so the host does that inside Spotify.
const OK = /^https:\/\/(open\.spotify\.com|spotify\.link)\/\S+$/;

// The link if it is a Spotify one, else null.
export function jamLink(s) {
  const v = String(s ?? "").trim();
  return OK.test(v) ? v : null;
}

// Share sheet when the phone has one, else copy. Returns "shared" | "copied" | "none".
export async function sendJam(url, nav = globalThis.navigator) {
  const text = t("jam.shareText");
  if (nav?.share) {
    try {
      await nav.share({ text, url });
    } catch {
      /* the person closed the share sheet */
    }
    return "shared";
  }
  if (nav?.clipboard?.writeText) {
    await nav.clipboard.writeText(`${text} ${url}`);
    return "copied";
  }
  return "none";
}

export function openJam(ctx) {
  const { state } = ctx;
  const scrim = document.createElement("div");
  scrim.className = "scrim";
  const sheet = document.createElement("div");
  sheet.className = "sheet";
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-modal", "true");
  sheet.setAttribute("aria-label", t("jam.title"));
  // The Open Spotify link: the iPhone should hand it to the Spotify app. NOT checked on iPhone.
  sheet.innerHTML = `<h2 style="margin-top:0">${t("jam.title")}</h2>
    <p><b>1.</b> ${t("jam.step1")}</p>
    <a class="btn" href="https://open.spotify.com/" target="_blank" rel="noopener">${t("jam.open")}</a>
    <p class="muted small">${t("jam.premium")}</p>
    <p><b>2.</b> ${t("jam.step2")}</p>
    <input type="url" dir="auto" data-jam placeholder="https://open.spotify.com/..." value="${esc(state.active.jam ?? "")}" />
    <p class="small" data-err hidden></p>
    <p><b>3.</b> ${t("jam.step3")}</p>
    <button class="btn btn-primary" data-act="send">${t("jam.send")}</button>
    <button class="btn" data-act="close">${t("jam.close")}</button>`;
  scrim.append(sheet);
  const close = () => {
    document.removeEventListener("keydown", onKey);
    scrim.remove();
  };
  const onKey = (e) => e.key === "Escape" && close();
  const input = sheet.querySelector("[data-jam]");
  const err = sheet.querySelector("[data-err]");
  // Saves a valid link in the active workout; a bad one shows a plain message. Returns the link or null.
  const take = () => {
    const link = jamLink(input.value);
    err.hidden = !!link;
    err.textContent = link ? "" : t("jam.bad");
    if (link) {
      state.active.jam = link;
      ctx.save({ render: false });
    }
    return link;
  };
  input.addEventListener("change", () => input.value.trim() && take());
  scrim.addEventListener("click", async (e) => {
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act === "send") {
      const link = take();
      if (link && (await sendJam(link)) === "copied") showBanner(t("jam.copied"), { kind: "ok" });
    } else if (act === "close" || e.target === scrim) close();
  });
  document.addEventListener("keydown", onKey);
  document.body.append(scrim);
}
