# Work out with a friend: research (7 Dec 2026)

Owner idea: "an option to workout with a friend, mostly for syncing Spotify jams and stuff like that".
Research only. Nothing built. Items marked (check) were not confirmed from a page and should be tried on the phone.

## 1. Spotify Jam: what it is and what our app can do

- A Jam is a shared Spotify queue. The host starts it inside the Spotify app; friends join by QR code, share link, or by holding phones together.
  Source: https://support.spotify.com/us/article/jam/
- Premium: the host needs Premium. Free users can join a Jam in person; joining remotely needs Premium.
  Source: same page, and https://newsroom.spotify.com/tag/jam/
- Max people: no official cap found in the pages I read. Spotify has said "six or more" works. Number is (check).
- Can a web app start or join a Jam? No. Spotify staff say there is no Jam in the Web API and none is coming soon; the idea is still only a user request.
  Sources: https://community.spotify.com/t5/Live-Ideas/Give-the-Spotify-Web-API-Access-to-Jams/idi-p/5643719
  and https://community.spotify.com/t5/Spotify-for-Developers/Web-API-info-for-Jams/td-p/6235408
- So the app cannot create the Jam. What it CAN do: a button that opens Spotify (a normal https://open.spotify.com link opens the Spotify app on iPhone, (check) from a Home Screen app), and a box where the host pastes the Jam link so the friend gets it in the app.
- Apple Music equivalent is SharePlay. It runs through FaceTime or the Music app; the host needs an Apple Music subscription. Only Apple's own apps can start it, so a web app cannot trigger it.
  Source: https://support.apple.com/en-us/HT212862
  Best a web app can do: a button that opens the Music app.

## 2. How other apps do "train together"

- Hevy: no live shared workout. You follow friends and see their finished workouts in a feed; it can post to Strava.
  Source: https://www.hevyapp.com/features/social-features/
- Peloton: "Here Now" shows who is in the same class at the same time; "Sessions" lets you invite a small group to a class together. Needs servers and live video.
  Sources: https://www.onepeloton.com/blog/peloton-community-features and https://blog.onepeloton.com/peloton-sessions/
- Apple Fitness+: Group Workouts over SharePlay, up to 32 people, synced video and music, you see friends' ring progress.
  Source: https://support.apple.com/guide/fitness-plus/apd4c4c79654/ios
- Strava, Strong, Fitbod, JEFIT, Nike Training Club: I did not research these; I could not confirm live shared workouts or shared music for them. (check)
- Pattern: only the big platforms do live, and they own the music or video. Gym-log apps stay "see afterwards".

## 3. Options for our app, smallest to biggest

| #   | Option                                                                                                                         | Effort | Server?                                                                                               |
| --- | ------------------------------------------------------------------------------------------------------------------------------ | ------ | ----------------------------------------------------------------------------------------------------- |
| a   | "Workout together" button: opens Spotify, plus a paste-in Jam link that is sent to the friend through the existing People/sync | Small  | No new server; link rides on current sync                                                             |
| b   | Friend sees my current exercise and set, almost live ("Dan is on set 3 of Bench")                                              | Medium | Uses existing sync, but it must update every few seconds while someone trains; check cost and battery |
| c   | Shared rest timer: start rest, both phones count down together                                                                 | Medium | Needs live updates; clocks must agree                                                                 |
| d   | Full live session: shared plan, both log together, chat                                                                        | Large  | Real-time server needed; not realistic on a free setup                                                |

Phone-only limits: a Home Screen app on iPhone pauses when the screen locks, so "live" can lag. The Spotify link opening must be tried on the owner's phone before it is called working.

## 4. Recommendation (plain)

Do (a) first. It gives the owner what he actually asked for (shared Spotify Jam) in one small step and needs no new server. Be honest in the app: it cannot create the Jam. The host taps "Open Spotify", starts the Jam there, pastes the link back, and the friend taps it.

Then try (b) only if he wants to see his friend's progress. Skip (c) and (d) for now; they are big and Hevy, the closest app, does not have them either.

Next step if he agrees: one small build for (a), plus a 5-minute home check with a friend's phone.
