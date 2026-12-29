import type { Evaluations, LLMModel, ModelCreator, Pricing } from "@/lib/api";
import { createEmptyEvaluations } from "@/lib/model-metrics";
import {
  getCanonicalCreatorSlug,
  getCreatorDisplayName,
} from "@/lib/provider-map";
import { huggingFaceRepoIdFromUrl, isUpstreamModelSlug, isUpstreamName } from "./upstream-ids";
import { own } from "./own";

export const AA_LANGUAGE_MODELS_ENDPOINT = "/language/models/free";
export const AA_LANGUAGE_MODELS_PRO_ENDPOINT = "/language/models";

export interface AAPagination {
  page: number;
  page_size: number;
  total_pages: number;
  has_more: boolean;
}

export interface AAApiEnvelope<T> {
  data: T;
  pagination?: AAPagination;
  tier?: "free" | "pro" | "commercial";
}

export interface AAV2LanguageModel {
  id?: unknown;
  name?: unknown;
  slug?: unknown;
  release_date?: unknown;
  model_creator?: {
    id?: unknown;
    name?: unknown;
    slug?: unknown;
  };
  reasoning_model?: unknown;
  evaluations?: unknown;
  artificial_analysis_intelligence_index_cost?: {
    total_cost?: unknown;
    cost_per_task?: { total_cost?: unknown };
  };
  artificial_analysis_intelligence_index_token_counts?: {
    output_tokens?: unknown;
  };
  pricing?: unknown;
  performance?: unknown;
  performance_v3?: unknown;
  context_window_tokens?: unknown;
  parameters?: {
    total?: unknown;
    active?: unknown;
  };
  modalities?: {
    input?: Record<string, unknown>;
    output?: Record<string, unknown>;
  };
  licensing?: {
    is_open_weights?: unknown;
  };
  huggingface_url?: unknown;
  openrouter_api_id?: unknown;
}

type FetchAAPage<T> = (endpoint: string) => Promise<AAApiEnvelope<T[]>>;

const EVALUATION_ALIASES: Readonly<Record<string, string>> = {
  artificial_analysis_agentic_index: "agentic_index",
  artificial_analysis_multilingual_index: "multilingual_aa",
  aa_briefcase_elo: "aa_briefcase",
  aa_lcr: "lcr",
  aa_omniscience_accuracy: "omniscience",
  aa_omniscience_non_hallucination_rate: "omniscience_non_hallucination",
  gdpval_aa_elo: "gdpval",
  frontiercode_v2_0: "frontiercode_2_0",
  gdpval_aa_normalized: "gdpval_normalized",
  gpqa_diamond: "gpqa",
  mlcr_overall: "mlcr_aa",
  tau2_telecom: "tau2",
  aa_analyst_agent: "analyst_agent_aa",
  apex_agents_aa: "apex_agents",
  code2video_aa_elo: "code2video_aa",
  mka_climb_wsr: "mka_aa",
};

/** The API names no version for these; AA runs the one the catalogue key states. */
const CURRENT_VERSIONS: Readonly<Record<string, string>> = {
  automationbench_aa: "automationbench_aa_v1_5",
  gdp_pdf: "gdp_pdf_v1_1",
};

/**
 * Fields the API sends without saying which version they hold, while AA's own
 * page publishes the current version for every model it ran: the page is read
 * instead (`AA_EVALUATION_PAGES`).
 */
const READ_FROM_PAGE: ReadonlySet<string> = new Set(["vials_aa"]);

/** Fields that are no benchmark score of the model, or that another source of the catalogue already gives with its detail. */
const LEFT_OUT_EVALUATIONS =
  /^(?:artificial_analysis_(?:cyber|openness)_index|cwe_bench_aa|deepsecbench_aa|cybergym_e2e_aa)(?:_refusal_rate)?$|^aa_personalitybench_|^atlas_finance_aa_rubric_score$/;

/**
 * The evaluations of a cached model under today's keys: caches written before
 * a field of the API was known hold it under the API's own name.
 */
export function normaliseCachedEvaluations(evaluations: Evaluations): Evaluations {
  if (!Object.keys(evaluations).some((key) => Object.hasOwn(EVALUATION_ALIASES, key) || LEFT_OUT_EVALUATIONS.test(key))) return evaluations;
  const next = { ...evaluations };
  for (const [key, value] of Object.entries(evaluations)) {
    const alias = Object.hasOwn(EVALUATION_ALIASES, key) ? EVALUATION_ALIASES[key] : null;
    if (!alias && !LEFT_OUT_EVALUATIONS.test(key)) continue;
    delete next[key];
    if (alias) next[alias] ??= value;
  }
  return next;
}

function endpointForPage(endpoint: string, page: number): string {
  const url = new URL(endpoint, "https://artificialanalysis.ai");
  url.searchParams.set("page", String(page));
  return `${url.pathname}${url.search}`;
}

const MAX_AA_PAGES = 500;

export async function collectAAPaginatedData<T>(
  endpoint: string,
  firstPage: AAApiEnvelope<T[]>,
  fetchPage: FetchAAPage<T>,
): Promise<T[]> {
  const rows = [...firstPage.data];
  const pagination = firstPage.pagination;
  if (!pagination?.has_more) return rows;
  if (pagination.total_pages > MAX_AA_PAGES) throw new Error("Artificial Analysis announced too many pages");

  if (
    !Number.isSafeInteger(pagination.page) ||
    !Number.isSafeInteger(pagination.total_pages) ||
    pagination.page < 1 ||
    pagination.total_pages < pagination.page
  ) {
    throw new Error("Artificial Analysis returned invalid pagination metadata");
  }

  for (let page = pagination.page + 1; page <= pagination.total_pages; page += 1) {
    const response = await fetchPage(endpointForPage(endpoint, page));
    if (!Array.isArray(response.data)) {
      throw new Error(`Artificial Analysis page ${page} did not return an array`);
    }
    if (!response.data.length) break;
    rows.push(...response.data);
  }

  return rows;
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function optionalFiniteNumber(value: unknown): number | undefined {
  const parsed = finiteNumber(value);
  return parsed === null ? undefined : parsed;
}

function optionalBoolean(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : undefined;
}

function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normaliseCreator(raw: AAV2LanguageModel["model_creator"]): ModelCreator | null {
  const name = optionalString(raw?.name);
  if (!name) return null;

  const sourceSlug = optionalString(raw?.slug);
  const slug = getCanonicalCreatorSlug(
    slugify(sourceSlug ?? name) || "unknown",
  );
  return {
    id: optionalString(raw?.id) ?? slug,
    name: getCreatorDisplayName(slug, name),
    slug,
  };
}

function normaliseEvaluations(raw: unknown): Evaluations {
  const evaluations = createEmptyEvaluations();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return evaluations;

  for (const [rawKey, rawValue] of Object.entries(raw)) {
    if (rawValue !== null && optionalFiniteNumber(rawValue) === undefined) continue;
    if (LEFT_OUT_EVALUATIONS.test(rawKey) || READ_FROM_PAGE.has(rawKey)) continue;
    const key = own(EVALUATION_ALIASES, rawKey) ?? own(CURRENT_VERSIONS, rawKey) ?? rawKey;
    // Deux clés de la source peuvent viser la même : une absente n'efface pas la valeur de l'autre.
    if (rawValue === null && evaluations[key] != null) continue;
    evaluations[key] = rawValue === null ? null : finiteNumber(rawValue);
  }

  return evaluations;
}

function normalisePricing(raw: unknown): Pricing {
  const pricing = raw && typeof raw === "object" && !Array.isArray(raw)
    ? raw as Record<string, unknown>
    : {};

  return {
    price_1m_blended_3_to_1: finiteNumber(pricing.price_1m_blended_3_to_1),
    price_1m_input_tokens: finiteNumber(pricing.price_1m_input_tokens),
    price_1m_output_tokens: finiteNumber(pricing.price_1m_output_tokens),
    price_1m_cache_hit_tokens: finiteNumber(pricing.price_1m_cache_hit_tokens),
    price_1m_cache_write_tokens: finiteNumber(pricing.price_1m_cache_write_tokens),
    price_1m_reasoning_tokens: finiteNumber(pricing.price_1m_reasoning_tokens),
    price_1m_blended_7_2_1: finiteNumber(
      pricing.price_1m_blended_7_to_2_to_1,
    ),
  };
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

/** Speed and latencies: what Artificial Analysis measures over its latest window. */
const PERFORMANCE_FIELDS = [
  "median_output_tokens_per_second",
  "median_time_to_first_token_seconds",
  "median_time_to_first_answer_token",
  "end_to_end_response_time_seconds",
  "time_per_task_seconds",
  "performance_version",
] as const satisfies ReadonlyArray<keyof LLMModel>;

type Performance = Pick<LLMModel, (typeof PERFORMANCE_FIELDS)[number]>;

/**
 * Speed and latency under Performance Benchmarking v3, from `performance_v3`
 * alone. A null block, a missing one or a missing field means AA has no
 * measurement in the latest window: the medians of `performance` follow the
 * earlier methodology and never stand in. The 500-token response time is the
 * one figure `performance` still gives, since v3 publishes none: it goes when
 * that block does, and `time_per_task_seconds` measures something else.
 */
function normalisePerformance(raw: AAV2LanguageModel): Performance {
  const v3 = record(raw.performance_v3);
  return {
    median_output_tokens_per_second: finiteNumber(v3.mean_output_tokens_per_second),
    median_time_to_first_token_seconds: finiteNumber(v3.mean_time_to_first_token_seconds),
    median_time_to_first_answer_token: finiteNumber(v3.mean_time_to_first_answer_token_seconds),
    end_to_end_response_time_seconds: finiteNumber(record(raw.performance).median_end_to_end_response_time_seconds),
    time_per_task_seconds: finiteNumber(v3.time_per_task_seconds),
    performance_version: 3,
  };
}

/**
 * The speed and latencies of a refreshed model, whatever its earlier cache
 * held: a window AA no longer measures is unavailable, and the cache's figure,
 * often a median of the earlier methodology, must not come back in its place.
 */
export function refreshedPerformance(fresh: LLMModel): Performance {
  return Object.fromEntries(PERFORMANCE_FIELDS.map((field) => [field, fresh[field]])) as Performance;
}

function modality(
  raw: Record<string, unknown> | undefined,
  key: string,
): boolean | undefined {
  return optionalBoolean(raw?.[key]);
}

export function normaliseAAV2LanguageModel(
  raw: AAV2LanguageModel,
): LLMModel | null {
  const id = optionalString(raw.id);
  const name = optionalString(raw.name);
  const slug = optionalString(raw.slug);
  const creator = normaliseCreator(raw.model_creator);
  if (!id || !isUpstreamName(name) || !isUpstreamModelSlug(slug) || !creator) return null;

  const performance = normalisePerformance(raw);
  const releaseDate = optionalString(raw.release_date);
  const huggingfaceUrl = huggingFaceRepoIdFromUrl(optionalString(raw.huggingface_url)) ? optionalString(raw.huggingface_url) : undefined;
  const openRouterApiId = optionalString(raw.openrouter_api_id);

  return {
    id,
    name,
    slug,
    release_date: releaseDate ?? null,
    model_creator: creator,
    evaluations: normaliseEvaluations(raw.evaluations),
    pricing: normalisePricing(raw.pricing),
    ...performance,
    context_window_tokens: optionalFiniteNumber(raw.context_window_tokens),
    total_parameters_b: optionalFiniteNumber(raw.parameters?.total),
    active_parameters_b: optionalFiniteNumber(raw.parameters?.active),
    reasoning_model: optionalBoolean(raw.reasoning_model),
    is_open_weights: optionalBoolean(raw.licensing?.is_open_weights),
    input_modality_text: modality(raw.modalities?.input, "text"),
    input_modality_image: modality(raw.modalities?.input, "image"),
    input_modality_speech: modality(raw.modalities?.input, "speech"),
    input_modality_video: modality(raw.modalities?.input, "video"),
    output_modality_text: modality(raw.modalities?.output, "text"),
    output_modality_image: modality(raw.modalities?.output, "image"),
    output_modality_speech: modality(raw.modalities?.output, "speech"),
    output_modality_video: modality(raw.modalities?.output, "video"),
    intelligence_index_tokens: optionalFiniteNumber(
      raw.artificial_analysis_intelligence_index_token_counts?.output_tokens,
    ),
    intelligence_index_cost_usd: optionalFiniteNumber(
      raw.artificial_analysis_intelligence_index_cost?.total_cost,
    ),
    intelligence_index_cost_per_task_usd: optionalFiniteNumber(
      raw.artificial_analysis_intelligence_index_cost?.cost_per_task?.total_cost,
    ),
    ...(huggingfaceUrl
      ? {
          huggingface_url: huggingfaceUrl,
          huggingface_source: "artificial-analysis",
        }
      : {}),
    ...(openRouterApiId ? { openrouter_api_id: openRouterApiId } : {}),
  };
}

export function normaliseAAV2LanguageModels(
  rows: AAV2LanguageModel[],
): LLMModel[] {
  return rows
    .map(normaliseAAV2LanguageModel)
    .filter((model): model is LLMModel => model !== null);
}
