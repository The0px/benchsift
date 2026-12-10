import assert from "node:assert/strict";
import test from "node:test";
import { createPageReads, slugFraction } from "./page-reads.ts";

const DAY = 86_400_000;

test("a page read is due again after half to all of the period, set by its slug", () => {
  const reads = createPageReads(DAY);
  assert.equal(reads.due("gpt-6", 0), true, "a page never read is due");
  reads.record("gpt-6", { a: 1 }, 0);
  const delay = DAY * (0.5 + slugFraction("gpt-6") / 2);
  assert.equal(reads.due("gpt-6", delay - 1), false);
  assert.equal(reads.due("gpt-6", delay), true);
  assert.deepEqual(reads.get("gpt-6"), { a: 1 });
});

test("pages read together fall due across the period, not all at once", () => {
  const slugs = Array.from({ length: 1800 }, (_, i) => `model-${i}`);
  const fractions = slugs.map(slugFraction);
  assert.ok(fractions.every((value) => value >= 0 && value < 1));
  // Split the second half of the day into 24 half-hour runs: no run takes more than a tenth of the pages.
  const perRun = new Array(24).fill(0);
  for (const value of fractions) perRun[Math.min(23, Math.floor(value * 24))]++;
  assert.ok(Math.max(...perRun) < slugs.length / 10, `largest run: ${Math.max(...perRun)}`);
});

test("a failed read keeps the previous one and leaves the page due", () => {
  const reads = createPageReads(DAY);
  reads.record("glm-5", { cutoff: "2026-01" }, 0);
  reads.record("glm-5", null, DAY);
  assert.deepEqual(reads.get("glm-5"), { cutoff: "2026-01" });
  assert.equal(reads.due("glm-5", DAY), true);
  reads.record("new", null, 0);
  assert.equal(reads.get("new"), undefined);
  assert.equal(reads.due("new", 0), true);
});

test("pages that left the catalogue are forgotten", () => {
  const reads = createPageReads(DAY);
  reads.record("kept", {}, 0);
  reads.record("gone", {}, 0);
  reads.keepOnly(["kept"]);
  assert.deepEqual(reads.get("kept"), {});
  assert.equal(reads.get("gone"), undefined);
});
