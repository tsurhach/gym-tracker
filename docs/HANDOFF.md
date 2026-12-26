# Gym Tracker: hand-over

Updated 2026-12-26. Start here in a new session. Read `CLAUDE.md` (9 working rules) first.

## RELEASED 26 Dec (sw.js 5f80b46c5f00, 824/824): feedback page inside the app

- Owner 26 Dec: "for anyone using the app next time the review page should come up inside the app itself so they would have to see it if they use the app." He chose a "Not now" button, then said: "it should open up every use until they filled it out and then it doesnt appear anymore". So Not now closes it for that use only; a use = an app start, or coming back after 30 minutes. It stays in Settings > Send feedback.
- Same questions as the claude.ai page, the 1-5 rating first, EN + HE. Never during a workout, the tour, setup or on top of another sheet. Unsent answers wait on the phone and go out at the next app start. Its own localStorage key `gymtracker.feedback` (not in backups or sync), so a second phone is asked too.
- Code: js/feedback.js, js/feedbackform.js, js/i18n/*/feedback.js, server/src/feedback.js. Tests: tests/feedback.test.mjs.
- Server deployed 26 Dec from f4dfeef (version bf52da0a-84f5-436c-8307-50ae54f45d90, before it 981c21b1-a67e-4a99-8d71-7177302d4f2a) with the secret FEEDBACK_KEY. The owner has the reading address; never write the key in the repo. The v6 migration may block a plain rollback: undo by deploying the old code with v6 kept.
- Owner's iPhone home check owed: NOT checked on iPhone.

## 26 Dec: iPhone app version in phone-app/ (NOT published, NOT checked on iPhone)

- Owner: "without changing what currently is exsistent- we need to write a duplicate of the whole entire setup for an app page and not a web page". Built in `phone-app/`; no web file changed. Start with `phone-app/README.md`: what differs, what is unproven, switch-day steps.
- It is made from the web app at build time, so it does not drift. If `phone-app/tests` fails after a web change, update `PATCHES` or `replace/` in phone-app, not the web app.
- Waits on the owner: the Apple account ($99 a year; he said "not yet").

## RELEASED 13 Dec, live (sw.js 1e1a5fbf7a54, 811/811): "‹ Today" link on the workout screen

- The owner said "Yes, add it". The workout keeps running, and Today shows "Resume workout". The test is in tests/hierarchy.test.mjs.
- Checked on localhost: link → Today → Resume. Owner's iPhone home check 13 Dec: all 4 steps passed (link, Resume with set kept, Hebrew side and arrow).

## RELEASED 13 Dec, live (sw.js 14b2d8a0c3c1, 810/810): clear hierarchy, 4 tabs

- What changed:
  - The tester's feedback, as planned in docs/ux-hierarchy-plan.md. The mock-ups are approved, and the built screenshots are in docs/mockups/built-*.png.
  - The bar is Today · Progress · Plan · Settings. Today is always the filled pill. Progress is History plus Muscles behind a Workouts | Muscles switch, with the route still #/history and #/muscles.
  - Today has one filled Start with white text, outline Start buttons for other workouts, and the line "<Day> · Workout N of G this week · next: X". The banners, body weight and guide link are below. "Last 7 days" is removed.
  - Plan opens on My program, with the up-next workout highlighted. The old editor is at #/plan/edit behind "Edit program".
  - New tests: tests/hierarchy.test.mjs (10).
- Live. Owner home check 13 Dec: steps 0-5 passed on iPhone. Step 6: Today shows only 'Resume workout' during a workout (no Start), but the workout screen has no way back to Today except Finish or closing the app (old behaviour, not new). Asked owner whether to add a '‹ Today' link.

## Where things stand

- **Live:** https://tsurhach.github.io/gym-tracker/ (main `b0939c1`, sw.js VERSION `d0b1a8a68656`, 747/747 tests, released 8 Dec). The phone shows its version at the bottom of Plan > Settings.
- **Everything released so far is confirmed on the owner's iPhone.**

### Released 1–3 Dec

| Release  | What                                                                                                                                                                                                               | iPhone                                                  |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------- |
| Fixes    | Rest bar sits under the sets; End workout cancels the rest notification; no rest after the last set; swaps filtered by pattern + muscle + region                                                                   | Confirmed (10/10 home check)                            |
| Hebrew   | Full Hebrew UI, RTL, Hebrew exercise names                                                                                                                                                                         | Confirmed                                               |
| Design   | Lime default; Appearance (mode, 7 themes, custom colour); updated guide; streak counts days, then weeks once the weekly goal is met; past weeks keep their goal; week start follows the phone (or Sun/Mon setting) | Confirmed                                               |
| Tour     | First-run tour shown once (language, colour with Light/Dark buttons, plan, workout demo with Swap, Done with confetti, "Add to Home Screen" hint in Safari). Replay: Plan > Guide > Replay the quick tour          | Confirmed (Reduce Motion line skipped by owner)         |
| Pictures | A failed or stuck drawing is retried (3x, 8 s apart); Settings shows "Pictures saved on this phone: N of 418" + "Download all pictures now"                                                                        | Confirmed: 418 of 418, the 2-frame movement plays on 4G |

## Tonight (night of 4–5 Dec) — read first

- Owner confirmed on iPhone: rename shows; 22 bodyweight exercises there; Hindu push-up pictures fine. **Complaint (rule 2): "forward lunge pictures are almost identical, the movement is unclear".**
- Owner order: (1) single-picture batch, then (2) machine/cable batch (see 1b below).
- Weekly usage was 96% at the start of the night (resets ~6 Dec 02:00 UTC). A Sonnet builder was started on the single-picture batch + forward-lunge fix, committing as it goes on its own worktree branch (check `git branch` for worktree-agent-*). Nothing published. If its report is missing, read its commits and finish from there. Opus must look at every picture before the owner (rule 5).
- **Night result (builder done, NOT reviewed, NOT published):** branch `worktree-agent-a470ac47d10147962` (worktree .claude/worktrees/agent-a470ac47d10147962). d43795e forward lunge now WG frame 3 (standing) + frame 1 (lunge). 05be12f: 38 single-still bodyweight exercises (images:1, OEA), "38 added, 0 missing"; BW_IN += ring-row, ring-dip, towel-hamstring-curl; Hebrew alias מקבילים על כיסא on bench-dips (English Chair Dip already resolved). Skipped: reverse-lunge, front-foot-elevated-split-squat, deficit-reverse-lunge (dumbbells drawn), heel-tap, step-up (no OEA). Contact sheets (uncommitted) in that worktree: docs/bw-single-1..4.png, docs/bw-fl-1.png.
- **RELEASED 6 Dec (sw.js 98a7c19d18c4):** forward lunge fix + 38 single-still bodyweight exercises. Home check NOT confirmed on iPhone. **Owner TODO for later:** every single-picture exercise that is a movement (not a hold) needs a second picture showing the movement, when one exists in the same style. **Checked 13 Dec: none exists** for any of the 44 single-picture movements (all OEA stills; OEA is stills-only, 562 files, no pairs; WG is a different figure). Missing list: all 44 ids in images:1 minus the 10 timed holds. Closed unless the owner wants an illustrator.
- **6 Dec:** Opus looked at all pictures (forward lunge clear; muscle-up still is weak: looks like standing holding a bar). Guard tests updated on the branch (e130cfc: library cap 400, AI prompt cap 10000, timed list +3); only the 2 stamp tests fail. Sheets sent to owner; waiting on his OK to publish (keep or drop muscle-up).
- **Old morning TODO (1–2 done):** (1) Opus looks at bw-fl-1.png and all 4 bw-single sheets (rule 5), then send them to the owner. (2) 4 tests fail besides the 2 stamp ones, from guards outside the builder allow-list: tests/library.test.mjs library cap 300 (now 318); tests/lenient + tests/planfile AI prompt length < 9000 (now ~9172, the prompt grows with the library — decide: raise the limit or shorten the prompt; ask why the cap exists via git log before raising); tests/timed.test.mjs timed-id list needs bear-plank, v-sit, copenhagen-plank. Opus decides, then the builder applies. (3) Owner OK, release. (4) Then the machine/cable batch.
- A shutdown timer was set on the PC as a safety net (owner asked to turn the computer off at the end).

## Owner report 6 Dec evening (two screen videos: leg press, calf press) — read first

- **Second picture goes BLANK on iPhone (came back; was confirmed working 3 Dec, no picture code changed since).** The box alternates drawing / empty: the frame-2 phase paints nothing. Rule 1: no app code changed. Written cause (unproven): iPhone WebKit does not paint a drawing that starts fully invisible (`.photo .b { opacity: 0 }`, styles.css:895-897) in a layer marked `will-change: opacity` (styles.css:907-909) with `decoding="async"` (js/ui.js:37), so the fade runs on an empty layer. **Phone proof:** `picture-test.html` (repo root, live at /gym-tracker/picture-test.html) shows 4 boxes: A = today, B = no async/will-change, C = frame 2 never fully invisible (0.01), D = one picture with its file swapped every 1.2 s. The owner reports which letters move without going blank; the fix copies the winning one. Local WebKit (Playwright webkit-2104) is too old for playwright-core 1.63, so it could not be reproduced on the PC.
- **RELEASED 7 Dec (sw.js bb51a50da11d), owner after the gym 7 Dec: "Everything seems good and fine":** pictures no longer cross-fade; frame 2 <img> is display:none and only loads, armPhotos swaps frame 1's file every 1.2 s (owner picked "D": looks like movement). Test in tests/photos.test.mjs.
- **7 Dec owner result: picture-test.html ALL 4 boxes (A = today's method too) keep moving, none blank.** So the opacity/async/will-change theory is DISPROVEN on a fresh page; the blank happens inside the app (seen mid-workout). Next proof: does a freshly opened app blank on leg press? If not, suspect a long-running session (iPhone drops the hidden frame-2 drawing); option D (one picture, file swapped) avoids hidden drawings.
- **RELEASED 6 Dec (sw.js b0b8d885325a), home check CONFIRMED on iPhone 7 Dec:** each set keeps last time's own weight (100/90/80 stays 100/90/80, not 100 for all): logic.js prefill, test tests/per-set-weight.test.mjs. Starting a hold (plank) cancels the running rest timer and its alert: exercise.js hold branch, test tests/hold-stops-rest.test.mjs.
- **Added on branch worktree-agent-ae25ed5d6db020d85 (196a66a):** V-bar cable overhead triceps extension (borrows the rope version's 2 pictures; Hebrew, tags, 2 aliases).
- **Later idea:** work out with a friend, mainly synced Spotify jams (memory note; not built).
- Still open: leg-raise choice (Keep 1 picture vs first sample) before the machine/cable branch is released.

## 7 Dec, owner at the gym (testing bb51a50da11d) — done meanwhile, NOT published

- **Weekly schedule in Muscles:** research docs/weekly-muscles-research.md (top apps keep calendar and muscle volume apart; none puts muscles per day), mockup docs/mockup-weekly-muscles.html + .png (EN + HE): 7-day strip on top of Muscles (check = trained, ! = planned missed, dash = rest, outline = today; workout name + muscles per day; "Edit schedule" link to Settings), per-muscle bars below. Open question: bars switch from rolling 7 days to this calendar week so they match the strip. Waiting for owner OK on the mockup; nothing built.
- **Machine/cable branch** worktree-agent-ae25ed5d6db020d85 rebased onto main (incl. V-bar 196a66a); 700 pass, only 2 stamp tests fail. Still waits on leg-raise choice (Keep 1 picture = revert the 1599b1f-equivalent commit).
- **Biceps in No equipment (RELEASED 7 Dec sw.js 6f0a49fca7eb, NOT checked on iPhone):** owner: "The no biceps for no equipment is problematic". BW_STAND_IN in logic.js (chin-up, inverted-row, towel-row, ring-row, trx-row) used by setup proposals and the picker's Bodyweight filter. No bodyweight biceps-curl drawing exists in WG/OEA, so no new exercise was added.
- **Weekly strip in Muscles: owner approved the mockup 7 Dec**; built, reviewed by Opus, RELEASED 7 Dec sw.js 6f0a49fca7eb, NOT checked on iPhone; screenshots docs/weekly-muscles-en.png, -he.png. Hebrew "יד אחורית" wraps to 2 lines in a day cell.
- **Home weights (RELEASED 7 Dec sw.js 6f0a49fca7eb, NOT checked on iPhone):** owner 7 Dec: "Add an option for non-gym-workout, aka at home, to still add weights that are from home". Per-workout `homeWeights: true` (needs noEquipment; toggles drag each other). homeOk() = bodyweight + dumbbell/kettlebell (ponytail: some need a bench). Plan + setup chips, hint "water bottles, a backpack or a bag of rice", picker/swaps/proposals, share + plan file + AI prompt carry it. Test tests/home-weights.test.mjs; screenshot docs/home-weights.png.
- **Setup "I train at home" (RELEASED 7 Dec sw.js 6f0a49fca7eb, NOT checked on iPhone):** step 3 has a No equipment chip per workout; proposed exercises for that workout are bodyweight only (Biceps gets none), workout gets noEquipment. Test tests/setup-home.test.mjs; EN+HE hint.

## 7 Dec, owner at the gym again (testing 6f0a49fca7eb; home check owed) — done meanwhile

- picture-test.html removed from the live site (404 confirmed).
- **Female pictures research:** docs/female-pictures-research.md. No free female line-art set exists in any of our sources (Everkinetic, Workout Guide, Open Exercise Art all one male model). Options: Workout Labs paid (~$1,200/yr or $3,500+ one-off, cartoon style, partial female coverage) or an illustrator. Nothing built; owner decides.
- **Workout with a friend research:** docs/friend-workout-research.md. A web app cannot start/join a Spotify Jam (no API). Smallest option: "Workout together" button that opens Spotify, host pastes the Jam link, friend gets it via existing People/sync. Not checked: whether a Spotify link opens the Spotify app from the Home Screen app. Nothing built.
- **Workout together (main 1f62f91, 1026a20, NOT published):** owner 7 Dec "workout together option is best for now, later seeing your friends workout (with their permission)". Workout screen button -> sheet: Open Spotify, paste Jam link (only open.spotify.com / spotify.link; kept in active.jam, dropped on finish), Send link (share sheet, else copy). js/jamsheet.js, tests/workout-together.test.mjs, docs/workout-together.png. Share, copy and Spotify app hand-off NOT checked on iPhone. Female pictures: owner "leave for now"; if ever drawn, one method so all match.
- Leg raise choice for the machine/cable branch: owner will review after the workout.

## RELEASED 11 Dec, live (sw.js b34d560e07d3, 800/800): optional "Your max" and percentages (+ one tour line in Plan step)

- Owner asked: PR per lift + percentages, optional ("not important for every user"), guide updated. Research docs/ganbaru-research.md (Ganbaru Method uses intensity ratings / reps in reserve, no typed max; 5/3/1 apps use a typed max).
- Built: Settings > General "Show my max and percentages" (settings.showMax, off by default). Exercise screen (not timed): closed panel "Your max": Epley estimate from best 1-10 rep set (warm-ups ignored), "My max" typed per exercise (settings.maxes {id:{kg,at}}) overrides it, percent table 100..60% with approx reps, weights rounded DOWN to loadable (plates or plan step). History line "Estimated max". Help EN+HE. Logic in js/logic.js (epley, estimateMax, parseMax, maxInUse, loadable, percentTable); tests tests/max.test.mjs (20). Pictures docs/max-setting.png, docs/max-panel-en.png, docs/max-panel-he.png (Opus looked; first round fixed: 100% showed above the max, Hebrew kg/colon). Owner's iPhone home check 13 Dec: "all steps passed" (panel found inside a workout, exercise screen, above Done).

## Feedback page (claude.ai artifact "Workout Tracker Feedback", https://claude.ai/artifact/SJt1YoHJWRy558rVs9SArN)

- Updated 9 Dec to match the app (name, new features, Settings paths, Android install, trophies question). Answers save in its db collection `responses` only for testers with interact level or higher; 0 saved before 9 Dec (viewers could only copy). Owner sent it 9 Dec to all testers incl. 2 new ones, as **Editors** (warned: Editors can edit the page and read all answers; he chose it). Read answers with db_list on collection responses.

## RELEASED 9 Dec, sw.js 27d2d590535a (780/780): warm-up fixes, Strong/Hevy import, 7 exercises. Owner's iPhone home check 13 Dec (re-sent as steps 1-6 with the sample file online): "all steps passed"

- **Warm-up fixes:** rest after a warm-up tick = min(60 s, normal rest) (`startRest(..., warm)` js/rest.js); swap mid-workout carries not-yet-done W rows (`swapEntry` js/session.js); shared plans carry `warm` (js/share.js buildView/cleanView/dayCopy). Tests tests/warmup-rest.test.mjs, tests/warmup-carry.test.mjs (5 of 7 failed on old code, checked). Ticked W rows stay when the switch is turned off (by design, tests/warmup.test.mjs: a logged set is never deleted; the switch then stays on). Owner decided 13 Dec: "Leave it". Closed. Feedback page: 0 answers as of 13 Dec.
- **Import from Strong/Hevy:** Settings tab > Import workout history. js/importhistory.js (pure), sheet in js/screens/settingstab.js, tests tests/importhistory.test.mjs (18). Hevy warm-ups import as warm sets; Strong without a unit asks kg/lb; preview before saving; re-import skips duplicates; "Undo last import". Plain "Dip" stays an own exercise (tests/aliases.test.mjs keeps "Dips" unmatched). Plan + corrections: docs/import-strong-hevy-plan.md "Validated 9 Dec".
- **7 exercises:** reverse-lunge (1 OEA still), front-foot-elevated-split-squat, step-up, deficit-reverse-lunge, heel-tap (WG pairs), weighted-push-up, stability-ball-back-extension (OEA stills). Review sheet docs/new-7-review.png (Opus looked). Owner chose "All 7" 9 Dec although 4 lunge/step pictures show dumbbells while filed as no-equipment. weighted-push-up added to BW_OUT. Checklist docs/bodyweight-candidates.md now done except the decided skips (assisted dip, commando pull-up, sprawl, 4 cable aliases).
- All NOT checked on iPhone.

## Warm-up sets (RELEASED 8 Dec sw.js fcb016360f68; owner checked on iPhone 8 Dec: all 7 steps OK)

- Owner asked why History still shows the W row: by design, totals ("1 set · 640 kg") skip it. Owner decided 8 Dec: keep the W row in History.
- 8 Dec, sw.js d0b1a8a68656: plan exercise settings spaced out with a line between rows (owner: "too cramped"). Pictures docs/plan-editor-before.jpg, docs/plan-editor-after.jpg. Owner confirmed on iPhone 8 Dec ("looks good"; first needed a full close and reopen to update).

Owner: "lets go with b, but have the option for it to be dynamic, that the user can toggle on and off warm ups for each exercise". Research docs/warmup-research.md, mockups docs/mockup-warmup-*.png. Built: plan item warm 0/1/2 (plan editor Off/1/2), settings.warmups (plans the app writes give warm=1 to the first heavy exercise; planfile "warmup" field), W/ח rows at ~50%/75% on top, Warm-up checkbox + "+ Add warm-up set" on the exercise screen (today only). Warm-ups excluded from exerciseHistory (advice, prefill, bests, stuck, history), muscle tally, weekMuscles, carryWeight, swap count, history volume, share, CSV. Tests tests/warmup.test.mjs (16). Screens docs/warmup-en.png, -he.png, -plan.png. Known gaps: sharing a plan does not carry warm; full rest timer after a warm-up tick; ticked W rows stay when the switch is turned off.

## iPhone home check CONFIRMED 7 Dec (owner: "about the older checks- all fine"): weekly row, No equipment Biceps stand-ins, Home weights (6f0a49fca7eb); sheets close by tapping outside, normal workout, Workout together Spotify/share/link filter (0e6885513fb5). Android items still NOT checked (no Android phone). c2eebcc44017 home check CONFIRMED 7 Dec: Biceps chip, V-bar, Smith, 525 of 525 pictures (= unique files, correct). **Leg raise complaint (rule 2): "the starting picture where the legs are straight with the body ... is bad, the whole point should be straight and the joint and not at the knee"** (picture 1 = source still, knees bent). Not touched: leg raise already had 2 rounds (rule 6); owner said "Yes, try 1 sample". NOTE: the 7 Dec review sheet docs/leg-raise-review.png had the labels swapped (0.svg = hand-made start, 1.svg = original top). Sample 2 (docs/leg-raise-sample-2.png, NOT applied): same method as 0.svg but transform="translate(20,12) rotate(-74 353 550)" instead of "translate(62,26) rotate(-54 353 550)", legs in line with the body. Opus close-up: B NOT good (leg comes out of the top of the shorts, hip breaks, underside line open). Owner 8 Dec: "c is perfect"; search WG/OEA for a bench legs-down drawing: none (WG lying-leg-raise is on the floor, other figure; OEA body-leg-lift standing; OEA lying-leg-raise floor). Owner rule: then C only, so 90ee392 reverted, RELEASED 8 Dec sw.js 484e29cc1d84 (1 picture, the original); NOT checked on iPhone. Leg raise second picture CLOSED (3 rounds); do not reopen without the owner.

## RELEASED 7 Dec, sw.js 0e6885513fb5: Workout together + Android (NOT checked on iPhone or any Android phone)

- Workout together (above).
- **Android (owner: "make sure everything also works for android, not only iPhone"):** audit docs/android-audit.md. Back gesture closes an open sheet (`armBackClose` in js/ui.js, called from js/app.js; runs on iPhone too, so the iPhone home check starts with opening/closing sheets). Install button via beforeinstallprompt (guide + tour end). Maskable icon icons/icon-512-maskable.png + manifest id. Calendar on non-iOS hides the webcal button, Copy link is primary. Notification badge icons/badge-96.png. ~11 sentences reworded from iPhone/Face ID to neutral, EN + HE. Tests tests/android-back.test.mjs, tests/android.test.mjs. Pictures docs/android-calendar.png, docs/android-icon-maskable.png.
- **Owner check 1 (Swap closes by tapping outside) done 7 Dec.** Check 8 failed: "biceps doesnt even appear in the muscles available" with No equipment. Fix on local main 5736e84 (NOT published): picker files the BW_STAND_IN under Biceps (inMuscleGroup in js/picker.js), test tests/bw-biceps-picker.test.mjs. Leg raise sample shown again: docs/leg-raise-review.png.
- **Leg raise: owner 7 Dec "the hand made sample looks much better then the one today"** (round-1 sample kept). Machine/cable branch merged into local main (15 machine/cable + 4 aliases, WG pairs, leg raise sample, V-bar): 334 exercises, 618 pictures, 0 missing, 0 Hebrew missing. AI prompt cap raised 10000 -> 11000 (prompt 10070, grows with the library). **RELEASED 7 Dec sw.js c2eebcc44017** with the Biceps picker fix; NOT checked on iPhone. Branch merged; its worktree (.claude/worktrees/agent-ae25ed5d6db020d85) still holds uncommitted review sheets docs/mc-_.png, pair-1.png, sample-2nd_.png, so it was not removed. Worktree agent-afa2d61546982a4dd (merged, locked) also left.
- Owed by owner: home check for 6f0a49fca7eb and 0e6885513fb5 (one combined list given 7 Dec); whether he has an Android phone to try.

Branch worktree-agent-ae25ed5d6db020d85 (NOT published): machine/cable batch (15 + 4 aliases) + 055889c real WG pairs for donkey-kick, inchworm, high-knees, typewriter-push-up. 42 moving exercises still have 1 picture: WG has no usable pair (near-identical, mixed style, wrong equipment) or no source at all (muscle-up, ninety-degree-push-up, one-arm-push-up, ring-dip, hamstring-bridge, decline-crunch, incline-cable-triceps-extension). Holds (9 timed) stay 1 picture. Hand-made sample flat-bench-leg-raise (1599b1f, leg rotated about the hem): owner round 1 "good apart from: should be flat and straight from the hips, looks bent at the knees". Round 2 failed (hem geometry; nothing committed). **PARKED by rule 6** — no third try without owner "try again". The method only suits one-joint moves; did not scale. Was: owner decides: hand-made second frame from the still (1 sample first, Opus checks; past attempts were mixed, rule 6) vs keep 1 picture.

## Owner request 6 Dec: Settings tab (RELEASED 6 Dec, sw.js 1e8b22312502; inner section renamed General/כללי; home check CONFIRMED on iPhone 6 Dec; "Your exercises" shows only once a custom exercise exists, as before)

Built: 5th tab Settings (`#/settings`, `js/screens/settingstab.js`). Plan keeps workouts, Default sets and reps, Change the whole plan, Your exercises. Settings has guide/sync/people links, Weekly schedule (+calendar), Settings, plate sizes, backup/export, pictures, version, credits. Help/sync/people/person/join highlight Settings; sync/people back links go to Settings; EN+HE paths in help, tour, backup reminder updated. Settings sections start closed once (own open-state key `gymtracker.settingsOpen`). i18n keys keep their old `plan.*` names (moved code, not renamed). Weekly schedule display in Muscles is still only an idea (mockup first). Original request:

Add a 5th bottom tab "Settings" (Today, History, Muscles, Plan, Settings). Plan keeps only the plan itself; everything else moves to Settings. **Owner-decided split (6 Dec):** **Plan:** workouts and their exercises, default sets and reps, change the whole plan, custom exercises. **Settings: everything else** (settings, plate sizes, backup/export, sync & sharing, guide + replay tour, pictures, version, credits, and the weekly schedule switch/options incl. calendar). **Weekly schedule display idea (owner):** merge it nicely into the Muscles screen so you see per day what was planned and what you actually trained. Design it with a mockup first (research how real apps show a week), show the owner before building. Also update every "Plan > Settings" / "Plan > Guide" path in help, tour and i18n (EN+HE), and route names/back links. Research Hevy/Strong tab bars first (memory: research real apps). Build after the weekly reset (99% on 6 Dec).

## Next steps (owner's choice of order)

1. **Bodyweight exercises.** The checklist is `docs/bodyweight-candidates.md`. It has 3 parts:
   - Part A: 52 exercises with 2 ready-made matching frames.
   - Part B: 36 with a single still.
   - Part C: 5 with no picture.

   Waiting on the owner's cross-outs. Then build **3 samples first**: Hindu push-up, forward lunge and assisted dip. Get Opus to look at every picture before the owner does (rule 5), and show the owner 1 sample before any batch of 10 or more.

1b. **Bodyweight progress (4 Dec):** 22 bodyweight exercises RELEASED 4 Dec (sw.js 30ca9a150142, 462 pictures; home check CONFIRMED on iPhone 6 Dec; "Your exercises" shows only once a custom exercise exists, as before) (2 frames each, Workout Guide, stroke 0.75). Owner: towel row kept as is (picture 1 leans back, no better frame). **Need a completely different picture set before adding:** commando pull-up (picture shows a normal pull-up), sprawl (pictures do not show the move). Assisted dip dropped (= existing seated-dip-machine). Next: single-still batch (Part B bodyweight + the 22 dropped from Part A where an OEA still exists + skater squat), then 15 machine/cable ones; 4 become aliases (high cable curl, bent-over cable lateral raise, seated cable rear lateral raise, kneeling cable triceps ext) + chair dip alias.
1c. **Owner asked 4 Dec: a Bodyweight category** in the exercise picker while keeping muscle groups. RELEASED 5 Dec (sw.js e71bdb2e68f6): filter chip, BW tag, per-day No equipment switch, swaps bodyweight-first, guide, tour clause, russian twist bodyweight (weight optional), plan files/AI prompt accept noEquipment per day. Home check: all 8 lines CONFIRMED on iPhone by owner 5 Dec. "I train at home" in setup: DONE (RELEASED 7 Dec, 6f0a49fca7eb, iPhone confirmed 7 Dec). 2. **Chime: done.** Owner checked 4 Dec, earphones out: ringer on = chime, silent switch on = no chime (iPhone mutes web sounds on silent; expected). 3. **Rename to "Workout Tracker"** (owner idea 4 Dec, now that bodyweight moves are coming). Name approved 4 Dec; released 4 Dec (sw.js fd5c6c8978a7); owner checked the Hebrew tour: it says "האפליקציה", not the name, and he wants it kept that way (my check line 4 was wrong, written without reading he/tour.js). Other lines NOT confirmed on iPhone yet. Calendar name (server/src/calendar.js X-WR-CALNAME + cal.offAsk/help text) left as Gym Tracker: needs a Worker deploy, ask first. Change display text only (index.html title + apple-mobile-web-app-title, manifest name/short_name, tour/backup/people strings). Keep: the URL, passkey rp name and the hidden "Gym Tracker" username in sync.js (Passwords matches on it), backup detection must still accept old files. Home Screen label likely keeps the old name (NOT checked on iPhone); never tell him to re-add the app. 4. **Already built (handoff used to call them "not started"):** calendar subscription (Settings > Weekly schedule > Calendar), opt-in sync with Face ID + sharing with coach/friends (Settings > Sync and sign-in, People), body-weight advice, stuck advice, rest per exercise, note per exercise. 5. **From the research** (`docs/superpowers/plans/2026-11-17-research-ideas.md`): keep-the-data request is ALREADY BUILT (js/app.js startup, `navigator.storage.persist`, since d57726f 16 Nov). Warm-up line: design in the research plan section 6; build only if the owner does warm-up sets (asked 8 Dec). Import from Strong/Hevy: plan in docs/import-strong-hevy-plan.md (8 Dec night), not built.

## How the owner wants work done

- **Models:**
  - Sonnet builds in its own worktree.
  - Opus reviews and plans, and must approve everything before the owner sees it.
  - Haiku does mechanical jobs.
  - Keep coordinator turns few; the owner watches usage.
- **Publishing:** publish only on the owner's explicit OK for each change ("Yes, publish").
- **Owner checks:** each release gets a numbered home check of under 5 minutes, saying what to tap and what wrong would look like. Every line is marked NOT checked on iPhone until he confirms.
- **The owner:** not a developer and often on Remote Control from the phone. Use plain words. Always end with one clear question when something waits on him.
- **Pictures:** keep the same line-art style.
- **Mistakes:** every mistake becomes a rule (see CLAUDE.md).

## Release recipe (worked every time)

1. A builder works on a worktree branch. On branches only the "sw.js VERSION matches the precached files" test may fail.
2. Review the diff; Opus approves. Look at the screenshots.
3. Owner says yes. Then, in the main folder:
   - `git merge --ff-only refs/heads/<branch>`
   - `npm run stamp`
   - `npm test`, and read `ℹ fail 0`
   - commit `sw.js`, then push
4. Poll `https://tsurhach.github.io/gym-tracker/sw.js` until the VERSION matches (1–2 minutes).
5. Delete the merged worktree and branch.

## Things to know before changing code

- **Data storage:**
  - All app data is one JSON document in `localStorage` (`gymtracker.v1`), accessed only through `js/store.js`.
  - Photos, videos and the custom sound are in IndexedDB (`js/media.js`).
  - Sync is in `js/sync.js`.
  - `settings.tourDone` and `settings.goalLog` merge one way (union, or false to true only).
- **Formatter hook:** it reformats whole JS files on Edit and once broke a regex. Make exact edits via a node script (split/join), then check `git diff --stat`.
- **GateGuard hook:** it asks for facts before the first Bash/Edit and before destructive commands. State them and retry.
- **Preview servers:** `.claude/launch.json` port 5173 serves the main folder, not worktrees. To test a worktree, run its own `tools/serve.mjs` with `PORT=5174`.
- **Browsers:** the built-in browser pane cannot register service workers or save screenshot files. Builders drive headless Edge over DevTools for PNGs.
- **Light mode:** the picture CSS uses `src*=` (not `src$=`), so retried `?r=n` pictures keep their inversion.
- **iPhone:** never tell the owner to delete the app from the Home Screen; on iPhone that erases its data.

## Housekeeping

- 8 Dec night: merged worktrees ae25ed5d6db020d85 and afa2d61546982a4dd and their branches deleted. 4 EMPTY folders under .claude/worktrees (a1c4…, ac3c…, aef2…, afa2…) stay: Windows refuses to delete them (locked), harmless.
- Hebrew weekly row: two-word muscle names (ירך אחורית) wrap to 2 lines in a day cell; left as is (owner confirmed the row looks fine; fitting needs text below 9px).
- Remaining worktrees, kept on the owner's request on 3 Dec:
  - `.claude/worktrees/agent-ab98e777022413439`: the rejected generated outline drawings, unpublished.
  - `.worktrees/hebrew`: 2 scratch review pages only.
- 21 old local branch names from mid-November are not merged by hash. They were left in place; they cost nothing.
- Notification server: `server/` (Cloudflare Worker `gym-tracker-rest`). Deploy with `npx wrangler deploy` from `server/`. The VAPID private key is a Worker secret only.
