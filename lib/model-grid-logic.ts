import type { LLMModel } from "@/lib/api";
import type { HomeCatalogModel } from "@/lib/home-catalog";
import { inputModalities, outputModalities, textMetricValue } from "@/lib/model-metrics";

export type SortKey =
  | "intelligence"
  | "coding"
  | "math"
  | "frontiercode"
  | "frontiermath"
  | "frontiermath_t4"
  | "agentic"
  | "cyber"
  | "gpqa"
  | "mmlu_pro"
  | "hle"
  | "livecodebench"
  | "math_500"
  | "aime_25"
  | "speed"
  | "ttft"
  | "openrouter_popular"
  | "price"
  | "input_price"
  | "output_price"
  | "cost_per_task"
  | "context"
  | "newest"
  | "name";

export type SortDirection = "asc" | "desc";

export type NormalRankingKey =
  | "intelligence"
  | "coding"
  | "math"
  | "speed"
  | "price_asc"
  | "cyber"
  | "arena"
  | "arc_agi"
  | "image"
  | "image_editing"
  | "image_arena"
  | "video"
  | "image_to_video"
  | "video_arena"
  | "tts"
  | "stt"
  | "voice"
  | "voice_dynamics"
  | "voice_agent";

/**
 * What a model does: write, draw, film, read aloud (text to speech),
 * transcribe (speech to text) or hold a conversation by voice. Each kind has
 * rankings of its own.
 */
export type ModelKind = "text" | "image" | "video" | "tts" | "stt" | "voice";

/** The kinds in display order, each with its rankings; the first is the kind's default. */
export const KIND_RANKINGS: Record<ModelKind, readonly NormalRankingKey[]> = {
  text: ["intelligence", "arena", "coding", "math", "arc_agi", "speed", "price_asc", "cyber"],
  image: ["image", "image_editing", "image_arena"],
  video: ["video", "image_to_video", "video_arena"],
  tts: ["tts"],
  stt: ["stt"],
  voice: ["voice", "voice_dynamics", "voice_agent"],
};

export function rankingKind(ranking: NormalRankingKey): ModelKind {
  const kinds = Object.keys(KIND_RANKINGS) as ModelKind[];
  return kinds.find((kind) => KIND_RANKINGS[kind].includes(ranking)) ?? "text";
}

/** Rankings where the lowest value leads: a price, an error rate. */
export function isLowestFirstRanking(ranking: NormalRankingKey): boolean {
  return ranking === "price_asc" || ranking === "stt";
}

export type WeightAccessFilter = "all" | "open" | "closed";

export type CategoryFilter =
  | "all"
  | "new"
  | "stealth"
  | "text"
  | "image"
  | "embeddings"
  | "audio"
  | "video"
  | "rerank"
  | "speech"
  | "transcription"
  | "voice"
  | "decisions";

type ModelComparator<T> = (left: T, right: T) => number;

function descendingMetric<T>(
  getValue: (item: T) => number | null | undefined,
): ModelComparator<T> {
  return (left, right) => (getValue(right) ?? -1) - (getValue(left) ?? -1);
}

function ascendingMetric<T>(
  getValue: (item: T) => number | null | undefined,
): ModelComparator<T> {
  return (left, right) =>
    (getValue(left) ?? Number.POSITIVE_INFINITY) -
    (getValue(right) ?? Number.POSITIVE_INFINITY);
}

function sortablePrice(model: LLMModel): number | null {
  if (model.pricing.price_1m_blended_3_to_1 !== null) {
    return model.pricing.price_1m_blended_3_to_1;
  }
  const prices = (model.pricing.openrouter_display_prices ?? [])
    .map((row) => row.price)
    .filter((price): price is number => Number.isFinite(price));
  return prices.length > 0 ? Math.min(...prices) : null;
}

function releaseTime(model: LLMModel): number | null {
  if (!model.release_date) return null;
  const time = Date.parse(model.release_date);
  return Number.isFinite(time) ? time : null;
}

const ADVANCED_EVALUATION_SORT_KEYS = {
  intelligence: "artificial_analysis_intelligence_index",
  coding: "artificial_analysis_coding_index",
  math: "artificial_analysis_math_index",
  frontiercode: "frontiercode_2_0",
  frontiermath: "frontiermath_tiers_1_3",
  frontiermath_t4: "frontiermath_tier_4",
  agentic: "agentic_index",
  cyber: "cyber_index",
  gpqa: "gpqa",
  mmlu_pro: "mmlu_pro",
  hle: "hle",
  livecodebench: "livecodebench",
  math_500: "math_500",
  aime_25: "aime_25",
} as const satisfies Partial<Record<SortKey, string>>;

type NumericSortKey = Exclude<SortKey, "name">;

const ADVANCED_SORT_VALUES: Record<NumericSortKey, (model: LLMModel) => number | null | undefined> = {
  ...(Object.fromEntries(
    Object.entries(ADVANCED_EVALUATION_SORT_KEYS).map(([key, evaluation]) => [
      key,
      (model: LLMModel) => textMetricValue(model, evaluation),
    ]),
  ) as Record<keyof typeof ADVANCED_EVALUATION_SORT_KEYS, (model: LLMModel) => number | null>),
  speed: (model) => model.median_output_tokens_per_second,
  ttft: (model) => model.median_time_to_first_token_seconds,
  openrouter_popular: (model) => model.openrouter_weekly_rank,
  price: sortablePrice,
  input_price: (model) => model.pricing.price_1m_input_tokens,
  output_price: (model) => model.pricing.price_1m_output_tokens,
  cost_per_task: (model) => model.intelligence_index_cost_per_task_usd,
  context: (model) => model.context_window_tokens,
  newest: releaseTime,
};

/**
 * Direction applied when a sort is first chosen: the best value first, so
 * scores, speed, context and dates descend while latency, price, popularity
 * rank and names ascend.
 */
export const DEFAULT_SORT_DIRECTION: Record<SortKey, SortDirection> = {
  intelligence: "desc",
  coding: "desc",
  math: "desc",
  frontiercode: "desc",
  frontiermath: "desc",
  frontiermath_t4: "desc",
  agentic: "desc",
  cyber: "desc",
  gpqa: "desc",
  mmlu_pro: "desc",
  hle: "desc",
  livecodebench: "desc",
  math_500: "desc",
  aime_25: "desc",
  speed: "desc",
  ttft: "asc",
  openrouter_popular: "asc",
  price: "asc",
  input_price: "asc",
  output_price: "asc",
  cost_per_task: "asc",
  context: "desc",
  newest: "desc",
  name: "asc",
};

/** The sort value of a model, or null when the model has no such measurement. */
export function advancedSortValue(model: LLMModel, key: SortKey): number | null {
  if (key === "name") return null;
  const value = ADVANCED_SORT_VALUES[key](model);
  return value != null && Number.isFinite(value) ? value : null;
}

const byIntelligence = descendingMetric<LLMModel>((model) =>
  textMetricValue(model, "artificial_analysis_intelligence_index"),
);

/**
 * Sorts the Advanced catalogue in either direction. Models without the chosen
 * measurement always come last, and ties fall back to the Intelligence Index,
 * then the name, so the order is stable whatever the source order.
 */
export function sortAdvancedModels(
  models: LLMModel[],
  key: SortKey,
  direction: SortDirection = DEFAULT_SORT_DIRECTION[key],
): LLMModel[] {
  const sign = direction === "asc" ? 1 : -1;
  if (key === "name") {
    return [...models].sort((left, right) => sign * left.name.localeCompare(right.name));
  }
  const values = new Map(models.map((model) => [model, advancedSortValue(model, key)]));
  return [...models].sort((left, right) => {
    const a = values.get(left) ?? null;
    const b = values.get(right) ?? null;
    if (a === null || b === null) {
      if (a !== b) return a === null ? 1 : -1;
    } else if (a !== b) {
      return sign * (a - b);
    }
    return byIntelligence(left, right) || left.name.localeCompare(right.name);
  });
}

function homeMetric(
  model: HomeCatalogModel,
  key: keyof HomeCatalogModel["evaluations"],
): number | null {
  return model.evaluations[key] ?? null;
}

/** The Artificial Analysis measurement behind each ranking of images, video and speech. */
export const MEDIA_RANKING_KEYS = {
  image: "artificial_analysis_media_text_to_image_elo",
  image_editing: "artificial_analysis_media_image_editing_elo",
  video: "artificial_analysis_media_text_to_video_elo",
  image_to_video: "artificial_analysis_media_image_to_video_elo",
  tts: "artificial_analysis_media_text_to_speech_elo",
  stt: "artificial_analysis_media_speech_to_text_wer",
  voice: "artificial_analysis_media_speech_to_speech_bba",
  voice_dynamics: "artificial_analysis_media_speech_to_speech_fdb",
  voice_agent: "artificial_analysis_media_speech_to_speech_tau_voice",
} as const satisfies Partial<Record<NormalRankingKey, keyof HomeCatalogModel["evaluations"]>>;

export type MediaRankingKey = keyof typeof MEDIA_RANKING_KEYS;

/**
 * Rankings that follow a leaderboard other than Artificial Analysis's: the
 * score the source publishes, and the page here that shows the whole board.
 */
export const BENCHMARK_RANKING_KEYS = {
  arena: "lmarena_text",
  arc_agi: "arc_agi_2",
  image_arena: "lmarena_text_to_image",
  video_arena: "lmarena_text_to_video",
} as const satisfies Partial<Record<NormalRankingKey, keyof HomeCatalogModel["evaluations"]>>;

export type BenchmarkRankingKey = keyof typeof BENCHMARK_RANKING_KEYS;

/** The benchmark page behind each ranking that names its benchmark. */
export const RANKING_BENCHMARK_PAGES = {
  coding: "/benchmarks/frontiercode",
  math: "/benchmarks/frontiermath",
  arena: "/benchmarks/lmarena",
  arc_agi: "/benchmarks/arc-agi",
  image_arena: "/benchmarks/lmarena?board=text_to_image",
  video_arena: "/benchmarks/lmarena?board=text_to_video",
} as const satisfies Partial<Record<NormalRankingKey, string>>;

export function hasBenchmarkPage(ranking: NormalRankingKey): ranking is keyof typeof RANKING_BENCHMARK_PAGES {
  return Object.hasOwn(RANKING_BENCHMARK_PAGES, ranking);
}

export function isMediaRanking(ranking: NormalRankingKey): ranking is MediaRankingKey {
  return Object.hasOwn(MEDIA_RANKING_KEYS, ranking);
}

const NORMAL_RANKING_VALUES: Record<
  NormalRankingKey,
  (model: HomeCatalogModel) => number | null
> = {
  intelligence: (model) =>
    homeMetric(model, "artificial_analysis_intelligence_index"),
  // AA no longer publishes its Coding and Math indices for new models, so
  // these rankings follow benchmarks that are still run on current releases.
  coding: (model) => homeMetric(model, "frontiercode_2_0"),
  math: (model) => homeMetric(model, "frontiermath_tiers_1_3"),
  speed: (model) => model.median_output_tokens_per_second ?? null,
  price_asc: (model) => model.pricing.price_1m_blended_3_to_1 ?? null,
  cyber: (model) => homeMetric(model, "cyber_index"),
  ...(Object.fromEntries(
    Object.entries(BENCHMARK_RANKING_KEYS).map(([ranking, key]) => [
      ranking,
      (model: HomeCatalogModel) => homeMetric(model, key),
    ]),
  ) as Record<BenchmarkRankingKey, (model: HomeCatalogModel) => number | null>),
  ...(Object.fromEntries(
    Object.entries(MEDIA_RANKING_KEYS).map(([ranking, key]) => [
      ranking,
      (model: HomeCatalogModel) => homeMetric(model, key),
    ]),
  ) as Record<MediaRankingKey, (model: HomeCatalogModel) => number | null>),
};

const NORMAL_MODEL_COMPARATORS = Object.fromEntries(
  (Object.keys(NORMAL_RANKING_VALUES) as NormalRankingKey[]).map((ranking) => [
    ranking,
    (isLowestFirstRanking(ranking) ? ascendingMetric : descendingMetric)(NORMAL_RANKING_VALUES[ranking]),
  ]),
) as Record<NormalRankingKey, ModelComparator<HomeCatalogModel>>;

export function sortHomeModels(
  models: HomeCatalogModel[],
  key: NormalRankingKey,
): HomeCatalogModel[] {
  return [...models].sort(NORMAL_MODEL_COMPARATORS[key]);
}

export function hasNormalRankingValue(
  model: HomeCatalogModel,
  key: NormalRankingKey,
): boolean {
  const value = normalRankingValue(model, key);
  return value !== null && Number.isFinite(value);
}

export function normalRankingValue(
  model: HomeCatalogModel,
  key: NormalRankingKey,
): number | null {
  return NORMAL_RANKING_VALUES[key](model);
}

export function matchesSearch(
  model: Pick<HomeCatalogModel, "name" | "slug" | "model_creator" | "search_aliases" | "stealth_history">,
  query: string,
): boolean {
  if (!query) return true;
  const normalize = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const tokens = normalize(query).split(/\s+/).filter(Boolean);
  const haystack = [
    model.name.toLowerCase(),
    model.model_creator.name.toLowerCase(),
    model.slug,
    ...(model.search_aliases ?? []),
    ...(model.stealth_history ?? []).flatMap((row) => [row.id, row.name]),
  ].map(normalize).join(" ");
  return tokens.every((token) => haystack.includes(token));
}

export function matchesWeightAccess(
  isOpenWeights: boolean,
  filter: WeightAccessFilter,
): boolean {
  if (filter === "all") return true;
  return filter === "open" ? isOpenWeights : !isOpenWeights;
}

const NEW_MODELS_DAYS = 30;
const CATEGORY_MODALITIES: Partial<
  Record<CategoryFilter, readonly string[]>
> = {
  text: ["text"],
  image: ["image"],
  audio: ["audio", "speech"],
  video: ["video"],
  embeddings: ["embeddings"],
  rerank: ["rerank"],
  speech: ["speech"],
  transcription: ["transcription"],
  decisions: ["decisions"],
};

export function matchesCategory(
  model: LLMModel,
  category: CategoryFilter,
): boolean {
  if (category === "all") return true;
  if (category === "stealth") return Boolean(model.is_stealth || model.stealth_history?.length);
  if (category === "new") {
    if (!model.release_date) return false;
    const age = Date.now() - new Date(model.release_date).getTime();
    return age <= NEW_MODELS_DAYS * 24 * 60 * 60 * 1_000;
  }
  const output = outputModalities(model);
  if (category === "voice") {
    // A conversation by voice: the model listens and answers out loud.
    const input = inputModalities(model);
    return (output.has("speech") || output.has("audio")) && (input.has("audio") || input.has("speech"));
  }
  return CATEGORY_MODALITIES[category]?.some((modality) => output.has(modality)) ?? false;
}

export interface CatalogThresholds {
  minScore: number | null;
  maxPrice: number | null;
  minContext: number | null;
  minSpeed: number | null;
  reasoning: "all" | "yes" | "no";
}

/**
 * Advanced thresholds. A model without the measured value never passes an
 * active threshold: an unknown price is not "under $1".
 */
export function matchesThresholds(model: LLMModel, thresholds: CatalogThresholds): boolean {
  const { minScore, maxPrice, minContext, minSpeed, reasoning } = thresholds;
  if (minScore !== null) {
    const score = textMetricValue(model, "artificial_analysis_intelligence_index");
    if (score === null || score < minScore) return false;
  }
  if (maxPrice !== null) {
    const price = model.pricing.price_1m_blended_3_to_1;
    if (price == null || price > maxPrice) return false;
  }
  if (minContext !== null && (model.context_window_tokens == null || model.context_window_tokens < minContext)) return false;
  if (minSpeed !== null && (model.median_output_tokens_per_second == null || model.median_output_tokens_per_second < minSpeed)) return false;
  if (reasoning === "yes" && !model.reasoning_model) return false;
  if (reasoning === "no" && model.reasoning_model) return false;
  return true;
}
