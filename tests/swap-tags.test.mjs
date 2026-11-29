import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { alternatives, pairKey } from "../js/logic.js";

// Real library + data/exercise-tags.json: same pattern and region first.
const REAL = JSON.parse(
  readFileSync(new URL("../data/exercises.json", import.meta.url), "utf8"),
);
const TAGS = JSON.parse(
  readFileSync(new URL("../data/exercise-tags.json", import.meta.url), "utf8"),
);
for (const e of REAL) Object.assign(e, TAGS[e.id]);
const real = (id) => REAL.find((e) => e.id === id);
const ids = (l) => l.map((e) => e.id);
const top = (id, n = 5) => ids(alternatives(real(id), REAL, [], new Set(), n));

test("tags cover every library exercise and nothing else", () => {
  assert.ok(REAL.every((e) => e.region && e.pattern));
  assert.equal(Object.keys(TAGS).length, REAL.length);
});
test("chest press machine suggests mid presses, not incline/decline/flyes first", () => {
  const t = top("leverage-chest-press", 8);
  assert.ok(
    t.every((id) => real(id).region === "mid" && real(id).pattern === "press"),
    t.join(),
  );
  assert.ok(
    t.includes("cable-chest-press") && t.includes("dumbbell-bench-press"),
  );
});
test("incline press stays on upper-chest presses", () => {
  assert.ok(
    top("incline-bench-press", 4).every(
      (id) => real(id).region === "upper" && real(id).pattern === "press",
    ),
  );
});
test("lat pulldown suggests vertical pulls first", () => {
  assert.ok(
    top("wide-grip-lat-pulldown", 5).every(
      (id) => real(id).pattern === "vertical-pull",
    ),
  );
});
test("leg extension suggests the other quad isolation first, then other quad moves", () => {
  assert.equal(top("leg-extension", 1)[0], "single-leg-extension");
  assert.ok(top("leg-extension", 5).every((id) => real(id).region === "quad"));
});
test("usual swap still wins over fit; untagged custom falls back to old ranking", () => {
  const counts = { [pairKey("leverage-chest-press", "dumbbell-flyes")]: 1 };
  assert.equal(
    ids(
      alternatives(
        real("leverage-chest-press"),
        REAL,
        [],
        new Set(),
        5,
        counts,
      ),
    )[0],
    "dumbbell-flyes",
  );
  const custom = { id: "mine", name: "Mine", primary: "Chest", secondary: [] };
  assert.equal(
    alternatives(custom, [...REAL, custom], [], new Set(), 5).length,
    5,
  );
});
