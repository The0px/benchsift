/*
 * The data-generated summary of each benchmark page and of the home ranking:
 * which rows enter it, how their scores, costs and times read, and which date
 * the data carries. Shared by the route heads (descriptions) and the pages.
 */
import type { Aa3dData } from "@/lib/aa3d-data";
import type { RoboticsData } from "@/lib/aa-robotics-data";
import type { CyberLeaderboard } from "@/lib/cyber-index";
import { deepSweCatalogKey, deepSweFallbackName, type DeepSweModelInfo } from "@/lib/deepswe-catalog";
import type { DeepSweData } from "@/lib/deepswe-data";
import type { DecisionIndexModelInfo } from "@/lib/decision-index-catalog";
import type { DecisionIndexData } from "@/lib/decision-index-data";
import type { FrontierCodeModelInfo } from "@/lib/frontiercode-catalog";
import type { FrontierCodeData } from "@/lib/frontiercode-data";
import type { FrontierMathModelInfo } from "@/lib/frontiermath-catalog";
import type { FrontierMathData } from "@/lib/frontiermath-data";
import type { CatalogRunInfo } from "@/lib/benchmark-run-catalog";
import type { CursorBenchData } from "@/lib/cursorbench-data";
import { rankCuaConfigurations, selectCuaSystem, type CuaDriverBenchData } from "@/lib/cua-driver-bench-data";
import type { OpenAsrData } from "@/lib/open-asr-data";
import { HARNESS_ALL, selectHarnessView, type HarnessLeaderboardData } from "@/lib/harness-leaderboard-data";
import type { HermesIndexData } from "@/lib/hermes-index-data";
import type { LeaderboardData, LeaderboardSpec } from "@/lib/leaderboard-data";
import type { AndroidBenchData } from "@/lib/android-bench-data";
import type { AaSafetyData } from "@/lib/aa-safety-data";
import type { OpennessData } from "@/lib/openness-data";
import type { CodingAgent } from "@/lib/coding-agents";
import type { TakeawayKey } from "@/lib/i18n";
import { summarizeRanking, type RankingSummary } from "@/lib/data-summary";
import { formatDuration, formatNumber, formatSeconds, formatPercent, formatSpeed, type DisplayLang } from "@/lib/format";
import { formatBenchmarkScore } from "@/lib/model-benchmark-results";

export interface BenchmarkSummary {
  /** Name the page and its description use for the benchmark. */
  benchmark: string;
  /** Page whose "what to take away" sentence follows the summary; null for none. */
  page: TakeawayKey | null;
  summary: RankingSummary;
  /** When the data was published or retrieved, ISO 8601; null when unknown. */
  updatedAt: string | null;
  /** When BenchSift read the data; given only where `updatedAt` may be the source's own date. */
  retrievedAt?: string | null;
  /** When the source itself says its leaderboard last changed; absent when it gives no date. */
  sourceDate?: string | null;
  /** Whether entries are models (the catalogue) or configurations (runs). */
  unit: "models" | "results";
  /** What a cost is for: a task, a scene, a million tokens. */
  costUnit: "perTask" | "perScene" | "perMillion" | "perRun";
  formatScore: (value: number, lang: DisplayLang) => string;
  /** What the score is, when the number alone does not say (on the page only). */
  scoreLabel?: string;
  formatSpeed: (pick: { time: number | null; speed: number | null }, lang: DisplayLang) => string | null;
}

const modelHref = (slug: string | null | undefined) => (slug ? `/models/${encodeURIComponent(slug)}` : null);
const percentOf100 = (value: number, lang: DisplayLang) => formatPercent(value / 100, lang);
// Below a minute, three significant digits: a 0.4 s task must not read "0 s".
const secondsPerTask = ({ time }: { time: number | null }, lang: DisplayLang) =>
  time == null ? null : time < 60 ? formatSeconds(time, lang) : formatDuration(time, lang);

export function frontierCodeSummary(data: FrontierCodeData & { catalog: Record<string, FrontierCodeModelInfo> }): BenchmarkSummary {
  return {
    benchmark: "FrontierCode",
    page: "frontiercode",
    summary: summarizeRanking(data.rows.map((row) => ({
      name: row.name,
      href: modelHref(data.catalog[row.slug]?.slug),
      score: row.score,
      cost: row.cost_per_task_usd,
      time: row.time_per_task_seconds,
    }))),
    updatedAt: data.fetched_at ?? null,
    unit: "results",
    costUnit: "perTask",
    formatScore: (value, lang) => formatPercent(value, lang),
    formatSpeed: secondsPerTask,
  };
}

/** Summary of the Tiers 1–3 ranking, the default view and the catalogue's Math ranking. */
export function frontierMathSummary(data: FrontierMathData & { catalog: Record<string, FrontierMathModelInfo> }): BenchmarkSummary {
  return {
    benchmark: "FrontierMath",
    page: "frontiermath",
    summary: summarizeRanking(data.tiers.tiers_1_3.map((row) => ({
      name: data.catalog[row.id]?.name ?? row.name,
      href: modelHref(data.catalog[row.id]?.slug),
      score: row.score,
      cost: null,
      time: null,
    }))),
    updatedAt: data.fetched_at ?? null,
    unit: "results",
    costUnit: "perTask",
    formatScore: (value, lang) => formatPercent(value, lang),
    formatSpeed: secondsPerTask,
  };
}

export function cursorBenchSummary(data: CursorBenchData & { catalog: Record<string, CatalogRunInfo> }): BenchmarkSummary {
  return {
    benchmark: data.version ? `CursorBench ${data.version}` : "CursorBench",
    page: "cursorbench",
    summary: summarizeRanking(data.rows.map((row) => ({
      name: row.id,
      href: modelHref(data.catalog[row.id]?.slug),
      score: row.score,
      cost: row.cost_per_task_usd,
      time: null,
    }))),
    updatedAt: data.fetched_at ?? null,
    unit: "results",
    costUnit: "perTask",
    formatScore: (value, lang) => formatPercent(value, lang),
    formatSpeed: secondsPerTask,
  };
}

/** Summary of the English short-form table, the default view: the lowest average word error rate leads. */
export function openAsrSummary(data: OpenAsrData & { catalog: Record<string, CatalogRunInfo> }): BenchmarkSummary {
  return {
    benchmark: "Open ASR Leaderboard",
    page: "openAsr",
    summary: summarizeRanking(data.tables.english.rows.map((row) => ({
      name: row.id,
      href: modelHref(data.catalog[row.id]?.slug),
      score: row.average,
    })), { better: "lower" }),
    updatedAt: data.fetched_at ?? null,
    sourceDate: data.updated_on,
    unit: "models",
    costUnit: "perTask",
    formatScore: (value, lang) => formatBenchmarkScore(value, "wer", lang),
    formatSpeed: () => null,
  };
}

export function hermesIndexSummary(data: HermesIndexData & { catalog: Record<string, CatalogRunInfo> }): BenchmarkSummary {
  return {
    benchmark: "Hermes Index",
    page: "hermesIndex",
    summary: summarizeRanking(data.rows.map((row) => ({
      name: data.catalog[row.id]?.name ?? row.name,
      href: modelHref(data.catalog[row.id]?.slug),
      score: row.index,
      cost: row.cost_per_task_usd,
      time: null,
    }))),
    updatedAt: data.fetched_at ?? null,
    unit: "models",
    costUnit: "perTask",
    formatScore: (value, lang) => formatNumber(value, lang, 1),
    formatSpeed: secondsPerTask,
  };
}

export function aa3dSummary(data: Aa3dData & { catalog: Record<string, FrontierCodeModelInfo> }): BenchmarkSummary {
  return {
    benchmark: "AA-3D",
    page: "aa3d",
    // An Elo has no zero, so a score-per-dollar ratio would mean nothing.
    summary: summarizeRanking(data.rows.map((row) => ({
      name: row.name,
      href: modelHref(data.catalog[row.slug]?.slug),
      score: row.elo,
      cost: row.cost_per_scene_usd,
    })), { value: "cheapest" }),
    updatedAt: data.fetched_at ?? null,
    unit: "results",
    costUnit: "perScene",
    formatScore: (value, lang) => `${formatNumber(value, lang, 0)} Elo`,
    formatSpeed: () => null,
  };
}

export function decisionIndexSummary(data: DecisionIndexData & { catalog: Record<string, DecisionIndexModelInfo> }): BenchmarkSummary {
  return {
    benchmark: "Decision Index",
    page: "decisionIndex",
    summary: summarizeRanking(data.rows.map((row) => ({
      name: row.name,
      href: modelHref(data.catalog[row.id]?.slug),
      score: row.index,
      cost: row.cost_per_task_usd,
      time: row.time_per_task_seconds,
    }))),
    updatedAt: data.fetched_at ?? null,
    unit: "results",
    costUnit: "perTask",
    formatScore: (value, lang) => formatNumber(value, lang, 1),
    formatSpeed: secondsPerTask,
  };
}

export function androidBenchSummary(data: AndroidBenchData & { catalog: Record<string, CatalogRunInfo> }): BenchmarkSummary {
  return {
    benchmark: "Android Bench",
    page: "androidBench",
    summary: summarizeRanking(data.long_horizon.rows.map((row) => {
      // Google's name: a catalogue name may carry another configuration.
      const detail = [row.effort, row.agent].filter(Boolean).join(", ");
      return {
        name: detail ? `${row.model} (${detail})` : row.model,
        href: modelHref(data.catalog[row.id]?.slug),
        score: row.score,
        cost: row.cost_per_run_usd,
        time: null,
      };
    })),
    updatedAt: data.fetched_at ?? null,
    unit: "results",
    costUnit: "perRun",
    formatScore: percentOf100,
    formatSpeed: () => null,
  };
}

export function aaSafetySummary(data: AaSafetyData & { catalog: Record<string, FrontierCodeModelInfo> }): BenchmarkSummary {
  return {
    benchmark: "Artificial Analysis Safety Index",
    page: "safety",
    summary: summarizeRanking(data.rows.map((row) => ({
      name: row.name,
      href: modelHref(data.catalog[row.slug]?.slug),
      score: row.index,
      cost: null,
      time: null,
    }))),
    updatedAt: data.fetched_at ?? null,
    unit: "models",
    costUnit: "perTask",
    formatScore: (value, lang) => formatNumber(value, lang, 1),
    formatSpeed: () => null,
  };
}

/** Openness Index rows are keyed by AA id in the catalogue match. */
export function opennessSummary(data: OpennessData & { catalog: Record<string, FrontierCodeModelInfo> }): BenchmarkSummary {
  return {
    benchmark: "Artificial Analysis Openness Index",
    page: "openness",
    summary: summarizeRanking(data.rows.map((row) => ({
      name: row.name,
      href: modelHref(data.catalog[row.id]?.slug),
      score: row.index,
      cost: null,
      time: null,
    }))),
    updatedAt: data.fetched_at ?? null,
    unit: "models",
    costUnit: "perTask",
    formatScore: (value, lang) => formatNumber(value, lang, 1),
    formatSpeed: () => null,
  };
}

export function roboticsSummary(data: RoboticsData & { catalog: Record<string, FrontierCodeModelInfo> }): BenchmarkSummary {
  return {
    benchmark: "AA-Robotics",
    page: "robotics",
    summary: summarizeRanking(data.rows.map((row) => ({
      name: row.harness ? `${row.name} (${row.harness})` : row.name,
      href: modelHref(data.catalog[row.slug]?.slug),
      score: row.score,
      cost: row.cost_per_task_usd,
      time: row.minutes_per_task == null ? null : row.minutes_per_task * 60,
    }))),
    updatedAt: data.fetched_at ?? null,
    unit: "results",
    costUnit: "perTask",
    formatScore: (value, lang) => formatNumber(value, lang, 1),
    formatSpeed: secondsPerTask,
  };
}

export function cyberSummary(data: CyberLeaderboard & { refreshed_at?: string | null }): BenchmarkSummary {
  return {
    benchmark: "Cyber Index",
    page: "cyber",
    summary: summarizeRanking(data.rows.map((row) => ({
      name: row.name,
      href: modelHref(row.slug),
      score: row.result.score,
      cost: row.result.cost_per_task_usd,
    }))),
    updatedAt: data.refreshed_at ?? null,
    unit: "results",
    costUnit: "perTask",
    formatScore: percentOf100,
    formatSpeed: () => null,
  };
}

export function deepSweSummary(data: DeepSweData & { catalog: Record<string, DeepSweModelInfo> }): BenchmarkSummary {
  // The current version's leaderboard, the one the page opens on.
  const leaderboard = data.leaderboards[0];
  const rows = leaderboard?.rows ?? [];
  return {
    benchmark: "DeepSWE",
    page: "deepswe",
    summary: summarizeRanking(rows.map((row) => {
      const info = data.catalog[deepSweCatalogKey(row.model, row.reasoning_effort)];
      const name = info?.name ?? deepSweFallbackName(row.model);
      const detail = [row.reasoning_effort, row.harness].filter(Boolean).join(", ");
      return {
        name: detail ? `${name} (${detail})` : name,
        href: modelHref(info?.slug),
        score: row.pass_at_1,
        cost: row.mean_cost_usd,
        time: row.mean_duration_seconds,
      };
    })),
    updatedAt: leaderboard?.generated_at ?? leaderboard?.latest_job?.finished_at ?? null,
    retrievedAt: data.fetched_at ?? null,
    sourceDate: leaderboard?.generated_at ?? leaderboard?.latest_job?.finished_at ?? null,
    unit: "results",
    costUnit: "perTask",
    formatScore: (value, lang) => `${formatPercent(value, lang)} pass@1`,
    formatSpeed: secondsPerTask,
  };
}

export function codingAgentsSummary(agents: CodingAgent[]): BenchmarkSummary {
  return {
    benchmark: "Coding Agent Index",
    page: "agentsCoding",
    summary: summarizeRanking(agents.map((agent) => ({
      name: `${agent.agent_name} · ${agent.models.map((model) => model.name).join(" + ")}`,
      score: agent.coding_agent_index,
      cost: agent.cost_per_task_usd,
      time: agent.time_per_task_seconds,
    }))),
    updatedAt: null,
    unit: "results",
    costUnit: "perTask",
    formatScore: (value, lang) => formatNumber(value, lang, 1),
    formatSpeed: secondsPerTask,
  };
}

/** Summary of the source's aggregate over every model and effort, the default view. */
export function harnessLeaderboardSummary(data: HarnessLeaderboardData): BenchmarkSummary {
  const rows = selectHarnessView(data, { model: HARNESS_ALL })?.rows ?? [];
  return {
    benchmark: "Harness Leaderboard",
    page: "harnessLeaderboard",
    summary: summarizeRanking(rows.map((row) => ({
      name: row.name,
      score: row.rate,
      cost: row.cost_per_trial_usd,
      time: row.seconds_per_trial,
    }))),
    updatedAt: data.generated_at ?? data.fetched_at ?? null,
    retrievedAt: data.fetched_at ?? null,
    sourceDate: data.generated_at,
    unit: "results",
    costUnit: "perTask",
    formatScore: (value, lang) => formatPercent(value, lang),
    formatSpeed: secondsPerTask,
  };
}

/** Résumé de la vue par défaut : le premier système, l'agent ayant l'ordinateur pour lui. */
export function cuaDriverBenchSummary(data: CuaDriverBenchData & { catalog: Record<string, CatalogRunInfo> }): BenchmarkSummary {
  const system = selectCuaSystem(data, undefined);
  return {
    benchmark: "Cua Driver Bench",
    page: "cuaDriverBench",
    summary: summarizeRanking((system ? rankCuaConfigurations(system, "foreground") : []).map((row) => ({
      name: `${row.model} (${row.driver})`,
      href: modelHref(data.catalog[row.model]?.slug),
      score: row.foreground?.rate ?? null,
      cost: row.cost_per_trial_usd,
      time: row.seconds_per_trial,
    }))),
    updatedAt: data.fetched_at ?? null,
    unit: "results",
    costUnit: "perTask",
    formatScore: (value, lang) => formatPercent(value, lang, 0),
    scoreLabel: system?.name,
    formatSpeed: secondsPerTask,
  };
}

/** Summary of a ranked-table leaderboard's first board, its default view. */
export function leaderboardSummary(
  benchmark: string,
  page: TakeawayKey,
  data: LeaderboardData & { catalog: Record<string, CatalogRunInfo> },
  spec: Pick<LeaderboardSpec, "formatScore" | "costUnit" | "sourceOrder">,
): BenchmarkSummary {
  const board = data.boards[0];
  return {
    benchmark,
    page,
    summary: summarizeRanking((board?.rows ?? []).map((row) => ({
      name: data.catalog[row.id]?.name ?? row.name,
      href: modelHref(data.catalog[row.id]?.slug),
      score: row.score,
      cost: row.cost_usd,
    })), { better: spec.sourceOrder ? "listed" : "higher" }),
    updatedAt: board?.updated_at ?? data.fetched_at ?? null,
    retrievedAt: data.fetched_at ?? null,
    sourceDate: board?.updated_at ?? null,
    unit: "results",
    costUnit: spec.costUnit ?? "perTask",
    formatScore: spec.formatScore,
    formatSpeed: () => null,
  };
}

/** The home ranking: Intelligence Index, blended price, output speed. */
export function homeSummary(summary: RankingSummary, updatedAt: string | null): BenchmarkSummary {
  return {
    benchmark: "Intelligence Index",
    page: null,
    summary,
    updatedAt,
    unit: "models",
    costUnit: "perMillion",
    formatScore: (value, lang) => formatNumber(value, lang, 1),
    scoreLabel: "Intelligence Index",
    formatSpeed: ({ speed }, lang) => (speed == null ? null : formatSpeed(speed, lang)),
  };
}

