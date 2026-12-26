// Phone app version of js/push.js: the phone sets its own "Rest over" alarm, so no server and no internet.
// Same names and same calls as the web file; js/rest.js does not know the difference.
import { notices } from "../native/bridge.js";
import { lang } from "./i18n/index.js";
export { SERVER, VAPID_PUBLIC_KEY, DEVICE_KEY, REG_KEY, PENDING_KEY, newDeviceId, deviceId, sendTo } from "./push.web.js";

const ID = 1; // one rest at a time: a new alarm replaces the old one
const TEXT = {
  en: { title: "Rest over", body: "Time for your next set." },
  he: { title: "המנוחה הסתיימה", body: "הזמן לסט הבא." },
};

export const supported = () => true;

// Shows iPhone's permission question the first time.
export async function enable() {
  try {
    return (await notices.requestPermissions()).display === "granted";
  } catch {
    return false;
  }
}

// One at a time, in the order they were asked, so a cancel can never overtake its alarm.
let queue = Promise.resolve();
const next = (job) => (queue = queue.then(job).catch(() => {}));

export const schedule = (endsAt) =>
  next(() =>
    notices.schedule({
      notifications: [
        {
          id: ID,
          ...(TEXT[lang()] ?? TEXT.en),
          sound: "default",
          foreground: false, // with the app open the rest bar and the chime say it
          schedule: { at: new Date(Math.max(endsAt, Date.now() + 200)) },
        },
      ],
    }),
  );
export const cancel = () => next(() => notices.cancel({ notifications: [{ id: ID }] }));
// Called on every return to the app: an alarm already shown has done its job.
export const retryCancel = () => next(() => notices.removeDeliveredNotificationsById({ ids: [ID] }));
export const disable = async () => void (await cancel());
