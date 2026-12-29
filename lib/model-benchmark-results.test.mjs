import assert from "node:assert/strict";
import { required } from "./test-fixtures.ts";
import test from "node:test";
import { formatBenchmarkScore, lowerIsBetter, modelBenchmarkResult, runDetail } from "./model-benchmark-results.ts";

/** @param {string | null} slug @param {number | null} score @param {string | null} [detail] */
const row = (slug, score, detail = null) => ({ slug, score, detail });

test("A model's results keep their leaderboard ranks, ties sharing the better place", () => {
  const rows = [row("a", 40), row("b", 40), row("b-high", 37.3, "high"), row(null, 30), row("b-max", null, "max")];
  const result = modelBenchmarkResult("androidBench", rows, new Set(["b", "b-high", "b-max"]));
  assert.ok(result != null);
  assert.equal(result.href, "/benchmarks/android-bench");
  assert.equal(result.scale, "percent");
  // Unscored rows count neither in the total nor as results.
  assert.equal(result.total, 4);
  assert.deepEqual(result.entries.map((entry) => [entry.slug, entry.rank, entry.detail]), [["b", 1, null], ["b-high", 3, "high"]]);
  assert.equal(result.more, 0);
});

test("A model's results show its three best configurations and count the rest", () => {
  const rows = [10, 20, 30, 40, 50].map((score) => row("m", score, `run ${score}`));
  const result = modelBenchmarkResult("deepswe", rows, new Set(["m"]));
  assert.ok(result != null);
  assert.deepEqual(result.entries.map((entry) => entry.score), [50, 40, 30]);
  assert.equal(result.more, 2);
  assert.equal(modelBenchmarkResult("deepswe", rows, new Set(["other"])), null);
  assert.equal(runDetail("high", null, " codex "), "high · codex");
  assert.equal(runDetail(null, ""), null);
});

test("On an error rate the lowest result is first, and is written as one", () => {
  const rows = [row("a", 4.47), row("b", 4.97), row("c", 4.97), row(null, 3.1), row("b-other", 9.5), row("d", null)];
  const result = modelBenchmarkResult("openAsr", rows, new Set(["b", "b-other"]));
  assert.ok(result != null);
  assert.equal(result.href, "/benchmarks/open-asr");
  assert.equal(result.scale, "wer");
  assert.equal(lowerIsBetter(result.scale), true);
  assert.equal(lowerIsBetter("percent"), false);
  assert.equal(result.total, 5);
  // Two lower error rates stand before it; the tie shares the better place.
  assert.deepEqual(result.entries.map((entry) => [entry.slug, entry.score, entry.rank]), [["b", 4.97, 3], ["b-other", 9.5, 5]]);
  assert.equal(required(modelBenchmarkResult("openAsr", rows, new Set(["c"]))).entries[0].rank, 3);
  assert.equal(formatBenchmarkScore(4.97, "wer", "en"), "4.97% WER");
  assert.match(formatBenchmarkScore(4.97, "wer", "fr"), /^4,97\s% WER$/);
});
