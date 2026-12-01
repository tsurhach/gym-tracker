import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Owner words: "the rest bar got stuck in the middle of the screen after the keyboard closed".
// A position:fixed bar is what iOS leaves shifted after the keyboard closes, so the bar must stay in the page flow.
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const css = read("styles.css");

test("#rest is in the page flow: no fixed or sticky positioning on it", () => {
  const rules = [...css.matchAll(/(^|\})\s*([^{}]*#rest[^{}]*)\{([^}]*)\}/g)];
  assert.ok(rules.length > 0);
  for (const [, , sel, body] of rules)
    assert.doesNotMatch(body, /position\s*:\s*(fixed|sticky|absolute)/, sel);
  assert.doesNotMatch(css, /body\.resting/);
});

test("rest.js has no keyboard / visualViewport nudge and does not hang the bar on body", () => {
  const js = read("js/rest.js");
  assert.doesNotMatch(js, /scrollTo\(window\.scrollX/);
  assert.doesNotMatch(js, /visualViewport/);
  assert.doesNotMatch(js, /document\.body\.append/);
});

test("exercise and workout screens each have a slot for the bar, outside the redrawn [data-sets] section", () => {
  const ex = read("js/screens/exercise.js");
  assert.match(ex, /<\/section>\s*<div data-rest-slot><\/div>/);
  assert.match(read("js/screens/workout.js"), /data-rest-slot/);
});
