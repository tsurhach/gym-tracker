# Weekly schedule + muscles: how other apps show "this week"

Researched 2026-12-07 from web search results and help pages. Nobody opened or used the apps; several official pages would not load (Hevy help page: blocked; JEFIT page: timed out). Strong and Apple Fitness could not be confirmed, see "Not verified".

## What the apps do

- **Hevy.** A Calendar (Profile > Calendar) marks every day you trained in blue; tapping a day opens that workout. Muscle volume is a separate screen: a body diagram of sets per muscle for the current calendar week, reached from the "Last 7 days" graph. So calendar and muscles are two screens; the calendar does not say which muscles each day hit. It also has a streak. Sources: hevyapp.com/features/gym-progress, hevyapp.com/features/muscle-group-workout-chart, help.hevyapp.com (article 35380117933207, title only).
- **Fitbod.** A Recovery view on the Body tab colours each muscle by how recovered it is (0 to 100%, full recovery about 7 days). It answers "what is fresh today", not "what did I do on Tuesday". It then picks fresher muscles for the next workout. Source: help.fitbod.me Muscle-Recovery article, fitbod.me/blog/muscle-recovery.
- **JEFIT.** Has a Muscle Recovery and a Body Map feature (colour per muscle) plus a logged-sessions calendar; I found no confirmed week strip of planned days. Source: jefit.com/features/muscle-recovery and /features/bodymap (search summaries only).
- **Apple Fitness.** Rings per day; you tap a date to see past days; the Watch shows a weekly total. Not a workout or muscle view, but the "row of 7 day circles, filled when done" idea is the one most people already know. Source: support.apple.com/108359.
- **StrongLifts (not Strong).** Monthly calendar with red circles on workout days. Source: support.stronglifts.com/article/72-history.

## The pattern

Top apps keep "which days did I train" (calendar, simple marks) and "how much per muscle" (volume bars or body map) on separate screens. Nobody I found puts the muscles inside each day of a week strip. That is what the owner is asking for, so this is a small new combination, built from familiar parts (day circles, per-muscle bars).

## Options for this app

1. **Week strip above the bars (recommended).** Seven day cells across the top of Muscles. Each shows the weekday, a state mark, and below it the muscles trained that day as tiny tags. Tap a day to see the workout. The existing per-muscle bars stay underneath, and the owner can see both "which day" and "how much".
2. **Seven day rows (list).** One row per day: day, workout name, muscles. Easier to read in Hebrew and with long names, but takes a whole screen and pushes the bars off it.
3. **Grid: muscles down, days across.** A table with a dot where a muscle was trained on a day. Most information in one view, but 11 muscles x 7 days is cramped at 390px and hard for a non-developer.

## Recommendation: option 1

It matches Hevy's marked days and Apple's day circles (known shapes), fits on a phone with the bars still visible, and answers both of the owner's questions. Day states: trained (check), today (accent outline), planned but not done yet (plain, workout name), missed planned day (muted warning mark), rest day (dash). Schedule setup stays in Settings; a small "Edit schedule" link on the strip could jump there, so the owner finds it from Muscles. The days with no plan simply show as rest.

## Things to decide before building

- The bars today count the last 7 days (rolling). A strip is a calendar week (Sunday or Monday start). The bars should switch to "this week" so both agree, otherwise totals look wrong.
- Per-day muscles come from each logged exercise's primary muscle; the strip shows at most 3 tags then "+2".
- Planned-day names come from the schedule in Settings; a day the owner trained something different from the plan should show what he actually did.

## Not verified

Strong's own calendar, Apple's exact weekly layout, whether Hevy's calendar shows muscles per day (search says no), JEFIT's planner week view.
