# Warm-up sets: research and proposal (8 Dec 2026)

Research and mockup only. Nothing in the app was changed. Mockup: `docs/mockup-warmup.html` (pictures: `mockup-warmup-en.png`, `mockup-warmup-he.png`).

## For the owner (plain language)

- **What you would see:** in a plan the app writes for you, the first heavy exercise of the day gets one or two light sets on top, marked "W" (Hebrew: ח, "סט חימום"). Their weights are already filled in from last time (about half and 3/4 of the working weight).
- **What you tap:** the same tick as any set. To skip warm-up, tap the cross on that row. Nothing else changes.
- **Not counted:** warm-up sets never count in records, "go heavier" advice or totals.
- **Turn it on:** one switch in Settings ("add warm-up sets to plans the app writes for me") and a per-exercise choice in the plan (Off / 1 / 2). A "+ Add warm-up set" button on the exercise screen covers the days you just want one extra light set.
- **Option A, small:** only the "+ Add warm-up set" button and the W mark. No plan option.
- **Option B, recommended:** A plus the plan option, so written plans arrive with warm-ups.
- **Option C, bigger:** B plus a button that works out a full ramp (like Hevy). Probably more than you need.

## Evidence from real apps

"Official" = the app's own help page or App Store text. "Unverified" = a third party or could not be read.

| App                       | How warm-ups are tagged / shown                                                                                            | Auto calculator                                                                                             | Counted in volume, records, advice?                                                                                                                                                                            | Source                                                                                                                                                      |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hevy                      | Tap the set number, choose "W - Warmup set"; the tag shows as W. Calculator rows are put at the top.                       | Yes, opt-in in Settings. Default 40% x 5, 60% x 5, 80% x 3, editable, plate rounding.                       | Not stated on its help pages (unverified). A user-controlled stats setting is mentioned by a third party (unverified).                                                                                         | https://help.hevyapp.com/hc/en-us/articles/34896293707927 (official, snippet), https://www.hevyapp.com/features/warm-up-set-calculator/ (official, fetched) |
| Strong                    | Set tag: Warm Up, Failure, Drop.                                                                                           | Yes, "Warm Up Calculator" (App Store text).                                                                 | Official text silent. A third-party changelog says a setting excludes warm-up and failed sets from calculations (unverified). Strong's CSV export has no warm-up column (see docs/import-strong-hevy-plan.md). | https://apps.apple.com/app/id464254577 (official); https://strongsplit.userjot.com/updates/p/214 (unverified)                                               |
| Fitbod                    | Warm-up rows appear in the generated workout, stepping up in weight, fewer reps each step. Only on suitable exercises.     | Yes, automatic. Switch: My Plan > Training Format > Warm-Up Sets. Applies to newly generated workouts.      | Not stated (unverified).                                                                                                                                                                                       | https://help.fitbod.me/hc/en-us/articles/360006337634-Warm-Up-Sets (official, from search snippet; page itself gave 403)                                    |
| Boostcamp                 | Program pages are tables (exercise, sets, reps, load). No published example with labelled warm-up rows found (unverified). | Its guide says the app has a warm-up set generator (reverse pyramid).                                       | Not found.                                                                                                                                                                                                     | https://boostcamp.app/blogs/best-guide-to-warm-ups-for-powerlifting (official blog, snippet)                                                                |
| JEFIT                     | Set types: Warm-up, Drop, Failure, Working.                                                                                | Not found.                                                                                                  | One third-party page says warm-ups are left out of working volume and PRs (unverified). JEFIT's own pages are silent.                                                                                          | https://www.jefit.com/blog/set-types-new-in-jefit-customize-your-workouts-with-set-types (official)                                                         |
| FitNotes 2 (iOS)          | Per-set warm-up mark.                                                                                                      | Not found.                                                                                                  | Yes: App Store text says warm-up sets are excluded from graphs, statistics and goals. Android behaviour unverified.                                                                                            | https://apps.apple.com/us/app/fitnotes-2-gym-workout-log/id1538896016 (official)                                                                            |
| StrongLifts (seventh app) | Warm-ups are suggested, not logged. For 225 lb 5x5 squat: 45, 45, 95, 135, 185 then work sets.                             | Yes.                                                                                                        | Yes, official: not logged, not in future weight calculations, not in total volume, not in history or graphs.                                                                                                   | https://support.stronglifts.com/article/87-warmup (official, fetched)                                                                                       |
| MacroFactor               | Warm-ups added per exercise from a scheme (percentages, reps). Can add or swipe-delete one per workout.                    | Yes, on by default, switch under Feature Settings > Workouts > Warm-Up, or in Workout Settings mid-workout. | Not stated on that page (unverified).                                                                                                                                                                          | https://help.macrofactorapp.com/en/articles/304-configuring-warm-ups (official, fetched)                                                                    |

**What it means for us:** the common pattern is (1) a "W" tag on a normal set row, (2) an opt-in switch, (3) a percent ramp as an option, (4) warm-ups excluded from records and advice (confirmed officially by StrongLifts and FitNotes 2). Hevy and MacroFactor show it is normal to switch the feature on in settings and also per workout. No app found writes warm-ups into a ready-made template differently from the user's own: the template just contains the rows.

**Earlier idea:** `docs/superpowers/plans/2026-11-17-research-ideas.md` section 6 proposed a text-only line under the plate line ("Warm-up: bar x 10, 40 x 5, 50 x 3"), nothing logged, effort S, "only if the owner does warm-up sets". He does, and wants it inside written plans, so this proposal replaces it with real rows. `docs/app-research.md` records the same tags for Strong, JEFIT and Fitbod and lists the warm-up calculator as a Strong Pro feature.

## Builder section

### How the app stores things today (read, not changed)

- Plan item: `{ exerciseId, sets, repMin, repMax, step }` (js/session.js `newItem`, js/store.js line ~80 validates numbers only).
- Logged set: `{ weight, reps, done }`. `makeEntry` (session.js) builds `sets` from `prefill()` (logic.js ~272), one row per `item.sets`.
- `finishSession` keeps only `done` sets, so an unticked warm-up row simply disappears (skipping is free).
- Store validation of sessions (store.js ~44-55) checks weight and reps only, so an extra `warm: true` field passes.
- **Single choke point:** `exerciseHistory()` (logic.js 62-78) maps sets to `{weight, reps}` and feeds `advice`, `prefill`, `analyse`, `isPersonalBest` (the `past` list in exercise.js), `isStuck`/`stuckNote` and history charts. Adding `.filter(x => x.done && !x.warm)` there makes all of them ignore warm-ups at once. The current comment on `isPersonalBest` already says warm-ups should get no badge, but today that only works because warm-ups are lighter.

### Data shape change

- Plan item: optional `warm: 1 | 2` (absent = none). No migration; old plans unchanged.
- Logged set: optional `warm: true` (absent = working set).
- Setting: `settings.warmups` boolean (default false) = "add warm-ups to plans the app writes". Only read when writing a plan.
- `makeEntry`: after `prefill`, prepend `item.warm` rows with `{ warm: true, done: false, reps: 8 then 5, weight: roundToStep(w * 0.5 / 0.75, item.step) }` where `w` is the first working row's weight; blank weight when `w` is null (first time); weight 0 when body weight or timed exercises (skip warm-ups for those). ponytail: fixed 50% / 75%, upgrade to Hevy-style editable percentages only if asked.

### Places that must skip or handle warm-up rows

| File                                                | Change                                                                                                                                                                                                                                                                                                                 |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| js/logic.js `exerciseHistory`                       | filter `!x.warm` (the main fix); line ~497 muscle tally (`tally[e.primary] += ...`) and ~526 count only non-warm                                                                                                                                                                                                       |
| js/session.js                                       | `makeEntry` prepends warm rows; `swapEntry` `left = sets - done.length` must count non-warm done sets; `carryWeight` must skip warm rows (typing a warm weight must not overwrite the working weights); `newItem` unchanged                                                                                            |
| js/screens/exercise.js                              | `setHtml`: show "W" instead of the number for `s.warm`, number the working sets 1.. skipping warm rows; `setsInner` second button "+ Add warm-up set" (inserts at the top); the "next" highlight and superset round counter (`entry.sets.length`, ~304) count working sets only; no personal-best banner for warm rows |
| js/screens/workout.js                               | "done / total" (line ~44) count working sets only                                                                                                                                                                                                                                                                      |
| js/screens/history.js                               | `summary` (sets, volume, bests, lines 23-27) and the session detail list: skip warm rows or show them with W; volume must exclude them                                                                                                                                                                                 |
| js/share.js (84, 139) and exportCsv (store.js ~318) | drop warm sets from shared sessions; CSV: add a `warmup` column or drop them (decide; Strong/Hevy imports skip them by default, see docs/import-strong-hevy-plan.md)                                                                                                                                                   |
| js/proposal.js `buildPlan`                          | when `settings.warmups`, set `warm: 1` on the first non-bodyweight, non-timed item of each day (the heaviest compound; the order already puts compounds first, to confirm)                                                                                                                                             |
| js/planfile.js                                      | optional per-exercise `"warmup": 1 or 2` in the schema and validator (~728), copied in both item builders (~1106, ~1215); the AI prompt (line ~1441) currently says to ignore warm-ups, change to "warm-up sets: use the warmup field, do not list them as sets". Ready-made programs get the same field               |
| js/screens/plan.js                                  | item editor: Off / 1 / 2 chips (existing `.seg .chip`)                                                                                                                                                                                                                                                                 |
| js/screens/settingstab.js                           | one checkbox                                                                                                                                                                                                                                                                                                           |
| js/rest.js                                          | optional: shorter rest after a warm-up row (not needed for first version)                                                                                                                                                                                                                                              |
| js/sync.js                                          | confirm a set with an unknown `warm` field survives merge and sync (unverified, check before building)                                                                                                                                                                                                                 |
| js/i18n (en + he)                                   | keys: W mark (ח), "Add warm-up set" (הוסף סט חימום), "Warm-up sets" (סטי חימום), "Off" (כבוי), the setting text, the "not counted" note (חימום: לא נספר בשיאים ובהמלצות)                                                                                                                                               |

### Tests (each in the owner's words, against the real functions)

1. "Warm-up sets never change my advice": history with a 20 kg warm-up and 60 kg work sets, `advice`/`prefill` identical to the same history without the warm-up.
2. "A warm-up is never a personal best": `exerciseHistory` drops it, so `isPersonalBest` past list has none.
3. "Warm-up is not in my volume or set count": `summary` and the muscle tally.
4. "Typing a warm-up weight does not change my working weights": `carryWeight`.
5. `makeEntry` with `warm: 2`: two rows first, weights rounded to `step`, blank when first time, none for body weight and timed.
6. Plan file with `"warmup": 1` validates and lands on the item; old files still validate.
7. `buildPlan` with `settings.warmups` puts `warm` on exactly one item per day, never a body-weight one.
8. Skipped (unticked) warm rows vanish on `finishSession`.

### Effort and order

- Option A: S (about half a day): W mark, add button, filter in `exerciseHistory`, summary/tally fixes, tests.
- Option B (recommended): M: A plus the item field, `makeEntry` weights, `buildPlan`, plan file field and prompt, two UI controls, i18n, tests.
- Option C: L: B plus a ramp button with editable percentages and plate rounding.

### Home check and phone-only items (per CLAUDE.md)

Home check (under 5 minutes, after building): switch the setting on, build a new plan, start the day, see W rows on the first exercise, tick them, finish, confirm history volume and "go heavier" advice ignore them. Phone-only, report as "changed, NOT checked on iPhone": typing in the W row and the keyboard, screen position after adding a row, and the layout of the W mark in Hebrew right-to-left.

### Unverified

Official statements on whether Hevy, Strong, Fitbod, JEFIT, Boostcamp and MacroFactor count warm-ups in volume or records were not found. Hevy, Strong and Fitbod help pages returned 403 or only search snippets; the Strong "exclude" setting and the JEFIT exclusion are third-party claims. Boostcamp warm-up rows in templates: not found. The mockup was rendered in Edge, not on the iPhone.
