import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

// Rule 8: a conflict marker in a tracked file must fail the suite.
const MARK = /^(<{7}|>{7})( |$)/m;
const hasMarker = (text) => MARK.test(text);

test("hasMarker spots planted markers", () => {
  assert.ok(hasMarker("a\n<<<<<<< HEAD\nb"));
  assert.ok(hasMarker("a\n>>>>>>> branch\n"));
  assert.ok(!hasMarker("a\n=======\nb"));
});

test("no tracked text file contains a merge marker", () => {
  const files = execFileSync("git", ["ls-files"], { encoding: "utf8" })
    .split("\n")
    .filter(Boolean)
    .filter((f) => /\.(js|mjs|json|css|html|md|webmanifest)$/.test(f));
  const bad = files.filter((f) => hasMarker(readFileSync(f, "utf8")));
  assert.deepEqual(bad, []);
});
