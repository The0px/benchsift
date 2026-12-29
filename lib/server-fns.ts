// Server functions — the TanStack Start equivalent of the data-fetching that
// used to happen inside Next.js Server Components. Each wraps a `lib/api`
// call so it runs only on the server (route loaders call these).
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader, setResponseHeader } from "@tanstack/react-start/server";
import {
  getLLMModels,
  getLLMModelSupplementary,
  getHuggingFaceOrg,
  getCodingAgents,
  type LLMModel,
} from "@/lib/api";
import {
  getModelReasoningFamily,
  toModelDetailData,
  type ModelDetailData,
} from "@/lib/model-reasoning";
import {
  familyPoints,
  modelInsights,
  type ComparisonFamily,
  type ModelInsights,
} from "@/lib/model-insights";
import { modelAnalysis, type ModelAnalysis } from "@/lib/model-analysis";
import { isIndexedModel } from "@/lib/model-indexing";
import { cyberLeaderboard, type CyberLeaderboard } from "@/lib/cyber-index";
import { getDeepSweData, type DeepSweData } from "@/lib/deepswe";
import { matchDeepSweModels, type DeepSweModelInfo } from "@/lib/deepswe-catalog";
import { getFrontierCodeData, type FrontierCodeData } from "@/lib/frontiercode";
import { getFrontierMathData, type FrontierMathData } from "@/lib/frontiermath";
import { matchFrontierMathModels, type FrontierMathModelInfo } from "@/lib/frontiermath-catalog";
import { getCursorBenchData, type CursorBenchData } from "@/lib/cursorbench";
import { matchCursorBenchModels } from "@/lib/cursorbench-catalog";
import { getOpenAsrData, type OpenAsrData } from "@/lib/open-asr";
import { getCuaDriverBenchData, type CuaDriverBenchData } from "@/lib/cua-driver-bench";
import { getCuaSpeedrunData } from "@/lib/cua-speedrun";
import { CUA_SPEEDRUN_SPEC } from "@/lib/cua-speedrun-data";
import { getOsworldData } from "@/lib/osworld";
import { OSWORLD_SPEC } from "@/lib/osworld-data";
import { computerUseScores, matchCuaSpeedrunModels } from "@/lib/computer-use-ranking";
import { matchCuaDriverBenchModels } from "@/lib/cua-driver-bench-catalog";
import { getOpenTtsData } from "@/lib/open-tts";
import { OPEN_TTS_MAIN_BOARD, OPEN_TTS_SPEC } from "@/lib/open-tts-data";
import { getHarnessLeaderboardData, type HarnessLeaderboardData } from "@/lib/harness-leaderboard";
import { harnessProfile, harnessSlug, type HarnessProfile } from "@/lib/harness-profile";
import { EMPTY_LEADERBOARD, type LeaderboardData } from "@/lib/leaderboard-data";
import { EMPTY_CUA_DRIVER_BENCH } from "@/lib/cua-driver-bench-data";
import { matchArcAgiModels, matchLeaderboardNames, matchLeaderboardSlugs, matchTerminalBenchModels, matchTranscriptionNames, matchValsAiModels } from "@/lib/leaderboard-catalog";
import { matchAAArenaModels } from "@/lib/aa-media";
import { getAaArenasData } from "@/lib/aa-arenas";
import { AA_ARENAS_SPEC } from "@/lib/aa-arenas-data";
import { getDaisData } from "@/lib/dais";
import { DAIS_SPEC } from "@/lib/dais-data";
import { getProgressIndexData } from "@/lib/progress-index";
import { PROGRESS_INDEX_SPEC } from "@/lib/progress-index-data";
import { SEASON_COOKIE, readSeason, type SeasonState } from "@/lib/season";
import { getValsAiData } from "@/lib/vals-ai";
import { VALS_AI_SPEC } from "@/lib/vals-ai-data";
import { getTerminalBenchData } from "@/lib/terminal-bench";
import { TERMINAL_BENCH_SPEC } from "@/lib/terminal-bench-data";
import { matchMtebModels, matchOpenAsrModels, matchOpenTtsModels } from "@/lib/leaderboard-models";
import { getLmArenaData } from "@/lib/lmarena";
import { LMARENA_SPEC } from "@/lib/lmarena-data";
import { getMtebData } from "@/lib/mteb";
import { MTEB_SPEC } from "@/lib/mteb-data";
import { getArcAgiData } from "@/lib/arc-agi";
import { ARC_AGI_SPEC } from "@/lib/arc-agi-data";
import { getMathArenaData } from "@/lib/matharena";
import { MATHARENA_SPEC } from "@/lib/matharena-data";
import { getHermesIndexData, type HermesIndexData } from "@/lib/hermes-index";
import { matchHermesIndexModels } from "@/lib/hermes-index-catalog";
import { getAndroidBenchData, type AndroidBenchData } from "@/lib/android-bench";
import { matchAndroidBenchModels } from "@/lib/android-bench-catalog";
import { getAaSafetyData, type AaSafetyData } from "@/lib/aa-safety";
import { getOpennessData, type OpennessData } from "@/lib/openness";
import {
  modelBenchmarkResult,
  runDetail,
  type BenchmarkRunRef,
  type ModelBenchmarkKey,
  type ModelBenchmarkResult,
  MODEL_BENCHMARK_PAGES,
} from "@/lib/model-benchmark-results";
import { benchSiftScoreData, benchSiftStanding, type BenchSiftScore, type BenchSiftScoreData } from "@/lib/benchsift-score";
import { formatNumber } from "@/lib/format";
import { benchmarkHubEntry, benchmarkNews, type BenchmarkHubEntry, type BenchmarkNews } from "@/lib/benchmark-hub";
import {
  aa3dSummary,
  aaSafetySummary,
  opennessSummary,
  androidBenchSummary,
  codingAgentsSummary,
  cursorBenchSummary,
  cyberSummary,
  decisionIndexSummary,
  deepSweSummary,
  frontierCodeSummary,
  frontierMathSummary,
  hermesIndexSummary,
  openAsrSummary,
  harnessLeaderboardSummary,
  cuaDriverBenchSummary,
  leaderboardSummary,
  roboticsSummary,
} from "@/lib/benchmark-summaries";
import { deepSweCatalogKey } from "@/lib/deepswe-catalog";
import type { CatalogRunInfo } from "@/lib/benchmark-run-catalog";
import { getPersonalityData, type PersonalityData } from "@/lib/aa-personality";
import { matchFrontierCodeModels, matchOpennessModels, type FrontierCodeModelInfo } from "@/lib/frontiercode-catalog";
import { getAa3dData, type Aa3dData } from "@/lib/aa3d";
import { getDecisionIndexData, type DecisionIndexData } from "@/lib/decision-index";
import { getRoboticsData, type RoboticsData } from "@/lib/aa-robotics";
import {
  decisionIndexForModel,
  matchDecisionIndexModels,
  type DecisionIndexModelInfo,
  type ModelDecisionIndex,
} from "@/lib/decision-index-catalog";
import type { CompareModelOption } from "@/lib/compare-model";
import { modelKind, type CatalogueModelKind } from "@/lib/model-kind";
import type { Lang } from "@/lib/i18n";
import {
  buildHomeCatalogData,
  homeCatalogPreview,
  type HomeCatalogData,
} from "@/lib/home-catalog";
import { readCookieValue } from "@/lib/http-cookie";
import { readAnalyticsConsent, type AnalyticsConsent } from "@/lib/analytics-consent";
import { getModelCatalogPage } from "@/lib/model-catalog";
import { catalogueRefreshedAt, catalogueStats } from "@/lib/cron-cache";
import { carriedRankingDates } from "@/lib/catalogue-sources";
import {
  parseComparePair,
  featuredComparePairs,
  popularComparePairs,
  popularPairOrder,
  relatedComparePairs,
  type ComparePair,
} from "@/lib/compare-pairs";
import { resolveModelSlug } from "./model-identity";
import { withinRenderBudget } from "@/lib/html-cache";
import { creatorProfile, type CreatorProfile } from "@/lib/creator-profile";
import { exampleModels, type ExampleModel } from "@/lib/model-examples";

// Loaders also run inside cookie-personalised SSR documents. Never mark those
// documents public; the server snapshot already avoids repeated data work.
function setResponseCache(): void {
  try {
    setResponseHeader(
      "cache-control",
      "private, no-cache",
    );
  } catch {
    // The header helper only exists during request handling.
  }
}

/** Validates a model slug the same way the AA scraper does. */
function isSafeSlug(slug: unknown): slug is string {
  return typeof slug === "string" && /^[a-z0-9][a-z0-9._-]{1,119}$/i.test(slug);
}

const safeSlugs = (slugs: unknown): string[] => (Array.isArray(slugs) ? [...new Set(slugs.filter(isSafeSlug))].slice(0, 4) : []);

type ComputerUseSources = Parameters<typeof computerUseScores>[1];
const homeSnapshots = new WeakMap<LLMModel[], { computerUse: ComputerUseSources; full: HomeCatalogData; preview: HomeCatalogData }>();
const COMPUTER_USE_WAIT_MS = 3_000;

/** Passé ce délai, l'accueil s'affiche sans les scores de la source plutôt que de l'attendre. */
function withinHomeWait<T>(work: Promise<T>, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<T>((resolve) => { timer = setTimeout(() => resolve(fallback), COMPUTER_USE_WAIT_MS); });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

async function computerUseSources(): Promise<ComputerUseSources> {
  const [cuaDriverBench, cuaSpeedrun] = await Promise.all([
    withinHomeWait(getCuaDriverBenchData(), EMPTY_CUA_DRIVER_BENCH),
    withinHomeWait(getCuaSpeedrunData(), EMPTY_LEADERBOARD),
  ]);
  return { cuaDriverBench, cuaSpeedrun };
}

/** Project pagination on the server rather than sending the entire catalogue. */
export const fetchCatalogPage = createServerFn({ method: "GET" })
  .validator((page: number) => page)
  .handler(async ({ data }) => {
    setResponseCache();
    return getModelCatalogPage(await getLLMModels(), data);
  });

/**
 * Data of the home ranking. The default view's first render asks for a
 * preview (the top of the ranking); the browser then loads the full list.
 */
export const fetchHomeCatalog = createServerFn({ method: "GET" })
  .validator((input: { preview?: boolean } | undefined) => ({ preview: input?.preview === true }))
  .handler(async ({ data: { preview } }): Promise<HomeCatalogData> => {
    setResponseCache();
    const models = await getLLMModels();
    let data = homeSnapshots.get(models);
    // L'aperçu ne montre que le classement général : il n'attend pas ces sources.
    const computerUse = preview
      ? data?.computerUse ?? { cuaDriverBench: EMPTY_CUA_DRIVER_BENCH, cuaSpeedrun: EMPTY_LEADERBOARD }
      : await computerUseSources();
    if (!data || data.computerUse.cuaDriverBench !== computerUse.cuaDriverBench || data.computerUse.cuaSpeedrun !== computerUse.cuaSpeedrun) {
      const updatedAt = await catalogueRefreshedAt();
      const built = buildHomeCatalogData(models, computerUseScores(models, computerUse));
      const carriedScores = carriedRankingDates(await catalogueStats());
      const full = { ...built, updatedAt, carriedScores };
      data = { computerUse, full, preview: { ...homeCatalogPreview(full), updatedAt, carriedScores } };
      homeSnapshots.set(models, data);
    }
    return preview ? data.preview : data.full;
  });

/** A model and its matching reasoning variants (no scraped capabilities). */
export const fetchModelDetail = createServerFn({ method: "GET" })
  .validator((slug: string) => slug)
  .handler(async ({ data }): Promise<(ModelDetailData & ModelInsights & { analysis: ModelAnalysis | null; benchsift: BenchSiftScore | null; indexed: boolean }) | null> => {
    if (!isSafeSlug(data)) return null;
    const models = await getLLMModels();
    const slug = resolveModelSlug(models, data);
    const family = getModelReasoningFamily(models, slug);
    const detail = family ? toModelDetailData(family, slug) : null;
    if (!family || !detail) return null;
    const insights = modelInsights(models, family, detail.model);
    return {
      ...detail,
      ...insights,
      analysis: modelAnalysis(models, detail.model, insights.ranks),
      benchsift: benchSiftStanding(models, detail.model.slug),
      indexed: isIndexedModel(models, detail.model.slug),
    };
  });

/** Scraped capabilities for a model (context window, modalities, params…). */
export const fetchModelCapabilities = createServerFn({ method: "GET" })
  .validator((slug: string) => slug)
  .handler(async ({ data }): Promise<Partial<LLMModel>> => {
    if (!isSafeSlug(data)) return {};
    // A cached render is not held for a cold scrape: it goes out without
    // these details and is rendered again, with them, about 30 s later.
    return withinRenderBudget(getLLMModelSupplementary(data), {});
  });

/** The catalogue models whose creator publishes reviewed examples. */
export const fetchExampleModels = createServerFn({ method: "GET" }).handler(async (): Promise<ExampleModel[]> => {
  setResponseCache();
  return exampleModels(await getLLMModels());
});

/** A creator's profile from the catalogue, with the date of the catalogue it reads. */
export const fetchCreatorProfile = createServerFn({ method: "GET" })
  .validator((slug: string) => slug)
  .handler(async ({ data }): Promise<(CreatorProfile & { updatedAt: string | null }) | null> => {
    if (typeof data !== "string" || !isSafeSlug(data)) return null;
    setResponseCache();
    const profile = creatorProfile(await getLLMModels(), data);
    if (!profile) return null;
    const listed = profile.huggingFace?.organizations ?? [];
    const organizations = await withinRenderBudget(
      Promise.all(listed.map(async (organization) => {
        const read = await getHuggingFaceOrg(organization.id);
        return read ? { ...organization, name: read.name ?? organization.name, verified: organization.verified || read.verified } : organization;
      })),
      listed,
    );
    const huggingFace = profile.huggingFace && { ...profile.huggingFace, organizations };
    return { ...profile, huggingFace, updatedAt: await catalogueRefreshedAt() };
  });

const searchOptionsCache = new WeakMap<LLMModel[], CompareModelOption[]>();

/** Options de recherche de tout le catalogue : les champs absents sont omis, car la liste est sérialisée dans la page. */
function modelSearchOptions(models: LLMModel[]): CompareModelOption[] {
  const cached = searchOptionsCache.get(models);
  if (cached) return cached;
  const options = models.map((model): CompareModelOption => {
    const option: CompareModelOption = {
      id: model.id,
      name: model.name,
      slug: model.slug,
      model_creator: { name: model.model_creator.name, slug: model.model_creator.slug },
      intelligence_score: model.evaluations.artificial_analysis_intelligence_index ?? null,
    };
    const kind = modelKind(model);
    if (kind !== "text") option.kind = kind;
    if (model.provider_icon_url) option.provider_icon_url = model.provider_icon_url;
    if (model.search_aliases?.length) option.search_aliases = model.search_aliases;
    if (model.stealth_history?.length) option.stealth_history = model.stealth_history;
    return option;
  });
  searchOptionsCache.set(models, options);
  return options;
}

/** La liste que la recherche globale (⌘K) charge à sa première ouverture. */
export const fetchSearchIndex = createServerFn({ method: "GET" }).handler(
  async (): Promise<CompareModelOption[]> => {
    setResponseCache();
    return modelSearchOptions(await getLLMModels());
  },
);

/** Lightweight search options + the selected, enriched comparison models. */
export const fetchCompareData = createServerFn({ method: "GET" })
  .validator((slugs: string[]) => slugs)
  .handler(
    async ({ data }): Promise<{
      allModels: CompareModelOption[];
      selected: LLMModel[];
      /** The kind of the compared models; null while none is chosen. */
      kind: CatalogueModelKind | null;
      /** Requested models left out because their kind differs from the first one's. */
      dropped: number;
      families: Record<string, ComparisonFamily>;
      /** Score BenchSift des modèles comparés, par slug ; absent quand aucune source ne les a mesurés. */
      benchsift: Record<string, number>;
      /** Popular pairs linked from the empty comparator; empty once models are chosen. */
      popularPairs: ComparePair[];
    }> => {
      setResponseCache();
      const slugs = safeSlugs(data);
      const models = await getLLMModels();
      const bySlug = new Map(models.map(model => [model.slug, model]));
      const selectedModels = [...new Set(slugs.map(slug => resolveModelSlug(models, slug)))].map(slug => bySlug.get(slug));
      const allModels = modelSearchOptions(models);
      const known = selectedModels.filter(
        (m): m is NonNullable<typeof m> => m != null,
      );
      // Models of different kinds share no measure: the first one sets the comparison's kind.
      const kind = known[0] ? modelKind(known[0]) : null;
      const selected = known.filter((model) => modelKind(model) === kind);
      // Each compared model brings its reasoning levels, plotted as one curve.
      const families: Record<string, ComparisonFamily> = {};
      for (const model of selected) {
        const family = getModelReasoningFamily(models, model.slug);
        if (family) {
          families[model.slug] = { familyKey: family.familyKey, familyName: family.familyName, points: familyPoints(family) };
        }
      }
      const benchsift = Object.fromEntries(selected.flatMap((model) => {
        const standing = benchSiftStanding(models, model.slug);
        return standing ? [[model.slug, standing.score]] : [];
      }));
      return { benchsift, allModels, selected, kind, dropped: known.length - selected.length, families, popularPairs: slugs.length === 0 ? featuredComparePairs(models) : [] };
    },
  );

interface ComparePairData {
  /** Slugs in the order of the address. */
  pair: [string, string];
  /** The address the pair is indexed at, when it differs from the request. */
  redirectTo: [string, string] | null;
  /** Indexed: one of the popular pairs. */
  popular: boolean;
  related: ComparePair[];
}

/**
 * A static comparison page: its two models with everything /compare needs,
 * whether search engines index it, and links to related popular pairs.
 */
export const fetchComparePair = createServerFn({ method: "GET" })
  .validator((pair: string) => pair)
  .handler(async ({ data: pairSlug }): Promise<(ComparePairData & Awaited<ReturnType<typeof fetchCompareData>>) | null> => {
    if (typeof pairSlug !== "string" || pairSlug.length > 250) return null;
    const models = await getLLMModels();
    const known = new Set(models.map((model) => model.slug));
    const parsed = parseComparePair(pairSlug, (slug) => isSafeSlug(slug) && known.has(slug));
    if (!parsed) return null;
    const pairs = popularComparePairs(models);
    const order = popularPairOrder(pairs, parsed[0], parsed[1]);
    const compare = await fetchCompareData({ data: parsed });
    if (compare.selected.length !== 2) return null;
    return {
      ...compare,
      pair: parsed,
      redirectTo: order && (order[0] !== parsed[0] || order[1] !== parsed[1]) ? order : null,
      popular: order !== null,
      related: relatedComparePairs(pairs, parsed[0], parsed[1]),
    };
  });

/** AA coding-agents leaderboard. */
export const fetchCodingAgents = createServerFn({ method: "GET" }).handler(
  async () => { setResponseCache(); return getCodingAgents(); },
);

const cyberSnapshots = new WeakMap<LLMModel[], CyberLeaderboard>();

/** The Cyber Index of a catalogue, computed once per catalogue. */
function cyberIndexOf(models: LLMModel[]): CyberLeaderboard {
  let data = cyberSnapshots.get(models);
  if (!data) { data = cyberLeaderboard(models); cyberSnapshots.set(models, data); }
  return data;
}

/** Artificial Analysis Cyber Index, as stored in the catalogue by the refresh job. */
export const fetchCyberIndex = createServerFn({ method: "GET" }).handler(
  async (): Promise<CyberLeaderboard & { refreshed_at: string | null }> => {
    setResponseCache();
    const models = await getLLMModels();
    // The Cyber Index lives in the catalogue, so its date is the catalogue's.
    return { ...cyberIndexOf(models), refreshed_at: await catalogueRefreshedAt() };
  },
);

/** Datacurve DeepSWE leaderboard. */
export const fetchDeepSweData = createServerFn({ method: "GET" }).handler(
  async (): Promise<DeepSweData & { catalog: Record<string, DeepSweModelInfo> }> => {
    setResponseCache();
    const [data, models] = await Promise.all([getDeepSweData(), getLLMModels()]);
    const rows = data.leaderboards.flatMap((leaderboard) => leaderboard.rows);
    return { ...data, catalog: matchDeepSweModels(models, rows) };
  },
);

/** Artificial Analysis FrontierCode leaderboard. */
export const fetchFrontierCodeData = createServerFn({ method: "GET" }).handler(
  async (): Promise<FrontierCodeData & { catalog: Record<string, FrontierCodeModelInfo> }> => {
    setResponseCache();
    const [data, models] = await Promise.all([getFrontierCodeData(), getLLMModels()]);
    return { ...data, catalog: matchFrontierCodeModels(models, data.rows) };
  },
);

/** Epoch AI FrontierMath v2 results for both tiers, matched to the catalogue. */
export const fetchFrontierMathData = createServerFn({ method: "GET" }).handler(
  async (): Promise<FrontierMathData & { catalog: Record<string, FrontierMathModelInfo> }> => {
    setResponseCache();
    const [data, models] = await Promise.all([getFrontierMathData(), getLLMModels()]);
    return { ...data, catalog: matchFrontierMathModels(models, [...data.tiers.tiers_1_3, ...data.tiers.tier_4]) };
  },
);

/** Cursor's CursorBench leaderboard, matched to the catalogue by model and reasoning level. */
export const fetchCursorBenchData = createServerFn({ method: "GET" }).handler(
  async (): Promise<CursorBenchData & { catalog: Record<string, CatalogRunInfo> }> => {
    setResponseCache();
    const [data, models] = await Promise.all([getCursorBenchData(), getLLMModels()]);
    return { ...data, catalog: matchCursorBenchModels(models, data.rows) };
  },
);

/** harness-hub's Harness Leaderboard: harnesses ranked with the model held fixed. It names no catalogue model as a row. */
export const fetchHarnessLeaderboardData = createServerFn({ method: "GET" }).handler(
  async (): Promise<HarnessLeaderboardData> => {
    setResponseCache();
    return getHarnessLeaderboardData();
  },
);

/** A harness's profile across both harness sources, with the catalogue pages of the models it was run with. */
export const fetchHarnessProfile = createServerFn({ method: "GET" })
  .validator((slug: string) => slug)
  .handler(async ({ data }): Promise<(HarnessProfile & { modelPages: string[] }) | null> => {
    if (typeof data !== "string" || !harnessSlug(data)) return null;
    setResponseCache();
    const [agents, hub, models] = await Promise.all([getCodingAgents(), getHarnessLeaderboardData(), getLLMModels()]);
    const profile = harnessProfile(agents, hub, data);
    if (!profile) return null;
    const catalogue = new Set(models.map((model) => model.slug));
    // La fiche résout aussi les alias : un agent listé sous l'ancien identifiant garde son lien.
    const modelPages = [...new Set(profile.agents.map(({ agent }) => agent.model_slug))].filter((slug) => catalogue.has(resolveModelSlug(models, slug)));
    return { ...profile, modelPages };
  });

/** A ranked-table leaderboard with the catalogue models its rows name. */
type CatalogLeaderboard = LeaderboardData & { catalog: Record<string, CatalogRunInfo> };

/** Arena (LMArena) ratings from blind votes, matched to the catalogue by name and reasoning effort. */
export const fetchLmArenaData = createServerFn({ method: "GET" }).handler(
  async (): Promise<CatalogLeaderboard> => {
    setResponseCache();
    const [data, models] = await Promise.all([getLmArenaData(), getLLMModels()]);
    return { ...data, catalog: matchLeaderboardNames(models, data) };
  },
);

/** The MTEB embedding leaderboard, matched to the catalogue by Hugging Face repository. */
export const fetchMtebData = createServerFn({ method: "GET" }).handler(
  async (): Promise<CatalogLeaderboard> => {
    setResponseCache();
    const [data, models] = await Promise.all([getMtebData(), getLLMModels()]);
    return { ...data, catalog: matchMtebModels(models, data) };
  },
);

/** ARC Prize results on the semi-private ARC-AGI sets, matched to the catalogue by name and reasoning effort. */
export const fetchArcAgiData = createServerFn({ method: "GET" }).handler(
  async (): Promise<CatalogLeaderboard> => {
    setResponseCache();
    const [data, models] = await Promise.all([getArcAgiData(), getLLMModels()]);
    return { ...data, catalog: matchArcAgiModels(models, data) };
  },
);

/** MathArena's overall ranking, matched to the catalogue by name and reasoning effort. */
export const fetchMathArenaData = createServerFn({ method: "GET" }).handler(
  async (): Promise<CatalogLeaderboard> => {
    setResponseCache();
    const [data, models] = await Promise.all([getMathArenaData(), getLLMModels()]);
    return { ...data, catalog: matchLeaderboardNames(models, data) };
  },
);

/** Terminal-Bench's official leaderboard, matched to the catalogue by name and reasoning effort. */
export const fetchTerminalBenchData = createServerFn({ method: "GET" }).handler(
  async (): Promise<CatalogLeaderboard> => {
    setResponseCache();
    const [data, models] = await Promise.all([getTerminalBenchData(), getLLMModels()]);
    return { ...data, catalog: matchTerminalBenchModels(models, data) };
  },
);

/** Artificial Analysis Progress Index, matched to the catalogue by slug. */
export const fetchProgressIndexData = createServerFn({ method: "GET" }).handler(
  async (): Promise<CatalogLeaderboard> => {
    setResponseCache();
    const [data, models] = await Promise.all([getProgressIndexData(), getLLMModels()]);
    return { ...data, catalog: matchLeaderboardSlugs(models, data) };
  },
);

/** Vals AI's indexes of professional work, matched to the catalogue by slug, name and reasoning effort. */
export const fetchValsAiData = createServerFn({ method: "GET" }).handler(
  async (): Promise<CatalogLeaderboard> => {
    setResponseCache();
    const [data, models] = await Promise.all([getValsAiData(), getLLMModels()]);
    return { ...data, catalog: matchValsAiModels(models, data) };
  },
);

/** Artificial Analysis music and video editing arenas, matched to the catalogue by creator and name. */
export const fetchAaArenasData = createServerFn({ method: "GET" }).handler(
  async (): Promise<CatalogLeaderboard> => {
    setResponseCache();
    const [data, models] = await Promise.all([getAaArenasData(), getLLMModels()]);
    return { ...data, catalog: matchAAArenaModels(models, data) };
  },
);

/** DAIS-2 speech recognition leaderboard, matched to the catalogue by name. */
export const fetchDaisData = createServerFn({ method: "GET" }).handler(
  async (): Promise<CatalogLeaderboard> => {
    setResponseCache();
    const [data, models] = await Promise.all([getDaisData(), getLLMModels()]);
    return { ...data, catalog: matchTranscriptionNames(models, data) };
  },
);

/** Hugging Face's Open TTS Leaderboard, matched to the catalogue by repository. */
export const fetchOpenTtsData = createServerFn({ method: "GET" }).handler(
  async (): Promise<CatalogLeaderboard> => {
    setResponseCache();
    const [data, models] = await Promise.all([getOpenTtsData(), getLLMModels()]);
    return { ...data, catalog: matchOpenTtsModels(models, data) };
  },
);

/** Le score BenchSift de chaque modèle de texte, avec la place qu'il tient dans chaque source. */
export const fetchBenchSiftScoreData = createServerFn({ method: "GET" }).handler(
  async (): Promise<BenchSiftScoreData> => {
    setResponseCache();
    const models = await getLLMModels();
    return benchSiftScoreData(models);
  },
);

/** The Hugging Face Open ASR Leaderboard, matched to the catalogue by Hugging Face repository. */
export const fetchOpenAsrData = createServerFn({ method: "GET" }).handler(
  async (): Promise<OpenAsrData & { catalog: Record<string, CatalogRunInfo> }> => {
    setResponseCache();
    const [data, models] = await Promise.all([getOpenAsrData(), getLLMModels()]);
    return { ...data, catalog: matchOpenAsrModels(models, data.tables) };
  },
);

/** Nous Research's Hermes Index, matched to the catalogue by model at high reasoning effort. */
export const fetchHermesIndexData = createServerFn({ method: "GET" }).handler(
  async (): Promise<HermesIndexData & { catalog: Record<string, CatalogRunInfo> }> => {
    setResponseCache();
    const [data, models] = await Promise.all([getHermesIndexData(), getLLMModels()]);
    return { ...data, catalog: matchHermesIndexModels(models, data.rows) };
  },
);

/** Google's Android Bench, both task sets, matched to the catalogue by model and reasoning level. */
export const fetchAndroidBenchData = createServerFn({ method: "GET" }).handler(
  async (): Promise<AndroidBenchData & { catalog: Record<string, CatalogRunInfo> }> => {
    setResponseCache();
    const [data, models] = await Promise.all([getAndroidBenchData(), getLLMModels()]);
    return { ...data, catalog: matchAndroidBenchModels(models, [...data.long_horizon.rows, ...data.v1.rows]) };
  },
);

/** Cua Driver Bench relancé sur AgentEnv ; le catalogue est rangé par nom de modèle. */
export const fetchCuaDriverBenchData = createServerFn({ method: "GET" }).handler(
  async (): Promise<CuaDriverBenchData & { catalog: Record<string, CatalogRunInfo> }> => {
    setResponseCache();
    const [data, models] = await Promise.all([getCuaDriverBenchData(), getLLMModels()]);
    return { ...data, catalog: matchCuaDriverBenchModels(models, data) };
  },
);

/** Le tableau officiel d'OSWorld 2.0, un classement par version des tâches. */
export const fetchOsworldData = createServerFn({ method: "GET" }).handler(
  async (): Promise<LeaderboardData & { catalog: Record<string, CatalogRunInfo> }> => {
    setResponseCache();
    const [data, models] = await Promise.all([getOsworldData(), getLLMModels()]);
    return { ...data, catalog: matchLeaderboardNames(models, data) };
  },
);

/** Les essais de cua-speedrun, un classement par jeu de tâches. */
export const fetchCuaSpeedrunData = createServerFn({ method: "GET" }).handler(
  async (): Promise<LeaderboardData & { catalog: Record<string, CatalogRunInfo> }> => {
    setResponseCache();
    const [data, models] = await Promise.all([getCuaSpeedrunData(), getLLMModels()]);
    return { ...data, catalog: matchCuaSpeedrunModels(models, data) };
  },
);

/** Artificial Analysis Safety Index; rows join the catalogue by AA slug, as FrontierCode's do. */
export const fetchAaSafetyData = createServerFn({ method: "GET" }).handler(
  async (): Promise<AaSafetyData & { catalog: Record<string, FrontierCodeModelInfo> }> => {
    setResponseCache();
    const [data, models] = await Promise.all([getAaSafetyData(), getLLMModels()]);
    return { ...data, catalog: matchFrontierCodeModels(models, data.rows) };
  },
);

/** Artificial Analysis Openness Index; rows join the catalogue by AA id, then by the chart's slug. */
export const fetchOpennessData = createServerFn({ method: "GET" }).handler(
  async (): Promise<OpennessData & { catalog: Record<string, FrontierCodeModelInfo> }> => {
    setResponseCache();
    const [data, models] = await Promise.all([getOpennessData(), getLLMModels()]);
    return { ...data, catalog: matchOpennessModels(models, data.rows) };
  },
);

/** Artificial Analysis AA-PersonalityBench trait ratings, matched to the catalogue like FrontierCode. */
export const fetchPersonalityData = createServerFn({ method: "GET" }).handler(
  async (): Promise<PersonalityData & { catalog: Record<string, FrontierCodeModelInfo> }> => {
    setResponseCache();
    const [data, models] = await Promise.all([getPersonalityData(), getLLMModels()]);
    return { ...data, catalog: matchFrontierCodeModels(models, data.rows) };
  },
);

/** Artificial Analysis AA-3D leaderboard; rows join the catalogue by AA slug, as FrontierCode's do. */
export const fetchAa3dData = createServerFn({ method: "GET" }).handler(
  async (): Promise<Aa3dData & { catalog: Record<string, FrontierCodeModelInfo> }> => {
    setResponseCache();
    const [data, models] = await Promise.all([getAa3dData(), getLLMModels()]);
    return { ...data, catalog: matchFrontierCodeModels(models, data.rows) };
  },
);

/** Artificial Analysis AA-Robotics results, matched to the catalogue like FrontierCode. */
export const fetchRoboticsData = createServerFn({ method: "GET" }).handler(
  async (): Promise<RoboticsData & { catalog: Record<string, FrontierCodeModelInfo> }> => {
    setResponseCache();
    const [data, models] = await Promise.all([getRoboticsData(), getLLMModels()]);
    return { ...data, catalog: matchFrontierCodeModels(models, data.rows) };
  },
);

const decisionMatches = new WeakMap<DecisionIndexData, WeakMap<LLMModel[], Record<string, DecisionIndexModelInfo>>>();

/** Catalogue matches of a Decision Index snapshot, computed once per snapshot pair. */
function decisionIndexMatches(data: DecisionIndexData, models: LLMModel[]): Record<string, DecisionIndexModelInfo> {
  let byModels = decisionMatches.get(data);
  if (!byModels) { byModels = new WeakMap(); decisionMatches.set(data, byModels); }
  let matches = byModels.get(models);
  if (!matches) { matches = matchDecisionIndexModels(models, data.rows); byModels.set(models, matches); }
  return matches;
}

/** Artificial Analysis Decision Index leaderboard. */
export const fetchDecisionIndexData = createServerFn({ method: "GET" }).handler(
  async (): Promise<DecisionIndexData & { catalog: Record<string, DecisionIndexModelInfo> }> => {
    setResponseCache();
    const [data, models] = await Promise.all([getDecisionIndexData(), getLLMModels()]);
    return { ...data, catalog: decisionIndexMatches(data, models) };
  },
);

/** Decision Index result of one catalogue model, streamed to its page. */
export const fetchModelDecisionIndex = createServerFn({ method: "GET" })
  .validator((slug: string) => slug)
  .handler(async ({ data: slug }): Promise<ModelDecisionIndex | null> => {
    if (!isSafeSlug(slug)) return null;
    const result = Promise.all([getDecisionIndexData(), getLLMModels()])
      .then(([data, models]) => decisionIndexForModel(data.rows, decisionIndexMatches(data, models), slug));
    return withinRenderBudget(result, null);
  });

type BenchmarkSnapshots = [
  Awaited<ReturnType<typeof getCodingAgents>>,
  DeepSweData,
  CursorBenchData,
  HermesIndexData,
  AndroidBenchData,
  AaSafetyData,
  Aa3dData,
  RoboticsData,
  OpenAsrData,
  LeaderboardData,
];

const benchmarkRefs = new WeakMap<LLMModel[], { snapshots: BenchmarkSnapshots; refs: Record<ModelBenchmarkKey, BenchmarkRunRef[]> }>();

/**
 * Every standalone leaderboard joined to the catalogue, computed once per
 * catalogue and set of snapshots: each matcher runs here, not per page view.
 */
function benchmarkRunRefs(models: LLMModel[], snapshots: BenchmarkSnapshots): Record<ModelBenchmarkKey, BenchmarkRunRef[]> {
  const known = benchmarkRefs.get(models);
  if (known && known.snapshots.every((snapshot, index) => snapshot === snapshots[index])) return known.refs;
  const [agents, deepSwe, cursorBench, hermes, android, safety, aa3d, robotics, openAsr, openTts] = snapshots;
  const bySlug = new Set(models.map((model) => model.slug));
  const deepSweRows = deepSwe.leaderboards[0]?.rows ?? [];
  const deepSweCatalog = matchDeepSweModels(models, deepSweRows);
  const cursorCatalog = matchCursorBenchModels(models, cursorBench.rows);
  const hermesCatalog = matchHermesIndexModels(models, hermes.rows);
  const androidCatalog = matchAndroidBenchModels(models, android.long_horizon.rows);
  const safetyCatalog = matchFrontierCodeModels(models, safety.rows);
  const aa3dCatalog = matchFrontierCodeModels(models, aa3d.rows);
  const roboticsCatalog = matchFrontierCodeModels(models, robotics.rows);
  const openAsrCatalog = matchOpenAsrModels(models, openAsr.tables);
  const openTtsCatalog = matchOpenTtsModels(models, openTts);
  const refs: Record<ModelBenchmarkKey, BenchmarkRunRef[]> = {
    codingAgents: agents.map((agent) => {
      const slug = resolveModelSlug(models, agent.model_slug);
      return { slug: bySlug.has(slug) ? slug : null, score: agent.coding_agent_index, detail: runDetail(agent.agent_name, agent.models[0]?.effort) };
    }),
    deepswe: deepSweRows.map((row) => ({
      slug: deepSweCatalog[deepSweCatalogKey(row.model, row.reasoning_effort)]?.slug ?? null,
      score: row.pass_at_1 === null ? null : row.pass_at_1 * 100,
      detail: runDetail(row.reasoning_effort, row.harness),
    })),
    cursorbench: cursorBench.rows.map((row) => ({ slug: cursorCatalog[row.id]?.slug ?? null, score: row.score * 100, detail: runDetail(row.effort) })),
    hermesIndex: hermes.rows.map((row) => ({ slug: hermesCatalog[row.id]?.slug ?? null, score: row.index, detail: null })),
    androidBench: android.long_horizon.rows.map((row) => ({ slug: androidCatalog[row.id]?.slug ?? null, score: row.score, detail: runDetail(row.effort, row.agent) })),
    safety: safety.rows.map((row) => ({ slug: safetyCatalog[row.slug]?.slug ?? null, score: row.index, detail: row.name.match(/\(([^()]+)\)$/)?.[1] ?? null })),
    aa3d: aa3d.rows.map((row) => ({ slug: aa3dCatalog[row.slug]?.slug ?? null, score: row.elo, detail: row.configuration })),
    robotics: robotics.rows.map((row) => ({ slug: roboticsCatalog[row.slug]?.slug ?? null, score: row.score, detail: runDetail(row.harness) })),
    // The English short-form average, the table the leaderboard opens on.
    openAsr: openAsr.tables.english.rows.map((row) => ({ slug: openAsrCatalog[row.id]?.slug ?? null, score: row.average, detail: null, rank: row.rank })),
    // English with the model's own voice, the board the page opens on.
    openTts: (openTts.boards.find((board) => board.id === OPEN_TTS_MAIN_BOARD)?.rows ?? []).map((row) => ({
      slug: openTtsCatalog[row.id]?.slug ?? null,
      score: row.score * 100,
      detail: row.id.match(/ \(([^()]+)\)$/)?.[1] ?? null,
    })),
  };
  benchmarkRefs.set(models, { snapshots, refs });
  return refs;
}

/**
 * Results of one catalogue model, and of its other reasoning levels, on the
 * standalone benchmark pages; streamed to its page.
 */
export const fetchModelBenchmarkResults = createServerFn({ method: "GET" })
  .validator((slug: string) => slug)
  .handler(async ({ data: slug }): Promise<ModelBenchmarkResult[]> => {
    if (!isSafeSlug(slug)) return [];
    return withinRenderBudget(benchmarkResultsOf([slug]).then((results) => Object.values(results)[0] ?? []), []);
  });

/** Standalone benchmark results of each compared model, keyed by catalogue slug; streamed. */
export const fetchCompareBenchmarkResults = createServerFn({ method: "GET" })
  .validator((slugs: string[]) => slugs)
  .handler(async ({ data }): Promise<Record<string, ModelBenchmarkResult[]>> => {
    const slugs = safeSlugs(data);
    if (!slugs.length) return {};
    setResponseCache();
    return benchmarkResultsOf(slugs);
  });

/**
 * Results on the standalone benchmark pages of catalogue models (an alias
 * resolves to its model), each with its other reasoning levels.
 */
async function benchmarkResultsOf(slugs: string[]): Promise<Record<string, ModelBenchmarkResult[]>> {
  const [models, snapshots] = await Promise.all([
    getLLMModels(),
    Promise.all([
      getCodingAgents(),
      getDeepSweData(),
      getCursorBenchData(),
      getHermesIndexData(),
      getAndroidBenchData(),
      getAaSafetyData(),
      getAa3dData(),
      getRoboticsData(),
      getOpenAsrData(),
      getOpenTtsData(),
    ]),
  ]);
  const refs = benchmarkRunRefs(models, snapshots as BenchmarkSnapshots);
  return Object.fromEntries(slugs.map((requested) => {
    const slug = resolveModelSlug(models, requested);
    const variants = getModelReasoningFamily(models, slug)?.variants ?? [];
    const family = new Set([slug, ...variants.map((variant) => variant.model.slug)]);
    return [slug, MODEL_BENCHMARK_PAGES.flatMap(({ key }) => modelBenchmarkResult(key, refs[key], family) ?? [])];
  }));
}

type HubSnapshots = [
  Awaited<ReturnType<typeof getCodingAgents>>,
  DeepSweData,
  FrontierCodeData,
  CursorBenchData,
  AndroidBenchData,
  FrontierMathData,
  HermesIndexData,
  DecisionIndexData,
  AaSafetyData,
  Aa3dData,
  RoboticsData,
  PersonalityData,
  OpennessData,
  OpenAsrData,
  HarnessLeaderboardData,
  LeaderboardData,
  LeaderboardData,
  LeaderboardData,
  LeaderboardData,
  LeaderboardData,
  LeaderboardData,
  LeaderboardData,
  LeaderboardData,
  LeaderboardData,
  CuaDriverBenchData,
  LeaderboardData,
  LeaderboardData,
  LeaderboardData,
];

const hubEntries = new WeakMap<LLMModel[], { snapshots: HubSnapshots; refreshedAt: string | null; entries: BenchmarkHubEntry[] }>();

/** Le score BenchSift n'a pas de source externe : son entrée vient du catalogue lui-même. */
function benchSiftHubEntry(models: LLMModel[], refreshedAt: string | null): BenchmarkHubEntry {
  const { rows } = benchSiftScoreData(models);
  const leader = rows[0];
  return {
    href: "/benchmarks/benchsift-score",
    leader: leader
      ? { name: leader.name, href: `/models/${encodeURIComponent(leader.slug)}`, score: { en: formatNumber(leader.score, "en"), fr: formatNumber(leader.score, "fr") } }
      : null,
    count: rows.length,
    unit: "models",
    updatedAt: refreshedAt,
    sourceDate: null,
  };
}

/**
 * The leader and size of every standalone leaderboard, from the summaries the
 * pages show; computed once per catalogue and set of snapshots.
 */
function benchmarkHub(models: LLMModel[], snapshots: HubSnapshots, refreshedAt: string | null): BenchmarkHubEntry[] {
  const known = hubEntries.get(models);
  if (known && known.refreshedAt === refreshedAt && known.snapshots.every((snapshot, index) => snapshot === snapshots[index])) return known.entries;
  const [agents, deepSwe, frontierCode, cursorBench, android, frontierMath, hermes, decision, safety, aa3d, robotics, personality, openness, openAsr, harness, lmArena, mteb, arcAgi, mathArena, terminalBench, progressIndex, aaArenas, dais, valsAi, cuaDriverBench, osworld, cuaSpeedrun, openTts] = snapshots;
  const entries: BenchmarkHubEntry[] = [
    benchmarkHubEntry("/agents/coding", codingAgentsSummary(agents)),
    benchmarkHubEntry("/benchmarks/harness-leaderboard", harnessLeaderboardSummary(harness)),
    benchmarkHubEntry("/benchmarks/deepswe", deepSweSummary({ ...deepSwe, catalog: matchDeepSweModels(models, deepSwe.leaderboards[0]?.rows ?? []) })),
    benchmarkHubEntry("/benchmarks/frontiercode", frontierCodeSummary({ ...frontierCode, catalog: matchFrontierCodeModels(models, frontierCode.rows) })),
    benchmarkHubEntry("/benchmarks/cursorbench", cursorBenchSummary({ ...cursorBench, catalog: matchCursorBenchModels(models, cursorBench.rows) })),
    benchmarkHubEntry("/benchmarks/android-bench", androidBenchSummary({ ...android, catalog: matchAndroidBenchModels(models, android.long_horizon.rows) })),
    benchmarkHubEntry("/benchmarks/frontiermath", frontierMathSummary({ ...frontierMath, catalog: matchFrontierMathModels(models, frontierMath.tiers.tiers_1_3) })),
    benchmarkHubEntry("/benchmarks/hermes-index", hermesIndexSummary({ ...hermes, catalog: matchHermesIndexModels(models, hermes.rows) })),
    benchmarkHubEntry("/benchmarks/decision-index", decisionIndexSummary({ ...decision, catalog: decisionIndexMatches(decision, models) })),
    benchmarkHubEntry("/benchmarks/safety", aaSafetySummary({ ...safety, catalog: matchFrontierCodeModels(models, safety.rows) })),
    benchmarkHubEntry("/benchmarks/cyber", cyberSummary({ ...cyberIndexOf(models), refreshed_at: refreshedAt })),
    benchmarkHubEntry("/benchmarks/openness", opennessSummary({ ...openness, catalog: matchOpennessModels(models, openness.rows) })),
    benchmarkHubEntry("/benchmarks/aa-3d", aa3dSummary({ ...aa3d, catalog: matchFrontierCodeModels(models, aa3d.rows) })),
    benchmarkHubEntry("/benchmarks/robotics", roboticsSummary({ ...robotics, catalog: matchFrontierCodeModels(models, robotics.rows) })),
    benchSiftHubEntry(models, refreshedAt),
    // Personality rates traits, so it has no leader: only its rated models.
    { href: "/benchmarks/personality", leader: null, count: personality.rows.length, unit: "models", updatedAt: personality.fetched_at ?? null, sourceDate: null },
    benchmarkHubEntry("/benchmarks/open-asr", openAsrSummary({ ...openAsr, catalog: matchOpenAsrModels(models, openAsr.tables) })),
    benchmarkHubEntry("/benchmarks/lmarena", leaderboardSummary("LMArena", "lmArena", { ...lmArena, catalog: matchLeaderboardNames(models, lmArena) }, LMARENA_SPEC)),
    benchmarkHubEntry("/benchmarks/mteb", leaderboardSummary("MTEB", "mteb", { ...mteb, catalog: matchMtebModels(models, mteb) }, MTEB_SPEC)),
    benchmarkHubEntry("/benchmarks/arc-agi", leaderboardSummary("ARC-AGI", "arcAgi", { ...arcAgi, catalog: matchArcAgiModels(models, arcAgi) }, ARC_AGI_SPEC)),
    benchmarkHubEntry("/benchmarks/matharena", leaderboardSummary("MathArena", "mathArena", { ...mathArena, catalog: matchLeaderboardNames(models, mathArena) }, MATHARENA_SPEC)),
    benchmarkHubEntry("/benchmarks/terminal-bench", leaderboardSummary("Terminal-Bench", "terminalBench", { ...terminalBench, catalog: matchTerminalBenchModels(models, terminalBench) }, TERMINAL_BENCH_SPEC)),
    benchmarkHubEntry("/benchmarks/progress-index", leaderboardSummary("AA Progress Index", "progressIndex", { ...progressIndex, catalog: matchLeaderboardSlugs(models, progressIndex) }, PROGRESS_INDEX_SPEC)),
    benchmarkHubEntry("/benchmarks/aa-arenas", leaderboardSummary("AA Arenas", "aaArenas", { ...aaArenas, catalog: matchAAArenaModels(models, aaArenas) }, AA_ARENAS_SPEC)),
    benchmarkHubEntry("/benchmarks/dais", leaderboardSummary("DAIS-2", "dais", { ...dais, catalog: matchTranscriptionNames(models, dais) }, DAIS_SPEC)),
    benchmarkHubEntry("/benchmarks/vals-ai", leaderboardSummary("Vals AI", "valsAi", { ...valsAi, catalog: matchValsAiModels(models, valsAi) }, VALS_AI_SPEC)),
    benchmarkHubEntry("/benchmarks/cua-driver-bench", cuaDriverBenchSummary({ ...cuaDriverBench, catalog: matchCuaDriverBenchModels(models, cuaDriverBench) })),
    benchmarkHubEntry("/benchmarks/osworld", leaderboardSummary("OSWorld 2.0", "osworld", { ...osworld, catalog: matchLeaderboardNames(models, osworld) }, OSWORLD_SPEC)),
    benchmarkHubEntry("/benchmarks/cua-speedrun", leaderboardSummary("cua-speedrun", "cuaSpeedrun", { ...cuaSpeedrun, catalog: matchCuaSpeedrunModels(models, cuaSpeedrun) }, CUA_SPEEDRUN_SPEC)),
    benchmarkHubEntry("/benchmarks/open-tts", leaderboardSummary("Open TTS Leaderboard", "openTts", { ...openTts, catalog: matchOpenTtsModels(models, openTts) }, OPEN_TTS_SPEC)),
  ];
  hubEntries.set(models, { snapshots, refreshedAt, entries });
  return entries;
}

const BENCHMARK_NEWS_WAIT_MS = 500;

/** Benchmark pages just opened or just updated by their source, for the home page. */
export const fetchBenchmarkNews = createServerFn({ method: "GET" }).handler(
  async (): Promise<BenchmarkNews[]> => {
    setResponseCache();
    // A slow source must not hold the home page: past the wait, it shows the
    // pages just opened, which need no data, while the sources fill their caches.
    const news = loadBenchmarkHub().then((entries) => benchmarkNews(entries));
    news.catch(() => {});
    let timer: ReturnType<typeof setTimeout> | undefined;
    const fallback = new Promise<BenchmarkNews[]>((resolve) => { timer = setTimeout(() => resolve(benchmarkNews([])), BENCHMARK_NEWS_WAIT_MS); });
    return Promise.race([news, fallback]).catch(() => benchmarkNews([])).finally(() => clearTimeout(timer));
  },
);

/** Leaders of every standalone benchmark page, for the /benchmarks hub. */
export const fetchBenchmarkHub = createServerFn({ method: "GET" }).handler(
  async (): Promise<BenchmarkHubEntry[]> => {
    setResponseCache();
    return loadBenchmarkHub();
  },
);

async function loadBenchmarkHub(): Promise<BenchmarkHubEntry[]> {
    const [models, refreshedAt, snapshots] = await Promise.all([
      getLLMModels(),
      catalogueRefreshedAt(),
      Promise.all([
        getCodingAgents(),
        getDeepSweData(),
        getFrontierCodeData(),
        getCursorBenchData(),
        getAndroidBenchData(),
        getFrontierMathData(),
        getHermesIndexData(),
        getDecisionIndexData(),
        getAaSafetyData(),
        getAa3dData(),
        getRoboticsData(),
        getPersonalityData(),
        getOpennessData(),
        getOpenAsrData(),
        getHarnessLeaderboardData(),
        getLmArenaData(),
        getMtebData(),
        getArcAgiData(),
        getMathArenaData(),
        getTerminalBenchData(),
        getProgressIndexData(),
        getAaArenasData(),
        getDaisData(),
        getValsAiData(),
        getCuaDriverBenchData(),
        getOsworldData(),
        getCuaSpeedrunData(),
        getOpenTtsData(),
      ]),
    ]);
    return benchmarkHub(models, snapshots as HubSnapshots, refreshedAt);
}

interface Preferences {
  /** The language the visitor last picked, if any; the page's own comes from its URL. */
  savedLang: Lang | null;
  theme: string;
  analyticsConsent: AnalyticsConsent;
  season: SeasonState;
}

/** Reads the language, theme and season preferences from the request cookies. */
export const fetchPreferences = createServerFn({ method: "GET" }).handler(
  async (): Promise<Preferences> => {
    setResponseCache();
    const cookie = getRequestHeader("cookie") ?? "";
    const read = (name: string): string | undefined =>
      readCookieValue(cookie, name);

    const saved = read("benchsift_lang");
    const savedLang: Lang | null = saved === "fr" || saved === "en" ? saved : null;
    const storedTheme = read("benchsift_theme");
    const theme = ["dark", "light", "system"].includes(storedTheme ?? "")
      ? storedTheme!
      : "system";
    return { savedLang, theme, analyticsConsent: readAnalyticsConsent(cookie), season: readSeason(new Date(), read(SEASON_COOKIE)) };
  },
);
