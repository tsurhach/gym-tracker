# Android audit (read-only, 7 Dec 2026)

Nothing here was run on an Android phone. Everything is read from code. Severity: BREAKS / LOOKS WRONG / WORDING.
Counts: BREAKS 3, LOOKS WRONG 6, WORDING 11, OK-no-change 8.

## Good news (no change needed)

- Viewport has `viewport-fit=cover` and `interactive-widget=resizes-content` (index.html:7): Android keyboard resizing is handled.
- `theme-color` + `color-scheme` present (index.html:9-10). `mobile-web-app-capable` present (index.html:225).
- CSS uses `100dvh` (styles.css:60, design.css:377), `env(safe-area-*)` (styles.css:25), hover is guarded by `(hover:hover)` (styles.css:696): no sticky hover.
- All inputs are 16px or larger (styles.css:158, .set input 24px): no zoom. Weight fields use `inputmode="decimal"` and `parseNum` converts "," to "." (logic.js:30): "57,5" works.
- Vibration is used on rest end with `navigator.vibrate?.(200)` (rest.js:330): works on Android, ignored on iPhone.
- Web Audio, wake lock, Web Push, share and clipboard are all feature-detected with fallbacks (rest.js:139,155; push.js:23; jamsheet.js:22-30; calui.js:178).
- Passkey has no iOS-only branch for other devices: `prfAllowed` only blocks old iOS (passkey.js:10-14). Android Chrome tries PRF.
- Hebrew fonts are shipped locally (fonts/heebo-*), so no system-font dependence.
- Tests: no test needs a real iOS; "ios" in tests/tour.test.mjs is the injected `ios` flag only.

## BREAKS

1. Manifest has no maskable icon, no `id`, no `lang`/`dir`. manifest.webmanifest:9-12. Android Chrome crops/letterboxes a plain icon into a white-ringed circle on many launchers, and install quality checks warn. Fix: add `"id":"./"`, and a third icon entry `{src:"icons/icon-512-maskable.png", sizes:"512x512", type:"image/png", purpose:"maskable"}` (new PNG with the logo inside the centre 80%). Keep the existing two as `purpose:"any"`.
2. No Android install prompt. grep finds no `beforeinstallprompt`. Android users only get Chrome's own menu item (which may take days to appear) and the in-app hint (3 below) only says "use your browser menu". Fix: in app.js capture `beforeinstallprompt`, store the event, and show an "Install" button in help.js install section and the today.js banner that calls `.prompt()`.
3. Calendar: "Add to Apple Calendar" button is a `webcal:` link shown to everyone (screens/calui.js:43, calendar.js:12). On Android there is usually no app that handles `webcal:`, so the tap does nothing or shows "no app found". Google link (calui.js:44) opens calendar.google.com in a new tab, which on Android often bounces into the Google Calendar app and ignores `cid=`. Fix: on Android hide the webcal button, make Copy link the primary button, keep the Google help text (key cal.googleHelp) first. Detect with `!/iP(hone|ad|od)/` via tour.js:28 `isIos` (reuse it).

## LOOKS WRONG

4. Today banner and tour say nothing useful for Android install. tour.js:162-182 shows the iPhone Share mock only for iOS; Android gets one line (tour.done.other, en/tour.js:48). Fix: show the new Install button from item 2 there too.
5. Rest "Add to Home Screen first (Share, then ...)" shown to everyone (en/plan.js:321). On Android push works in a normal Chrome tab, so this text is wrong and may scare users off. Fix: neutral wording (see Wording list). Also check any code that disables the toggle unless `isInstalled()` (none found in push.js; keep it that way).
6. Android Back button never closes a sheet. grep finds no `popstate` or `history.pushState` anywhere; sheets/scrims (jamsheet.js:36-60, picker, swapsheet, supersheet, ratesheet, tour) are plain DOM overlays. Back goes to the previous hash route, or leaves the app from #/today. Closing a sheet or the tour with Back is what Android users expect. Fix (smallest): one helper in ui.js: on sheet open `history.pushState({sheet:1},"")` and `popstate` closes the top sheet; on normal close call `history.back()` if the state is still ours. Needs care: hashchange handlers (exercise.js:130, plan.js:713) must ignore it.
7. Notification has icon but no `badge` (sw.js:181). On Android the status bar shows a grey square or the Chrome icon. Fix: add `badge: "./icons/badge-96.png"` (monochrome, transparent PNG, 96x96) and optionally `vibrate:[200,100,200]`.
8. Android Chrome keeps timers and audio alive for a short time in the background but may suspend the audio context on screen off. rest.js:277-295 uses a silent-loop trick built for WebKit; untested on Chrome. Push (item 7) is the fallback and works. Fix: none now; add to the phone checklist.
9. `-webkit-` only: `-webkit-backdrop-filter` at design.css:219 has no unprefixed line before it? Check it also has `backdrop-filter:` (Chrome has used the standard name for years, so only a problem if the standard line is missing). Smallest fix: confirm the standard line is present. `-webkit-touch-callout` (styles.css:148,1354) is harmless on Android. Long-press on Android still shows a context menu on images/links; add `user-select:none` is already present at 147/1352.

## WORDING (EN key text, HE where different) with neutral replacement

10. help.install.body (en/common.js:29-42, he/common.js:28+): iPhone and Android lists exist already. Only fix: say "Chrome" as the Android browser in HE too (check he/common.js:~35 has it) and add one line "Or tap the Install button below" once item 2 is built.
11. plan.set.notify.sub (en/plan.js:321): "Add to Home Screen first (Share, then Add to Home Screen), then open the app from there." -> "On iPhone, add the app to your Home Screen first, then open it from there. On Android it works in Chrome and in the installed app." HE: same idea (he/plan.js near 300-310).
12. plan.notify.blocked (en/plan.js:360): "Allow them in iPhone Settings -> Notifications." -> "Allow them in your phone's Settings, under Notifications." HE he/plan.js:324 similarly: "בהגדרות הטלפון".
13. plan sound note (en/plan.js:386; he/plan.js:349): "Notifications use the iPhone's own sound." -> "the phone's own sound".
14. sync.enable (en/social.js:113; he/social.js:69): "Turn on sync with Face ID" -> "Turn on sync" (sub-line: "uses your fingerprint, face or screen lock"). Same in help.sync.body (en/common.js:122, he/common.js:121).
15. sync.savePasswords (en/social.js:94; he/social.js:46): "Save in iPhone Passwords" -> "Save in my password manager". help.sync.body line 124 en / 123 he same fix.
16. sync.codeKeep (en/social.js:93; he/social.js:45): "if Face ID alone cannot open your data, for example on an Android phone..." -> "if your fingerprint or face unlock alone cannot open your data, for example on a new phone..." (the Android example is now odd).
17. sync.enterBody (en/social.js:99; he/social.js:53): "Face ID could not unlock" -> "Your phone could not unlock". sync.tapBox (en 101; he 55): "your iPhone can fill it in from Passwords" -> "your phone can fill it in from your password manager". sync.deleteAsk (en 121; he 80): "passkey stays in iPhone Settings, Passwords" -> "passkey stays in your phone's password manager".
18. cal.tip2 (en/social.js:163; he 129): "iPhone: Settings > Calendar..." is fine but needs an Android line: "Android: open the event in Google Calendar > Notification." cal.addApple (en 170; he 137) "Add to Apple Calendar" -> "Add to calendar app" (or hide on Android, item 3). cal.refresh (en 189; he 161) already names Google; fine.
19. people.shareText (en/social.js:256; he 242): "Open the link on your iPhone." -> "Open the link on your phone." people.joinStep1/2 (en 206-207) say "home screen": OK.
20. help.sync (he/common.js:123), help.week text (en/common.js:97): "inside the iPhone Calendar app" -> "inside your phone's Calendar app". tour.done.ios and "Safari/Share" lines are iOS-only branch: correct as is. tour.done.installed ("Home Screen app") -> "installed app" (en/tour.js:47).
21. Comments only (no user effect): jamsheet.js:41, server/README.md:31 ("On the iPhone"). Update when touched.

## Other checks

- UA sniffing: only tour.js:28 `isIos` and passkey.js:7 `iosVersion`. Android falls into the "other" branch: no crash. `navigator.standalone` (help.js:9) is guarded by the `display-mode: standalone` media query; Android installs match that: OK. Fullscreen/minimal-ui installs would be reported as not installed: add `|| matchMedia("(display-mode: minimal-ui)").matches`.
- Push: VAPID + `userVisibleOnly:true` (push.js:127) is the right form for Chrome. Permission is requested from a tap (push.js:92): fine. FCM endpoints go through the same server code; server/src not read in depth: confirm it does not reject non-Apple endpoints (grep "web.push.apple.com" in server/src) -> NOT checked.
- Photos/video: `accept="image/*,video/*"` without `capture` (picker.js:57, exercise.js:334): Android shows the chooser incl. camera: fine. HEIC in planimport accept (planfile) irrelevant on Android.
- Backup export uses an `<a download>` blob (settingstab.js:29-34): works on Chrome Android (saves to Downloads). planimport.js:138 `navigator.share({files})` is in a try path; Chrome Android supports it.
- `appearance:none` + `-webkit-appearance` for checkboxes (styles.css:168,199): has the standard line; OK.
- Pull-to-refresh: `overscroll-behavior:none` on body (styles.css:55) stops it. Good.
- Android audio focus: the iOS-only `navigator.audioSession` is feature-detected (rest.js:153; settingstab.js:485). On Android the chime may pause the user's music briefly; no fix available in web.

## Suggested order of work

1. Items 1, 2 (manifest + install button). 2. Item 3 (calendar button on Android). 3. Items 11-17, 19-20 wording (EN and HE together; Hebrew test hebrew.test.mjs checks keys). 4. Item 6 (Back closes sheets). 5. Item 7 (badge).
   Then a phone checklist for an Android owner device: install, rest alert with screen off, calendar link, Back in a sheet, passkey sync.
