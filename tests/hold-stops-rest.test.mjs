import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Owner, 6 Dec: "if I'm starting a timed exercise like plank and others, and the timer for the rest from
// last exercise is still running- it needs to be shut down, even without pressing skip on the rest timer."
const ex = readFileSync(
  new URL("../js/screens/exercise.js", import.meta.url),
  "utf8",
);

test("starting the timer of ANY timed exercise (plank, wall sit, dead hang, custom timed...) shuts down the running rest timer", () => {
  const branch = ex.match(
    /act === "hold"\) \{([\s\S]*?)\} else if \(act === "add"\)/,
  );
  assert.ok(branch, "hold branch not found");
  const [, body] = branch;
  const start = body.slice(body.indexOf("else"));
  assert.match(start, /a\.hold = \{/);
  assert.match(start, /cancelRest\(ctx\)/);
});
