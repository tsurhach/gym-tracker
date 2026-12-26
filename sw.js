// Caches static files only. Never touches localStorage or user data.
// VERSION is stamped by `npm run stamp` (content hash of the precached files and the exercise drawings); a release is a new VERSION.
const VERSION = "1e1a5fbf7a54";
const SHELL = `gym-tracker-shell-${VERSION}`;
const IMG_VERSION = "737f721e41ca";
const IMAGES = `gym-tracker-img-${IMG_VERSION}`; // drawings are cached per IMG_VERSION (hash of img/ex), so changed drawings replace the old cache on activate

const PRECACHE = [
  "./",
  "./index.html",
  "./styles.css",
  "./design.css",
  "./fonts/barlow-condensed-600.woff2",
  "./fonts/barlow-condensed-700.woff2",
  "./fonts/barlow-condensed-800.woff2",
  "./fonts/heebo-800-hebrew.woff2",
  "./fonts/heebo-800-latin.woff2",
  "./manifest.webmanifest",
  "./data/exercises.json",
  "./data/exercises.he.json",
  "./data/exercise-tags.json",
  "./data/programs.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
  "./icons/icon-512-maskable.png",
  "./icons/badge-96.png",
  "./js/app.js",
  "./js/backup.js",
  "./js/calendar.js",
  "./js/constants.js",
  "./js/logic.js",
  "./js/media.js",
  "./js/picker.js",
  "./js/planbuild.js",
  "./js/swapsheet.js",
  "./js/jamsheet.js",
  "./js/supersheet.js",
  "./js/rating.js",
  "./js/ratesheet.js",
  "./js/planfile.js",
  "./js/importhistory.js",
  "./js/migrate.js",
  "./js/proposal.js",
  "./js/push.js",
  "./js/rest.js",
  "./js/session.js",
  "./js/store.js",
  "./js/sync.js",
  "./js/tour.js",
  "./js/feedback.js",
  "./js/feedbackform.js",
  "./js/friendly.js",
  "./js/i18n/index.js",
  "./js/i18n/en.js",
  "./js/i18n/he.js",
  "./js/i18n/en/common.js",
  "./js/i18n/en/train.js",
  "./js/i18n/en/plan.js",
  "./js/i18n/en/social.js",
  "./js/i18n/en/extra.js",
  "./js/i18n/en/tour.js",
  "./js/i18n/en/feedback.js",
  "./js/i18n/he/common.js",
  "./js/i18n/he/train.js",
  "./js/i18n/he/plan.js",
  "./js/i18n/he/social.js",
  "./js/i18n/he/tour.js",
  "./js/i18n/he/feedback.js",
  "./js/synccrypto.js",
  "./js/share.js",
  "./js/passkey.js",
  "./js/ui.js",
  "./js/weight.js",
  "./js/update.js",
  "./js/screens/appearance.js",
  "./js/screens/calui.js",
  "./js/screens/exercise.js",
  "./js/screens/help.js",
  "./js/screens/history.js",
  "./js/screens/muscles.js",
  "./js/screens/plan.js",
  "./js/screens/settingstab.js",
  "./js/screens/planimport.js",
  "./js/screens/setup.js",
  "./js/screens/sync.js",
  "./js/screens/people.js",
  "./js/screens/person.js",
  "./js/screens/today.js",
  "./js/screens/weight.js",
  "./js/screens/workout.js",
];

const IMAGE_BATCH = 6;

// The whole shell is cached atomically; if any file fails, install fails and the old worker stays in charge.
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((c) =>
        c.addAll(PRECACHE.map((u) => new Request(u, { cache: "reload" }))),
      )
      // A new version takes over on its own; the page reloads itself on controllerchange.
      .then(() => self.skipWaiting()),
  );
});

// Only touch our own old shell and image caches; the origin may be shared with other apps.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (k) =>
                (k.startsWith("gym-tracker-shell-") && k !== SHELL) ||
                (k.startsWith("gym-tracker-img-") && k !== IMAGES),
            )
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function imageFirst(event) {
  const cache = await caches.open(IMAGES);
  const cached = await cache.match(event.request, { ignoreSearch: true });
  if (cached) return cached;
  const res = await fetch(event.request);
  if (res.ok) {
    const u = new URL(event.request.url);
    u.search = ""; // a page retry (?r=1) is stored under the plain URL
    event.waitUntil(cache.put(u.href, res.clone()).catch(() => {}));
  }
  return res;
}

// One version of every file: serve the shell from the cache, never mix with the network.
async function shellFirst(event) {
  const { request } = event;
  const shell = await caches.open(SHELL);
  const cached = await shell.match(request, { ignoreSearch: true });
  if (cached) return cached;
  try {
    return await fetch(request);
  } catch (err) {
    if (request.mode === "navigate") {
      const index = await shell.match("./index.html");
      if (index) return index;
    }
    throw err;
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== location.origin) return;
  if (/\/img\/ex\//.test(url.pathname)) event.respondWith(imageFirst(event));
  else if (
    request.mode === "navigate" ||
    /\.(html|css|js|json|webmanifest|woff2)$|\/icons\//.test(url.pathname)
  )
    event.respondWith(shellFirst(event));
});

// The server sends an empty push when a rest ends and the app is not open.
self.addEventListener("push", (event) => {
  event.waitUntil(
    (async () => {
      // The page keeps its language in Cache Storage (js/i18n/index.js rememberLang); default English.
      let he = false;
      try {
        const r = await (await caches.open("gym-prefs")).match("./__lang");
        he = r ? (await r.text()) === "he" : false;
      } catch {}
      await self.registration.showNotification(
        he ? "המנוחה הסתיימה" : "Rest over",
        {
          body: he ? "הזמן לסט הבא." : "Time for your next set.",
          tag: "rest",
          renotify: true,
          icon: "./icons/icon-192.png",
          badge: "./icons/badge-96.png",
        },
      );
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((all) => (all[0] ? all[0].focus() : self.clients.openWindow("./"))),
  );
});

// The page sends one message once the worker is active: fetch every exercise photo.
// A second message while a run is going (two page loads) joins it instead of starting a second 13 MB download.
let imagesRun = null;
self.addEventListener("message", (event) => {
  imagesRun ??= cacheExerciseImages()
    .catch(() => {})
    .finally(() => (imagesRun = null));
  event.waitUntil(imagesRun);
});

async function cacheExerciseImages() {
  const cache = await caches.open(IMAGES);
  const shell = await caches.open(SHELL);
  const res =
    (await shell.match("./data/exercises.json")) ||
    (await fetch("./data/exercises.json"));
  const library = await res.json();
  const urls = [
    ...new Set(
      library.flatMap((e) =>
        Array.from(
          { length: e.images || 0 },
          (_, i) => `./img/ex/${e.img || e.id}/${i}.${e.ext || "svg"}`,
        ),
      ),
    ),
  ];
  for (let i = 0; i < urls.length; i += IMAGE_BATCH) {
    await Promise.all(
      urls.slice(i, i + IMAGE_BATCH).map(async (u) => {
        try {
          if (await cache.match(u)) return;
          const r = await fetch(u);
          if (r.ok) await cache.put(u, r);
        } catch {
          // ignore individual failures
        }
      }),
    );
  }
}
