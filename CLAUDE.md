# Gym tracker: working rules

Vanilla JS PWA, no build step. `npm test` must show `fail 0` (read the number). Never `git stash`.

1. **Phone-only things are never "fixed" without the phone.** Audio, keyboard, screen position, pictures loading, notifications and updates are reported as "changed, NOT checked on iPhone" until the owner's phone shows them working. When a bug comes back, change no code until a written cause names the exact line and says how the phone will prove it.
2. **Every owner complaint becomes a test in his words, run against the real object the app uses** (not a nicer one). "Pull-up swaps never include deadlift" goes in before the fix. If he says "not", it is a filter, not a ranking.
3. **Home check before the gym.** Every release comes with numbered steps the owner can do at home in under 5 minutes. A gym day is never the first test.
4. **Owner checklists are exact.** Each line says what to do, what the bug looked like, and the app version (Plan, Settings, bottom). Never add a line for something iPhone can't do. Audio lines say "earphones out, ringer on". Lines never checked go at the top next time.
5. **Brief builders with an allow-list.** "Change ONLY X; everything else stays identical; report the diff." For pictures, attach before and after side by side, and have Opus look at every picture before the owner does. Show 1 sample before any batch of 10 or more.
6. **Two rejected rounds = stop.** After 2 rounds on one item, park it with the options and ask the owner. No third try without an explicit "try again".
7. **"All X" claims come with a printed missing-list.** Pictures, second frames, Hebrew names, tags, aliases: "0 missing" or the ids.
8. **No merge markers, stamp once.** A test fails on any conflict marker in tracked files. Run `npm run stamp` only on main after the merge.
9. **One hand-over, in the repo.** `docs/HANDOFF.md` is committed and updated at the end of every session. Merged branches and worktrees are deleted. The notes folder is scratch only.
