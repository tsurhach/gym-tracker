// Things the page asks the browser for, answered by the phone.
import { phone } from "./bridge.js";

const define = (obj, name, value) => Object.defineProperty(obj, name, { value, configurable: true });

// js/rest.js keeps the screen on during a rest with navigator.wakeLock.
export function wakeLockShim(keepAwake) {
  return {
    async request() {
      await keepAwake({ on: true });
      const lock = {
        released: false,
        async release() {
          lock.released = true;
          await keepAwake({ on: false });
        },
      };
      return lock;
    },
  };
}

// A short buzz when the rest bar turns to "Rest over" in front of you. Coming back to a rest that ended while
// away does not buzz: the notification already did.
export function armBuzz(buzz, doc = document) {
  let was = false;
  let seenAt = Date.now();
  doc.addEventListener("visibilitychange", () => (seenAt = Date.now()));
  new MutationObserver(() => {
    const bar = doc.getElementById("rest");
    const over = !!bar && !bar.hidden && bar.classList.contains("over");
    if (over && !was && doc.visibilityState === "visible" && Date.now() - seenAt > 1500) buzz();
    was = over;
  }).observe(doc.body, { subtree: true, attributes: true, attributeFilter: ["class", "hidden"] });
}

// White clock and battery on a dark look, black on a light one.
function armStatusBar(doc = document) {
  const meta = doc.querySelector('meta[name="color-scheme"]');
  const paint = () => globalThis.capacitorExports?.SystemBars.setStyle({ style: meta.content === "light" ? "LIGHT" : "DARK" }).catch(() => {});
  new MutationObserver(paint).observe(meta, { attributes: true });
  paint();
}

export function armShims() {
  define(navigator, "standalone", true); // "installed": hides every Add to Home Screen hint
  define(navigator, "wakeLock", wakeLockShim((o) => phone.keepAwake(o)));
  armBuzz(() => phone.buzz().catch(() => {}));
  armStatusBar();
}
