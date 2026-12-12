// Shared words and shell strings (tabs, banners, sheets, errors, Help). Owner: common area.
export const addressesUser = ["help.install.body","help.plan.body","help.workout.body","help.supersets.body","help.heavier.body","help.extras.body","help.settings.body","help.progress.body","help.sync.body","help.backup.body","help.sharing.body","friendly.offline","app.calRefused","app.overwriteAsk"]; // Help bodies talk to the reader
export default {
  "muscle.Chest": "Chest",
  "muscle.Back": "Back",
  "muscle.Shoulders": "Shoulders",
  "muscle.Biceps": "Biceps",
  "muscle.Triceps": "Triceps",
  "muscle.Forearms": "Forearms",
  "muscle.Abs": "Abs",
  "muscle.Quads": "Quads",
  "muscle.Hamstrings": "Hamstrings",
  "muscle.Glutes": "Glutes",
  "muscle.Calves": "Calves",
  "equip.barbell": "barbell",
  "equip.dumbbell": "dumbbell",
  "equip.body only": "body only",
  "equip.cable": "cable",
  "equip.machine": "machine",
  "equip.other": "other",
  "equip.e-z curl bar": "e-z curl bar",
  "equip.kettlebells": "kettlebells",
  "equip.bands": "resistance bands",
  "goal.strength": "Strength",
  "goal.muscle": "Build muscle",
  "goal.endurance": "Endurance",
  "help.install.title": "Put it on your home screen",
  "install.btn": "Install the app",
  "help.install.sub": "Then it opens like a normal app.",
  "help.install.body": `<p><b>iPhone:</b></p>
    <ol>
      <li>Open the link in <b>Safari</b>.</li>
      <li>Tap the <b>Share</b> button (a square with an arrow pointing up).</li>
      <li>Tap <b>Add to Home Screen</b>.</li>
      <li>Tap <b>Add</b>.</li>
    </ol>
    <p><b>Android:</b></p>
    <ol>
      <li>Open the link in <b>Chrome</b>.</li>
      <li>Tap the <b>⋮</b> menu (three dots, top right).</li>
      <li>Tap <b>Add to Home screen</b> or <b>Install app</b>.</li>
    </ol>
    <p>Or tap <b>Install the app</b> below.</p>
    <p><b>Important:</b> your data is kept on this phone. If you delete the app from your home screen, it is deleted too, unless sync is on or you saved a backup file. See "Sync" and "Backup file".</p>`,
  "help.plan.title": "Set up your plan",
  "help.plan.sub": "Your workouts and exercises.",
  "help.plan.body": `<p>The first time, the app asks a few questions and suggests a plan. Just answer and tap <b>Propose my plan</b>.</p>
    <p>Later, go to <b>Plan</b>, tap <b>Edit program</b>, then <b>Change the whole plan</b>:</p>
    <ul>
      <li><b>Ready-made programs</b>: pick one and use it.</li>
      <li><b>Build a plan with AI</b>: the app gives you words to copy into an AI app. Paste its answer back.</li>
    </ul>
    <p>You can also change any workout by hand: <b>Plan</b>, then <b>Edit program</b>.</p>
    <p><b>Training at home, or without equipment?</b> In Plan, tap <b>Edit program</b>, open a workout and switch on <b>No equipment</b>. Adding exercises then starts on <b>Bodyweight</b>, and swaps list bodyweight moves first. In any exercise list, tap <b>Bodyweight</b> to see only exercises with no machines or weights. They carry a small <b>BW</b> tag. Tap it again to see everything. Your ticks stay, so one workout can mix both, like pull-ups and a lat pulldown. Switch on <b>Home weights</b> too if you have bottles, a backpack or a bag of rice: dumbbell moves then count as home moves.</p>
    <p><b>Weekly schedule (optional):</b> in Settings, open <b>Weekly schedule</b> and tap your training days. Today then shows that day's workout, and says <b>Rest day</b> on the others. Without a schedule, the app just suggests the next workout in order.</p>
    <p><b>Calendar (optional):</b> in Settings &gt; Weekly schedule, switch on <b>Calendar</b> and tap <b>Add to Apple Calendar</b> or <b>Add to Google Calendar</b> (or copy the link). Your planned training days show in your calendar, all day or at the time you pick. Only workout names and days leave the phone. Calendar apps check for changes on their own schedule (Google can take a day). Reminders are off: turn on alerts for the Gym Tracker calendar in your calendar app's settings. Make a new link or turn it off there at any time.</p>`,
  "help.workout.title": "Do a workout",
  "help.workout.sub": "Start, tick off your sets, finish.",
  "help.workout.body": `<ol>
      <li>On <b>Today</b>, tap <b>Start</b>.</li>
      <li>Tap any exercise. You can do them in any order.</li>
      <li>The weight and reps are filled in from last time.</li>
      <li>After each set, tap the <b>✓</b> to confirm it.</li>
      <li>To change a number, tap it and type. A weight you type on the first set is copied to the sets below it.</li>
      <li>Want to remember something, like the seat setting? Type it in the note box. It shows again next time.</li>
      <li>Machine taken? On the exercise, tap <b>Swap exercise</b>. The app lists up to 5 close matches: the same muscle and a similar move. Ones you picked before show <b>★ Usual</b>. Tap <b>Show all</b> to see every exercise for that muscle. Tick <b>Also change it in my plan</b> to swap it in your plan too.</li>
      <li>Warm-up: tick <b>Warm-up</b> on an exercise (or tap <b>+ Add warm-up set</b>) to get light sets marked <b>W</b> on top. They are not counted in records or advice. In Plan you can set Off / 1 / 2 per exercise, and Settings has <b>Add warm-up sets to plans the app writes for me</b>.</li>
      <li>Plank and other holds count time, not reps. Tap <b>▶</b> on a set to time it, and <b>■</b> to stop. Or type the seconds. Your own exercises can count time too (Plan, Your exercises).</li>
      <li>When all sets are ticked, tap <b>Next</b> to go to the next exercise, or <b>Done, back to list</b>. No rest starts after the very last set of the workout.</li>
      <li>Training with a friend? Tap <b>Workout together</b>: open Spotify, start a Jam, paste its link and send it to your friend.</li>
      <li>At the end, tap <b>Finish workout</b>.</li>
    </ol>`,
  "help.supersets.title": "Supersets (optional)",
  "help.supersets.sub": "Switch between two exercises.",
  "help.supersets.body": `<p>A superset means you do one set of one exercise, then one set of the next, and so on. Nothing changes unless you make one.</p>
    <ol>
      <li>In <b>Plan</b>, tap <b>Edit program</b>, open a workout and tap <b>Superset…</b>.</li>
      <li>Tap the exercises in the order you want. Choose when to rest. Tap <b>Make superset</b>.</li>
    </ol>
    <p>When you tick a set, the app opens the next exercise of the superset for you. To change or remove it, tap its <b>Superset</b> tag in Plan, Edit program.</p>`,
  "help.heavier.title": "“Go heavier” advice",
  "help.heavier.sub": "Only a suggestion.",
  "help.heavier.body": `<p>If you did all your reps on every set last time, the app says something like "Try 42.5 kg today". It means you may be ready for a bit more weight.</p>
    <p>For body-weight exercises like push-ups, it suggests one more rep, or a little added weight if you have it. You can turn this off, and the Stuck reminder too, in <b>Settings</b>.</p>
    <p>It is only a suggestion. Use the weight that feels right.</p>`,
  "help.extras.title": "Rest timer, photos, sound",
  "help.extras.sub": "Small helpers while you train.",
  "help.extras.body": `<p><b>Rest timer:</b> after you tick a set, a countdown starts. It sits on the page, under your sets, and scrolls with them. Tap <b>−15s</b> or <b>+15s</b> to change it, or <b>Skip</b>. After the last set of the workout no rest starts. Set its length in <b>Settings</b>.</p>
    <p><b>Rest-over sound:</b> in <b>Settings</b> you can record your own sound or pick an audio file. Turn on <b>Rest alert when I leave the app</b> to get a notification when rest ends and the phone is locked or the app is closed. It needs internet (Wi-Fi is fine) and uses the phone's normal notification sound. If your connection was weak when you skipped a rest, that alert may still arrive.</p>
    <p><b>Pictures:</b> each exercise has a line drawing with two frames, the start and the end of the move. They fade into each other. Turn them off with <b>Show exercise photos</b> in <b>Settings</b>.</p>
    <p><b>Your own photo or video:</b> on an exercise you added yourself, tap <b>Add photo or video</b>.</p>
    <p><b>Plates per side:</b> for bar exercises the app shows which plates to put on each side.</p>
    <p><b>Your max and percentages (optional):</b> turn on <b>Show my max and percentages</b> in <b>Settings</b>. Each exercise then has a closed <b>Your max</b> panel under the sets. It shows an estimate from your best logged set of 1 to 10 reps (warm-up sets do not count), worked out as weight × (1 + reps ÷ 30). If you know your tested max, type it in <b>My max (kg)</b> and tap <b>Save</b>. It replaces the estimate, and <b>Clear</b> removes it. The table shows 100% down to 60% of that max, with the weight and the reps you can roughly do. It is approximate, and the weights are rounded to what your plates can make. Timed exercises have no max. In Progress, the estimate also shows under the chart.</p>
    <p><b>New best:</b> a 🏆 shows when a set is heavier than ever, or has more reps than ever at that weight. When you finish, you see a short summary with your new bests.</p>`,
  "help.settings.title": "Settings, one by one",
  "help.settings.sub": "Look, language, rest, photos and more.",
  "help.settings.body": `<p>Go to the <b>Settings</b> tab, then open <b>General</b>. Every change saves at once, and syncs if sync is on.</p>
    <ul>
      <li><b>Appearance:</b> <b>Mode</b> is Light, Dark or Match phone. <b>Theme</b> is Lime, Violet, Red, Blue, Orange, Light or Custom. For Custom, pick any colour with the colour picker or tap a swatch. The app chooses black or white for the text on buttons so it stays easy to read, and nudges a colour that would be hard to see on the background. <b>Reset to Lime</b> brings back the default. Lime is the default look, and you can change it any time.</li>
      <li><b>Language / שפה:</b> Auto (phone), English or עברית. The words, and the direction of the screen, change at once. Your data and exercise names stay as they are. In Hebrew, <b>Wording</b> sets how the app speaks to you: Neutral, Male or Female.</li>
      <li><b>Week starts on:</b> Auto (phone), Sunday or Monday. It sets which days make up a week for your streak. A web app cannot read the "Start week on" setting inside your phone's Calendar app, so Auto follows your phone's region. If that is wrong for you, pick Sunday or Monday. The weekly goal counts only from the week you change it, so past weeks keep the goal they had.</li>
      <li><b>Show exercise photos:</b> turns the pictures on or off everywhere. Each picture has two frames, the start and the end of the move, and they fade into each other. On an exercise, the <b>Show picture</b> and <b>Show how-to</b> ticks show or hide the picture and the written steps.</li>
      <li><b>Pictures saved on this phone:</b> shows how many of the drawings are stored on the phone, so they open fast and work offline. Tap <b>Download all pictures now</b> to fetch the rest, and keep that screen open on Wi-Fi until it says <b>All pictures saved</b>.</li>
      <li><b>Body-weight suggestions:</b> the "add a rep or two" tips on push-ups and similar moves.</li>
      <li><b>Stuck reminder:</b> a gentle note when your numbers stayed the same for 3 workouts.</li>
      <li><b>Show my max and percentages:</b> off by default. It adds the <b>Your max</b> panel to each exercise.</li>
      <li><b>Rest between sets:</b> minutes and seconds. 0:00 turns the rest timer off.</li>
      <li><b>Rest alert when I leave the app:</b> a notification when rest ends and the app is closed or the phone is locked.</li>
      <li><b>Rest-over sound:</b> the chime that plays when rest ends while the app is open. Record your own or choose a file.</li>
    </ul>
    <p>More choices (<b>Default sets and reps</b> is in Plan, Edit program, the others are in Settings):</p>
    <ul>
      <li><b>Default sets and reps:</b> Strength, Build muscle or Endurance. New exercises start with these sets and reps.</li>
      <li><b>Weekly schedule:</b> your training days. <b>Show my training days in my calendar</b> puts them in Apple or Google Calendar.</li>
      <li><b>Plate sizes:</b> the plates your gym has, so the plate line is right.</li>
      <li><b>Backup and export:</b> save a backup file or load one. See "Backup file".</li>
      <li><b>People:</b> <b>Your name for others</b> and <b>Show my body weight to my coach</b>. See "Coach and friends".</li>
    </ul>`,
  "help.progress.title": "Progress, Body weight",
  "help.progress.sub": "See how you are doing.",
  "help.progress.body": `<p><b>Progress</b> has two views at the top, <b>Workouts</b> and <b>Muscles</b>.</p>
    <p><b>Workouts:</b> every past workout. Tap one to fix a mistake. Tap an exercise name for its chart.</p>
    <p><b>Rating:</b> when you finish, tell the app how it felt, or tap <b>Skip</b>. Tap a workout in Progress to change it. It is never shared with friends or coaches.</p>
    <p><b>Muscles</b> (the other view in Progress): a row of this week's days shows what you trained on each one, and below it are the sets each muscle got this week and which ones you missed.</p>
    <p><b>Body weight:</b> on Today, tap <b>Body weight</b> to log your weight now and then.</p>`,
  "help.sync.title": "Sync",
  "help.sync.sub": "Optional. Keeps your data if you lose your phone.",
  "help.sync.body": `<p>Go to <b>Settings</b>, then <b>Sync and sign-in</b>, and tap <b>Turn on sync</b>. It uses your fingerprint, face or screen lock. The app works fine without it.</p>
    <p>It saves your workouts, plan, settings, photos and rest sound. Videos stay on this phone. Your data is locked before it leaves the phone, so nobody else can read it, not even us.</p>
    <p><b>Recovery code:</b> the app shows it once. Tap <b>Save in my password manager</b>. You need it if your fingerprint or face unlock alone cannot open your data, for example on a new phone. Nobody can reset it.</p>
    <p><b>Another phone or iPad:</b> open the app there, go to <b>Sync and sign-in</b>, and tap <b>I already use sync</b>.</p>
    <p>Syncing happens by itself. <b>Sign out on this device</b> stops it on this phone. <b>Delete my cloud data</b> removes the saved copy. Either way, your data on the phone stays.</p>`,
  "help.backup.title": "Backup file",
  "help.backup.sub": "A copy you keep yourself.",
  "help.backup.body": `<p>A backup is a file you save somewhere safe, like Files or iCloud Drive. Do it about once a month, and before changing phones.</p>
    <ol>
      <li>Go to <b>Settings</b>, then <b>Backup and export</b>.</li>
      <li>Tap <b>Export backup</b>. If you added your own photos, videos or sound, tap <b>Full backup</b> instead.</li>
    </ol>
    <p>To get your data back, tap <b>Import backup</b> and choose the file.</p>`,
  "help.sharing.title": "Coach and friends",
  "help.sharing.sub": "Let someone look at your workouts.",
  "help.sharing.body": `<p>Turn on sync first. Then go to <b>Settings</b>, then <b>People</b>.</p>
    <ol>
      <li>Type your name, tap <b>Invite someone</b> and choose <b>Coach</b> or <b>Friend</b>.</li>
      <li>Tap <b>Send the invite</b> and pick Messages or WhatsApp. The code works once, for 7 days.</li>
      <li>When they enter it, open <b>People</b> again and tap <b>Allow</b>. Nothing is shared before that.</li>
    </ol>
    <p><b>What they see:</b> they can only look, never change anything. A coach sees your workouts and plan. A friend sees your workouts, and your plan only if you tick it. Body weight is hidden unless you switch on <b>Show my body weight to my coach</b>. Friends never see it.</p>
    <p><b>Copying:</b> tick <b>Let them copy my workouts and plan</b> if they may copy days into their own plan.</p>
    <p><b>Stop sharing:</b> tap <b>Remove</b>. They see nothing new from then on. What they already saw stays with them.</p>
    <p><b>Got a code?</b> In <b>People</b>, tap <b>Enter a code</b>. Once they allow you, tap their name to see their workouts. If they let you copy, you can add a day or all days to your plan, or tap <b>Make a day from this workout</b>. The copy is yours and does not change when theirs does.</p>`,
  "help.title": "How to use",
  "help.hint": "Tap a heading to open it.",
  "help.back": "Back to Today",
  "ui.howto": "How to do it",
  "ui.dismiss": "Dismiss",
  "ui.ok": "OK",
  "ui.confirm": "Confirm",
  "ui.cancel": "Cancel",
  "friendly.now": "just now",
  "friendly.min": "{n} min ago",
  "friendly.hours": "{n} h ago",
  "friendly.days": "{n} days ago",
  "friendly.offline": "No internet connection. Try again when you are online.",
  "friendly.wrong": "Something went wrong.",
  "friendly.synced": "Synced.",
  "store.notBackup": "This file is not a Workout Tracker backup.",
  "app.linkedItem": "{from} → {to}",
  "app.linkedMore": ", and {n} more",
  "app.linked": {one:"Linked {n} exercise to the library so they show drawings: {list}{more}.",other:"Linked {n} exercises to the library so they show drawings: {list}{more}."},
  "app.updated": "Updated from your other device.",
  "app.noLibrary": "Could not load the exercise library. Check your connection and reload.",
  "app.notSaved": "Changes are not saved. Your old data was left untouched.",
  "app.saveFailed": "Could not save. Storage may be full or blocked. Export a backup if you can.",
  "app.overwriteAsk": "Saved data on this phone could not be read, and it could NOT be set aside. If you continue, the next save will overwrite it for good.",
  "app.overwrite": "Overwrite and continue",
  "app.notNow": "Not now",
  "app.screenError": "Something went wrong showing this screen.",
  "app.copyError": "Copy details",
  "app.reload": "Reload",
  "app.recovered": "Saved data could not be read, so it was set aside and the app started fresh.",
  "app.unreadable": "Saved data could not be read. Nothing will be saved until you confirm.",
  "app.calRefused": "Your calendar could not be updated. Try shortening your workout names.",
  "tab.aria": "Main",
  "tab.today": "Today",
  "tab.history": "Progress",
  "tab.plan": "Plan",
  "tab.settings": "Settings",
};
