import type { HomeCatalogModel } from "@/lib/home-catalog";

export type SortDirection = "asc" | "desc";

/** Les mesures de la catégorie « Computer use » ; la première est celle qui s'ouvre avec l'onglet. */
export const COMPUTER_USE_RANKINGS = ["computer_use", "computer_use_osworld", "computer_use_osworld2"] as const;
export type ComputerUseRanking = (typeof COMPUTER_USE_RANKINGS)[number];

export function isComputerUseRanking(ranking: string): ranking is ComputerUseRanking {
  return (COMPUTER_USE_RANKINGS as readonly string[]).includes(ranking);
}

export type NormalRankingKey =
  | "intelligence"
  | "coding"
  | "math"
  | "speed"
  | "price_asc"
  | "cyber"
  | ComputerUseRanking
  | "special"
  | "image"
  | "image_editing"
  | "video"
  | "image_to_video"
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

export type RankingTab = Exclude<NormalRankingKey, ComputerUseRanking> | "computer_use";

/** The kinds in display order, each with its rankings; the first is the kind's default. */
export const KIND_RANKINGS: Record<ModelKind, readonly RankingTab[]> = {
  text: ["intelligence", "coding", "math", "speed", "price_asc", "cyber", "computer_use", "special"],
  image: ["image", "image_editing"],
  video: ["video", "image_to_video"],
  tts: ["tts"],
  stt: ["stt"],
  voice: ["voice", "voice_dynamics", "voice_agent"],
};

/** L'onglet qui porte un classement : les mesures du computer use partagent le leur. */
export function rankingTab(ranking: NormalRankingKey): RankingTab {
  return isComputerUseRanking(ranking) ? "computer_use" : ranking;
}

export function rankingKind(ranking: NormalRankingKey): ModelKind {
  const kinds = Object.keys(KIND_RANKINGS) as ModelKind[];
  return kinds.find((kind) => KIND_RANKINGS[kind].includes(rankingTab(ranking))) ?? "text";
}

/** Rankings where the lowest value leads: a price, an error rate. */
export function isLowestFirstRanking(ranking: NormalRankingKey): boolean {
  return ranking === "price_asc" || ranking === "stt";
}

export type WeightAccessFilter = "all" | "open" | "closed";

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
} as const;

export type MediaRankingKey = keyof typeof MEDIA_RANKING_KEYS;

/** Only these raw measurements need to travel with the home ranking. */
export const RANKING_EVALUATIONS = {
  coding: "frontiercode_2_0",
  math: "frontiermath_tiers_1_3",
  cyber: "cyber_index",
  ...MEDIA_RANKING_KEYS,
} as const satisfies Partial<Record<NormalRankingKey, string>>;

/** The benchmark page behind each ranking that names its benchmark. */
export const RANKING_BENCHMARK_PAGES = {
  intelligence: "/benchmarks/benchsift-score",
  coding: "/benchmarks/frontiercode",
  math: "/benchmarks/frontiermath",
  computer_use: "/benchmarks/cua-driver-bench?os=linux&driver=cua-driver",
  computer_use_osworld: "/benchmarks/cua-speedrun",
  computer_use_osworld2: "/benchmarks/cua-speedrun?board=osworld2",
} as const satisfies Partial<Record<NormalRankingKey, string>>;

/** Où voir des tâches de chaque classement de computer use. */
export const COMPUTER_USE_EXAMPLE_PAGES: Record<ComputerUseRanking, string> = {
  computer_use: "/benchmarks/cua-driver-bench#examples",
  computer_use_osworld: "/benchmarks/cua-speedrun#examples",
  // Ses 52 tâches viennent d'OSWorld 2.0, qui en publie les captures.
  computer_use_osworld2: "/benchmarks/osworld#examples",
};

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
  // Le classement général suit le score BenchSift, qui combine plusieurs sources indépendantes.
  intelligence: (model) => model.benchsift_score ?? null,
  speed: (model) => model.median_output_tokens_per_second ?? null,
  price_asc: (model) => model.pricing.price_1m_blended_3_to_1 ?? null,
  computer_use: (model) => model.computer_use?.computer_use ?? null,
  computer_use_osworld: (model) => model.computer_use?.computer_use_osworld ?? null,
  computer_use_osworld2: (model) => model.computer_use?.computer_use_osworld2 ?? null,
  // Les modèles à part (accès restreint) ne sont pas classés : ils sont listés,
  // les plus récents d'abord, sans rang.
  special: (model) => (model.access_restriction ? (model.release_date ? Date.parse(model.release_date) : 0) : null),
  ...(Object.fromEntries(
    Object.entries(RANKING_EVALUATIONS).map(([ranking, key]) => [
      ranking,
      (model: HomeCatalogModel) => model.evaluations[key] ?? null,
    ]),
  ) as Record<keyof typeof RANKING_EVALUATIONS, (model: HomeCatalogModel) => number | null>),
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
