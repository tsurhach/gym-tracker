import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// `ctx` lives inside main(). The code after "// Offline support" runs at top level on https only,
// so a reference there throws on the phone but never in a localhost test.
test("app.js: nothing after the Offline support block starts references ctx", () => {
  const src = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const i = src.indexOf("// Offline support");
  assert.ok(i > 0, "marker comment present");
  assert.doesNotMatch(src.slice(i), /\bctx\b/);
});

test("app.js: a sync from the other phone re-applies the look", () => {
  const src = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const applied = src.slice(src.indexOf("applied: () =>"));
  assert.match(applied.slice(0, applied.indexOf("},")), /applyTheme\?\.\(appearanceOf\(ctx\.state\.settings\)\)/);
});
