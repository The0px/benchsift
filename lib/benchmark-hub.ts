/*
 * The /benchmarks hub: every standalone benchmark page, grouped by what it
 * measures, with the leader and the size of its current leaderboard. Pure, so
 * the server builds the entries and the page only reads them.
 */
import type { BenchmarkSummary } from "@/lib/benchmark-summaries";
import type { DisplayLang } from "@/lib/format";

/**
 * Les catégories de benchmarks, selon ce qu'ils mesurent. Cet ordre est celui de
 * la page Benchmarks, de la barre latérale, du menu mobile et des liens de bas de page.
 */
export const BENCHMARK_HUB_GROUPS = [
  { key: "general", hrefs: ["/benchmarks/benchsift-score", "/benchmarks/lmarena", "/benchmarks/vals-ai", "/benchmarks/progress-index"] },
  { key: "coding", hrefs: ["/agents/coding", "/benchmarks/terminal-bench", "/benchmarks/harness-leaderboard", "/benchmarks/deepswe", "/benchmarks/frontiercode", "/benchmarks/cursorbench", "/benchmarks/android-bench", "/benchmarks/hermes-index"] },
  { key: "computer", hrefs: ["/benchmarks/cua-driver-bench", "/benchmarks/osworld", "/benchmarks/cua-speedrun"] },
  { key: "reasoning", hrefs: ["/benchmarks/arc-agi", "/benchmarks/frontiermath", "/benchmarks/matharena", "/benchmarks/decision-index"] },
  { key: "safety", hrefs: ["/benchmarks/safety", "/benchmarks/cyber", "/benchmarks/openness"] },
  { key: "media", hrefs: ["/benchmarks/aa-arenas", "/benchmarks/aa-3d", "/benchmarks/open-asr", "/benchmarks/open-tts", "/benchmarks/dais"] },
  { key: "other", hrefs: ["/benchmarks/robotics", "/benchmarks/personality", "/benchmarks/mteb"] },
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
  /** When the source itself says its leaderboard last changed; null when it gives no date. */
  sourceDate: string | null;
}

/** The day BenchSift opened each benchmark page. */
export const BENCHMARK_ADDED_ON: Record<BenchmarkHubHref, string> = {
  "/agents/coding": "2026-05-14",
  "/benchmarks/deepswe": "2026-06-03",
  "/benchmarks/cyber": "2026-10-08",
  "/benchmarks/frontiercode": "2026-10-13",
  "/benchmarks/decision-index": "2026-10-13",
  "/benchmarks/benchsift-score": "2026-12-21",
  "/benchmarks/aa-3d": "2026-10-14",
  "/benchmarks/robotics": "2026-10-20",
  "/benchmarks/personality": "2026-11-09",
  "/benchmarks/frontiermath": "2026-11-19",
  "/benchmarks/cursorbench": "2026-11-19",
  "/benchmarks/android-bench": "2026-12-04",
  "/benchmarks/hermes-index": "2026-12-04",
  "/benchmarks/safety": "2026-12-04",
  "/benchmarks/openness": "2026-12-10",
  "/benchmarks/harness-leaderboard": "2026-12-08",
  "/benchmarks/lmarena": "2026-12-08",
  "/benchmarks/arc-agi": "2026-12-08",
  "/benchmarks/matharena": "2026-12-08",
  "/benchmarks/terminal-bench": "2026-12-21",
  "/benchmarks/progress-index": "2026-12-21",
  "/benchmarks/vals-ai": "2026-12-24",
  "/benchmarks/cua-driver-bench": "2026-12-24",
  "/benchmarks/osworld": "2026-12-24",
  "/benchmarks/cua-speedrun": "2026-12-24",
  "/benchmarks/aa-arenas": "2026-12-21",
  "/benchmarks/dais": "2026-12-21",
  "/benchmarks/open-asr": "2026-12-08",
  "/benchmarks/open-tts": "2026-12-28",
  "/benchmarks/mteb": "2026-12-08",
};

/** A benchmark worth showing on the home page: a page just opened, or a leaderboard its source just updated. */
export interface BenchmarkNews {
  href: BenchmarkHubHref;
  kind: "added" | "updated";
  /** ISO 8601 day or instant. */
  date: string;
  leader: BenchmarkHubEntry["leader"];
}

/**
 * The pages opened last, then the leaderboards whose source states the most
 * recent update, each page once. A source that gives no date is never called
 * updated: the day BenchSift fetched it says nothing about the leaderboard.
 */
export function benchmarkNews(entries: BenchmarkHubEntry[], perKind = 2): BenchmarkNews[] {
  const byHref = new Map(entries.map((entry) => [entry.href, entry]));
  const hrefs = BENCHMARK_HUB_GROUPS.flatMap((group): BenchmarkHubHref[] => [...group.hrefs]);
  const added = hrefs
    .map((href, index) => ({ href, index, date: BENCHMARK_ADDED_ON[href] }))
    .sort((a, b) => b.date.localeCompare(a.date) || a.index - b.index)
    .slice(0, perKind)
    .map(({ href, date }): BenchmarkNews => ({ href, kind: "added", date, leader: byHref.get(href)?.leader ?? null }));
  const shown = new Set(added.map((news) => news.href));
  const updated = entries
    .flatMap((entry) => (entry.sourceDate && Number.isFinite(Date.parse(entry.sourceDate)) && !shown.has(entry.href) ? [{ entry, time: Date.parse(entry.sourceDate), date: entry.sourceDate }] : []))
    .sort((a, b) => b.time - a.time)
    .slice(0, perKind)
    .map(({ entry, date }): BenchmarkNews => ({ href: entry.href, kind: "updated", date, leader: entry.leader }));
  return [...added, ...updated];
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
    sourceDate: data.sourceDate ?? null,
  };
}
