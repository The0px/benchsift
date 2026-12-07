/*
 * The /benchmarks hub: every standalone benchmark page, grouped by what it
 * measures, with the leader and the size of its current leaderboard. Pure, so
 * the server builds the entries and the page only reads them.
 */
import type { BenchmarkSummary } from "@/lib/benchmark-summaries";
import type { DisplayLang } from "@/lib/format";

/** Groups of the hub, in display order; every benchmark page belongs to one. */
export const BENCHMARK_HUB_GROUPS = [
  { key: "coding", hrefs: ["/agents/coding", "/benchmarks/harness-leaderboard", "/benchmarks/deepswe", "/benchmarks/frontiercode", "/benchmarks/cursorbench", "/benchmarks/android-bench"] },
  { key: "reasoning", hrefs: ["/benchmarks/lmarena", "/benchmarks/arc-agi", "/benchmarks/frontiermath", "/benchmarks/matharena", "/benchmarks/hermes-index", "/benchmarks/decision-index"] },
  { key: "safety", hrefs: ["/benchmarks/safety", "/benchmarks/cyber"] },
  { key: "beyond", hrefs: ["/benchmarks/aa-3d", "/benchmarks/robotics", "/benchmarks/personality", "/benchmarks/open-asr", "/benchmarks/mteb"] },
] as const;

export type BenchmarkHubGroup = (typeof BENCHMARK_HUB_GROUPS)[number]["key"];
export type BenchmarkHubHref = (typeof BENCHMARK_HUB_GROUPS)[number]["hrefs"][number];

export interface BenchmarkHubEntry {
  href: BenchmarkHubHref;
  /** First place of the current leaderboard; null when it ranks nothing. */
  leader: { name: string; href: string | null; score: Record<DisplayLang, string> } | null;
  /** Scored rows, or rated models when the page ranks nothing. */
  count: number;
  unit: "models" | "results";
  updatedAt: string | null;
}

/** The hub entry of a page, from the summary the page itself shows. */
export function benchmarkHubEntry(href: BenchmarkHubHref, data: BenchmarkSummary): BenchmarkHubEntry {
  const { leader } = data.summary;
  return {
    href,
    leader: leader
      ? { name: leader.name, href: leader.href, score: { en: data.formatScore(leader.score, "en"), fr: data.formatScore(leader.score, "fr") } }
      : null,
    count: data.summary.count,
    unit: data.unit,
    updatedAt: data.updatedAt,
  };
}
