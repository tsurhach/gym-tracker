// "Rest over" push: tells a tiny server when to wake the phone, since iOS freezes the page in the background.
// Every call here is best effort: nothing throws, nothing waits, nothing redraws.
// The phone is known to the server only by a random device id made here (never an account, never synced).

export const SERVER = "https://gym-tracker-rest.gym-tracker-rest.workers.dev";
export const VAPID_PUBLIC_KEY =
  "BHKtgaMJrKosNvPeNtGIjG0KJH4VY6GGk2FNsf3bXmNxit1luCZpmY4fGOag-JWkdr2JFioQeeBpvD_xpCHUcwc";
export const DEVICE_KEY = "gymtracker.pushDevice";
export const REG_KEY = "gymtracker.pushReg"; // the push endpoint the server last accepted
export const PENDING_KEY = "gymtracker.pushCancelPending"; // a cancel the server has not confirmed yet
const REQUEST_MS = 8000; // one call to the server
const JOB_MS = 15000; // one queued job (subscription lookup + calls): a stuck one must not block the cancel behind it

// Rejects after ms; the timer never keeps a process alive and is dropped when p settles.
const within = (ms, p) =>
  new Promise((res, rej) => {
    const id = setTimeout(rej, ms);
    id.unref?.();
    Promise.resolve(p).then(res, rej).finally(() => clearTimeout(id));
  });

// Needs the installed app (iOS only offers PushManager there) with a working service worker.
export const supported = () =>
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;

const key = () => {
  const s = atob(VAPID_PUBLIC_KEY.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};

export const newDeviceId = () =>
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

export function deviceId(store = localStorage) {
  let id = store.getItem(DEVICE_KEY);
  if (!id) store.setItem(DEVICE_KEY, (id = newDeviceId()));
  return id;
}

// One call to the server for this phone's subscription. Registers first when the server has not seen this
// endpoint yet (or iOS gave a new one); a 404 on schedule (server forgot us) registers and tries once more.
// Returns the HTTP status, or undefined when nothing was sent.
export async function sendTo(
  sub,
  path,
  extra,
  { fetchFn = fetch, store = localStorage, timeoutMs = REQUEST_MS } = {},
) {
  const device = deviceId(store);
  const post = async (p, x) => {
    const ac = new AbortController(); // a timed-out call is really abandoned, not left running
    return (
      await within(
        timeoutMs,
        fetchFn(SERVER + p, {
          signal: ac.signal,
          method: "POST",
          keepalive: true, // survives the page being frozen or closed
          // text/plain keeps this a simple request (no preflight); the server reads the body as JSON.
          headers: { "content-type": "text/plain" },
          body: JSON.stringify({ device, ...x }),
        }),
      ).catch((e) => {
        ac.abort();
        throw e;
      })
    ).status;
  };
  const register = async () => {
    const st = await post("/rest/register", { sub: sub.toJSON() });
    if (st === 200) store.setItem(REG_KEY, sub.endpoint);
    return st;
  };
  if (path === "/rest/register") return register();
  if (
    path !== "/rest/unregister" &&
    store.getItem(REG_KEY) !== sub.endpoint &&
    (await register()) !== 200
  )
    return;
  let st = await post(path, extra);
  if (st === 404 && path === "/rest/schedule" && (await register()) === 200)
    st = await post(path, extra);
  return st;
}

// Call straight from a tap: iOS only shows the permission prompt then, so no await before it.
export async function enable() {
  try {
    if (!supported() || (await Notification.requestPermission()) !== "granted")
      return false;
    const reg = await navigator.serviceWorker.ready;
    const sub =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: key(),
      }));
    await sendTo(sub, "/rest/register").catch(() => {}); // retried on the first schedule if this fails
    return true;
  } catch {
    return false;
  }
}

const canPush = () => supported() && Notification.permission === "granted";
const flag = (on) => {
  try {
    if (on) localStorage.setItem(PENDING_KEY, "1");
    else localStorage.removeItem(PENDING_KEY);
  } catch {}
};

// One chain: schedule and cancel reach the server in the order they were made. Every job has a time limit,
// so one stuck call cannot hold back a cancel. Returns true when the call was queued.
let queue = Promise.resolve();
const send = (path, extra) => {
  try {
    if (!canPush() || navigator.onLine === false) return false;
    const job = () =>
      navigator.serviceWorker.ready
        .then(async (r) => (await r.pushManager.getSubscription()) ?? r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key() })) // iOS can drop a subscription: make a new one (permission is already granted)
        .then((sub) => sub && sendTo(sub, path, extra));
    queue = queue
      .then(() => within(JOB_MS, job()))
      .then((st) => {
        if (path === "/rest/cancel" && (st === 200 || st === 404)) flag(false); // 404: the server holds nothing for us
      })
      .catch(() => {});
    return true;
  } catch {
    return false;
  }
};

// A new schedule replaces whatever the server held, so an unconfirmed cancel is moot once it is queued.
export const schedule = (endsAt) => {
  if (send("/rest/schedule", { endsAt })) flag(false);
};
// Remembered until the server answers, so a lost cancel is tried again (back online, back in the app, next launch).
export const cancel = () => {
  if (!canPush()) return;
  flag(true);
  send("/rest/cancel");
};
export const retryCancel = () => {
  try {
    if (localStorage.getItem(PENDING_KEY)) send("/rest/cancel");
  } catch {}
};

export async function disable() {
  try {
    const sub = await (
      await navigator.serviceWorker.ready
    ).pushManager.getSubscription();
    if (!sub) return;
    await sendTo(sub, "/rest/unregister").catch(() => {});
    localStorage.removeItem(REG_KEY);
    await sub.unsubscribe();
  } catch {}
}
