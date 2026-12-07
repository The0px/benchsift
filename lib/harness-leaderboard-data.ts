/*
 * The Harness Leaderboard of harness-hub (Hugging Face), read from the JSON
 * its Space serves at `/api/index`. The harness is what is ranked: every
 * harness runs the same open-weight models, at the same reasoning effort, on
 * the same tasks (Terminal-Bench and DeepSWE), three attempts each. A view is
 * one model at one effort, or the source's own aggregate over all of them.
 */

export const HARNESS_LEADERBOARD_SOURCE_URL = "https://huggingface.co/spaces/harness-hub/harness-leaderboard";
export const HARNESS_LEADERBOARD_API_URL = "https://harness-hub-harness-leaderboard.hf.space/api/index";

/** The source's key for "every model" and for "every effort". */
export const HARNESS_ALL = "_all";

export interface HarnessBenchmarkResult {
  /** Share of tasks resolved, 0–1. */
  rate: number;
  /** 95 % confidence interval of the rate. */
  ci: [number, number] | null;
  tasks: number | null;
}

export interface HarnessRow {
  /** The source's harness slug. */
  id: string;
  name: string;
  vendor: string | null;
  /** Harness version the source pinned for its runs. */
  version: string | null;
  /**
   * The source's rank. Harnesses it cannot tell apart statistically share the
   * rank of the first of their group, so several rows can read 1.
   */
  rank: number;
  /** Group of statistically tied harnesses, 1 being the best. */
  group: number | null;
  /** Macro-average of the benchmarks' resolve rates, 0–1. */
  rate: number;
  ci: [number, number] | null;
  cost_per_trial_usd: number | null;
  tokens_per_trial: number | null;
  /** Wall-clock seconds the agent took per trial. */
  seconds_per_trial: number | null;
  /** Share of tasks resolved on all three attempts, 0–1. */
  pass_all3: number | null;
  /** Share of tasks resolved on at least one of three attempts, 0–1. */
  pass_any3: number | null;
  /** Result per benchmark id; a benchmark the source did not score is absent. */
  benchmarks: Record<string, HarnessBenchmarkResult>;
  /** The source's page of this harness's runs. */
  runs_url: string | null;
}

export interface HarnessView {
  /** Hugging Face id of the model, or `HARNESS_ALL`. */
  model: string;
  /** Reasoning effort as the source names it, or `HARNESS_ALL`. */
  effort: string;
  /** In the source's ranking order. */
  rows: HarnessRow[];
}

export interface HarnessModel {
  /** Hugging Face id, `owner/name`. */
  id: string;
  name: string;
  org: string | null;
}

export interface HarnessBenchmark {
  id: string;
  name: string;
  url: string | null;
}

export interface HarnessLeaderboardData {
  views: HarnessView[];
  models: HarnessModel[];
  benchmarks: HarnessBenchmark[];
  /** Version of the leaderboard, as the source states it. */
  version: string | null;
  /** When the source last computed its tables (ISO 8601). */
  generated_at: string | null;
  /** When BenchSift retrieved this snapshot from the source (ISO 8601). */
  fetched_at?: string;
}

export type HarnessSort = "rank" | "cost";

export interface HarnessLeaderboardSearch {
  q?: string;
  /** Model whose runs are shown; absent for the aggregate over all models. */
  model?: string;
  /** Reasoning effort; absent for the aggregate over a model's efforts. */
  effort?: string;
  sort?: "cost";
}

export const EMPTY_HARNESS_LEADERBOARD: HarnessLeaderboardData = { views: [], models: [], benchmarks: [], version: null, generated_at: null };

const SLUG_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const MODEL_ID_PATTERN = /^[A-Za-z0-9][\w.-]{0,95}\/[A-Za-z0-9][\w.-]{0,95}$/;
const EFFORT_PATTERN = /^[a-z][a-z0-9_-]{0,23}$/;
const VERSION_PATTERN = /^[\w.+-]{1,40}$/;
const MAX_NAME_LENGTH = 80;
const MAX_QUERY_LENGTH = 80;
const MAX_HARNESSES = 200;

type Json = Record<string, unknown>;

function record(value: unknown): Json | null {
  return value != null && typeof value === "object" && !Array.isArray(value) ? (value as Json) : null;
}

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  return cleaned && cleaned.length <= MAX_NAME_LENGTH ? cleaned : null;
}

function finite(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** A share: the source publishes them between 0 and 1. */
function share(value: unknown): number | null {
  const number = finite(value);
  return number != null && number >= 0 && number <= 1 ? number : null;
}

function positive(value: unknown): number | null {
  const number = finite(value);
  return number != null && number >= 0 ? number : null;
}

function interval(value: unknown): [number, number] | null {
  if (!Array.isArray(value) || value.length !== 2) return null;
  const low = share(value[0]);
  const high = share(value[1]);
  return low != null && high != null && low <= high ? [low, high] : null;
}

function httpsUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 300) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function benchmarkResults(value: unknown, known: ReadonlySet<string>): Record<string, HarnessBenchmarkResult> {
  const results: Record<string, HarnessBenchmarkResult> = {};
  for (const [id, raw] of Object.entries(record(value) ?? {})) {
    const entry = record(raw);
    const rate = share(entry?.rate);
    if (!known.has(id) || !entry || rate == null) continue;
    results[id] = { rate, ci: interval(entry.ci), tasks: positive(entry.n_tasks) };
  }
  return results;
}

function viewRows(effort: Json, harnesses: Json, benchmarks: ReadonlySet<string>): HarnessRow[] {
  const measured = record(effort.harnesses) ?? {};
  const ranking = Array.isArray(effort.ranking) ? effort.ranking.filter((slug): slug is string => typeof slug === "string") : [];
  const seen = new Set<string>();
  return ranking.slice(0, MAX_HARNESSES).flatMap((id): HarnessRow[] => {
    const result = record(measured[id]);
    const config = record(harnesses[id]);
    const name = text(config?.display);
    const rate = share(result?.macro);
    const rank = finite(result?.rank);
    // A row needs a name, a measured rate and the rank the source gave it.
    if (!SLUG_PATTERN.test(id) || seen.has(id) || !result || !name || rate == null || rank == null || !Number.isInteger(rank) || rank < 1) return [];
    seen.add(id);
    const version = text(config?.version);
    const group = finite(result.group);
    return [{
      id,
      name,
      vendor: text(config?.vendor),
      version: version && VERSION_PATTERN.test(version) ? version : null,
      rank,
      group: group != null && Number.isInteger(group) && group >= 1 ? group : null,
      rate,
      ci: interval(result.ci),
      cost_per_trial_usd: positive(result.cost_per_trial),
      tokens_per_trial: positive(result.tokens_per_trial),
      seconds_per_trial: positive(result.agent_s_per_trial),
      pass_all3: share(result.pass_all3),
      pass_any3: share(result.pass_any3),
      benchmarks: benchmarkResults(result.benchmarks, benchmarks),
      runs_url: httpsUrl(config?.lens),
    }];
  });
}

/**
 * Reads the leaderboard's index. Right after the Space restarts it answers
 * with `generated_at: null` and no table: that payload yields no view.
 */
export function parseHarnessLeaderboard(payload: unknown): HarnessLeaderboardData {
  const root = record(payload);
  const config = record(root?.config);
  const leaderboard = record(root?.leaderboard);
  const generated = typeof root?.generated_at === "string" && Number.isFinite(Date.parse(root.generated_at)) ? root.generated_at : null;
  if (!config || !leaderboard || !generated) return EMPTY_HARNESS_LEADERBOARD;

  const harnesses = record(config.harnesses) ?? {};
  const benchmarks = Object.entries(record(config.benchmarks) ?? {}).flatMap(([id, raw]): HarnessBenchmark[] => {
    const name = text(record(raw)?.display);
    return SLUG_PATTERN.test(id) && name ? [{ id, name, url: httpsUrl(record(raw)?.url) }] : [];
  });
  const benchmarkIds = new Set(benchmarks.map((benchmark) => benchmark.id));

  const views: HarnessView[] = [];
  for (const [model, raw] of Object.entries(leaderboard)) {
    if (model !== HARNESS_ALL && !MODEL_ID_PATTERN.test(model)) continue;
    // The "full" stage is the published one; smoke and pilot stages are the source's rehearsals.
    const efforts = record(record(record(record(raw)?.stages)?.full)?.efforts) ?? {};
    for (const [effort, table] of Object.entries(efforts)) {
      const entry = record(table);
      if (!entry || (effort !== HARNESS_ALL && !EFFORT_PATTERN.test(effort))) continue;
      const rows = viewRows(entry, harnesses, benchmarkIds);
      if (rows.length) views.push({ model, effort, rows });
    }
  }

  const measured = new Set(views.map((view) => view.model));
  const models = Object.entries(record(config.models) ?? {}).flatMap(([id, raw]): HarnessModel[] => {
    const name = text(record(raw)?.display);
    return measured.has(id) && name ? [{ id, name, org: text(record(raw)?.org) }] : [];
  });
  const version = text(root?.version);
  return {
    views: views.filter((view) => view.model === HARNESS_ALL || models.some((model) => model.id === view.model)),
    models,
    benchmarks,
    version: version && VERSION_PATTERN.test(version) ? version : null,
    generated_at: generated,
  };
}

/** Efforts the source measured for a model, the aggregate first. */
export function harnessEfforts(data: HarnessLeaderboardData, model: string): string[] {
  const efforts = data.views.filter((view) => view.model === model).map((view) => view.effort);
  return [...efforts.filter((effort) => effort === HARNESS_ALL), ...efforts.filter((effort) => effort !== HARNESS_ALL)];
}

/**
 * The view a URL asks for. An unknown model falls back to the aggregate over
 * all models, an unknown effort to the aggregate over the model's efforts.
 */
export function selectHarnessView(data: HarnessLeaderboardData, search: Pick<HarnessLeaderboardSearch, "model" | "effort">): HarnessView | null {
  const model = data.views.some((view) => view.model === search.model) ? search.model! : HARNESS_ALL;
  const ofModel = data.views.filter((view) => view.model === model);
  return ofModel.find((view) => view.effort === (search.effort ?? HARNESS_ALL)) ?? ofModel.find((view) => view.effort === HARNESS_ALL) ?? ofModel[0] ?? null;
}

/** Filters and orders rows for display; ranks stay the source's. A missing cost sorts last. */
export function selectHarnessRows(rows: readonly HarnessRow[], options: { query: string; sort: HarnessSort }): HarnessRow[] {
  const query = options.query.trim().toLowerCase();
  const selected = query ? rows.filter((row) => [row.id, row.name, row.vendor].some((value) => value?.toLowerCase().includes(query))) : [...rows];
  if (options.sort === "cost") {
    return selected
      .map((row, index) => ({ row, index }))
      .sort((a, b) => (a.row.cost_per_trial_usd ?? Number.POSITIVE_INFINITY) - (b.row.cost_per_trial_usd ?? Number.POSITIVE_INFINITY) || a.index - b.index)
      .map(({ row }) => row);
  }
  return selected;
}

/** URL state of the page; default values are omitted. */
export function parseHarnessLeaderboardSearch(raw: Record<string, unknown>): HarnessLeaderboardSearch {
  const q = typeof raw.q === "string" ? raw.q.trim().slice(0, MAX_QUERY_LENGTH) : "";
  const model = typeof raw.model === "string" && MODEL_ID_PATTERN.test(raw.model) ? raw.model : null;
  const effort = typeof raw.effort === "string" && EFFORT_PATTERN.test(raw.effort) ? raw.effort : null;
  return {
    ...(q ? { q } : {}),
    ...(model ? { model } : {}),
    ...(effort ? { effort } : {}),
    ...(raw.sort === "cost" ? { sort: "cost" as const } : {}),
  };
}
