import assert from "node:assert/strict";
import test from "node:test";
import { BENCHMARK_HUB_GROUPS, benchmarkHubEntry } from "./benchmark-hub.ts";
import { BENCHMARK_LINKS } from "../components/nav-links.ts";
import { summarizeRanking } from "./data-summary.ts";

test("Every benchmark page sits in exactly one hub group", () => {
  const hrefs = BENCHMARK_HUB_GROUPS.flatMap((group) => group.hrefs);
  assert.equal(new Set(hrefs).size, hrefs.length);
  assert.deepEqual([...hrefs].sort(), BENCHMARK_LINKS.map((link) => link.href).sort());
});

test("A hub entry carries the page's leader, formatted in both languages", () => {
  const summary = {
    benchmark: "Test",
    page: null,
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

  const empty = benchmarkHubEntry("/benchmarks/safety", { ...summary, summary: summarizeRanking([]) });
  assert.equal(empty.leader, null);
  assert.equal(empty.count, 0);
});
