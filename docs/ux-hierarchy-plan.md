# Clear hierarchy: plan (11 Dec, not built)

Source: a tester's notes plus the Ganbaru reference app, forwarded by the owner.
The theme: tracking and the workout come first, and everything else is quieter.

## What the app does today (checked on localhost, 11 Dec)

- Bottom bar: 5 tabs (Today, History, Muscles, Plan, Settings), all styled the same.
- Today:
  - Two banners on top ("Add to home screen", "New here?").
  - A big lime "Up next" card with a week dots row and a black "Start Push" button with lime text.
  - "Or start another" with grey Start buttons, then "Last 7 days", body weight and the guide link.
- History is a list of past workouts. Muscles has "This week" (planned vs trained per day) plus a bar per muscle.
  These overlap with Today's "Last 7 days".
- Plan opens with the program editor: reorder, swap, supersets, goal, redo setup.

## Proposed changes

1. **One main button.** The filled "Start <workout>" stays the only filled button on Today.
   - Other Start buttons become outline only.
   - The text on filled buttons becomes white (now it's lime on black).
   - Hidden during a workout.
2. **Bottom bar.** Merge History and Muscles into one tab called **Progress**, with sub-views at the top
   (Workouts / Muscles), and move Today's "Last 7 days" into it.
   - The bar options are 4 tabs (Today, Progress, Plan, Settings) or 3 (Today, Progress, Settings, with the
     program under Settings). The owner chooses.
   - The Today tab is drawn as the filled accent pill, so Start is always one tap away.
3. **Program building goes to the background.**
   - Plan opens on "My program": the days, with today's workout highlighted, as in Ganbaru.
   - Editing, setup, AI and import sit behind one quiet "Edit program" outline button.
4. **Styling, not new colours.** Filled means the main action, outline means secondary. The user's chosen accent is
   used, with no new colours.
5. **Home at a glance.** One line under the card answers it: "Friday · Workout 2 of 3 this week · Legs next".
6. **Scroll.** The banners, body weight and guide link move below the workout card.
7. **No repeats.** The weekly summary lives only in Progress.

## Not changing

- The in-workout screen. Ganbaru's set rows with previous weights and a Next button match what we have. It gets
  a separate look later if the owner wants.

## Tests to add first (owner's words)

- "Start Workout is the only filled button on Today."
- "History and Muscles are one tab."
- "No Start button during a workout."
- "Filled buttons have white text."

## Order

Mock-up pictures of the new Today, bar and Progress tab, checked by Opus and shown to the owner, come before any code.
