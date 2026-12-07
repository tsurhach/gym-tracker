import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyState, isValidState } from "../js/store.js";
import { finishSession, startSession } from "../js/session.js";
import { jamLink, sendJam } from "../js/jamsheet.js";

// Owner (7 Dec): "About Spotify jam- workout together option is best for now, later seeing your friends workout (with their permission)"

test("only Spotify links are accepted", () => {
  assert.equal(jamLink("https://open.spotify.com/socialsession/abc"), "https://open.spotify.com/socialsession/abc");
  assert.equal(jamLink("  https://spotify.link/xyz  "), "https://spotify.link/xyz");
  for (const bad of ["javascript:alert(1)", "http://open.spotify.com/x", "https://evil.com/open.spotify.com/", "https://open.spotify.com.evil.com/x", "https://open.spotify.com/", "", null, "hello"])
    assert.equal(jamLink(bad), null, String(bad));
});

test("active.jam is valid while working out and dropped on finish", () => {
  const s = emptyState();
  s.workouts.push({ id: "w", name: "A", muscles: [], items: [{ exerciseId: "x", sets: 1, repMin: 5, repMax: 8, step: 2.5 }] });
  startSession(s, "w", (id) => ({ id, name: id, primary: "Chest", secondary: [] }), 1);
  s.active.jam = "https://spotify.link/xyz";
  assert.ok(isValidState(s));
  s.active.entries[0].sets[0].done = true;
  finishSession(s, 9);
  assert.equal(s.sessions[0].jam, undefined);
});

test("share is used when present, else the clipboard", async () => {
  const url = "https://spotify.link/xyz";
  const calls = [];
  assert.equal(await sendJam(url, { share: async (d) => calls.push(d), clipboard: { writeText: async () => calls.push("clip") } }), "shared");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, url);
  assert.ok(calls[0].text);
  const clip = [];
  assert.equal(await sendJam(url, { clipboard: { writeText: async (x) => clip.push(x) } }), "copied");
  assert.ok(clip[0].includes(url));
  assert.equal(await sendJam(url, {}), "none");
});
