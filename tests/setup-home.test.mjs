import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildPlan } from "../js/proposal.js";
import { isBodyweight } from "../js/logic.js";

// Owner, 5 Dec: "the I train at home answer ... because you can mix". In setup each workout can be ticked
// "No equipment": its proposed exercises are bodyweight only, and the others stay gym workouts (mixing).
const lib = JSON.parse(readFileSync(new URL("../data/exercises.json", import.meta.url), "utf8"));
const byId = new Map(lib.map((e) => [e.id, e]));

test("a workout ticked No equipment in setup gets only bodyweight exercises; the other stays a gym workout", () => {
  const [home, gym] = buildPlan(
    [
      { name: "Home", muscles: ["Chest", "Back", "Quads"], noEquipment: true },
      { name: "Gym", muscles: ["Chest", "Back", "Quads"] },
    ],
    lib,
    "muscle",
  );
  assert.equal(home.noEquipment, true);
  assert.ok(home.items.length >= 3);
  for (const it of home.items) assert.ok(isBodyweight(byId.get(it.exerciseId)), it.exerciseId);
  assert.equal(gym.noEquipment, undefined);
  assert.ok(gym.items.some((it) => !isBodyweight(byId.get(it.exerciseId))));
});

test("setup step 3 shows a No equipment chip on each workout", () => {
  const src = readFileSync(new URL("../js/screens/setup.js", import.meta.url), "utf8");
  assert.match(src, /data-noequip/);
  assert.match(src, /plan\.w\.noequip/);
});
