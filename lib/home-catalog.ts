import { benchSiftFamilyScores } from "@/lib/benchsift-score";
import type { LLMModel, ModelCreator, Pricing } from "@/lib/api";
import { modelAccessRestriction, type ModelAccessRestriction } from "@/lib/model-availability";
import { modelExamples } from "@/lib/model-examples";
import { modelKind, type CatalogueModelKind } from "@/lib/model-kind";
import { isOpenWeightsModel, textMetricValue } from "@/lib/model-metrics";
import { modelReleaseTime } from "@/lib/model-release";
import { collapseReasoningVariants } from "@/lib/model-reasoning";
import { hasNormalRankingValue, RANKING_EVALUATIONS, sortHomeModels } from "@/lib/model-grid-logic";
import type { SourcedRanking } from "@/lib/catalogue-sources";
import type { ComputerUseScores } from "@/lib/computer-use-ranking";

const HOME_EVALUATION_KEYS = Object.values(RANKING_EVALUATIONS);

/** Rows of the default ranking sent with the first render; the rest loads after hydration. */
export const HOME_PREVIEW_SIZE = 20;

/**
 * The preview and full catalogue use the same compact rows. Missing values
 * are omitted and flags are present only when true.
 */
export interface HomeCatalogModel {
  name: string;
  slug: string;
  model_creator: Pick<ModelCreator, "name" | "slug">;
  evaluations: Partial<Record<(typeof HOME_EVALUATION_KEYS)[number], number>>;
  pricing: Partial<Pick<Pricing, "price_1m_blended_3_to_1">>;
  median_output_tokens_per_second?: number;
  context_window_tokens?: number;
  release_date?: string;
  is_open_weights?: true;
  /** What the model produces; omitted for a text model, by far the most common. */
  kind?: Exclude<CatalogueModelKind, "text">;
  /** Its creator publishes examples the site shows. */
  has_examples?: true;
  reasoning_model?: true;
  is_stealth?: true;
  /** Present when Artificial Analysis marks the model as not publicly available. */
  access_restriction?: ModelAccessRestriction;
  search_aliases?: LLMModel["search_aliases"];
  stealth_history?: LLMModel["stealth_history"];
  provider_icon_url?: string;
  /** Score BenchSift (lib/benchsift-score.ts), quand au moins une source a mesuré le modèle. */
  benchsift_score?: number;
  /** Meilleur résultat du modèle par benchmark de computer use (lib/computer-use-ranking.ts). */
  computer_use?: ComputerUseScores;
}

export interface LatestModelSummary {
  slug: string;
  name: string;
  providerSlug: string;
  providerIconUrl?: string | null;
}

export interface HomeCatalogData {
  count: number;
  models: HomeCatalogModel[];
  /**
   * Cyber Index ranking rows. AA measures one configuration per model, not
   * always the one a collapsed family shows, so these rows stay uncollapsed.
   */
  cyberModels: HomeCatalogModel[];
  latestModels: LatestModelSummary[];
  /**
   * Set when `models` holds only the top of the default ranking, as sent
   * with the first render: the length of the full ranking, for its counts.
   */
  previewOf?: number;
  /** When the catalogue was last refreshed, ISO 8601. */
  updatedAt?: string | null;
  /** Rankings whose source did not answer the latest refresh, with the date of the scores kept (ISO 8601). */
  carriedScores?: Partial<Record<SourcedRanking, string>>;
}

function latestModelSummaries(models: LLMModel[], limit = 3): LatestModelSummary[] {
  return models
    .map((model, index) => ({ model, index, time: modelReleaseTime(model) }))
    .filter((entry) => Number.isFinite(entry.time))
    .sort((a, b) => b.time - a.time || a.index - b.index)
    .slice(0, limit)
    .map(({ model }) => ({
      slug: model.slug,
      name: model.name,
      providerSlug: model.model_creator.slug,
      providerIconUrl: model.provider_icon_url,
    }));
}

export function buildHomeCatalogData(models: LLMModel[], computerUse?: ReadonlyMap<string, ComputerUseScores>): HomeCatalogData {
  const catalogModels = collapseReasoningVariants(models);
  const scores = benchSiftFamilyScores(models);
  const creators = new Map<string, Pick<ModelCreator, "name" | "slug">>();
  const compact = (model: LLMModel) => {
    const creatorSlug = model.model_creator.slug;
    let creator = creators.get(creatorSlug);
    if (!creator) {
      creator = {
        name: model.model_creator.name,
        slug: creatorSlug,
      };
      creators.set(creatorSlug, creator);
    }

    const row = compactModel(model, creator);
    const score = scores.get(model.slug);
    if (score) row.benchsift_score = score.score;
    const computer = computerUse?.get(model.slug);
    if (computer) row.computer_use = computer;
    return row;
  };

  return {
    count: catalogModels.length,
    latestModels: latestModelSummaries(catalogModels),
    models: catalogModels.map(compact),
    cyberModels: models.filter((model) => textMetricValue(model, "cyber_index") !== null).map(compact),
  };
}

function present<T>(value: T | null | undefined): value is T {
  return value !== null && value !== undefined && (typeof value !== "number" || Number.isFinite(value));
}

/** Copies only the values a row can show; a missing one stays absent, never zero. */
function compactModel(model: LLMModel, creator: Pick<ModelCreator, "name" | "slug">): HomeCatalogModel {
  const row: HomeCatalogModel = {
    name: model.name,
    slug: model.slug,
    model_creator: creator,
    evaluations: {},
    pricing: {},
  };
  for (const key of HOME_EVALUATION_KEYS) {
    const value = model.evaluations[key];
    if (typeof value === "number" && present(value)) row.evaluations[key] = value;
  }
  if (present(model.pricing.price_1m_blended_3_to_1)) row.pricing.price_1m_blended_3_to_1 = model.pricing.price_1m_blended_3_to_1;
  if (present(model.median_output_tokens_per_second)) row.median_output_tokens_per_second = model.median_output_tokens_per_second;
  if (present(model.context_window_tokens)) row.context_window_tokens = model.context_window_tokens;
  if (model.release_date) row.release_date = model.release_date;
  if (isOpenWeightsModel(model)) row.is_open_weights = true;
  const kind = modelKind(model);
  if (kind !== "text") row.kind = kind;
  if (modelExamples(model)) row.has_examples = true;
  if (model.reasoning_model) row.reasoning_model = true;
  if (model.is_stealth) row.is_stealth = true;
  const restriction = modelAccessRestriction(model);
  if (restriction) row.access_restriction = restriction;
  if (model.search_aliases?.length) row.search_aliases = model.search_aliases;
  if (model.stealth_history?.length) row.stealth_history = model.stealth_history;
  if (model.provider_icon_url) row.provider_icon_url = model.provider_icon_url;
  return row;
}

/**
 * The first render shows the leaders by BenchSift score. Ranks stay
 * global because these are the first rows of the same ranking.
 */
export function homeCatalogPreview(data: HomeCatalogData, size = HOME_PREVIEW_SIZE): HomeCatalogData {
  const ranked = sortHomeModels(
    data.models.filter((model) => hasNormalRankingValue(model, "intelligence")),
    "intelligence",
  );
  return {
    count: data.count,
    latestModels: data.latestModels,
    models: ranked.slice(0, size),
    cyberModels: [],
    previewOf: ranked.length,
  };
}
