/*
 * The short analysis that opens a model page: where the model stands out,
 * how its price and speed place it, and what to take away. Every figure is a
 * rank or a value computed from sourced measurements; a clause whose figure
 * is not published is left out. Client-safe.
 */
import type { AnalysisIndexKey, Translations } from "./i18n";
import type { LLMModel } from "./model-types";
import { metricRanks, type MetricRank, type RankedMetric } from "./model-insights";
import { isOpenWeightsModel } from "./model-metrics";

/** A benchmark counts as a strength only when enough models are measured on it. */
const MIN_FIELD = 10;
/** Best placements named in the analysis. */
const STRENGTHS = 2;
const TOP_QUARTER = 0.25;
/** OpenRouter's weekly ranks the takeaway mentions. */
const POPULAR_RANK = 50;

/** Ranked metrics that are not benchmarks: they place the model, they are not its results. */
const NOT_BENCHMARKS = new Set<string>(["speed", "ttft", "price", "context", "cost_per_task"]);

export type Third = "low" | "mid" | "high";

export interface AnalysisStrength extends MetricRank {
  key: RankedMetric;
}

export interface ModelAnalysis {
  /** Best placements first; at most two. */
  strengths: AnalysisStrength[];
  /** Price per million tokens: blended 3:1 when published, else the output price. */
  price: { basis: "blended" | "output"; value: number; third: Third; total: number } | null;
  /** Output speed in tokens per second. */
  speed: { value: number; third: Third; total: number } | null;
  /** OpenRouter's weekly usage rank, when it is among the first 50. */
  popularRank: number | null;
  openWeights: boolean;
  /** Rank on the Intelligence Index, the overall measure the page's header leads with. */
  overall: MetricRank | null;
}

function finite(value: number | null | undefined): number | null {
  return value != null && Number.isFinite(value) ? value : null;
}

/** Third of a best-first ranking a rank falls in: "low" is the best third. */
function third({ rank, total }: MetricRank): Third {
  const share = rank / total;
  return share <= 1 / 3 ? "low" : share > 2 / 3 ? "high" : "mid";
}

/** Values per field, lowest first; built once per catalogue snapshot. */
const ascending = new WeakMap<LLMModel[], Map<string, number[]>>();

function sortedValues(models: LLMModel[], field: string, value: (model: LLMModel) => number | null): number[] {
  let tables = ascending.get(models);
  if (!tables) ascending.set(models, (tables = new Map()));
  let values = tables.get(field);
  if (!values) {
    values = models.flatMap((model) => {
      const v = value(model);
      return v === null || v <= 0 ? [] : [v];
    }).sort((a, b) => a - b);
    tables.set(field, values);
  }
  return values;
}

/** Rank of a value in a lowest-first list; ties share the best rank. */
function lowestFirstRank(values: number[], value: number): MetricRank {
  let low = 0;
  let high = values.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (values[mid] < value) low = mid + 1;
    else high = mid;
  }
  return { rank: low + 1, total: values.length };
}

const blended = (model: LLMModel) => finite(model.pricing.price_1m_blended_3_to_1);
const output = (model: LLMModel) => finite(model.pricing.price_1m_output_tokens);
const speedOf = (model: LLMModel) => finite(model.median_output_tokens_per_second);

function pricePosition(models: LLMModel[], model: LLMModel): ModelAnalysis["price"] {
  for (const [basis, read] of [["blended", blended], ["output", output]] as const) {
    const value = read(model);
    if (value === null || value <= 0) continue;
    const values = sortedValues(models, basis, read);
    if (values.length < MIN_FIELD) continue;
    const rank = lowestFirstRank(values, value);
    return { basis, value, third: third(rank), total: rank.total };
  }
  return null;
}

function speedPosition(models: LLMModel[], model: LLMModel): ModelAnalysis["speed"] {
  const value = speedOf(model);
  if (value === null || value <= 0) return null;
  const values = sortedValues(models, "speed", speedOf);
  if (values.length < MIN_FIELD) return null;
  // Faster is better: the rank counts the faster models, ties sharing the best rank.
  let low = 0;
  let high = values.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (values[mid] <= value) low = mid + 1;
    else high = mid;
  }
  const rank = { rank: values.length - low + 1, total: values.length };
  return { value, third: third(rank), total: rank.total };
}

/**
 * The analysis of a model against the whole catalogue, or null when it has
 * nothing to say: no benchmark measured among enough models, or neither a
 * price nor a speed to place it.
 */
export function modelAnalysis(
  models: LLMModel[],
  model: LLMModel,
  ranks: Partial<Record<RankedMetric, MetricRank>> = metricRanks(models, model),
): ModelAnalysis | null {
  const strengths = (Object.entries(ranks) as Array<[RankedMetric, MetricRank | undefined]>)
    .flatMap(([key, rank]) => (rank && !NOT_BENCHMARKS.has(key) && rank.total >= MIN_FIELD ? [{ key, ...rank }] : []))
    .sort((a, b) => a.rank / a.total - b.rank / b.total || b.total - a.total || a.key.localeCompare(b.key))
    .slice(0, STRENGTHS)
    // A second placement is named beside a top-quarter one only if it is in the top quarter too.
    .filter((strength, index, all) => index === 0 || all[0].rank / all[0].total > TOP_QUARTER || strength.rank / strength.total <= TOP_QUARTER);
  const price = pricePosition(models, model);
  const speed = speedPosition(models, model);
  if (!strengths.length || (!price && !speed)) return null;
  const weekly = model.openrouter_weekly_rank;
  return {
    strengths,
    price,
    speed,
    popularRank: typeof weekly === "number" && weekly > 0 && weekly <= POPULAR_RANK ? weekly : null,
    openWeights: isOpenWeightsModel(model),
    overall: ranks.artificial_analysis_intelligence_index ?? null,
  };
}

function level({ rank, total }: MetricRank): "leading" | "strong" | "average" {
  const share = rank / total;
  return share <= 0.1 ? "leading" : share <= TOP_QUARTER ? "strong" : "average";
}

/** How the best placement reads: among the very best, in the top quarter, or neither. */
export function placement(analysis: ModelAnalysis): "leading" | "strong" | "average" {
  return level(analysis.strengths[0]);
}

/**
 * The verdict of the takeaway: the Intelligence Index when the model has a
 * score, so that one strong benchmark never outweighs the overall measure.
 */
export function standing(analysis: ModelAnalysis): "leading" | "strong" | "average" {
  return level(analysis.overall ?? analysis.strengths[0]);
}

/** Label of a benchmark key on the model page: "GPQA Diamond", "Multilingual AA". */
export function benchmarkLabel(key: string, t: Translations): string {
  const labels = t.benchmarks as unknown as Record<string, string>;
  return labels[key === "multilingual_aa" ? "multilingual" : key] ?? key;
}

/** "artificial_analysis_legal_index" → the "legal" label. */
export function capabilityLabel(key: string, t: Translations): string {
  return benchmarkLabel(key.replace(/^artificial_analysis_/, "").replace(/_index$/, ""), t);
}

/** How a ranked benchmark reads inside the analysis's sentences. */
export function analysisLabel(key: RankedMetric, t: Translations): string {
  const copy = t.seoContent.modelAnalysis;
  if (key in copy.indexes) return copy.indexes[key as AnalysisIndexKey];
  if (/^artificial_analysis_.+_index$/.test(key)) return copy.capability(capabilityLabel(key, t));
  return benchmarkLabel(key, t);
}
