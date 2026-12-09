# Plan: import workout history from Strong and Hevy (research only, nothing built)

Researched 2026-12-08. No app code was touched.

## For the owner (plain language)

1. What it does: you bring your old workout history from Strong or Hevy into this app, so your past weights show up in History and in "last time" suggestions.
2. What you tap: first export the file from Strong or Hevy (it arrives by email or share sheet), save it to the Files app on the iPhone.
3. Then in this app: Plan > Settings > "Import workout history", pick the file. No account, nothing is uploaded; it is read on the phone.
4. The app shows a summary first ("212 workouts, 41 exercises, 3 names I do not know"). You tap Import to confirm; names it does not know become your own custom exercises (you can rename later).
5. Importing the same file twice does not double anything. Warm-up sets are skipped by default (you can tick "keep warm-ups").

Size: medium. About 1 to 2 builder sessions, plus a home check on the phone for the file picker.

## What the real files look like (evidence)

Important finding: there is no single official column spec for either app. Strong and Hevy do not publish one. The formats below come from working open-source parsers and sample files. Strong in particular has had several header variants over the years, so the importer must read headers by name and tolerate all of them.

### Strong (iOS/Android)

Export: in the Strong app, Settings > "Export Strong Data" sends all data as CSV to Notes or email (App Store listing: "Export all of your data to Notes or Email in CSV format"). I could not reach Strong's own help page, so the exact menu name is unconfirmed; the owner should check on his phone. Strong's help says exported files cannot be imported back into Strong (quoted second-hand by RepStack). One file holds all workouts, one row per set.

Header variants seen in real parsers:

| Variant          | Header row                                                                                                                              | Delimiter                                                           | Source                                                                  |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| A (newer, 2022+) | `Workout #,Date,Workout Name,Duration (sec),Exercise Name,Set Order,Weight (kg),Reps,RPE,Distance (meters),Seconds`                     | `,` in the sample; the parser's own comment writes it `;`-separated | strong-csv-to-fit (Go)                                                  |
| B (common)       | `Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE` (plus optionally `Workout #`) | `,`                                                                 | intervals.icu forum, swift-workout-importer                             |
| C (older)        | `Date;Workout Name;Duration;Exercise Name;Set Order;Weight;Weight Unit;Reps;Distance;Distance Unit;Seconds;Notes;Workout Notes`         | `;`                                                                 | php-strong-app-csv-parser, strong-to-excel (reads with `delimiter=";"`) |

Details:

- Date: `2022-05-23 11:51:36` (local time, no time zone). Some samples have date only (`2024-11-02`). The Swift parser also accepts `MM/dd/yyyy`.
- Duration: either seconds (variant A, `3477`) or text like `1h 5m` / `42:15` depending on version. Not needed for our shape; read leniently or ignore.
- Weight: variant A names the unit in the header `Weight (kg)`; variant C has a `Weight Unit` column per row; variant B has NO unit at all, so the user's Strong unit setting decides. We must ask "Were your Strong weights kg or lb?" when the header does not say.
- Reps: integer. Empty or `0` for timed/cardio rows.
- Distance: meters in variant A; unit column in variant C; unknown in B (parsers assume meters).
- Seconds: per-set duration for timed exercises (plank, run).
- RPE: only in some versions, usually empty. Notes (per set) and Workout Notes (per workout) are free text, may contain commas and line breaks inside quotes.
- Warm-up / drop sets: Strong has NO column for them in the CSV (swift parser: "Strong has no warmup flag"). A warm-up looks like any other set. We cannot skip warm-ups for Strong; say so.
- Exercise names: `Bench Press (Barbell)`, `Bicep Curl (Dumbbell)`, `Pull Up`, equipment in brackets.
- Possible BOM (`U+FEFF`) at the start of the file (the swift edge-case fixture has one). Strip it.
- Hevy's own help requires the Strong CSV to be English and unedited, a hint that localized headers exist; we should detect and refuse non-English headers with a clear message.

### Hevy

Export: Hevy app > Profile > Settings > "Export & Import Data" > Export Data > "Workout data" (separate from "measurements"). Hevy emails the file or offers the share sheet; the web page is hevy.com/settings?export. One guide says some plans get `.tsv` instead of `.csv` (unconfirmed; the importer should sniff tab vs comma). Hevy's own help center pages are behind a bot check, so sources are third-party parsers.

Header (14 columns, one row per set, all text quoted in the sample):
`title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe`

- The unit is in the header and follows the user's Hevy setting: kg users get `weight_kg` + `distance_km`; lb users get `weight_lbs` + `distance_miles`. So Hevy needs no question.
- start_time / end_time: two formats seen over time, no time zone: `23 Mar 2026, 13:54` (24h, current) and `Jan 5, 2026, 6:30 AM` (12h). Try both. English month names.
- set_index: starts at 0.
- set_type: `normal`, `warmup`, `drop_set`, `failure`. (Parser fixtures also show a junk value `garbage`; unknown values should count as normal.)
- rpe: number like 7 or 8.5, usually empty.
- superset_id: empty or a small integer shared by exercises in a superset. We already support supersets only in workouts, not logged sessions; ignore.
- exercise_notes (per exercise) and description (per workout): free text, can have commas, quotes, line breaks.
- Bodyweight rows: weight empty, reps filled (`Pull Up`). Cardio rows: reps empty, distance and duration filled.
- Hevy's native import is only for Strong-format CSVs; it cannot re-import its own export.

### FitNotes, JEFIT (one line each)

- FitNotes (Android): CSV export exists (Settings > Spreadsheet export). Columns: `Date,Exercise,Category,Weight (kg),Weight (lbs),Reps,Distance,Distance Unit,Time,Notes,Kind`, date `2024-11-02`, one weight column filled by the user's unit setting (swift-workout-importer, FitNotes parser). Easy later add-on; no warm-up flag. Android only, so low value for an iPhone owner.
- JEFIT: no official user-facing CSV export found (swift-workout-importer says it does not expose a sanctioned one, and its Terms of Use are restrictive); only third-party converters (Jefit2Strong) exist. Skip.

### Getting the file onto an iPhone

- Strong and Hevy offer share/email. In the share sheet pick "Save to Files" (or open the emailed attachment, tap Share, "Save to Files"). Files > On My iPhone or iCloud Drive.
- Our app uses a normal `<input type="file">` (already used in `js/screens/settingstab.js` for the JSON restore and in `planimport.js`), which opens the Files picker on iOS. The `accept` list must include `.csv,text/csv,text/comma-separated-values,text/tab-separated-values,.tsv,.txt`: iOS sometimes labels CSV as plain text. PHONE-ONLY: the picker greying out `.csv` files cannot be proven at the desk.

## Builder section

### Our shape (read from code)

- A saved session (`state.sessions[]`, pushed in `finishSession`, `js/session.js`): `{ id, workoutId, workoutName, startedAt (ms), finishedAt (ms), entries: [{ exerciseId, name, sets: [{ weight (kg number), reps (number; seconds when exercise is timed), done: true }] }] }`. Only done sets and non-empty entries are saved. Weights are kg only everywhere (`planfile.js` prompt: "Weights are in kg only"). Imported sessions must satisfy `isValidState` in `js/store.js` (`id` string, `startedAt` number, each set `weight` and `reps` finite numbers).
- `workoutId` can be left out or null for imported sessions (check consumers in `js/logic.js` and the calendar; write a test that opens History with an imported session).
- Existing CSV export is `exportCsv` in `js/store.js` (7 columns, date, workout, exercise, set, weight_kg, reps, unit). Not related to the import format.
- Name matching: `matchExercise(name, library)` in `js/planfile.js` (exact name, then `ALIASES` built from LEGACY/MORE/EXTRA/NEW aliases, then the forgiving `looseMatch`; never guesses between two). Returns the library exercise or null. The caller also checks `state.customExercises` by `norm(name)`, as `applyPlan` does (it reuses an existing custom of the same name, otherwise creates `{ id: crypto.randomUUID(), name, primary, secondary: [], timed? }`).

### New file: `js/importhistory.js` (pure functions, no DOM) plus a small screen

1. `parseCsv(text)`: strip BOM, sniff delimiter on the header line (`,` `;` tab), RFC 4180 quotes (commas, doubled quotes, line breaks inside quotes). About 30 lines; no library (no build step).
2. `detectFormat(headers)`: Hevy if `exercise_title` and (`weight_kg` or `weight_lbs`); FitNotes if `Kind` and `Exercise`; Strong if `Exercise Name` and `Set Order`. Otherwise the error "I do not recognise this file".
3. `parseRows(format, rows, {strongUnit})` returns `[{ key, name, startedAt, finishedAt, notes, sets:[{exercise, weightKg, reps, seconds, setType}] }]`.
4. `toSessions(parsed, library, customExercises, opts)` returns `{ sessions, newExercises, unknownNames, skipped }` as a preview; `applyImport(state, preview)` mutates state like `applyPlan`.

### Column mapping

| Our field                                      | Strong                                                                          | Hevy                                      |
| ---------------------------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------- |
| session.workoutName                            | `Workout Name`                                                                  | `title`                                   |
| session.startedAt                              | `Date` parsed as local time to ms                                               | `start_time` (two formats) as local time  |
| session.finishedAt                             | startedAt + `Duration` if readable, else startedAt                              | `end_time`, else startedAt                |
| group sessions by                              | `Workout #` if present, else (`Date`, `Workout Name`)                           | (`title`, `start_time`)                   |
| entry order                                    | first-seen order of `Exercise Name`                                             | first-seen order of `exercise_title`      |
| entry.name / exerciseId                        | via matcher                                                                     | via matcher                               |
| set.weight (kg)                                | `Weight` (see units)                                                            | `weight_kg`, or `weight_lbs` x 0.45359237 |
| set.reps                                       | `Reps`                                                                          | `reps`                                    |
| timed set reps                                 | `Seconds` when `Reps` is empty/0 and `Seconds` > 0                              | `duration_seconds` when `reps` empty      |
| set.done                                       | always true                                                                     | always true                               |
| warm-up                                        | not detectable                                                                  | `set_type == "warmup"`: skip by default   |
| drop set / failure                             | not detectable                                                                  | keep as a normal set                      |
| RPE, notes, distance, superset_id, description | dropped (no field; count them in the summary: "notes and RPE are not imported") | dropped                                   |

Rows with no weight and no reps and no seconds are skipped (counted). Bodyweight sets: our shape needs a number, so weight = 0 (check how the app already stores bodyweight exercises, `tests/bodyweight.test.mjs`, and copy that).

### Units

- Hevy: unit read from the header. lb to kg: x 0.45359237, round to 0.25 kg? No: round to 2 decimals so repeated conversion is stable (45 lb = 20.41 kg). Tell the owner "converted from lb".
- Strong variant A: header says `(kg)`. Variant C: per-row `Weight Unit` column, convert per row. Variant B: no unit, so the screen must ask kg or lb with no default (he knows his own app). Distance unit only matters if we ever import cardio; ignore now.
- The owner's app is kg only, so nothing else to do.

### Unknown exercise names: recommendation

Do not ask one by one (a Strong history can have 40+ names). Default: names that `matchExercise` or an existing custom exercise do not resolve are listed on the preview screen grouped as "I know these (N)" and "New to this app (M)". Each new name has a dropdown "Make my own exercise" (default) or "Treat as: [library exercise picker]". Choosing "my own" creates a custom exercise like `applyPlan` does (muscle left as null/"Other" until he edits it; flag timed if the rows use Seconds). Strip the bracket equipment only for matching (try the full name first, then `Bench Press (Barbell)` becomes `Barbell Bench Press` and `Bench Press`), because `matchExercise` has never seen the `Name (Equipment)` pattern: this is the main risk for match rate. Print the missing-list in the summary (rule 7 of CLAUDE.md): "matched X, new Y, ids/names: ...".
Never auto-merge two different library exercises: a name that is ambiguous goes to the "new" list.

### Duplicates on re-import

- Deterministic session id: `"import-" + source + "-" + hash(startedAt + "|" + workoutName)` (a short hash of strings via `crypto.subtle` is async; a simple sync djb2 string hash is enough). On apply, skip any session whose id already exists in `state.sessions`, and also skip any session whose `startedAt` equals an existing session's `startedAt` within 2 minutes and has the same set count (covers a workout he already logged by hand in this app). Report "skipped N already present".
- Sync note: sessions already sync by id (see `docs/superpowers/plans/2026-11-17-accounts-sync.md` if that lands); stable ids keep two phones from creating two copies.

### Limits and safety

- Cap file at, say, 10 MB and 200k rows; refuse with a message. Run the parse in one go (a 5-year history is about 30k rows, a few ms to parse).
- Spreadsheet-formula names (`=...`) are plain strings here; `exportCsv` already guards on the way out.
- Apply only after the preview Import tap; the whole apply goes through the same save path as other state changes so one failure leaves state untouched. Offer "undo last import" by tagging imported sessions `imported: "<batchId>"`. Check `isValidState` tolerates the extra field (sessions are plain objects; confirm in a test).
- Phone-only (CLAUDE.md rule 1): file picker showing CSV files, big-file speed, the screen layout. Report as "changed, NOT checked on iPhone".

### Tests to write (node:test in `tests/importhistory.test.mjs`, synthetic rows only, no personal data)

Use the real column formats below, invented values.

Strong, variant A:

```
Workout #,Date,Workout Name,Duration (sec),Exercise Name,Set Order,Weight (kg),Reps,RPE,Distance (meters),Seconds
1,2024-03-04 18:00:00,Test Upper,3000,Bench Press (Barbell),1,60.0,8,,,
1,2024-03-04 18:00:00,Test Upper,3000,Bench Press (Barbell),2,62.5,6,8,,
1,2024-03-04 18:00:00,Test Upper,3000,Plank,1,,,,,60
```

Strong, variant B (no unit) and C (semicolons):

```
Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE
2024-03-05 07:00:00,Test Legs,45m,Squat (Barbell),1,135,5,0,0,"felt good, easy","line one
line two",
Date;Workout Name;Duration;Exercise Name;Set Order;Weight;Weight Unit;Reps;Distance;Distance Unit;Seconds;Notes;Workout Notes
2024-03-05 07:00:00;Test Legs;45m;Squat (Barbell);1;60;kg;5;0;;0;;
```

Hevy, kg and lb, 24h and 12h dates:

```
title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe
"Test Push","04 Mar 2024, 18:00","04 Mar 2024, 18:50","","Bench Press (Barbell)",,"",0,"warmup",20,10,,,
"Test Push","04 Mar 2024, 18:00","04 Mar 2024, 18:50","","Bench Press (Barbell)",,"",1,"normal",60,8,,,7
"Test Push","04 Mar 2024, 18:00","04 Mar 2024, 18:50","","Bench Press (Barbell)",,"",2,"drop_set",50,10,,,
"Test Cardio","Mar 5, 2024, 6:30 AM","Mar 5, 2024, 7:00 AM","","Running",,"",0,"normal",,,5,1500,
title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_lbs,reps,distance_miles,duration_seconds,rpe
"Test Pull","04 Mar 2024, 18:00","04 Mar 2024, 18:50","","Lat Pulldown (Cable)",,"",0,"normal",100,10,,,
```

Cases, each named in the owner's words (CLAUDE.md rule 2), run against the real `isValidState`, `matchExercise` and the real `data/exercises.json`:

1. "Importing my Hevy file in pounds gives kilos": 100 lb row becomes 45.36 kg (assert exact).
2. "Warm-up sets from Hevy are not in my history": `warmup` row absent by default, present with the option.
3. "Drop sets stay": `drop_set` row present.
4. Strong variant A, B and C all parse; B with no unit and no `strongUnit` option throws "unit needed"; C converts per row.
5. Semicolon, comma and tab delimiters sniffed; BOM stripped; quoted comma and line break in notes survive and do not shift columns.
6. Both Hevy date formats give the right local ms; a bad date skips that session with a warning, not a crash.
7. Plank in Strong (`Seconds` 60, no reps) becomes reps 60 on a timed custom exercise; Running keeps seconds, distance dropped and counted.
8. Unknown name "Zottman Curl (Dumbbell)" lands in `newExercises`, a re-run reuses the same custom exercise (no second copy).
9. Known name "Bench Press (Barbell)" resolves to library `bench-press`; assert it never resolves to `incline-bench-press`.
10. Re-import the same file twice: second run adds 0 sessions, reports N skipped. A session already present at the same start time (hand-logged) is skipped too.
11. After applying, `isValidState(state)` is true and `exportCsv(state)` runs (so existing export, history and calendar do not break).
12. Garbage input (a JSON backup, a PDF, an empty file, localized headers) gives a clear error, state unchanged.
13. Rows with empty weight and reps are skipped and counted; summary prints "missing" list (rule 7).

### Effort

- Parser, detection, matcher glue, duplicates, tests: M (about 1 session for a Sonnet builder, 400 to 500 lines plus about 250 lines of tests).
- Preview screen with the unknown-names list and kg/lb question, Hebrew + English strings (the app has a full Hebrew UI; i18n test must pass): S to M.
- Total: M. FitNotes adds S. Everything phone-visible needs the owner's home check.

### Risks

1. Strong header drift (3+ variants, localized headers, duration format): mitigated by reading columns by name, a header-variant test per sample, and a plain "unrecognised file" message. I never saw a real file from the current Strong 6.x; ask the owner to share his own header row (first line only, no data) before building.
2. Strong with no unit column guesses wrong: lb read as kg makes every lift 2.2x too heavy. Mitigation: no default, show the first 3 converted rows in the preview ("Bench 135 lb = 61.2 kg") so the owner can see it is wrong.
3. Name matching of `Name (Equipment)` style may match poorly, so many new custom exercises that duplicate library ones. Test match rate on a realistic list of about 60 common Strong/Hevy names before building the screen; add aliases via `MORE_ALIASES`'s successor list (never edit LEGACY).
4. Imported custom exercises have no pictures or muscle; the app may expect `primary` for filters (test that a null muscle does not crash swaps, as bodyweight work did).
5. History-dependent features (last-time suggestions, progression steps) will start using imported data: wrong units or odd rows would make bad suggestions. Mitigation: undo-last-import and the preview.
6. Time zones: neither file has one; reading as local time is right but a phone in a different zone could shift the day by one. Acceptable; note it.
7. Hevy and Strong ToS: parsing a user's own exported file is normal practice (many open-source tools do); do not copy their exercise library or fetch from their servers. We only read the owner's file.
8. Not verified: Strong's exact in-app menu path and Hevy's `.tsv` claim (help sites blocked automated fetches); real iPhone Files picker behaviour for `.csv`.

## Sources

- Hevy help, importing a Strong CSV (file must be unedited, English): https://help.hevyapp.com/hc/en-us/articles/38001424401943-How-to-Import-Strong-App-CSV-Files-and-Export-Your-Data-in-Hevy (summary only; direct fetch blocked)
- Hevy export, real parser and bundled sample (header, date formats, set_type): https://github.com/hossein-jazayeri/hevy2fit (csv_parser.py, timestamps.py, data/sample-workouts.csv); export page: https://hevy.com/settings?export (as cited there)
- Strong CSV header with `Weight (kg)`, `Distance (meters)`, `RPE`: https://github.com/Ullaakut/strong-csv-to-fit (pkg/convert/strong_csv.go, testdata/strong_sample.csv)
- Strong `;` delimiter and `Date`/`Workout Name`/`Exercise Name`/`Set Order`/`Weight`/`Reps` columns, date `%Y-%m-%d %H:%M:%S`: https://github.com/bladeours/strong-to-excel (strong-to-excel.py)
- Strong older `;` format with `Weight Unit`, `Distance Unit`: https://github.com/bdelespierre/php-strong-app-csv-parser (strong-app-csv-parser)
- Strong, Hevy and FitNotes parsers and fixtures (units, set types, BOM, no warm-up flag, JEFIT note): https://github.com/gossamr/swift-workout-importer (README.md, Sources/WorkoutImporter/Parsers/_, Tests/WorkoutImporterTests/Fixtures/_)
- Strong header with `Notes`, `Workout Notes`, `RPE`: https://forum.intervals.icu/t/import-strong-data-weightlifting-app/5531
- Strong App Store listing (export to Notes or email as CSV): https://apps.apple.com/app/strong/id464254577
- Hevy and Strong migration notes (third party): https://repstack.pages.dev/import/strong-csv/ and https://repstack.pages.dev/import/hevy-csv/
- JEFIT third-party converter: https://github.com/PeFerreira98/Jefit2Strong.csv.converter
- Our code read: `js/store.js` (isValidState, exportCsv), `js/session.js` (finishSession), `js/planfile.js` (matchExercise, applyPlan, aliases), `js/screens/settingstab.js` and `js/screens/planimport.js` (file inputs).

## Validated 9 Dec

Checked against the code on 9 Dec. These five corrections override the plan above:

1. Entry point is the Settings tab (`js/screens/settingstab.js`, next to backup/restore), not "Plan > Settings".
2. `isValidState` needs a string `primary` on every custom exercise. New exercises get a muscle guessed from the name, else "Abs", and the owner can change it on the preview. A test keeps the state valid.
3. The app has warm-up sets: Hevy `warmup` rows import as `warm: true` sets; an exercise with only warm-ups is dropped (like `finishSession`). Strong has no warm-up flag, so all its sets are normal.
4. `matchExercise` already matches 29 of 30 common names; bracket stripping is a fallback (`resolveName`). One alias added through `EXTRA_ALIASES` ("Triceps Pushdown (Cable - Straight Bar)"). Plain "Dip" stays unmatched on purpose (an existing test says chest or triceps dip is not clear), so it becomes an own exercise.
5. Built tolerant of all three Strong header variants; unknown or localized headers are refused with a clear message (no wait for the owner's own header row).

What was built: `js/importhistory.js` (pure: `parseCsv`, `readHistory`, `resolveName`, `previewImport`, `applyImport`, `undoImport`), a preview sheet and "Undo last import" button in `settingstab.js`, EN + HE strings (`ih.*`), a line in the Help backup section, `tests/importhistory.test.mjs`, and `./js/importhistory.js` added to the sw.js precache list (the "every js file is precached" test requires it). NOT checked on iPhone: the Files picker showing CSV files, and the sheet layout.
