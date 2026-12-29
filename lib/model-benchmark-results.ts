import { formatNumber, formatPercent, type DisplayLang } from "@/lib/format";

/*
 * Results a catalogue model has on the standalone benchmark pages (each read
 * from its own source), gathered for the model page so a reader does not have
 * to visit every leaderboard. Ranks are those of the published leaderboard.
 */

/** Benchmark pages whose results the model page lists, in display order. */
export const MODEL_BENCHMARK_PAGES = [
  { key: "codingAgents", href: "/agents/coding", scale: "index" },
  { key: "deepswe", href: "/benchmarks/deepswe", scale: "percent" },
  { key: "cursorbench", href: "/benchmarks/cursorbench", scale: "percent" },
  { key: "hermesIndex", href: "/benchmarks/hermes-index", scale: "index" },
  { key: "androidBench", href: "/benchmarks/android-bench", scale: "percent" },
  { key: "safety", href: "/benchmarks/safety", scale: "index" },
  { key: "aa3d", href: "/benchmarks/aa-3d", scale: "elo" },
  { key: "robotics", href: "/benchmarks/robotics", scale: "index" },
  { key: "openAsr", href: "/benchmarks/open-asr", scale: "wer" },
  { key: "openTts", href: "/benchmarks/open-tts", scale: "wer" },
] as const;

export type ModelBenchmarkKey = (typeof MODEL_BENCHMARK_PAGES)[number]["key"];
/** `percent` and `index` are on 0–100; `elo` is unbounded; `wer` is a word error rate in %. */
export type ModelBenchmarkScale = (typeof MODEL_BENCHMARK_PAGES)[number]["scale"];

/** An error rate is the one scale where the lower figure is the better result. */
export function lowerIsBetter(scale: ModelBenchmarkScale): boolean {
  return scale === "wer";
}

/** One leaderboard row, joined to the catalogue. */
export interface BenchmarkRunRef {
  /** Catalogue page the row matched; null when it matched none. */
  slug: string | null;
  /** Result on the page's scale; null when unpublished. */
  score: number | null;
  /** Configuration the source names: reasoning level, agent, harness. */
  detail: string | null;
  /** The source's own rank, when it does not rank by the score shown; else the place by score. */
  rank?: number | null;
}

export interface ModelBenchmarkEntry {
  /** Catalogue page of the configuration, a reasoning variant of the model. */
  slug: string;
  detail: string | null;
  score: number;
  /** Place on the leaderboard; ties share the better place. */
  rank: number;
}

export interface ModelBenchmarkResult {
  key: ModelBenchmarkKey;
  href: string;
  scale: ModelBenchmarkScale;
  /** Scored rows on the leaderboard. */
  total: number;
  /** The model's best configurations, best first. */
  entries: ModelBenchmarkEntry[];
  /** Further configurations of the model left out of `entries`. */
  more: number;
}

const MAX_ENTRIES = 3;

/**
 * The rows of one leaderboard that belong to the model's reasoning family,
 * best first, with their leaderboard ranks; null when none does.
 */
export function modelBenchmarkResult(
  key: ModelBenchmarkKey,
  rows: readonly BenchmarkRunRef[],
  family: ReadonlySet<string>,
): ModelBenchmarkResult | null {
  const page = MODEL_BENCHMARK_PAGES.find((candidate) => candidate.key === key)!;
  const scored = rows.filter((row): row is BenchmarkRunRef & { score: number } => row.score !== null && Number.isFinite(row.score));
  // Best first, whichever end of the scale that is.
  const lower = lowerIsBetter(page.scale);
  const byBest = (a: number, b: number) => (lower ? a - b : b - a);
  const scores = scored.map((row) => row.score).sort(byBest);
  const rankOf = (score: number) => scores.findIndex((value) => byBest(value, score) >= 0) + 1;
  const own = scored
    .filter((row): row is BenchmarkRunRef & { score: number; slug: string } => row.slug !== null && family.has(row.slug))
    .map((row, order) => ({ row, order }))
    .map(({ row, order }) => ({ row, order, rank: row.rank ?? rankOf(row.score) }))
    .sort((a, b) => a.rank - b.rank || byBest(a.row.score, b.row.score) || a.order - b.order)
    .map(({ row, rank }) => ({ slug: row.slug, detail: row.detail, score: row.score, rank }));
  if (own.length === 0) return null;
  return { key, href: page.href, scale: page.scale, total: scored.length, entries: own.slice(0, MAX_ENTRIES), more: Math.max(0, own.length - MAX_ENTRIES) };
}

/** A result on its page's scale, as the page writes it. An error rate says what it is: a bare percentage would read as a score. */
export function formatBenchmarkScore(value: number, scale: ModelBenchmarkScale, lang: DisplayLang): string {
  if (scale === "wer") return `${formatPercent(value / 100, lang, 2)} WER`;
  if (scale === "percent") return formatPercent(value / 100, lang);
  return formatNumber(value, lang, scale === "elo" ? 0 : 1);
}

/** The configuration a source names, from its parts; null when it names none. */
export function runDetail(...parts: ReadonlyArray<string | null | undefined>): string | null {
  const named = parts.map((part) => part?.trim()).filter((part): part is string => Boolean(part));
  return named.length ? named.join(" · ") : null;
}
