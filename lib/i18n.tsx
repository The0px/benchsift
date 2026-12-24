import type { ComputerUseRanking } from "@/lib/model-grid-logic";
import type { CuaCondition, CuaTaskFamily } from "@/lib/cua-driver-bench-data";
import { createContext, useContext, useState, useCallback, useMemo, type ReactNode } from "react";

import { switchLocaleHref } from "./locale";
import type { ComputerUseBenchmark } from "@/lib/computer-use-examples";
import type { BenchmarkHubGroup } from "./benchmark-hub";
import type { OpenAsrView } from "./open-asr-data";
import type { AccessProgram } from "./model-availability";

export type Lang = "fr" | "en";

export type AnalysisIndexKey = "artificial_analysis_intelligence_index" | "artificial_analysis_coding_index" | "artificial_analysis_math_index" | "agentic_index" | "cyber_index";
export type AnalysisStanding = "leading" | "strong" | "average";
/** Third of a ranking: "low" is the cheapest, or the fastest. */
export type AnalysisThird = "low" | "mid" | "high";
export interface AnalysisPlacement { label: string; rank: number; total: number }

export type SeoPageKey =
  | "home" | "models" | "compare" | "benchmarks" | "agentsCoding" | "deepswe" | "frontiercode" | "frontiermath" | "cursorbench" | "hermesIndex" | "androidBench"
  | "aa3d" | "decisionIndex" | "cyber" | "safety" | "openness" | "robotics" | "personality" | "openAsr" | "harnessLeaderboard" | "lmArena" | "mteb" | "arcAgi" | "mathArena" | "terminalBench" | "progressIndex" | "aaArenas" | "dais" | "valsAi" | "cuaDriverBench" | "osworld" | "cuaSpeedrun" | "benchsiftScore" | "examples" | "about" | "privacy" | "legal" | "accessibility";

/** Benchmark pages with a "what to take away" sentence. */
export type TakeawayKey = "agentsCoding" | "deepswe" | "frontiercode" | "frontiermath" | "cursorbench" | "hermesIndex" | "androidBench" | "aa3d" | "decisionIndex" | "cyber" | "safety" | "openness" | "robotics" | "personality" | "openAsr" | "harnessLeaderboard" | "lmArena" | "mteb" | "arcAgi" | "mathArena" | "terminalBench" | "progressIndex" | "aaArenas" | "dais" | "valsAi" | "cuaDriverBench" | "osworld" | "cuaSpeedrun";

/** What a page built on the shared ranked-table view says of its own source. */
export interface LeaderboardCopy {
  title: string;
  description: string;
  viewOnSource: string;
  empty: string;
  /** Header of the score column, and what that score is. */
  score: string;
  scoreHint: string;
  costHint?: string;
  entriesHint: string;
  /** Names of the source's boards, by board id. */
  boards: Record<string, string>;
  /** Headers of the source's other figures, by column key. */
  columns: Record<string, string>;
  /** The source's English notes on an entry, translated; one left out keeps its source text. */
  notes?: Record<string, string>;
  methodDescription: string;
  method: Record<string, string>;
  /** The source, with the day it dates the board when it does. */
  sourceNote: (date: string | null) => string;
}

export interface Translations {
  /** Page titles and descriptions for search results and link previews. */
  seo: {
    pages: Record<SeoPageKey, { title: string; description: string }>;
    modelsPage: (page: number) => { title: string; description: string };
    /** Short description of a model page, from what the catalogue holds. */
    model: {
      media: (name: string, creator: string, category: string, benchmark: string) => string;
      text: (name: string, creator: string) => string;
      other: (name: string, creator: string, category: string, pricing: boolean) => string;
      categories: Record<"text" | "image" | "audio" | "video" | "music" | "embeddings" | "rerank" | "transcription" | "decisions" | "unknown", string>;
    };
    breadcrumb: { home: string; models: string; compare: string };
    /** A creator profile: its title, and a description built from its counts. */
    creator: {
      title: (name: string) => string;
      description: (name: string, models: number, leader: string | null) => string;
    };
    /** A harness profile: its title, and a description built from what was measured. */
    harness: {
      title: (name: string) => string;
      description: (name: string, configs: number, tables: number) => string;
    };
    /** Prepended to a benchmark page's description: the current leader. */
    leaderLead: (benchmark: string, leader: string, score: string) => string;
  };
  /** The data-generated summary on the home page and the benchmark pages. */
  summary: {
    title: string;
    expand: string;
    collapse: string;
    leader: (name: ReactNode, score: string, count: string, unit: "models" | "results") => ReactNode;
    value: (name: ReactNode, score: string, cost: string) => ReactNode;
    cheapest: (name: ReactNode, cost: string) => ReactNode;
    fastest: (name: ReactNode, measure: string) => ReactNode;
    pool: (pool: string) => string;
    updated: (date: string) => string;
    perTask: string;
    perScene: string;
    perRun: string;
    perMillion: string;
    perTaskTime: string;
  };
  /** Indexable prose of the content pages: written for readers first, search engines second. */
  seoContent: {
    /** What to take away from each benchmark page, after its data summary. */
    takeaways: Record<TakeawayKey, string>;
    homeAbout: {
      title: string;
      /** Paragraphs; `link` renders an internal link. */
      paragraphs: (link: (href: string, label: string) => ReactNode) => ReactNode[];
    };
    /** Opening sentence of a model page, from its sourced specifications. */
    modelFacts: (facts: { name: string; category: string; creator: ReactNode; creatorName: string; date: string | null; context: string | null }) => ReactNode;
    modelOpenWeights: string;
    modelPair: (pair: ReactNode) => ReactNode;
    modelTitle: (name: string) => string;
    /** Meta description of a model page with an Intelligence Index score. */
    modelDescription: (facts: { name: string; creator: string; score: string; rank: { rank: number; total: number } | null; price: string | null; speed: string | null }) => string;
    compareIntro: { title: string; body: string; popular: string };
    relatedPages: { models: string; compare: string };
    /** The analysis that opens a model page, from lib/model-analysis.ts. */
    modelAnalysis: {
      title: string;
      /** How the Artificial Analysis indexes read inside a sentence. */
      indexes: Record<AnalysisIndexKey, string>;
      /** An Artificial Analysis capability index, from its area. */
      capability: (area: string) => string;
      /** Its best placements; "average" when none reaches the top quarter. */
      strengths: (name: string, items: AnalysisPlacement[], standing: AnalysisStanding) => string;
      /** Where its price and its speed place it; at least one is given. */
      position: (facts: {
        price: { value: string; basis: "blended" | "output"; third: AnalysisThird; total: number } | null;
        speed: { value: string; third: AnalysisThird; total: number } | null;
      }) => string;
      takeaway: (facts: { standing: AnalysisStanding; price: AnalysisThird | null; area: string; openWeights: boolean; popularRank: number | null }) => string;
      /** Meta description of an analysed model page without an Intelligence Index score. */
      description: (facts: { name: string; creator: string; strength: AnalysisPlacement; price: string | null; basis: "blended" | "output" | null; speed: string | null }) => string;
    };
  };
  /** Banner offering the visitor's language when the page is in the other one. */
  /** Static pages comparing two models, /compare/<a>-vs-<b>. */
  comparePair: {
    title: (a: string, b: string) => string;
    description: (a: string, b: string, facts: string) => string;
    heading: (a: string, b: string) => string;
    lead: string;
    intelligence: (a: ReactNode, b: ReactNode, sa: string, sb: string) => ReactNode;
    intelligenceTie: (a: ReactNode, b: ReactNode, score: string) => ReactNode;
    price: (cheaper: ReactNode, pa: string, other: ReactNode, pb: string) => ReactNode;
    priceTie: (a: ReactNode, b: ReactNode, price: string) => ReactNode;
    speed: (faster: ReactNode, sa: string, other: ReactNode, sb: string) => ReactNode;
    context: (larger: ReactNode, ca: string, other: ReactNode, cb: string) => ReactNode;
    contextTie: (a: ReactNode, b: ReactNode, size: string) => ReactNode;
    factIntelligence: (sa: string, sb: string) => string;
    factPrice: (pa: string, pb: string) => string;
    factSpeed: (sa: string, sb: string) => string;
    related: string;
    popular: string;
    allCompare: string;
  };
  mobile: { filters: string; showResults: string; close: string; catalog: string; ranking: string; category: string; overview: string; specifications: string; selection: string; navigation: string; more: string; };
  stealth: { active: string; former: string; title: string; listed: string; firstSeen: string; description: string; source: string; revealed: string; unranked: string; unknownCreator: string; };
  benchmarkUi: {
    search: string;
    configurations: string;
    bestOnly: string;
    allEfforts: string;
    costBasis: string;
    methodology: string;
    passAt1Tooltip: string;
    chartTitle: string;
    chartHint: string;
    axisCost: string;
    axisTime: string;
    xAxis: string;
    byPass4: string;
    cheapestTop: string;
  };
  compareWorkspace: {
    lead: string;
    search: string;
    searchShort: string;
    configurations: string;
    start: string;
    startHint: string;
    essential: string;
    pricing: string;
    all: string;
    metrics: string;
    differences: string;
    share: string;
    copied: string;
    failed: string;
    addSecond: string;
    legend: string;
    noMetrics: string;
    yes: string;
    no: string;
    ratioHint: string;
    suggestions: string;
    benchmarks: string;
    benchmarksHint: string;
    benchmark: string;
    noBenchmarkResult: string;
  };
  tradeoff: {
    efficient: string;
    xAxis: string;
    yAxis: string;
    scale: string;
    linear: string;
    log: string;
    axes: { cost_per_task: string; index_cost: string; price: string; speed: string };
    scores: { intelligence: string; coding: string; agentic: string };
    compareTitle: string;
    compareHint: string;
    selectVariant: string;
    missing: (names: string) => string;
    familyTitle: string;
    familyHint: string;
    openVariant: string;
    empty: string;
    tapHint: string;
    picker: {
      title: string;
      count: (shown: string, total: string) => string;
      hint: string;
      showAll: string;
      hideAll: string;
      none: string;
      search: string;
      noMatch: string;
      choose: string;
      reset: string;
      hide: (name: string) => string;
    };
  };
  analytics: {
    title: string;
    bannerTitle: string;
    bannerDescription: string;
    description: string;
    duration: string;
    accept: string;
    reject: string;
    manage: string;
    accepted: string;
    rejected: string;
    undecided: string;
    close: string;
    saveFailed: string;
  };
  trust: {
    privacy: string;
    legal: string;
    accessibility: string;
    skip: string;
    privacyLead: string;
    privacySections: Array<{ title: string; body: string }>;
    legalLead: string;
    legalSections: Array<{ title: string; body: string }>;
    accessibilityLead: string;
    accessibilitySections: Array<{ title: string; body: string }>;
    regulator: string;
    licenses: string;
    resetFilters: string;
    catalogNote: string;
    contact: string;
    privacyContact: string;
    legalContact: string;
  };
  brand: string;
  insight: {
    distribution: (total: number) => string;
    peersTitle: string;
    peersHint: string;
    lowerIsBetter: string;
    higherIsBetter: string;
    pricePer1m: string;
    overviewTitle: string;
    overviewHint: string;
    topTen: string;
  };
  palette: {
    open: string;
    placeholder: string;
    pages: string;
    models: string;
    benchmarks: string;
    empty: string;
    loading: string;
    navigate: string;
  };
  nav: {
    allModels: string;
    back: string;
    home: string;
    source: string;
    feedback: string;
    codingAgents: string;
    deepSwe: string;
    frontierCode: string;
    frontierMath: string;
    cursorBench: string;
    hermesIndex: string;
    androidBench: string;
    aa3d: string;
    decisionIndex: string;
    benchsiftScore: string;
    cyber: string;
    safety: string;
    openness: string;
    robotics: string;
    personality: string;
    openAsr: string;
    harnessLeaderboard: string;
    lmArena: string;
    mteb: string;
    arcAgi: string;
    mathArena: string;
    terminalBench: string;
    progressIndex: string;
    season: { label: string; christmas: string; newyear: string; none: string; campfire: string; champagne: string; wish: string; countdown: (days: number, hours: number, minutes: number) => string; christmasHint: string; newyearHint: string };
    valsAi: string;
    cuaDriverBench: string;
    osworld: string;
    cuaSpeedrun: string;
    aaArenas: string;
    dais: string;
    models: string;
    about: string;
    examples: string;
    otherBenchmarks: string;
    allBenchmarks: string;
    dataSources: string;
    huggingFace: string;
    buyMeACoffee: string;
  };
  hero: {
    title: string;
    description: string;
    latestModels: string;
    latestBenchmarks: string;
    benchmarkAdded: string;
    benchmarkUpdated: string;
    benchmarkLeader: (name: string) => string;
  };
  /** The gallery of official examples. */
  examples: {
    title: string;
    lead: string;
    showAll: (megabytes: string) => string;
    empty: string;
    audio: string;
    images: (count: number) => string;
    method: string;
  };
  computerUseExamples: {
    title: string;
    /** Lien de l'en-tête vers la section. */
    jump: string;
    leads: Record<ComputerUseBenchmark, string>;
    seeOsworld: string;
    passed: string;
    failed: string;
    score: (value: string) => string;
    steps: (count: number) => string;
    step: (step: number) => string;
    watch: (megabytes: string) => string;
    showSteps: (megabytes: string) => string;
    galleryTitle: string;
    galleryLead: string;
    gallery: Record<ComputerUseBenchmark, string>;
  };
  about: {
    title: string;
    lead: string;
    browseModels: string;
    compareModels: string;
    definitionTitle: string;
    definitionBody: string;
    whyTitle: string;
    whyBody: string;
    differences: Array<{ title: string; description: string }>;
    sourcesTitle: string;
    sourcesLead: string;
    sources: {
      artificialAnalysis: string;
      openRouter: string;
      huggingFace: string;
      modelsDev: string;
    };
    visitSource: string;
    limitsTitle: string;
    limitsBody: string;
    openWeightsBody: string;
    relationshipTitle: string;
    relationshipBody: string;
    gratitudeBody: string;
    alternativeToLead: string;
    alternativeToCta: string;
  };
  grid: {
    showMore: string;
    search: string;
    sortBy: string;
    /** Les deux façons d'afficher le catalogue de l'accueil. */
    display: {
      label: string;
      ranking: string;
      table: string;
    };
    modelColumn: string;
    ranking: {
      label: string;
      description: string;
      general: string;
      coding: string;
      math: string;
      speed: string;
      price: string;
      cyber: string;
      computer_use: string;
      /** Le choix de la mesure dans la catégorie « Computer use », et le nom de chacune. */
      computerUseLabel: string;
      computerUse: Record<ComputerUseRanking, string>;
      special: string;
      /** Ce que liste l'onglet des modèles à part, et pourquoi ils ne sont pas classés. */
      specialNote: string;
      image: string;
      image_editing: string;
      video: string;
      image_to_video: string;
      tts: string;
      stt: string;
      voice: string;
      voice_dynamics: string;
      voice_agent: string;
      /** What a model produces: each kind has its own rankings. */
      kindLabel: string;
      kinds: Record<"text" | "image" | "video" | "tts" | "stt" | "voice", string>;
      /** The measure heading the column of an image, video or speech ranking. */
      measures: Record<"elo" | "stt" | "voice" | "voice_dynamics" | "voice_agent", string>;
      /** What each image, video or speech ranking measures at Artificial Analysis. */
      mediaSources: Record<
        "image" | "image_editing" | "video" | "image_to_video" | "tts" | "stt" | "voice" | "voice_dynamics" | "voice_agent",
        string
      >;
      mediaSourceLink: string;
      openAsrLink: string;
      rank: (position: number) => string;
      /** Which benchmark a ranking follows when it is not an Artificial Analysis index. */
      sources: Record<"intelligence" | "coding" | "math" | ComputerUseRanking, string>;
      sourceLink: string;
      /** The ranking's source did not answer the latest refresh: its scores date from `date`. */
      scoresAsOf: (date: string) => string;
    };
    sorts: {
      intelligence: string;
      coding: string;
      math: string;
      frontiercode: string;
      frontiermath: string;
      frontiermath_t4: string;
      gpqa: string;
      mmlu_pro: string;
      hle: string;
      livecodebench: string;
      math_500: string;
      aime_25: string;
      speed: string;
      ttft: string;
      openrouter_popular: string;
      price: string;
      input_price: string;
      output_price: string;
      agentic: string;
      cyber: string;
      cost_per_task: string;
      context: string;
      newest: string;
      name: string;
    };
    direction: {
      asc: string;
      desc: string;
      az: string;
      za: string;
      newest: string;
      oldest: string;
      toggle: (current: string) => string;
    };
    missingLast: (n: number) => string;
    thresholds: {
      title: string;
      hint: string;
      any: string;
      minScore: string;
      maxPrice: string;
      minContext: string;
      minSpeed: string;
      reasoning: string;
      reasoningYes: string;
      reasoningNo: string;
      chipScore: (value: string) => string;
      chipPrice: (value: string) => string;
      chipContext: (value: string) => string;
      chipSpeed: (value: string) => string;
    };
    columns: { label: string; limit: (n: number) => string; reset: string };
    exportCsv: string;
    contextShort: string;
    activeFilters: string;
    removeFilter: (label: string) => string;
    sortGroups: {
      indices: string;
      benchmarks: string;
      performance: string;
      openrouter: string;
      pricing: string;
      general: string;
    };
    weightAccess: {
      label: string;
      all: string;
      open: string;
      closed: string;
    };
    availability: {
      label: string;
      all: string;
      public: string;
      restricted: string;
    };
    restrictedInResults: (n: number) => string;
    results: (n: number, total: number) => string;
    noResults: string;
    noOptions: string;
    loadingDetails: string;
    unavailableTitle: string;
    unavailableDescription: string;
    models: string;
    allProviders: string;
    providerLabel: string;
    categories: {
      all: string;
      new: string;
      stealth: string;
      text: string;
      image: string;
      embeddings: string;
      audio: string;
      video: string;
      rerank: string;
      speech: string;
      transcription: string;
      voice: string;
      music: string;
      decisions: string;
    };
  };
  catalog: {
    title: string;
    description: string;
    sortedBy: string;
    explore: string;
    directoryLabel: string;
    model: string;
    page: (page: number, totalPages: number) => string;
    pagination: string;
    previous: string;
    next: string;
  };
  creator: {
    eyebrow: string;
    description: (name: string) => string;
    sourceNote: string;
    alsoListedAs: (slugs: string) => string;
    exploreCatalog: string;
    profileLink: (name: string) => string;
    stats: {
      models: string;
      modelsDetail: (configurations: number) => string;
      openWeights: string;
      openWeightsDetail: (count: number, total: number) => string;
      latest: string;
      first: (date: string) => string;
      medianPrice: string;
      priceDetail: (min: string, max: string, measured: number) => string;
      noValue: string;
    };
    bestTitle: string;
    bestHint: string;
    metrics: Record<"artificial_analysis_intelligence_index" | "artificial_analysis_coding_index" | "artificial_analysis_math_index" | "agentic_index" | "speed" | "price", string>;
    openRouterRank: string;
    openRouterRankHint: string;
    overviewTitle: string;
    categoriesTitle: string;
    categories: Record<"text" | "image" | "audio" | "video" | "music" | "embeddings" | "rerank" | "transcription" | "decisions" | "unknown", string>;
    releasesTitle: string;
    capabilitiesTitle: string;
    capabilitiesHint: string;
    capabilities: {
      reasoning: string;
      openWeights: string;
      toolCalling: string;
      structuredOutputs: string;
      input: string;
      output: string;
    };
    countOf: (count: number, total: number) => string;
    modalityLabels: Record<string, string>;
    huggingFaceTitle: string;
    huggingFaceHint: string;
    repositories: (count: number) => string;
    licenses: string;
    modelsTitle: string;
    modelsHint: string;
    sortLabel: string;
    sort: { score: string; recent: string };
    headers: { model: string; released: string; score: string; price: string; speed: string; measure: string };
    configurations: (count: number) => string;
    globalRank: (rank: number, total: number) => string;
    methodTitle: string;
    methodBody: string;
  };
  glossary: {
    intelligence: string;
    coding: string;
    math: string;
    agentic: string;
    outputSpeed: string;
    ttft: string;
    firstAnswer: string;
    endToEnd: string;
    timePerTask: string;
    contextWindow: string;
    openWeights: string;
    openrouterRank: string;
    cyber: string;
    safetyBlocks: string;
    trustedAccess: string;
    capabilityIndexes: string;
    notPublic: string;
    limitedAccess: string;
    infoLabel: string;
  };
  card: {
    intelligence: string;
    coding: string;
    math: string;
    speed: string;
    ttft: string;
    price1m: string;
    addCompare: string;
    removeCompare: string;
    newBadge: string;
    examplesBadge: string;
    agentic: string;
    huggingface: string;
    openWeightsBadge: string;
    unavailableBadge: string;
    notPublicBadge: string;
    trustedAccessBadge: string;
    limitedAccessBadge: string;
  };
  detail: {
    reasoningConfiguration: string;
    reasoningConfigurationDescription: string;
    reasoningLevels: {
      default: string;
      nonReasoning: string;
      reasoning: string;
      adaptiveReasoning: string;
      thinking: string;
      minimal: string;
      low: string;
      medium: string;
      high: string;
      xhigh: string;
      max: string;
    };
    aaIndices: string;
    standardBenchmarks: string;
    mediaBenchmarks: string;
    leaderboardScores: string;
    examples: string;
    examplesDescription: string;
    examplesShow: (megabytes: string) => string;
    examplesTextRead: string;
    examplesVersion: (revision: string) => string;
    examplesLicense: (license: string) => string;
    noBenchmarks: string;
    noBenchmarksDescription: string;
    appearances: string;
    performance: string;
    pricing: string;
    pricePerMillion: string;
    creatorPrice: string;
    outputSpeed: string;
    ttft: string;
    firstAnswer: string;
    openrouterWeeklyRank: string;
    endToEnd: string;
    endToEndTooltip: string;
    timePerTask: string;
    inputTokens: string;
    outputTokens: string;
    cacheHit: string;
    cacheHitTooltip: string;
    cacheWrite: string;
    reasoningTokens: string;
    webSearch: string;
    blended: string;
    blendedTooltip: string;
    blended721: string;
    blended721Tooltip: string;
    releaseDate: string;
    knowledgeCutoff: string;
    knowledgeCutoffTooltip: string;
    extraBenchmarks: string;
    capabilities: string;
    contextWindow: string;
    maxOutputTokens: string;
    supportedParameters: string;
    deprecationDate: string;
    modalities: string;
    inputModality: string;
    outputModality: string;
    reasoning: string;
    openWeights: string;
    closedWeights: string;
    opennessIndex: string;
    opennessTooltip: string;
    totalParams: string;
    activeParams: string;
    intelligenceTokens: string;
    intelligenceTokensTooltip: string;
    intelligenceCost: string;
    intelligenceCostTooltip: string;
    costPerTask: string;
    costPerTaskTooltip: string;
    viewAllBenchmarks: string;
    showFewerBenchmarks: string;
    metaInfo: string;
    unavailableTitle: string;
    unavailableDescription: string;
    trustedAccessSource: string;
    /** Why a creator closes a model to the public, and the link to its announcement. */
    accessPrograms: Record<AccessProgram, { description: string; source: string }>;
    limitedAccessTitle: string;
    /** The figures a creator publishes in its announcement, shown apart from the measurements. */
    announcedFigures: {
      title: string;
      description: (creator: string) => string;
      source: string;
      beside: string;
      noNumber: string;
      aboutTitle: string;
      examplesTitle: string;
      examplesDescription: (creator: string) => string;
      videoBadge: (creator: string) => string;
      watchVideos: (creator: string) => string;
      resourcesTitle: string;
      resourcesDescription: string;
      summaryLabel: (creator: string) => string;
      summaryVerdict: string;
      summaryCounts: (figures: number, examples: number) => string;
      summaryLink: string;
    };
    modalityLabels: { text: string; image: string; speech: string; video: string; decisions: string };
    /** What the model produces, in a row of its capabilities. */
    modelKind: string;
    voices: string;
    /** The creator's official repository on Hugging Face. */
    hub: { repository: string; license: string; task: string; library: string; downloads: string; downloadsHint: string; likes: string; gated: string; gatedYes: string; updated: string; providers: string };
    rankOf: (rank: number, total: number) => string;
    rankLabel: (rank: number, total: number) => string;
    rankHint: string;
    /** The model page in Normal: three verdicts in plain words, read from the ranks. */
    plain: Record<"quality" | "speed" | "price" | "context", { label: string; hint: string; top: string; upper: string; lower: string }>;
    similarTitle: string;
    similarHint: string;
    compareWith: (name: string) => string;
    summary: {
      score: (name: string, score: string, rank: { rank: number; total: number } | null) => string;
      peers: (list: ReactNode, count: number) => ReactNode;
      price: (price: string, clauses: ReactNode) => ReactNode;
      speed: (speed: string, clauses: ReactNode) => ReactNode;
      priceClause: Record<"lower" | "higher" | "similar", (list: ReactNode) => ReactNode>;
      speedClause: Record<"lower" | "higher" | "similar", (list: ReactNode) => ReactNode>;
    };
    capabilityIndexes: string;
    capabilityIndexesDescription: string;
    cyberIndex: string;
    cyberSource: (version: string | null) => string;
    cyberLeaderboard: string;
    decisionIndex: string;
    decisionSource: (host: string | null) => string;
    decisionLeaderboard: string;
    otherBenchmarks: string;
    otherBenchmarksHint: string;
    otherBenchmarksMore: (count: number) => string;
    cyberCounterpartTrusted: string;
    cyberCounterpartPublic: string;
  };
  /** What a kind of model is called, as a heading or within a sentence. */
  modelKinds: Record<import("./model-kind").CatalogueModelKind, string>;
  compare: {
    otherKind: (kind: string) => string;
    droppedKinds: (count: number, kind: string) => string;
    title: string;
    description: string;
    selectedCount: (n: number) => string;
    selectedModels: (n: number) => string;
    maxReached: string;
    clear: string;
    compare: string;
    addModel: string;
    loading: string;
    backToList: string;
    sections: {
      info: string;
      capabilities: string;
      aaIndices: string;
      benchmarks: string;
      performance: string;
      pricing: string;
      meta: string;
    };
    fields: {
      provider: string;
      releaseDate: string;
      knowledgeCutoff: string;
      outputSpeed: string;
      ttft: string;
      firstAnswer: string;
      endToEnd: string;
      timePerTask: string;
      inputPrice: string;
      outputPrice: string;
      cacheHitPrice: string;
      blendedPrice: string;
      blended721Price: string;
      opennessIndex: string;
      verbosity: string;
      evalCost: string;
      costPerTask: string;
      openrouterWeeklyRank: string;
      cyberSafetyBlocks: string;
      cyberCostPerTask: string;
    };
    best: string;
    model: string;
    remove: string;
  };
  footer: { via: string; cache: string; description: string; explore: string; sources: string };
  catalogUi: { filters: string; viewModel: string; noBenchmarks: string };
  errors: {
    actions: { home: string; browse: string; retry: string; reload: string; report: string };
  } & Record<"notFound" | "forbidden" | "rateLimited" | "server" | "unavailable" | "network", { status: string; title: string; description: string }>;
  agents: {
    title: string;
    description: string;
    indexLabel: string;
    indexTooltip: string;
    metrics: {
      outputTokens: string;
    };
    stats: { configs: string; harnesses: string; best: string };
    headers: {
      harness: string;
      model: string;
      index: string;
      cost: string;
      time: string;
    };
    empty: string;
    sourceNote: string;
    viewOnAA: string;
  };
  deepSwe: {
    title: string;
    description: string;
    methodDescription: string;
    empty: string;
    sourceNote: string;
    viewOnDeepSwe: string;
    versions: string;
    comparison: string;
    scoringNodeId: string;
    scoringExitCode: string;
    sharedConfigs: string;
    delta: string;
    stats: {
      configs: string;
      tasks: string;
      best: string;
      updated: string;
    };
    headers: {
      model: string;
      cost: string;
      time: string;
      outputTokens: string;
      confidence: string;
    };
  };
  cyber: {
    title: string;
    description: string;
    methodDescription: string;
    empty: string;
    sourceNote: string;
    viewOnAA: string;
    footnote: string;
    blocked: string;
    version: (version: string) => string;
    access: { label: string; all: string; public: string };
    stats: { configs: string; best: string; bestPublic: string; safetyBlocked: string; safetyBlockedDetail: (total: number) => string };
    legend: { successes: string; safetyBlocks: string; failures: string; trustedAccess: string };
    headers: { model: string; index: string; safetyBlocks: string; cost: string };
    chartTitle: string;
    chartHint: string;
    chartMetric: string;
    outcome: (successes: string, safetyBlocks: string | null) => string;
  };
  frontierCode: {
    title: string;
    description: string;
    methodDescription: string;
    scoreHint: string;
    empty: string;
    sourceNote: string;
    viewOnSource: string;
    search: string;
    models: string;
    openOnly: string;
    allModels: string;
    sortBy: string;
    chartTitle: string;
    chartHint: string;
    axes: { cost: string; time: string; tokens: string };
    stats: {
      models: string;
      best: string;
      bestOpen: string;
      newest: string;
    };
    headers: {
      model: string;
      score: string;
      cost: string;
      time: string;
      tokens: string;
      release: string;
      traits: string;
    };
    traits: {
      reasoning: string;
      openWeights: string;
    };
    method: {
      tasks: string;
      attempts: string;
      harness: string;
      grading: string;
      judge: string;
      costs: string;
    };
  };
  frontierMath: {
    title: string;
    description: string;
    methodDescription: string;
    scoreHint: string;
    empty: string;
    sourceNote: string;
    viewOnSource: string;
    search: string;
    runs: string;
    sortBy: string;
    tierLabel: string;
    tiers: { tiers_1_3: string; tier_4: string };
    tierHint: { tiers_1_3: string; tier_4: string };
    stats: {
      runs: string;
      runsHint: string;
      best: string;
      tied: (name: string, others: number) => string;
      newest: string;
      version: string;
      versionDetail: string;
    };
    headers: { model: string; score: string; stderr: string; release: string };
    method: { sets: string; runs: string; uncertainty: string; matching: string; funding: string; license: string };
  };
  cursorBench: {
    title: string;
    description: string;
    methodDescription: string;
    scoreHint: string;
    empty: string;
    sourceNote: (version: string) => string;
    viewOnSource: string;
    search: string;
    runs: string;
    sortBy: string;
    stats: {
      runs: string;
      runsHint: string;
      best: string;
      tied: (name: string, others: number) => string;
      cheapest: string;
      version: string;
      versionDetail: string;
    };
    headers: { model: string; score: string; cost: string; tokens: string; steps: string };
    chart: { title: string; hint: string; xAxis: string; axes: { cost: string; tokens: string; steps: string } };
    method: { tasks: string; runs: string; costs: string; matching: string; source: string };
  };
  /** The page of one harness, across both harness sources. */
  harnessProfile: {
    eyebrow: string;
    description: (name: string) => string;
    by: (vendor: string) => string;
    version: (version: string) => string;
    profileLink: (name: string) => string;
    notMeasured: string;
    stats: {
      index: string;
      rate: string;
      rankOf: (rank: number, total: number) => string;
      configs: string;
      configsDetail: (tables: number) => string;
      cost: string;
    };
    aaTitle: string;
    aaHint: string;
    hubTitle: string;
    hubHint: string;
    setup: string;
    viewRuns: string;
    openBoard: string;
    sourceNote: string;
    /** The harness's best configuration read against the median of all configurations. */
    brief: {
      best: (model: string, score: string, median: string | null, above: boolean) => string;
      tested: (models: number) => string;
      time: (time: string, median: string | null) => string;
      cost: (cost: string, median: string | null) => string;
    };
    headers: { input: string; cached: string; cacheHit: string; steps: string };
  };
  harnessLeaderboard: {
    title: string;
    description: string;
    methodDescription: string;
    rateHint: string;
    reliabilityHint: string;
    tieHint: string;
    empty: string;
    sourceNote: (version: string) => string;
    viewOnSource: string;
    search: string;
    harnesses: string;
    sortBy: string;
    model: string;
    allModels: string;
    effort: string;
    allEfforts: string;
    stats: {
      harnesses: string;
      harnessesHint: string;
      best: string;
      tied: (name: string, others: number) => string;
      cheapest: string;
      version: string;
      versionDetail: (date: string) => string;
    };
    headers: { harness: string; rate: string; cost: string; tokens: string; time: string; reliability: string };
    method: { rate: string; ties: string; cost: string; reliability: string; versions: string; scope: string };
  };
  cuaDriverBench: {
    title: string;
    description: string;
    viewOnSource: string;
    empty: string;
    system: string;
    search: string;
    driver: string;
    driverDetail: string;
    allDrivers: string;
    sortBy: string;
    configurations: string;
    /** Nom et définition des deux situations testées. */
    conditions: Record<CuaCondition, { name: string; detail: string }>;
    /** Ce que la source dit d'un système et qu'il faut savoir avant de lire ses scores. */
    systemNotes: Record<string, string>;
    stats: { configurations: string; configurationsHint: string; tied: (name: string, others: number) => string; cheapest: string };
    headers: { model: string; disturbed: string; cost: string; time: string };
    disturbedHint: string;
    costHint: string;
    timeHint: string;
    passed: (passed: number, trials: number) => string;
    notMeasured: string;
    tasksTitle: string;
    tasksDescription: (system: string) => string;
    task: string;
    families: Record<CuaTaskFamily, string>;
    /** Ce que demande chaque tâche, en clair ; une tâche absente garde le titre de la source. */
    tasks: Record<string, string>;
    methodDescription: string;
    method: { pass: string; rank: string; cost: string; tasks: string; screenshots: string; noise: string; versions: string };
    sourceNote: (trials: string) => string;
  };
  /** Words the ranked-table benchmark pages share. */
  leaderboard: {
    board: string;
    model: string;
    cost: string;
    sortBy: string;
    search: string;
    entries: string;
    /** Asks for the rows past the first ones. */
    showAll: (count: number) => string;
    stats: { entries: string; best: string; tied: (name: string, others: number) => string; cheapest: string; cheapestHint: string; boards: string; updated: string };
  };
  lmArena: LeaderboardCopy;
  mteb: LeaderboardCopy;
  arcAgi: LeaderboardCopy;
  mathArena: LeaderboardCopy;
  terminalBench: LeaderboardCopy;
  progressIndex: LeaderboardCopy;
  aaArenas: LeaderboardCopy;
  dais: LeaderboardCopy;
  valsAi: LeaderboardCopy;
  osworld: LeaderboardCopy;
  cuaSpeedrun: LeaderboardCopy;
  openAsr: {
    title: string;
    description: string;
    methodDescription: string;
    empty: string;
    /** A table the source no longer publishes. */
    emptyView: string;
    /** The source, with the version and the day it states when it states them. */
    sourceNote: (version: string | null, date: string | null) => string;
    viewOnSource: string;
    search: string;
    models: string;
    sortBy: string;
    openOnly: string;
    allModels: string;
    ensemble: string;
    ensembleHint: string;
    unranked: string;
    /** Which way each figure reads: an error rate is better lower. */
    legend: string;
    views: Record<OpenAsrView, string>;
    viewHints: Record<OpenAsrView, string>;
    stats: {
      models: string;
      modelsHint: string;
      openWeights: (count: string) => string;
      lowest: string;
      lowestHint: string;
      fastest: string;
      fastestHint: string;
      ranked: string;
      rankedDetail: (languages: string) => string;
      version: string;
      versionDetail: (date: string) => string;
    };
    headers: { model: string; averageWer: string; averageEr: string; rtfx: string; entityMatch: string; coverage: string; datasets: string; languages: string };
    method: { wer: string; average: string; rtfx: string; entityMatch: string; marks: string; matching: string; leftOut: string };
  };
  hermesIndex: {
    title: string;
    description: string;
    methodDescription: string;
    indexHint: string;
    empty: string;
    sourceNote: string;
    viewOnSource: string;
    search: string;
    models: string;
    sortBy: string;
    openOnly: string;
    allModels: string;
    provisional: string;
    rawScore: (value: string) => string;
    stats: {
      models: string;
      modelsHint: string;
      best: string;
      cheapest: string;
      bestOpen: string;
    };
    headers: {
      model: string;
      index: string;
      cost: string;
      hermes_bench: string;
      terminalbench_4: string;
      terminalbench_science: string;
      skillsbench: string;
    };
    method: { suites: string; harness: string; skills: string; costs: string; matching: string; source: string };
  };
  benchmarkHub: {
    title: string;
    description: string;
    groups: Record<BenchmarkHubGroup, { title: string; description: string }>;
    leader: string;
    /** "12 models", "40 results" — the size of a leaderboard. */
    count: (count: string, unit: "models" | "results") => string;
    rated: (count: string) => string;
    noLeader: string;
    updated: (date: string) => string;
    open: (name: string) => string;
  };
  androidBench: {
    title: string;
    description: string;
    methodDescription: string;
    scoreHint: string;
    empty: string;
    sourceNote: string;
    viewOnSource: string;
    search: string;
    results: string;
    sortBy: string;
    openOnly: string;
    allModels: string;
    views: { long_horizon: string; v1: string };
    tasks: (count: string) => string;
    hours: (value: string) => string;
    stats: { results: string; resultsHint: string; best: string; cheapest: string; bestOpen: string };
    headers: { model: string; score: string; v1Score: string; interval: string; completion: string; latency: string; cost: string };
    method: { tasks: string; agents: string; interval: string; completion: string; costs: string; matching: string; source: string };
  };
  safety: {
    title: string;
    description: string;
    methodDescription: string;
    indexHint: string;
    empty: string;
    sourceNote: string;
    viewOnSource: string;
    search: string;
    models: string;
    sortBy: string;
    openOnly: string;
    allModels: string;
    evaluationsTitle: string;
    weight: (percent: number) => string;
    stats: { models: string; modelsHint: string; best: string; bestOpen: string; refusal: string; compliance: string };
    headers: { model: string; index: string; refusal: string; compliance: string };
    sorts: { index: string; refusal: string; compliance: string };
    components: Record<"fortress" | "cyberseceval" | "iris" | "or_bench" | "adversarial", string>;
    method: { setup: string; rates: string; adversarial: string; harms: string; matching: string; source: string };
  };
  openness: {
    title: string;
    description: string;
    methodDescription: string;
    indexHint: string;
    empty: string;
    sourceNote: string;
    viewOnSource: string;
    search: string;
    models: string;
    sortBy: string;
    partsTitle: string;
    parts: Record<"availability" | "methodology" | "data", { title: string; points: string; text: string }>;
    stats: { models: string; modelsHint: string; best: string; median: string; capable: string; capableHint: string };
    headers: { model: string; index: string; availability: string; transparency: string; pretraining: string; posttraining: string; intelligence: string };
    dataHint: string;
    dataCell: (access: string, license: string) => string;
    sorts: { index: string; transparency: string; intelligence: string };
    method: { availability: string; data: string; derived: string; intelligence: string; matching: string; source: string };
  };
  aa3d: {
    title: string;
    description: string;
    methodDescription: string;
    eloHint: string;
    empty: string;
    sourceNote: string;
    viewOnSource: string;
    search: string;
    models: string;
    openOnly: string;
    allModels: string;
    sortBy: string;
    chartTitle: string;
    chartHint: string;
    axes: { cost: string; tokens: string; turns: string };
    stats: {
      models: string;
      best: string;
      bestOpen: string;
      cheapestTop: string;
    };
    headers: {
      model: string;
      elo: string;
      interval: string;
      cost: string;
      tokens: string;
      turns: string;
      release: string;
      traits: string;
    };
    anchor: string;
    anchorHint: string;
    interval: (lower: string, upper: string) => string;
    domains: {
      title: string;
      hint: string;
      mode: string;
      raw: string;
      balanced: string;
      rawHint: string;
      balancedHint: string;
      panelVotes: (votes: string) => string;
      lowSample: string;
      tooFewScenes: (scenes: string) => string;
      tooFewOpponents: (opponents: string) => string;
      noVotes: string;
      names: Record<string, string>;
    };
    agent: {
      title: string;
      hint: string;
      turns: string;
      turnsHint: string;
      turnsRange: (p5: string, p25: string, p50: string, p75: string, p95: string) => string;
      tools: string;
      toolKinds: { browser_test: string; code: string; assets: string; image_views: string; other: string };
      firstLook: string;
      firstLookHint: string;
      assetLibrary: string;
      assetLibraryHint: string;
    };
    tasks: {
      title: string;
      hint: string;
      domain: string;
      all: string;
      count: (shown: string, total: string) => string;
      coverage: (count: string, total: string) => string;
      openScene: (task: string, model: string) => string;
      noScenes: string;
    };
    method: {
      tasks: string;
      sandbox: string;
      voting: string;
      elo: string;
      costs: string;
    };
  };
  personality: {
    title: string;
    description: string;
    empty: string;
    sourceNote: string;
    viewOnSource: string;
    search: string;
    models: string;
    traitLabel: string;
    indexLabel: string;
    rankingTitle: (trait: string) => string;
    rankingHint: string;
    stats: { models: string; traits: string; traitsDetail: (indexes: number) => string; most: string; least: string };
    headers: { model: string; elo: string };
    methodDescription: string;
    method: {
      questions: string;
      answers: string;
      judging: string;
      rating: string;
      reading: string;
      indexes: string;
    };
  };
  robotics: {
    title: string;
    description: string;
    preview: (version: string) => string;
    empty: string;
    sourceNote: string;
    viewOnSource: string;
    scoreHint: string;
    chartTitle: string;
    chartHint: string;
    axes: { cost: string; time: string; firstAction: string };
    stats: { models: string; best: string; cheapest: string; human: string };
    humanDetail: (cost: string) => string;
    headers: {
      model: string;
      harness: string;
      score: string;
      passes: string;
      cost: string;
      time: string;
      firstAction: string;
    };
    passes: (passes: number, attempts: number) => string;
    tasksTitle: string;
    tasksHint: string;
    task: string;
    noAttempt: string;
    methodDescription: string;
    method: {
      setup: string;
      scoring: string;
      harness: string;
      zeroShot: string;
      human: string;
    };
    videos: {
      tasksTitle: string;
      tasksHint: string;
      goal: string;
      success: string;
      watchRuns: (task: string) => string;
      demoLabel: (task: string) => string;
      runsTitle: string;
      runsHint: string;
      task: string;
      model: string;
      camera: string;
      cameras: { left: string; right: string; overhead: string };
      play: string;
      pause: string;
      position: string;
      showCamera: (camera: string) => string;
      speed: string;
      movementOnly: string;
      movementOnlyHint: string;
      activity: string;
      moving: string;
      firstAction: string;
      passing: string;
      end: (reason: string | null) => string;
      realTime: string;
      runLabel: (model: string, task: string, camera: string) => string;
      noRun: string;
      runScore: (score: string) => string;
      clipsTitle: string;
      clipsHint: string;
      issue: string;
      allIssues: string;
      allModels: string;
      issues: Record<string, string>;
      at: (time: string) => string;
      clipLabel: (model: string, caption: string) => string;
      count: (shown: number, total: number) => string;
      showMore: string;
      noClips: string;
    };
  };
  benchsiftScore: {
    title: string;
    description: string;
    notBenchmark: string;
    methodLink: string;
    tiles: { models: string; sources: string; leader: string; leaderDetail: (score: string) => string };
    methodTitle: string;
    steps: Array<{ title: string; body: string }>;
    sourcesTitle: string;
    measured: (count: string) => string;
    notYet: string;
    weight: (weight: number) => string;
    announcedNote: string;
    leaderboard: string;
    model: string;
    score: string;
    places: string;
    percentileOf: (source: string, place: string, count: string, percentile: string) => string;
    showMore: (count: number) => string;
    empty: string;
    /** Sur la fiche d'un modèle : son score, son rang et ses niveaux. */
    standingTitle: string;
    standingHint: string;
    fullRanking: string;
  };
  decisionIndex: {
    title: string;
    description: string;
    methodDescription: string;
    indexHint: string;
    empty: string;
    sourceNote: string;
    viewOnSource: string;
    search: string;
    models: string;
    kindLabel: string;
    kinds: { all: string; decision: string; llm: string };
    kindTags: { decision: string; llm: string };
    chartTitle: string;
    chartHint: string;
    axes: { cost: string; time: string };
    stats: { models: string; best: string; bestDecision: string; fastest: string };
    headers: { model: string; index: string; cost: string; time: string };
    scores: Record<"paperclip" | "symmetry" | "omniscience" | "hle_multichoice" | "evalsafe_onet" | "when2call", { short: string; label: string; hint: string }>;
    method: {
      tasks: string;
      decisionScore: string;
      decisionModels: string;
      languageModels: string;
      paperclip: string;
      symmetry: string;
      omniscience: string;
      evalsafe: string;
      costs: string;
    };
  };
  benchmarks: {
    intelligence: string;
    coding: string;
    math: string;
    agentic: string;
    mmlu_pro: string;
    gpqa: string;
    hle: string;
    livecodebench: string;
    scicode: string;
    math_500: string;
    aime: string;
    aime_25: string;
    ifbench: string;
    lcr: string;
    terminalbench_hard: string;
    terminalbench_v2_1: string;
    tau2: string;
    tau_banking: string;
    humaneval: string;
    omniscience: string;
    multilingual: string;
    mmmu_pro: string;
    critpt: string;
    gdpval: string;
    gdpval_normalized: string;
    apex_agents: string;
    itbench_aa: string;
    omniscience_non_hallucination: string;
    cyber: string;
    terminalbench_v4_0: string;
    terminalbench_v4_1: string;
    frontierphysics: string;
    frontiercode_2_0: string;
    terminalbench_science: string;
    hle_diamond: string;
    critpt_v2: string;
    frontiermath_tiers_1_3: string;
    frontiermath_tier_4: string;
    arc_agi_2: string;
    vals_index_v2: string;
    lmarena_text: string;
    lmarena_webdev: string;
    lmarena_text_to_image: string;
    lmarena_text_to_video: string;
    epoch_gpqa_diamond: string;
    epoch_otis_mock_aime: string;
    epoch_simpleqa_verified: string;
    epoch_chess_puzzles: string;
    epoch_mirrorcode: string;
    epoch_ebr_bench: string;
    epoch_mystery_games: string;
    epoch_furniture_assembly: string;
    epoch_spireclimb: string;
    critpt_v2_hard: string;
    vials_aa: string;
    vials_aa_v2: string;
    frontiercode_v1_1: string;
    automationbench_aa: string;
    automationbench_aa_v1_5: string;
    gdp_pdf: string;
    gdp_pdf_v1_1: string;
    aa_briefcase: string;
    harvey_lab_aa: string;
    harvey_lab_aa_v1_1: string;
    calendarbench_aa: string;
    inboxbench_aa: string;
    atlas_finance_aa: string;
    tinkerbench_aa: string;
    mlcr_aa: string;
    healthbench: string;
    healthbench_professional: string;
    analyst_agent_aa: string;
    enterprise_ops_gym_aa: string;
    code2video_aa: string;
    mka_aa: string;
    finance_and_accounting: string;
    strategy_and_ops: string;
    legal: string;
    healthcare_and_medical: string;
    engineering: string;
    economics: string;
  };
}

/**
 * The offer to switch language, written in the language offered. It is the one
 * text a page shows in its other language, so it stays out of the dictionaries.
 */
export const LANG_SUGGESTION: Record<Lang, { message: string; action: string; dismiss: string }> = {
  fr: {
    message: "Cette page existe en français.",
    action: "Voir en français",
    dismiss: "Rester en anglais",
  },
  en: {
    message: "This page is available in English.",
    action: "View in English",
    dismiss: "Stay in French",
  },
};

/*
 * Each language's strings are a chunk of their own: a page only ever shows
 * one language, and the other would double the size of every page's script.
 * The root route loads the page's language before anything renders on the
 * server or on a client navigation, and the client entry (src/client.tsx)
 * before hydration.
 */
const loaded: Partial<Record<Lang, Translations>> = {};

export async function loadTranslations(lang: Lang): Promise<Translations> {
  return (loaded[lang] ??= lang === "fr" ? (await import("./i18n-fr")).fr : (await import("./i18n-en")).en);
}

interface LangContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: Translations;
}

const LangContext = createContext<LangContextValue | null>(null);

export function LanguageProvider({
  children,
  initialLang = "fr",
}: {
  children: React.ReactNode;
  initialLang?: Lang;
}) {
  // The language is the page's URL (/fr/... or the root); it never changes
  // while a document is open. Picking the other one saves the choice and
  // loads that language's own address, which crawlers and shared links see too.
  const [lang] = useState<Lang>(initialLang);
  const setLang = useCallback((l: Lang) => {
    document.cookie = `benchsift_lang=${l};path=/;max-age=31536000;SameSite=Lax`;
    if (l === lang) return;
    const { pathname, search, hash } = window.location;
    window.location.assign(switchLocaleHref(`${pathname}${search}${hash}`, l));
  }, [lang]);

  const value = useMemo(() => ({ lang, setLang, t: translationsFor(lang) }), [lang, setLang]);

  return (
    <LangContext.Provider value={value}>
      {children}
    </LangContext.Provider>
  );
}

/** The strings of one language, for code that runs outside React (route heads). */
export function translationsFor(lang: Lang): Translations {
  const t = loaded[lang];
  if (!t) throw new Error(`The ${lang} strings are used before loadTranslations("${lang}")`);
  return t;
}

export function useI18n() {
  const value = useContext(LangContext);
  if (!value) throw new Error("useI18n needs a LanguageProvider");
  return value;
}
