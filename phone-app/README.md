# Workout Tracker, the iPhone app

A real iPhone app made from the web app. The web app does not change and does not know this folder exists. Nothing here is published, and nothing here needs an Apple account until switch day.

## How it stays the same as the web app

There is no second copy to maintain. `npm run build` copies the web app fresh into `www/` every time and changes only what `tools/build.mjs` lists (3 replaced files, 3 or 4 changed lines). So a feature added to the web app is in the next phone build. If a web change breaks one of those spots, `npm test` in the main folder fails and names it.

## What is different in the phone app

| Part | Web app | Phone app |
| --- | --- | --- |
| Saved data | the browser's storage | the same, plus a safety copy in the app's own storage, put back by itself if iPhone clears the first (`native/mirror.js`) |
| Photos, videos, own sound | the browser's storage | the same, **no safety copy**: the full backup is still the only second copy |
| Rest over, phone locked | our server sends it | the phone's own alarm, works with no internet (`replace/js/push.js`) |
| Rest over, app open | chime | chime and a short buzz |
| Apple Health | no | a switch in Settings > This phone, off at first; saves start and end time (`native/health.js`) |
| Backup and export | download | the iPhone share window, for example Save to Files (`native/files.js`) |
| Pictures and updates | downloaded; new version on reopen | inside the app; new version through the App Store |
| Add to Home Screen hints | shown | hidden |
| Invite links | this page's address | always the website |
| Sync, People, calendar link | on | **hidden until switch day** (`app.config.json`, `online`) |

## Checked, and not checked

`.github/workflows/phone-app.yml` builds the app on a GitHub Mac and runs a self-test on an iPhone simulator for every change here: the app opens, every main screen draws, a saved workout comes back after the web storage is wiped, the alarm is set and cancelled, a file is written.

**NOT checked on iPhone, all of it.** A simulator cannot show: the alarm with the phone locked, the chime (earphones out, ringer on), the buzz, the Health permission and saving, the camera and microphone, the keyboard, Face ID.

Known gaps:

- A backup whose share window is closed says "not saved", but the backup reminder still counts it as done.
- Feedback answers reach the server, but until step 4 of switch day the app cannot read its reply: it says "saved on this phone" and sends the same answers again at every start (they replace each other, so none count twice).
- Deleting or editing a workout does not change what was already sent to Apple Health.
- `replace/js/passkey.js` (Face ID) builds, but has never run. Whether iPhone gives the app the same secret key as the website is unknown; if not, sign-in asks for the recovery code.

## Switch day, in order

Each step waits for the owner's yes.

1. **Owner:** join the Apple Developer Program ($99 a year). Note the 10-character Team ID.
2. **Signing and TestFlight:** a cloud Mac (GitHub or Codemagic) signs and uploads. Needs an App Store Connect key, kept as a secret, never in this repo. Not set up yet.
3. **Home check on TestFlight** with sync still hidden: open in airplane mode; log a set, close, restart the phone, still there; rest alarm with the phone locked; Health; restore a full backup from the web app.
4. **Server:** in `server/src/lib.js`, add `"capacitor://localhost"` to `ORIGINS` and deploy. Without it the server refuses the app.
5. **Face ID link:** a new repo `tsurhach.github.io` with `switch-day/apple-app-site-association` at `/.well-known/apple-app-site-association` (put the Team ID in place of `TEAMID`) and an empty `.nojekyll`.
6. Set `online` to `true` in `app.config.json`, build, and check sign-in, sync, an invite link and the calendar link.
7. **App Store page:** screenshots (EN, HE), privacy policy page, privacy answers, the encryption question (sync encrypts), notes for the reviewer listing the alarm and Health.

The Home Screen app keeps its own data and must stay on the phone. The two cannot see each other's storage; a full backup moves the history.

Android is not here. The plan for it is a thin Play Store shell around the website.

## Commands (Node 24)

`npm ci`, then `npm test`, `npm run build`, or `npm run sync` (build and copy into `ios/`). Opening or building `ios/App/App.xcodeproj` needs a Mac with Xcode 26.
