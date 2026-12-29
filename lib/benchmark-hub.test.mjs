import assert from "node:assert/strict";
import test from "node:test";
import { BENCHMARK_ADDED_ON, BENCHMARK_HUB_GROUPS, benchmarkHubEntry, benchmarkNews } from "./benchmark-hub.ts";
import { BENCHMARK_LINKS } from "../components/nav-links.ts";
import { summarizeRanking } from "./data-summary.ts";

test("Every benchmark page sits in exactly one hub group", () => {
  const hrefs = BENCHMARK_HUB_GROUPS.flatMap((group) => group.hrefs);
  assert.equal(new Set(hrefs).size, hrefs.length);
  assert.deepEqual([...hrefs].sort(), BENCHMARK_LINKS.map((link) => link.href).sort());
});

test("A hub entry carries the page's leader, formatted in both languages", () => {
  /** @type {import("./benchmark-summaries.ts").BenchmarkSummary} */
  const summary = {
    benchmark: "Test",
    page: "safety",
    summary: summarizeRanking([{ name: "B", href: null, score: 41.25 }, { name: "A", href: "/models/a", score: 72.5 }, { name: "C", score: null }]),
    updatedAt: "2026-11-30T00:00:00Z",
    unit: "results",
    costUnit: "perTask",
    formatScore: (value, lang) => (lang === "fr" ? `${String(value).replace(".", ",")} %` : `${value}%`),
    formatSpeed: () => null,
  };
  const entry = benchmarkHubEntry("/benchmarks/safety", summary);
  assert.deepEqual(entry.leader, { name: "A", href: "/models/a", score: { en: "72.5%", fr: "72,5 %" } });
  assert.equal(entry.count, 2);
  assert.equal(entry.updatedAt, "2026-11-30T00:00:00Z");
  // A retrieval date is not a date the source gave.
  assert.equal(entry.sourceDate, null);

  const empty = benchmarkHubEntry("/benchmarks/safety", { ...summary, summary: summarizeRanking([]) });
  assert.equal(empty.leader, null);
  assert.equal(empty.count, 0);
});

test("Every benchmark page has the day it was opened", () => {
  const hrefs = BENCHMARK_HUB_GROUPS.flatMap((group) => group.hrefs);
  assert.deepEqual(Object.keys(BENCHMARK_ADDED_ON).sort(), [...hrefs].sort());
  for (const date of Object.values(BENCHMARK_ADDED_ON)) assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
});

test("Benchmark news: the pages opened last, then the leaderboards their source dated last", () => {
  /**
   * @param {import("./benchmark-hub.ts").BenchmarkHubHref} href
   * @param {string | null} sourceDate
   * @returns {import("./benchmark-hub.ts").BenchmarkHubEntry}
   */
  const entry = (href, sourceDate) => ({ href, leader: { name: href, href: null, score: { en: "1", fr: "1" } }, count: 1, unit: "results", updatedAt: "2026-12-08T10:00:00Z", sourceDate });
  const news = benchmarkNews([
    entry("/benchmarks/deepswe", "2026-12-01T00:00:00Z"),
    entry("/benchmarks/cyber", null),
    entry("/benchmarks/frontiercode", "not a date"),
    entry("/benchmarks/open-asr", "2026-12-07"),
    entry("/benchmarks/harness-leaderboard", "2026-12-08T09:00:00Z"),
    entry("/agents/coding", "2026-11-01"),
  ]);
  assert.deepEqual(news.map((item) => [item.href, item.kind]), [
    ["/benchmarks/open-tts", "added"],
    ["/benchmarks/vals-ai", "added"],
    // Already shown as new, fetched-only and undated pages are never "updated".
    ["/benchmarks/harness-leaderboard", "updated"],
    ["/benchmarks/open-asr", "updated"],
  ]);
  assert.equal(news[0].leader, null);
  assert.deepEqual(benchmarkNews([]).map((item) => item.kind), ["added", "added"]);
});
