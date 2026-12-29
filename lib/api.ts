import { parseCodingAgents } from "@/lib/aa-coding-agents";
import { mergeAACyberIndex, parseAACyberIndex, type AACyberIndexEntry } from "@/lib/aa-cyber";
import {
  AA_EVALUATION_PAGES,
  combineAAIndexV5Entries,
  mergeAAIndexV5,
  parseAAEvaluationPage,
  withoutAmbiguousVersions,
  type AAIndexV5Entry,
  type AAIndexV5Key,
} from "@/lib/aa-index-v5";
import { getFrontierMathData } from "@/lib/frontiermath";
import { datedSourceStats, type SourcedRanking } from "@/lib/catalogue-sources";
import { checkPartialSitemapCoverage, isTruncatedApiAnswer } from "@/lib/refresh-sitemap-coverage";
import { extractAAModelSitemapSlugs, isSafeModelSlug } from "@/lib/aa-sitemap";
import { mergeFrontierMath } from "@/lib/frontiermath-catalog";
import { getLmArenaData } from "@/lib/lmarena";
import { LMARENA_EVALUATION_KEYS } from "@/lib/lmarena-data";
import { getProgressIndexData } from "@/lib/progress-index";
import { PROGRESS_INDEX_EVALUATION_KEYS } from "@/lib/progress-index-data";
import { getArcAgiData } from "@/lib/arc-agi";
import { ARC_AGI_EVALUATION_KEYS } from "@/lib/arc-agi-data";
import { mergeLeaderboardScores, mergeSlugScores, mergeValsAiScores } from "@/lib/leaderboard-catalog";
import { getValsAiData } from "@/lib/vals-ai";
import { hasStoredValsIndex } from "@/lib/vals-ai-data";
import { decisionEntries, handOverDecisionModels, handOverLeaderboardModels, mergeLeaderboardModels, mtebEntries, openAsrEntries, openTtsEntries } from "@/lib/leaderboard-models";
import { getAaArenasData } from "@/lib/aa-arenas";
import { getDecisionIndexData } from "@/lib/decision-index";
import { mergeAnnouncedModels } from "@/lib/announced-models";
import { fillPrices } from "@/lib/creator-prices";
import { getMtebData } from "@/lib/mteb";
import { getOpenAsrData } from "@/lib/open-asr";
import { getOpenTtsData } from "@/lib/open-tts";
import { enrichModelsWithModelsDev } from "@/lib/models-dev-source";
import { mergeModelsDev } from "@/lib/models-dev";
import { cached } from "@/lib/revalidate-cache";
import {
  getCanonicalCreatorSlug,
  getCreatorDisplayName,
  resolveCreatorFromModelSlug,
} from "@/lib/provider-map";
import { readModelsCache, writeModelsCache, scheduleWriteModelsCache } from "@/lib/cron-cache";
import {
  dedupeOpenRouterVariantModels,
  enrichModelsWithOpenRouter,
  findOpenRouterModel,
  getOpenRouterModels as fetchOpenRouterModels,
  isOpenRouterOnlyMovingAliasModel,
  openRouterCapabilities,
} from "@/lib/openrouter";
import { attachOfficialHuggingFaceHints, enrichModelsWithHuggingFace, readOrg, type HuggingFaceOrg } from "@/lib/huggingface";
import {
  fetchAAMediaModels,
  mergeAAArenaModels,
  mergeAAMediaDuplicateModels,
  mergeAAMediaModels,
} from "@/lib/aa-media";
import { extractAAAvailabilityStatus } from "@/lib/model-availability";
import {
  extractAACapabilities,
  extractAAPartialModelData,
  parseAAHtmlDocument,
} from "@/lib/aa-capabilities";
import type { CodingAgent } from "@/lib/coding-agents";
import {
  fetchWithRetry,
  getFetchRetryCount,
} from "@/lib/fetch-with-retry";
import { mergeModelHistory } from "@/lib/model-history";
import { isPlaceholderModel, mergeIdentityMetadata, mergeRevealedStealthModels, restoreStealthIdentity } from "./model-identity";
import { enrichStealthModels } from "./stealth-source";
import { errorReason, logEvent } from "./logger";
import { reportProgress } from "./refresh-progress";
import { createPageReads } from "./page-reads";
import { mapPool } from "./map-pool";
import { isExcludedOpenRouterModelId, isOpenRouterFreeVariantId } from "@/lib/openrouter-model-filter";
import {
  AA_LANGUAGE_MODELS_ENDPOINT,
  AA_LANGUAGE_MODELS_PRO_ENDPOINT,
  collectAAPaginatedData,
  normaliseAAV2LanguageModels,
  normaliseCachedEvaluations,
  refreshedPerformance,
  type AAApiEnvelope,
  type AAV2LanguageModel,
} from "@/lib/aa-v2";

const BASE_URL = "https://artificialanalysis.ai/api/v2";
const API_FETCH_TIMEOUT_MS = 8_000;
const SCRAPE_FETCH_TIMEOUT_MS = 6_000;
const SITEMAP_FETCH_TIMEOUT_MS = 30_000;
const HOME_FETCH_TIMEOUT_MS = 15_000;
const MIN_SITEMAP_MODEL_SLUGS = 250;
/** Artificial Analysis model pages read at the same time. */
const AA_PAGE_CONCURRENCY = 6;
const SCRAPE_USER_AGENT = "Mozilla/5.0 (compatible; BenchSift/1.0; +https://benchsift.nxtaigen.com)";

/**
 * Cache TTLs by data volatility / TTL de cache par volatilité des données.
 *
 * Strategy: refresh fast-moving data hourly (new models, prices, perf metrics),
 * but cache slow-changing data longer (model capabilities, openness, knowledge cutoff).
 * Stratégie : données mouvantes 1h, capacités stables 24h.
 */
const CACHE_API_SECONDS = 3_600;             // 1h — AA API + OpenRouter (LLM list, prices, perf)
const CACHE_RSC_SECONDS = 21_600;            // 6h — AA RSC payload (coding agents leaderboard)
const CACHE_SCRAPE_SECONDS = 86_400;         // 24h — HTML scraping (params, modalities, cutoff…)

function fetchWithTimeout(
  input: string | URL | Request,
  init: RequestInit = {},
  timeoutMs = API_FETCH_TIMEOUT_MS
): Promise<Response> {
  return fetchWithRetry(input, init, {
    timeoutMs,
  });
}

function getApiKeys(): string[] {
  return [
    process.env.ARTIFICIAL_ANALYSIS_API_KEY,
    process.env.ARTIFICIAL_ANALYSIS_FALLBACK_API_KEY,
    process.env.ARTIFICIAL_ANALYSIS_FALLBACK_API_KEY_2,
    process.env.ARTIFICIAL_ANALYSIS_FALLBACK_API_KEY_3,
    process.env.ARTIFICIAL_ANALYSIS_FALLBACK_API_KEY_4,
  ].filter((k): k is string => typeof k === "string" && k.length > 0);
}

// Une panne lève au lieu de rendre une liste vide : sinon elle resterait en cache une heure à la place de la dernière liste lue.
const getOpenRouterModels = cached(
  async () => {
    const models = await fetchOpenRouterModels({ apiKey: process.env.OPENROUTER_API_KEY });
    if (!models.length) throw new Error("OpenRouter source unavailable");
    return models;
  },
  ["openrouter-models"],
  { revalidate: CACHE_API_SECONDS, serveStale: true }
);

function getHuggingFaceApiKey(): string | undefined {
  return process.env.HUGGINGFACE_API_KEY || process.env.HUGGING_FACE_API_KEY;
}


import type { LLMModel, Pricing } from "./model-types";
export type { Evaluations, LLMModel, ModelCreator, Pricing } from "./model-types";

let lastSuccessfulModels: LLMModel[] | null = null;

async function responseErrorSnippet(response: Response): Promise<string> {
  try {
    return (await response.text()).replace(/\s+/g, " ").trim().slice(0, 500);
  } catch {
    return "";
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Tries every key in order, continues on any error (429 or other). */
async function apiFetchPage<T>(endpoint: string): Promise<AAApiEnvelope<T>> {
  const keys = getApiKeys();

  if (keys.length === 0) {
    logEvent("error", "source.aa_not_configured");
    throw new Error("No ARTIFICIAL_ANALYSIS_API_KEY set");
  }

  let lastError: Error | null = null;

  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    try {
      const res = await fetchWithTimeout(
        `${BASE_URL}${endpoint}`,
        { headers: { "x-api-key": key } },
        API_FETCH_TIMEOUT_MS
      );

      if (!res.ok) {
        logEvent("warn", "source.aa_request_failed", { status: res.status, attempt: i + 1 });
        const snippet = await responseErrorSnippet(res);
        lastError = new Error(
          `Artificial Analysis ${endpoint} failed with HTTP ${res.status}`
          + (snippet ? `: ${snippet}` : ""),
        );
        continue;
      }

      const json = await res.json() as AAApiEnvelope<T>;
      if (!json || typeof json !== "object" || !("data" in json)) {
        logEvent("warn", "source.aa_invalid_response", { attempt: i + 1 });
        lastError = new Error(
          `Artificial Analysis ${endpoint} returned an invalid response envelope`,
        );
        continue;
      }
      return json;
    } catch (e) {
      logEvent("warn", "source.aa_request_interrupted", { attempt: i + 1, reason: errorReason(e) });
      lastError = new Error(
        `Artificial Analysis ${endpoint} failed with key ${i + 1}/${keys.length}: ${errorMessage(e)}`,
        { cause: e },
      );
      continue;
    }
  }

  throw new Error(
    `Artificial Analysis ${endpoint} failed for all configured API keys`
    + (lastError ? `. Last error: ${lastError.message}` : ""),
    { cause: lastError },
  );
}

async function apiDataFromFirstPage<T>(
  endpoint: string,
  firstPage: AAApiEnvelope<T>,
): Promise<T> {
  if (!Array.isArray(firstPage.data) || !firstPage.pagination) {
    return firstPage.data;
  }

  return await collectAAPaginatedData(
    endpoint,
    firstPage as AAApiEnvelope<unknown[]>,
    (pageEndpoint) => apiFetchPage<unknown[]>(pageEndpoint),
  ) as T;
}

async function apiFetchPreferred<T>(
  freeEndpoint: string,
  proEndpoint: string,
): Promise<T> {
  const freePage = await apiFetchPage<T>(freeEndpoint);
  if (freePage.tier === "pro" || freePage.tier === "commercial") {
    const proPage = await apiFetchPage<T>(proEndpoint);
    return apiDataFromFirstPage(proEndpoint, proPage);
  }
  return apiDataFromFirstPage(freeEndpoint, freePage);
}

// ─── Scrape all model slugs from the sitemap ────────────────────────────────

function aaModelPageUrl(slug: string): string {
  return `https://artificialanalysis.ai/models/${encodeURIComponent(slug)}`;
}

/**
 * Fetches the AA sitemap to get the authoritative list of real model slugs.
 * Used both to add missing models and to filter out "fake" meta-models returned by the API.
 * Called only inside the cached getLLMModels refresh to avoid extra KV entries.
 */
async function scrapeAllModelSlugs(): Promise<string[]> {
  const res = await fetchWithTimeout(
    "https://artificialanalysis.ai/sitemap.xml",
    { headers: { "User-Agent": SCRAPE_USER_AGENT } },
    SITEMAP_FETCH_TIMEOUT_MS
  );
  if (!res.ok) {
    logEvent("error", "source.aa_sitemap_failed", { status: res.status });
    throw new Error(`AA sitemap request failed with HTTP ${res.status}`);
  }

  const slugs = extractAAModelSitemapSlugs(await res.text());

  if (slugs.length < MIN_SITEMAP_MODEL_SLUGS) {
    logEvent("error", "source.aa_sitemap_incomplete", { models: slugs.length, minimum: MIN_SITEMAP_MODEL_SLUGS });
    throw new Error(`AA sitemap returned only ${slugs.length} model slugs`);
  }

  return slugs;
}

// ─── Build partial models for slugs missing from the API ────────────────────

/**
 * Builds a minimal LLMModel by scraping an AA model page.
 * Used for models that exist on AA but are not yet in their API.
 * Called only inside the cached getLLMModels refresh to avoid per-slug KV writes.
 */
/** A sitemap page that is read correctly and is not a model's: a release grouping models listed under their own slugs, a list. */
const NOT_A_MODEL_PAGE = Symbol("not a model page");

async function buildPartialModel(slug: string, includeCapabilities = true): Promise<LLMModel | typeof NOT_A_MODEL_PAGE | null> {
  if (!isSafeModelSlug(slug)) {
    logEvent("warn", "source.aa_partial_model_failed", { stage: "invalid_slug" });
    return null;
  }
  let stage: "fetch" | "parse" = "fetch";
  try {
    const res = await fetchWithTimeout(
      aaModelPageUrl(slug),
      { headers: { "User-Agent": SCRAPE_USER_AGENT } },
      SCRAPE_FETCH_TIMEOUT_MS
    );
    if (!res.ok) {
      logEvent("warn", "source.aa_partial_model_failed", { slug, stage, status: res.status });
      return null;
    }
    const html = await res.text();
    stage = "parse";
    const document = parseAAHtmlDocument(html);
    const parsedModelData = extractAAPartialModelData(document, slug);
    if (!parsedModelData) return NOT_A_MODEL_PAGE;
    // Le créateur que la page nomme fait foi ; la règle de préfixe ne sert que si la page n'en donne pas
    // et que le parseur a dû prendre le premier mot du slug (« llama » n'est pas un créateur).
    const stated = parsedModelData.model_creator.slug;
    const creatorSlug = stated === slug.split("-")[0] ? resolveCreatorFromModelSlug(slug, stated) : stated;
    const modelData = {
      ...parsedModelData,
      model_creator: {
        ...parsedModelData.model_creator,
        id: creatorSlug,
        slug: creatorSlug,
      },
    };

    // Reuse the page already fetched above instead of issuing a second request.
    const caps = includeCapabilities
      ? {
          ...extractAACapabilities(document, slug),
          availability_status: extractAAAvailabilityStatus(html, slug),
        }
      : {};

    return {
      id: slug,
      slug,
      ...modelData,
      ...caps,
    };
  } catch (error) {
    logEvent("warn", "source.aa_partial_model_failed", { slug, stage, reason: errorReason(error) });
    return null;
  }
}

// ─── AA page scraper ─────────────────────────────────────────────────────────

/**
 * Scrapes the Artificial Analysis website for data missing from the API:
 * parameters, open/closed weights, reasoning. / paramètres, poids, raisonnement.
 */
/** An AA model page's capabilities, or null when the page could not be read. */
async function readAACapabilities(slug: string): Promise<Partial<LLMModel> | null> {
  try {
    if (!isSafeModelSlug(slug)) return {};
    const res = await fetchWithTimeout(
      aaModelPageUrl(slug),
      {
        headers: { "User-Agent": SCRAPE_USER_AGENT },
        cache: "no-store",
      },
      SCRAPE_FETCH_TIMEOUT_MS
    );
    // Sans page chez AA (la plupart des modèles d'image, de vidéo et de voix), la lecture est faite et ne donne rien :
    // un échec la redemanderait à chaque refresh.
    if (res.status === 404) return {};
    if (!res.ok) return null;
    const html = await res.text();
    return {
      ...extractAACapabilities(html, slug),
      availability_status: extractAAAvailabilityStatus(html, slug),
    };
  } catch {
    return null;
  }
}

const PER_MODEL_CACHE_ENTRIES = 4096;
const CAPABILITY_MERGE_SECONDS = 1800;
// Un visiteur ne déclenche jamais la lecture d'une page AA : il reçoit ce que le refresh a lu, déjà fusionné au catalogue.
async function knownAACapabilities(slug: string): Promise<Partial<LLMModel>> {
  const read = capabilityReads.get(slug);
  // Une lecture vide (modèle sans page AA) ne remplace pas ce que le catalogue sait.
  return read && Object.keys(read).length > 0 ? read : (await getLLMModels()).find((model) => model.slug === slug) ?? {};
}

/*
 * The AA pages read for capabilities. Parameters, licence, cutoff and
 * availability change rarely, and reading all ~1,800 pages took about 18
 * minutes of every half-hourly refresh: a page is read again only after 12 to
 * 24 hours. This lives in process memory, so the first refresh after a start
 * reads every page.
 */
const capabilityReads = createPageReads<Partial<LLMModel>>(CACHE_SCRAPE_SECONDS * 1000);

/**
 * Returns model capabilities by merging two sources:
 * - OpenRouter API   → context, modalities (structured, reliable) / structuré, fiable
 * - AA HTML scraping → parameters, weights, reasoning (AA only) / uniquement sur AA
 *
 * OR takes priority for context & modalities; AA for the rest. The AA part is
 * what the scheduled refresh read: nothing is fetched from AA for a visitor.
 */
const scrapeModelCapabilities = cached(
  async (slug: string): Promise<Partial<LLMModel>> => {
    const [aa, orModels] = await Promise.all([
      knownAACapabilities(slug),
      getOpenRouterModels().catch(() => []),
    ]);

    const or = (() => {
      const match = findOpenRouterModel(slug, orModels);
      return match ? openRouterCapabilities(match) : {};
    })();

    return {
      total_parameters_b:   aa.total_parameters_b,
      active_parameters_b:  aa.active_parameters_b,
      reasoning_properties: aa.reasoning_properties ?? null,
      is_open_weights:      aa.is_open_weights,
      // AA distingue les variantes avec et sans raisonnement ; OpenRouter dit seulement que le point d'accès accepte le paramètre.
      reasoning_model:   aa.reasoning_model   ?? or.reasoning_model,
      context_window_tokens:  or.context_window_tokens  ?? aa.context_window_tokens,
      input_modality_text:    or.input_modality_text    ?? aa.input_modality_text,
      input_modality_image:   or.input_modality_image   ?? aa.input_modality_image,
      input_modality_speech:  or.input_modality_speech  ?? aa.input_modality_speech,
      input_modality_video:   or.input_modality_video   ?? aa.input_modality_video,
      output_modality_text:   or.output_modality_text   ?? aa.output_modality_text,
      output_modality_image:  or.output_modality_image  ?? aa.output_modality_image,
      output_modality_speech: or.output_modality_speech ?? aa.output_modality_speech,
      output_modality_video:  or.output_modality_video  ?? aa.output_modality_video,
      openrouter_output_modalities: or.openrouter_output_modalities,
      knowledge_cutoff:           aa.knowledge_cutoff ?? or.knowledge_cutoff ?? null,
      openrouter_supported_parameters: or.openrouter_supported_parameters,
      openrouter_max_completion_tokens: or.openrouter_max_completion_tokens ?? null,
      openrouter_expiration_date: or.openrouter_expiration_date ?? null,
      openness_index:             aa.openness_index ?? null,
      intelligence_index_tokens:  aa.intelligence_index_tokens ?? null,
      intelligence_index_cost_usd: aa.intelligence_index_cost_usd ?? null,
      intelligence_index_cost_per_task_usd: aa.intelligence_index_cost_per_task_usd ?? null,
      end_to_end_response_time_seconds: aa.end_to_end_response_time_seconds ?? null,
    };
  },
  ["aa-model-caps"],
  { revalidate: CAPABILITY_MERGE_SECONDS, serveStale: true, maxEntries: PER_MODEL_CACHE_ENTRIES }
);


const AA_CYBER_INDEX_PAGE = "https://artificialanalysis.ai/evaluations/artificial-analysis-cyber-index";

/**
 * Cyber Index leaderboard from the RSC payload of its AA evaluation page (it
 * used to sit on the AA home page). A failure returns [] so the refresh keeps
 * previous results.
 */
async function fetchAACyberIndex(): Promise<AACyberIndexEntry[]> {
  try {
    const res = await fetchWithTimeout(
      AA_CYBER_INDEX_PAGE,
      {
        headers: {
          "User-Agent": SCRAPE_USER_AGENT,
          "RSC": "1",
          "Accept": "text/x-component, */*",
        },
      },
      HOME_FETCH_TIMEOUT_MS,
    );
    if (!res.ok) {
      logEvent("warn", "source.aa_cyber_failed", { status: res.status });
      return [];
    }
    const entries = parseAACyberIndex(await res.text());
    if (entries.length === 0) logEvent("warn", "source.aa_cyber_empty");
    return entries;
  } catch (error) {
    logEvent("warn", "source.aa_cyber_interrupted", { reason: errorReason(error) });
    return [];
  }
}

const AA_EVALUATION_PAGE_CONCURRENCY = 4;

async function fetchAAEvaluationPage(key: AAIndexV5Key, page: string): Promise<AAIndexV5Entry[]> {
  try {
    const res = await fetchWithTimeout(
      `https://artificialanalysis.ai/evaluations/${page}`,
      {
        headers: {
          "User-Agent": SCRAPE_USER_AGENT,
          "RSC": "1",
          "Accept": "text/x-component, */*",
        },
      },
      HOME_FETCH_TIMEOUT_MS,
    );
    if (!res.ok) {
      logEvent("warn", "source.aa_evaluation_page_failed", { page, status: res.status });
      return [];
    }
    const entries = parseAAEvaluationPage(key, await res.text());
    if (entries.length === 0) logEvent("warn", "source.aa_evaluation_page_empty", { page });
    return entries;
  } catch (error) {
    logEvent("warn", "source.aa_evaluation_page_interrupted", { page, reason: errorReason(error) });
    return [];
  }
}

/**
 * Scores of the evaluations the API leaves gaps in, from each AA evaluation
 * page (`AA_EVALUATION_PAGES`); a page that fails only leaves its key out.
 */
async function fetchAAIndexV5(): Promise<AAIndexV5Entry[]> {
  const pages = Object.entries(AA_EVALUATION_PAGES) as [AAIndexV5Key, { page: string }][];
  const lists = await mapPool(pages, AA_EVALUATION_PAGE_CONCURRENCY, ([key, { page }]) => fetchAAEvaluationPage(key, page));
  const entries = combineAAIndexV5Entries(lists.map((list) => list ?? []));
  if (entries.length === 0) logEvent("warn", "source.aa_index_v5_empty");
  return entries;
}

async function fetchAALanguageModels(): Promise<LLMModel[]> {
  return normaliseAAV2LanguageModels(
    await apiFetchPreferred<AAV2LanguageModel[]>(AA_LANGUAGE_MODELS_ENDPOINT, AA_LANGUAGE_MODELS_PRO_ENDPOINT),
  );
}

/**
 * Minimal request-path fetch: AA API only - NO sitemap scrape, NO HTML regex.
 * The sitemap filter (which removes a handful of meta-models) is cosmetic and
 * runs in the refresh job instead. Keeping this path light avoids slow first
 * responses when a Dokploy instance starts with an empty file cache.
 */
async function fetchLightModels(): Promise<LLMModel[]> {
  const [models, mediaModels] = await Promise.all([
    fetchAALanguageModels(),
    fetchAAMediaModels(apiFetchPreferred),
  ]);
  const aaModels = mergeAAMediaModels(models, mediaModels);
  const enriched = await enrichModelsWithOpenRouter(aaModels, {
    apiKey: process.env.OPENROUTER_API_KEY,
    includeUsageRankings: true,
    includeOpenRouterOnly: true,
  });
  // Full HF enrichment runs only in the cron path — too slow for the request
  // path. Cheap official hints still let known open-weight models expose a
  // safe HF link before the cron cache is warm.
  return normaliseUnavailableMetrics(
    attachOfficialHuggingFaceHints(await enrichModelsWithModelsDev(removeExcludedOpenRouterModels(enriched))),
  );
}

const COLD_FETCH_RETRY_MS = 30_000;
let coldFetch: Promise<LLMModel[]> | undefined;
let coldFetchRetryAt = 0;
function fetchLightModelsShared(): Promise<LLMModel[]> {
  if (!coldFetch && Date.now() < coldFetchRetryAt) return Promise.resolve([]);
  coldFetch ??= fetchLightModels().then((models) => {
    if (models.length > 0) {
      lastSuccessfulModels = models;
      scheduleWriteModelsCache(models);
    } else {
      coldFetchRetryAt = Date.now() + COLD_FETCH_RETRY_MS;
    }
    return models;
  }, (error: unknown) => {
    coldFetchRetryAt = Date.now() + COLD_FETCH_RETRY_MS;
    throw error;
  }).finally(() => { coldFetch = undefined; });
  return coldFetch;
}

async function enrichCronModelsWithSources(
  models: LLMModel[],
  aaPageSlugs: ReadonlySet<string>,
): Promise<LLMModel[]> {
  logEvent("info", "refresh.openrouter_started", { models: models.length });
  reportProgress("Adding OpenRouter data…");
  const enriched = await enrichModelsWithOpenRouter(models, {
    apiKey: process.env.OPENROUTER_API_KEY,
    includeUsageRankings: true,
    includeOpenRouterOnly: true,
    displayPricing: true,
  });
  logEvent("info", "refresh.capabilities_started", { models: enriched.length });
  reportProgress("Reading model capabilities…");
  const withCapabilities = await enrichModelsWithScrapedCapabilities(
    removeExcludedOpenRouterModels(enriched),
    aaPageSlugs,
  );
  logEvent("info", "refresh.huggingface_started", { models: withCapabilities.length });
  reportProgress("Adding Hugging Face data…");
  const hfEnriched = await enrichModelsWithHuggingFace(withCapabilities, {
    apiKey: getHuggingFaceApiKey(),
  });
  logEvent("info", "refresh.modelsdev_started", { models: hfEnriched.length });
  reportProgress("Adding Models.dev data…");
  return normaliseUnavailableMetrics(await enrichModelsWithModelsDev(hfEnriched));
}

/**
 * Full model list, including partial scrapes for slugs missing from the AA API.
 * CPU-heavy (HTML parsing on dozens of pages) — only call from the Cron Trigger.
 */
interface CronSourceStats extends Record<string, number> {
  apiModels: number;
  mediaModels: number;
  sitemapSlugs: number;
  apiModelsInSitemap: number;
  apiModelsNotInSitemap: number;
  missingSitemapSlugs: number;
  builtPartialModels: number;
  failedPartialModels: number;
  cyberIndexModels: number;
  indexV5Models: number;
  frontierMathModels: number;
  transientRetries: number;
}

interface CronFetchStats extends CronSourceStats {
  previousModels: number;
  retainedHistoricalModels: number;
  openRouterEnrichedModels: number;
  huggingFaceEnrichedModels: number;
  openWeightModels: number;
  parameterizedModels: number;
}

interface CronFetchResult {
  models: LLMModel[];
  stats: CronSourceStats;
  /** When the sources were fetched, and which optional ranking sources answered. */
  sources: { fetchedAt: number; answered: Record<SourcedRanking, boolean> };
}

async function fetchModelsForCron(previousStats?: Record<string, number>): Promise<CronFetchResult> {
  logEvent("info", "refresh.sources_started");
  const retriesBefore = getFetchRetryCount();
  reportProgress("Reading the sources…");
  const kept = "unavailable, previous scores kept";
  const [apiModels, validSlugs, mediaModels, cyberEntries, indexV5Entries, frontierMath, lmArena, arcAgi, valsAi, progressIndex, mteb, openAsr, openTts, arenas, decisions] = await Promise.all([
    announced(atStage("aa_language", fetchAALanguageModels()), (models) => `Artificial Analysis: ${models.length} language models`),
    announced(atStage("aa_sitemap", scrapeAllModelSlugs()), (slugs) => `Artificial Analysis: ${slugs.length} model pages listed`),
    announced(atStage("aa_media", fetchAAMediaModels(apiFetchPreferred)), (models) => `Artificial Analysis: ${models.length} media models`),
    announced(fetchAACyberIndex(), (entries) => `Cyber Index: ${entries.length} models`),
    announced(fetchAAIndexV5(), (entries) => `Artificial Analysis Index v5: ${entries.length} models`),
    // Optional sources: on an outage the catalogue keeps their previous scores.
    announced(getFrontierMathData(), (data) => {
      const rows = data.tiers.tiers_1_3.length + data.tiers.tier_4.length;
      return `FrontierMath: ${rows ? `${rows} scores` : kept}`;
    }),
    announced(getLmArenaData(), (data) => `LMArena: ${data.fetched_at ? `${data.boards.length} arenas` : kept}`),
    announced(getArcAgiData(), (data) => `ARC-AGI: ${data.fetched_at ? `${data.boards.length} boards` : kept}`),
    announced(getValsAiData(), (data) => `Vals AI: ${hasStoredValsIndex(data) ? "scores received" : kept}`),
    announced(getProgressIndexData(), (data) => `AA Progress Index: ${data.fetched_at ? "scores received" : kept}`),
    announced(getMtebData(), (data) => `MTEB: ${data.fetched_at ? `${data.boards.length} boards` : kept}`),
    announced(getOpenAsrData(), (data) => `Open ASR Leaderboard: ${data.fetched_at ? "scores received" : kept}`),
    announced(getOpenTtsData(), (data) => `Open TTS Leaderboard: ${data.fetched_at ? "scores received" : kept}`),
    announced(getAaArenasData(), (data) => `Artificial Analysis arenas: ${data.fetched_at ? `${data.boards.length} boards` : kept}`),
    announced(getDecisionIndexData(), (data) => `Decision Index: ${data.rows.length ? `${data.rows.length} results` : kept}`),
  ]);
  // The models only these leaderboards rank join last, so that a model another
  // source already brought, OpenRouter included, takes their scores instead
  // of standing twice.
  let leaderboardModels = 0;
  const withLeaderboardModels = (models: LLMModel[]): LLMModel[] => {
    const merged = mergeLeaderboardModels(models, [...mtebEntries(mteb), ...openAsrEntries(openAsr), ...openTtsEntries(openTts), ...decisionEntries(decisions.rows, models)]);
    leaderboardModels = merged.added;
    return merged.models;
  };
  const arenaBoards = new Set(lmArena.boards.map((board) => board.id));
  const sources = {
    fetchedAt: Date.now(),
    answered: {
      coding: indexV5Entries.length > 0,
      math: frontierMath.tiers.tiers_1_3.length + frontierMath.tiers.tier_4.length > 0,
      cyber: cyberEntries.length > 0,
      arena: arenaBoards.has("text"),
      image_arena: arenaBoards.has("text_to_image"),
      video_arena: arenaBoards.has("text_to_video"),
      arc_agi: arcAgi.boards.some((board) => Object.hasOwn(ARC_AGI_EVALUATION_KEYS, board.id)),
    },
  };
  if (isTruncatedApiAnswer(apiModels.length, previousStats)) {
    logEvent("error", "source.aa_api_truncated", { models: apiModels.length, previous: previousStats?.apiModels });
    throw new Error(`AA API returned only ${apiModels.length} models`);
  }

  const validSlugSet = new Set(validSlugs);
  const apiModelsInSitemap = apiModels.filter((m) => validSlugSet.has(m.slug));
  const apiAndMediaModels = mergeAAArenaModels(mergeAAMediaModels(apiModels, mediaModels), arenas);

  const baseSlugSet = new Set(apiAndMediaModels.map((m) => m.slug));
  const missingSlugs = validSlugs.filter((s) => !baseSlugSet.has(s));
  const statsBase = {
    apiModels: apiModels.length,
    mediaModels: mediaModels.length,
    sitemapSlugs: validSlugs.length,
    apiModelsInSitemap: apiModelsInSitemap.length,
    apiModelsNotInSitemap: apiModels.length - apiModelsInSitemap.length,
    missingSitemapSlugs: missingSlugs.length,
  };

  logEvent("info", "refresh.sources_received", { ...statsBase, cyberIndexEntries: cyberEntries.length, indexV5Entries: indexV5Entries.length, frontierMathEntries: frontierMath.tiers.tiers_1_3.length + frontierMath.tiers.tier_4.length });
  if (missingSlugs.length > 0) reportProgress(`Reading ${missingSlugs.length} Artificial Analysis pages missing from its API…`);
  const built = await mapPool(missingSlugs, AA_PAGE_CONCURRENCY, (slug) => buildPartialModel(slug));
  const extraModels = built.filter((model): model is LLMModel => model !== null && model !== NOT_A_MODEL_PAGE);
  const pagesWithoutModel = built.filter((model) => model === NOT_A_MODEL_PAGE).length;
  if (missingSlugs.length > 0) reportProgress(`Artificial Analysis pages: ${extraModels.length} models built`);
  // A page read and found not to be a model's is an answer, not a failure: only the others are expected.
  const expectedModels = missingSlugs.length - pagesWithoutModel;
  const coverage = checkPartialSitemapCoverage(extraModels.length, expectedModels, statsBase, previousStats);
  if (coverage === "reject") {
    logEvent("error", "refresh.incomplete_sitemap_models", { built: extraModels.length, expected: expectedModels });
    throw new Error(
      `Only built ${extraModels.length}/${expectedModels} partial sitemap models`,
    );
  }
  if (coverage === "degraded") {
    logEvent("warn", "refresh.sitemap_partial", { built: extraModels.length, expected: expectedModels });
  }

  const cyber = mergeAACyberIndex([...apiAndMediaModels, ...extraModels], cyberEntries);
  const indexV5 = mergeAAIndexV5(cyber.models, indexV5Entries);
  const math = mergeFrontierMath(indexV5.models, frontierMath);
  const arena = mergeLeaderboardScores(math.models, lmArena, LMARENA_EVALUATION_KEYS);
  const arc = mergeLeaderboardScores(arena.models, arcAgi, ARC_AGI_EVALUATION_KEYS);
  const vals = mergeValsAiScores(arc.models, valsAi);
  const progress = mergeSlugScores(vals.models, progressIndex, PROGRESS_INDEX_EVALUATION_KEYS);
  const models = withLeaderboardModels(await atStage("enrichment", enrichCronModelsWithSources(progress.models, validSlugSet)));
  return {
    models,
    sources,
    stats: {
      ...statsBase,
      builtPartialModels: extraModels.length,
      failedPartialModels: expectedModels - extraModels.length,
      cyberIndexModels: cyber.matched,
      indexV5Models: indexV5.matched,
      frontierMathModels: math.matched,
      lmArenaModels: arena.matched,
      arcAgiModels: arc.matched,
      valsAiModels: vals.matched,
      progressIndexModels: progress.matched,
      leaderboardModels,
      transientRetries: getFetchRetryCount() - retriesBefore,
    },
  };
}

function sourceCoverageStats(models: LLMModel[]) {
  return {
    openRouterEnrichedModels: models.filter(
      (model) =>
        model.id.startsWith("openrouter:") ||
        model.openrouter_supported_parameters !== undefined ||
        model.openrouter_weekly_rank != null,
    ).length,
    huggingFaceEnrichedModels: models.filter(
      (model) => Boolean(model.huggingface_id || model.huggingface_url),
    ).length,
    modelsDevEnrichedModels: models.filter((model) => Boolean(model.models_dev_id)).length,
    openWeightModels: models.filter(
      (model) => model.is_open_weights === true,
    ).length,
    parameterizedModels: models.filter(
      (model) =>
        model.total_parameters_b != null ||
        model.active_parameters_b != null,
    ).length,
  };
}

/**
 * Public entry point for refresh jobs: refreshes the persisted models cache.
 * Called by `src/routes/api/cron/refresh.ts`.
 */
let refreshing: Promise<{ count: number; stats: CronFetchStats }> | undefined;
/** Nomme la source fautive dans `refresh.failed`, le message restant hors des logs. */
class RefreshStageError extends Error {
  constructor(readonly stage: string, cause: unknown) {
    super(`Refresh stage ${stage} failed`, { cause });
  }
}

/** What a failed refresh was doing, for its progress line. */
const STAGE_WORDS: Record<string, string> = {
  aa_language: "reading Artificial Analysis language models",
  aa_sitemap: "listing Artificial Analysis model pages",
  aa_media: "reading Artificial Analysis media models",
  enrichment: "adding OpenRouter, Hugging Face and Models.dev data",
  stealth: "checking stealth models",
  cache_write: "saving the catalogue",
};

/** Says in plain words what a source returned, once it answers. */
function announced<T>(work: Promise<T>, describe: (value: T) => string): Promise<T> {
  return work.then((value) => {
    reportProgress(describe(value));
    return value;
  });
}

function atStage<T>(stage: string, work: Promise<T>): Promise<T> {
  return work.catch((error: unknown) => {
    throw error instanceof RefreshStageError ? error : new RefreshStageError(stage, error);
  });
}

export function refreshModelsCache(): Promise<{ count: number; stats: CronFetchStats }> {
  if (!refreshing) {
    const started = Date.now();
    logEvent("info", "refresh.started");
    refreshing = performModelsRefresh().then((result) => {
      logEvent("info", "refresh.completed", { models: result.count, durationMs: Date.now() - started, ...result.stats });
      return result;
    }).catch((error) => {
      const stage = error instanceof RefreshStageError ? error.stage : "catalogue";
      reportProgress(`Stopped while ${STAGE_WORDS[stage] ?? "building the catalogue"}. The previous catalogue is kept.`);
      logEvent("error", "refresh.failed", {
        stage: error instanceof RefreshStageError ? error.stage : "catalogue",
        reason: errorReason(error instanceof RefreshStageError ? error.cause : error),
        durationMs: Date.now() - started,
        previousCachePreserved: true,
      });
      throw error;
    }).finally(() => { refreshing = undefined; });
  } else logEvent("info", "refresh.joined_existing_job");
  return refreshing;
}
async function performModelsRefresh(): Promise<{ count: number; stats: CronFetchStats }> {
  const previous = await readModelsCache({ allowStale: true });
  const { models: rawModels, stats, sources } = await fetchModelsForCron(previous?.stats);
  const freshModels = normaliseCatalogModels(rawModels);
  const previousModels = previous
    ? handOverLeaderboardModels(handOverDecisionModels(normaliseCatalogModels(previous.models), freshModels), freshModels)
    : [];
  const mergedCatalog = mergeModelHistory(
    freshModels,
    previousModels,
    mergeHistoricalModelData,
  );
  logEvent("info", "refresh.stealth_started");
  reportProgress("Checking stealth models…");
  const models = normaliseCatalogModels(await atStage("stealth", enrichStealthModels(mergedCatalog.models)));
  const completeStats: CronFetchStats = {
    ...stats,
    previousModels: previousModels.length,
    retainedHistoricalModels: mergedCatalog.retainedCount,
    ...sourceCoverageStats(models),
    ...datedSourceStats(sources.fetchedAt, sources.answered, previous?.stats),
  };
  reportProgress("Saving the catalogue…");
  await atStage("cache_write", writeModelsCache(models, completeStats));
  if (models.length > 0) lastSuccessfulModels = models;
  return { count: models.length, stats: completeStats };
}

function mergeHistoricalModelData(
  fresh: LLMModel,
  previous: LLMModel,
): LLMModel {
  const merged = mergeDefinedModel(previous, fresh);
  return mergeIdentityMetadata({
    ...merged,
    ...refreshedPerformance(fresh),
    id: fresh.id,
    name: fresh.name,
    slug: fresh.slug,
    model_creator: fresh.model_creator,
    evaluations: mergeDefinedModel(withoutAmbiguousVersions(previous.evaluations), fresh.evaluations),
    pricing: mergeDefinedModel(previous.pricing, fresh.pricing),
  }, previous);
}

/**
 * Normalises the model_creator.name for products whose API name differs
 * from the canonical company name (e.g. AA returns "Kimi" but the actual
 * creator is Moonshot AI). The slug is kept intact for icon mapping.
 */
function normaliseCreatorNames(models: LLMModel[]): LLMModel[] {
  // Models.dev nomme parfois le créateur par son identifiant (« openai ») : il prend alors le nom
  // que les autres sources donnent au même créateur (« OpenAI »).
  const usual = new Map<string, string>();
  for (const m of models) {
    const slug = getCanonicalCreatorSlug(m.model_creator.slug);
    if (!usual.has(slug) && m.model_creator.name !== m.model_creator.name.toLowerCase()) usual.set(slug, m.model_creator.name);
  }
  return models.map((m) => {
    const slug = getCanonicalCreatorSlug(m.model_creator.slug);
    const named = m.model_creator.name === m.model_creator.name.toLowerCase() ? usual.get(slug) ?? m.model_creator.name : m.model_creator.name;
    const display = getCreatorDisplayName(slug, named);
    if (slug === m.model_creator.slug && display === m.model_creator.name) return m;
    return { ...m, model_creator: { ...m.model_creator, name: display, slug } };
  });
}

function removeExcludedOpenRouterModels(models: LLMModel[]): LLMModel[] {
  return models.filter(
    (model) =>
      !isOpenRouterOnlyMovingAliasModel(model) &&
      !(
        model.id.startsWith("openrouter:") &&
        (isOpenRouterFreeVariantId(model.id) || (!model.is_stealth && isExcludedOpenRouterModelId(model.id)))
      ),
  );
}

const normalizedSnapshots = new WeakMap<LLMModel[], LLMModel[]>();
function normaliseCatalogModels(models: LLMModel[]): LLMModel[] {
  const existing = normalizedSnapshots.get(models);
  if (existing) return existing;
  const restored = models.filter((model) => !isPlaceholderModel(model)).map((model) => {
    const evaluations = normaliseCachedEvaluations(model.evaluations);
    return restoreStealthIdentity(evaluations === model.evaluations ? model : { ...model, evaluations });
  });
  const primary = restored.filter((model) => !model.id.startsWith("modelsdev:"));
  const supplemental = restored.filter((model) => model.id.startsWith("modelsdev:"));
  const merged = mergeModelsDev(primary, supplemental);
  const result = fillPrices(mergeAnnouncedModels(mergeRevealedStealthModels(dedupeOpenRouterVariantModels(
    normaliseCreatorNames(
      mergeAAMediaDuplicateModels(removeExcludedOpenRouterModels(merged)),
    ),
  ))));
  normalizedSnapshots.set(models, result);
  return result;
}

/**
 * Reads the pre-computed file cache populated by the refresh endpoint.
 * This is the fast path - zero CPU-heavy scraping for user requests.
 */
export async function getLLMModels(): Promise<LLMModel[]> {
  // 1. Fast path: persisted cache filled by the refresh endpoint.
  try {
    const cached = await readModelsCache({ allowStale: true });
    if (cached && cached.models.length > 0) {
      lastSuccessfulModels = cached.models;
      return normaliseCatalogModels(cached.models);
    }
  } catch {
    // Ignore KV failures and fall through to the light fetch.
  }

  // 2. Cold-start fallback: in-memory copy from a previous request.
  if (lastSuccessfulModels?.length) {
    return normaliseCatalogModels(lastSuccessfulModels);
  }

  // 3. Last resort: AA API only. No sitemap, no HTML scraping — minimal CPU.
  // Schedule a background file write so subsequent requests are instant.
  try {
    const models = await fetchLightModelsShared();
    if (models.length > 0) {
      return normaliseCatalogModels(models);
    }
  } catch {
    // Swallow — falling through to public scrape would burn CPU and risk
    // a render-time crash. Better to return [] and let the UI show an
    // empty state; the next cron run will repopulate KV.
  }

  // No upstream succeeded. Returning [] keeps the page renderable
  // (empty list) instead of throwing from getLLMModels and triggering
  // error.tsx, which would consume CPU rendering hundreds of error UIs.
  return [];
}


const CAPABILITY_PROGRESS_STEP = 60;

function reportCapabilityProgress(processed: number, total: number) {
  if (processed % CAPABILITY_PROGRESS_STEP !== 0 && processed !== total) return;
  logEvent("info", "refresh.capabilities_progress", { processed, total });
  reportProgress(`Model capabilities: ${processed}/${total}`);
}

// Champs relus en entier à chaque refresh : un null y dit « la source n'en donne plus », et efface l'ancienne valeur.
const CLEARED_BY_NULL: ReadonlySet<string> = new Set(["availability_status", "openness_index", "openrouter_weekly_rank"]);

function mergeDefinedModel<T extends object>(model: T, patch: Partial<T>): T {
  const next = { ...model };
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined && (value !== null || CLEARED_BY_NULL.has(key))) {
      (next as Record<string, unknown>)[key] = value;
    }
  }
  return next;
}

function nullIfZero(value: number | null | undefined): number | null | undefined {
  return value === 0 ? null : value;
}

function hasOnlyZeroPricing(pricing: Pricing): boolean {
  const values = [
    pricing.price_1m_blended_3_to_1,
    pricing.price_1m_input_tokens,
    pricing.price_1m_output_tokens,
    pricing.price_1m_cache_write_tokens,
    pricing.price_1m_reasoning_tokens,
    pricing.price_web_search,
    pricing.price_1m_cache_hit_tokens,
    pricing.price_1m_blended_7_2_1,
  ];
  return values.some((v) => v === 0) && values.every((v) => v == null || v === 0);
}

function normaliseUnavailableModel(model: LLMModel): LLMModel {
  const isOpenRouterOnly = model.id.startsWith("openrouter:");
  return {
    ...model,
    pricing:
      !isOpenRouterOnly && hasOnlyZeroPricing(model.pricing)
        ? {
            ...model.pricing,
            price_1m_blended_3_to_1: null,
            price_1m_input_tokens: null,
            price_1m_output_tokens: null,
            price_1m_cache_write_tokens: null,
            price_1m_reasoning_tokens: null,
            price_web_search: null,
            price_1m_cache_hit_tokens: null,
            price_1m_blended_7_2_1: null,
          }
        : model.pricing,
    median_output_tokens_per_second: nullIfZero(model.median_output_tokens_per_second) ?? null,
    median_time_to_first_token_seconds: nullIfZero(model.median_time_to_first_token_seconds) ?? null,
    median_time_to_first_answer_token: nullIfZero(model.median_time_to_first_answer_token) ?? null,
    end_to_end_response_time_seconds:
      nullIfZero(model.end_to_end_response_time_seconds) ?? null,
    time_per_task_seconds: nullIfZero(model.time_per_task_seconds),
  };
}

function normaliseUnavailableMetrics(models: LLMModel[]): LLMModel[] {
  return models.map(normaliseUnavailableModel);
}

/** OpenRouter-only rows have an AA page only when AA's sitemap lists their slug. */
function hasAAModelPage(model: LLMModel, aaPageSlugs: ReadonlySet<string>): boolean {
  return !model.id.startsWith("openrouter:") || aaPageSlugs.has(model.slug);
}

async function enrichModelsWithScrapedCapabilities(
  models: LLMModel[],
  aaPageSlugs: ReadonlySet<string>,
): Promise<LLMModel[]> {
  const normalised = normaliseUnavailableMetrics(models);
  const scrapable = normalised.filter((model) => hasAAModelPage(model, aaPageSlugs));
  const now = Date.now();
  const due = scrapable.filter((model) => capabilityReads.due(model.slug, now));
  reportProgress(`Model capabilities: ${due.length} pages to read, ${scrapable.length - due.length} read within the last day`);
  const reads = await mapPool(due, AA_PAGE_CONCURRENCY, (model) => readAACapabilities(model.slug), (done) => reportCapabilityProgress(done, due.length));
  due.forEach((model, i) => capabilityReads.record(model.slug, reads[i], now));
  capabilityReads.keepOnly(scrapable.map((model) => model.slug));
  const scrapableModels = new Set(scrapable);
  return normalised.map((model) =>
    mergeDefinedModel(model, scrapableModels.has(model) ? capabilityReads.get(model.slug) ?? {} : {}));
}

const HUGGINGFACE_PATCH_KEYS: Array<keyof LLMModel> = [
  "huggingface_id",
  "huggingface_url",
  "huggingface_official",
  "huggingface_org_verified",
  "huggingface_source",
  "huggingface_license",
  "huggingface_downloads",
  "huggingface_likes",
  "huggingface_pipeline_tag",
  "huggingface_library_name",
  "huggingface_tags",
  "huggingface_gated",
  "huggingface_private",
  "huggingface_inference_providers",
  "huggingface_created_at",
  "huggingface_last_modified",
  "is_open_weights",
];

function pickHuggingFacePatch(model: LLMModel): Partial<LLMModel> {
  const patch: Partial<LLMModel> = {};
  for (const key of HUGGINGFACE_PATCH_KEYS) {
    const value = model[key];
    if (value !== undefined) {
      (patch as Record<string, unknown>)[key] = value;
    }
  }
  return patch;
}

// Sans ce cache, chaque requête anonyme interrogeait Hugging Face avec le jeton du serveur.
const huggingFacePatch = cached(
  async (slug: string): Promise<Partial<LLMModel>> => {
    const model = (await getLLMModels()).find((m) => m.slug === slug);
    if (!model) return {};
    const combined = { ...model, ...(await modelCapabilities(slug)) };
    if (combined.is_open_weights !== true && combined.huggingface_official !== true) return {};
    const [enriched] = await enrichModelsWithHuggingFace([combined], {
      apiKey: getHuggingFaceApiKey(),
    });
    return pickHuggingFacePatch(enriched);
  },
  ["hf-model-patch"],
  { revalidate: CACHE_SCRAPE_SECONDS, serveStale: true, maxEntries: PER_MODEL_CACHE_ENTRIES },
);

function modelCapabilities(slug: string): Promise<Partial<LLMModel>> {
  return slug.startsWith("modelsdev-") ? Promise.resolve({}) : scrapeModelCapabilities(slug);
}

/** What Hugging Face says of an organisation, read once a day per organisation. */
export function getHuggingFaceOrg(organization: string): Promise<HuggingFaceOrg | null> {
  return readOrg(organization, getHuggingFaceApiKey());
}

export async function getLLMModelSupplementary(slug: string): Promise<Partial<LLMModel>> {
  if (!isSafeModelSlug(slug)) return {};
  const models = await getLLMModels();
  if (!models.some((m) => m.slug === slug)) return {};
  const [supplementary, patch] = await Promise.all([modelCapabilities(slug), huggingFacePatch(slug)]);
  return { ...supplementary, ...patch };
}


// ─── Coding Agents (AA Coding Agent Index) ─────────────────────────────────
// AA's coding-agents page tracks how harnesses (Claude Code, Cursor CLI, OpenCode…)
// perform with specific underlying models on a 3-benchmark composite index.
// La page coding-agents d'AA mesure comment chaque harnais (Claude Code, Cursor CLI…)
// performe avec un modèle donné sur 3 benchmarks composites.


const AA_AGENTS_PAGE = "https://artificialanalysis.ai/agents/coding-agents";

/**
 * Fetches the AA coding-agents leaderboard via Next.js RSC payload.
 * Cached for six hours to limit upstream requests.
 */
const getCodingAgentsCached = cached(
  async (): Promise<CodingAgent[]> => {
    try {
      const res = await fetchWithTimeout(
        AA_AGENTS_PAGE,
        {
          headers: {
            "User-Agent": SCRAPE_USER_AGENT,
            "RSC": "1",
            "Next-Router-Prefetch": "1",
            "Accept": "text/x-component, */*",
          },
        },
        SCRAPE_FETCH_TIMEOUT_MS
      );
      if (!res.ok) throw new Error("Coding agent source unavailable");
      const payload = await res.text();

      const agents = parseCodingAgents(payload);
      if (!agents.length) throw new Error("Coding agent data unavailable");
      return agents;
    } catch {
      throw new Error("Coding agent source unavailable");
    }
  },
  ["aa-coding-agents"],
  // RSC payload is bigger; refresh every 6h — leaderboard changes rarely.
  { revalidate: CACHE_RSC_SECONDS, serveStale: true, label: "Coding Agents" }
);

let codingAgentsRetryAt = 0;
export async function getCodingAgents(): Promise<CodingAgent[]> {
  if (Date.now() < codingAgentsRetryAt) return [];
  try { return await getCodingAgentsCached(); }
  catch { codingAgentsRetryAt = Date.now() + 30_000; return []; }
}
