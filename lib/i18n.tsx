import { createContext, useContext, useState, useCallback, useMemo, type ReactNode } from "react";

import { switchLocaleHref } from "./locale";
import type { BenchmarkHubGroup } from "./benchmark-hub";
import type { OpenAsrView } from "./open-asr-data";

export type Lang = "fr" | "en";

/** French "de" before a name, elided before a vowel: "d'OpenAI", "de Google". */
function frenchOf(name: string): string {
  return /^[aeiouyàâéèêëîïôöûü]/i.test(name) ? "d'" : "de ";
}

/** English ordinal: 1st, 2nd, 3rd, 11th, 22nd. */
function ordinal(value: number): string {
  const tens = value % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[value % 10] ?? "th";
  return `${value}${suffix}`;
}

export type SeoPageKey =
  | "home" | "models" | "compare" | "benchmarks" | "agentsCoding" | "deepswe" | "frontiercode" | "frontiermath" | "cursorbench" | "hermesIndex" | "androidBench"
  | "aa3d" | "decisionIndex" | "cyber" | "safety" | "openness" | "robotics" | "personality" | "openAsr" | "harnessLeaderboard" | "lmArena" | "mteb" | "arcAgi" | "mathArena" | "examples" | "about" | "privacy" | "legal" | "accessibility";

/** Benchmark pages with a "what to take away" sentence. */
export type TakeawayKey = "agentsCoding" | "deepswe" | "frontiercode" | "frontiermath" | "cursorbench" | "hermesIndex" | "androidBench" | "aa3d" | "decisionIndex" | "cyber" | "safety" | "openness" | "robotics" | "personality" | "openAsr" | "harnessLeaderboard" | "lmArena" | "mteb" | "arcAgi" | "mathArena";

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
      categories: Record<"text" | "image" | "audio" | "video" | "embeddings" | "rerank" | "transcription" | "decisions" | "unknown", string>;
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
  };
  /** Banner offering the visitor's language when the page is in the other one. */
  langSuggestion: { message: string; action: string; dismiss: string };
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
    viewModes: {
      label: string;
      normal: string;
      advanced: string;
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
      sources: Record<"coding" | "math", string>;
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
    categories: Record<"text" | "image" | "audio" | "video" | "embeddings" | "rerank" | "transcription" | "decisions" | "unknown", string>;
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
    headers: { model: string; released: string; intelligence: string; price: string; speed: string; measure: string };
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
    fableUnavailableDescription: string;
    unavailableSource: string;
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
    plain: Record<"quality" | "speed" | "price", { label: string; hint: string; top: string; upper: string; lower: string }>;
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
  /** The site-wide level of detail (lib/view-mode.tsx). */
  viewMode: { moreHint: string; showAdvanced: string };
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
    lmarena_text: string;
    lmarena_text_to_image: string;
    lmarena_text_to_video: string;
    epoch_gpqa_diamond: string;
    epoch_otis_mock_aime: string;
    epoch_simpleqa_verified: string;
    epoch_chess_puzzles: string;
    epoch_mirrorcode: string;
    critpt_v2_hard: string;
    vials_aa: string;
    frontiercode_v1_1: string;
    automationbench_aa: string;
    gdp_pdf: string;
    aa_briefcase: string;
    harvey_lab_aa: string;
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

const T: Record<Lang, Translations> = {
  fr: {
    seo: {
      pages: {
        home: { title: "BenchSift - Benchmarks, prix et vitesse des modèles d'IA", description: "Comparez les modèles d'IA par intelligence, code, vitesse, latence et prix grâce aux données d'Artificial Analysis, OpenRouter et Hugging Face, en français." },
        models: { title: "Tous les modèles d'IA - BenchSift", description: "Parcourez tous les modèles d'IA indexés sur BenchSift, avec leurs benchmarks, leurs prix, leur vitesse et leurs capacités." },
        compare: { title: "Comparateur de modèles d'IA - BenchSift", description: "Comparez jusqu'à quatre modèles d'IA côte à côte : benchmarks, prix, latence, débit, fenêtre de contexte et capacités." },
        agentsCoding: { title: "Agents de code - BenchSift", description: "Classez les agents de code comme Claude Code, Cursor CLI ou OpenCode par score, coût et temps par tâche, d'après le Coding Agent Index d'Artificial Analysis." },
        deepswe: { title: "Benchmark DeepSWE - BenchSift", description: "Voyez quels agents de code réussissent les longues tâches d'ingénierie logicielle de DeepSWE (Datacurve), avec taux de réussite, coût et durée côte à côte." },
        frontiermath: { title: "Benchmark FrontierMath - BenchSift", description: "Quels modèles d'IA résolvent des problèmes de mathématiques inédits de niveau recherche ? Scores FrontierMath v2 d'Epoch AI, Tiers 1–3 et Tier 4, avec marge d'erreur." },
        benchmarks: { title: "Tous les benchmarks d'IA : classements indépendants - BenchSift", description: "Les benchmarks indépendants suivis par BenchSift, réunis sur une page : code, raisonnement, sécurité et au-delà, avec le leader actuel de chaque classement et la taille de chaque tableau." },
        androidBench: { title: "Android Bench : benchmark de développement Android - BenchSift", description: "Quels modèles d'IA codent le mieux des applications Android ? Android Bench de Google : taux de réussite sur de longues tâches, achèvement, durée et coût par exécution, avec l'agent de chaque modèle." },
        openness: { title: "Openness Index : les modèles d'IA sont-ils vraiment ouverts ? - BenchSift", description: "Quels modèles d'IA sont vraiment ouverts ? Openness Index d'Artificial Analysis : disponibilité (API, poids ouverts, licence) et transparence de la méthode et des données d'entraînement." },
        safety: { title: "Safety Index : sécurité des modèles d'IA - BenchSift", description: "Quels modèles d'IA refusent les demandes dangereuses sans refuser les demandes inoffensives ? Safety Index d'Artificial Analysis : taux de refus, taux de réponse et cinq évaluations de sécurité." },
        hermesIndex: { title: "Hermes Index de Nous Research - BenchSift", description: "Quels modèles d'IA travaillent le mieux comme agents dans Hermes Agent ? Hermes Index de Nous Research : score et coût par tâche sur Hermes Bench, TerminalBench 4, TerminalBench Science et SkillsBench." },
        cursorbench: { title: "Benchmark CursorBench - BenchSift", description: "Quels modèles d'IA réussissent les tâches de code ambiguës et multi-fichiers de CursorBench ? Scores publiés par Cursor, avec coût, tokens et étapes par tâche." },
        frontiercode: { title: "Benchmark FrontierCode - BenchSift", description: "Quels modèles d'IA écrivent des modifications qu'un mainteneur accepterait ? Scores FrontierCode sur de vrais dépôts open source, avec coût et temps par tâche." },
        aa3d: { title: "Benchmark AA-3D - BenchSift", description: "Comparez les modèles d'IA sur la création de scènes three.js interactives : Elo issu de votes à l'aveugle, coût par scène et tours d'agent, avec des scènes d'exemple." },
        decisionIndex: { title: "Decision Index : benchmark de décision des modèles d'IA - BenchSift", description: "Comparez modèles de décision et modèles de langage sur la lecture de documents, la constance, l'appel d'outils, les connaissances et le raisonnement, avec coût et temps par tâche." },
        cyber: { title: "Cyber Index : benchmark de cybersécurité des modèles d'IA - BenchSift", description: "Les performances des modèles d'IA en cybersécurité dans un seul classement : scores, refus de sécurité, modèles à accès restreint et coût par tâche." },
        robotics: { title: "AA-Robotics : benchmark de robotique des modèles d'IA - BenchSift", description: "Des modèles de langage pilotent un bras robotique sur des tâches de table : score, coût et temps par tâche, comparés à un humain, avec les vidéos des essais." },
        harnessLeaderboard: { title: "Harness Leaderboard : harnais d'agents comparés - BenchSift", description: "Quel harnais d'agent tire le meilleur d'un même modèle ? Harness Leaderboard de harness-hub : Claude Code, Codex, OpenClaw, Hermes Agent et d'autres, comparés à modèle fixe, avec coût et fiabilité." },
        lmArena: { title: "LMArena : classement par votes à l'aveugle - BenchSift", description: "Quels modèles les gens préfèrent-ils vraiment ? Les cotes d'Arena (LMArena), issues de votes à l'aveugle, avec intervalles de confiance : texte, vision, développement web, recherche, image et vidéo." },
        mteb: { title: "MTEB : classement des modèles d'embeddings - BenchSift", description: "Quel modèle d'embeddings choisir ? Le classement MTEB : moyenne sur toutes les tâches en multilingue, en anglais et en recherche documentaire (RTEB), avec taille et dimension des vecteurs." },
        arcAgi: { title: "ARC-AGI : raisonnement sur des puzzles inédits - BenchSift", description: "Quels modèles résolvent des problèmes jamais vus ? Les résultats ARC-AGI-1, 2 et 3 de la fondation ARC Prize sur ses jeux semi-privés, avec le coût par tâche." },
        mathArena: { title: "MathArena : les modèles face aux compétitions de maths - BenchSift", description: "Quels modèles sont les meilleurs en mathématiques ? Le classement général de MathArena : performance attendue sur des compétitions récentes, intervalle de confiance et coût par problème." },
        openAsr: { title: "Open ASR Leaderboard : reconnaissance vocale - BenchSift", description: "Quels modèles transcrivent le mieux la parole ? Open ASR Leaderboard de Hugging Face : taux d'erreur de mots moyen et vitesse des modèles ouverts et propriétaires, en anglais, en plusieurs langues et sur de longs enregistrements." },
        personality: { title: "AA-PersonalityBench : la personnalité des modèles d'IA - BenchSift", description: "Quel modèle d'IA est le plus drôle, le plus direct ou le plus flagorneur ? Les 30 traits de personnalité d'AA-PersonalityBench, notés par un Elo pour chaque modèle." },
        examples: { title: "Exemples officiels de modèles d'IA : images et audio - BenchSift", description: "Ce que produisent vraiment les modèles : images et extraits audio publiés par leurs créateurs sur Hugging Face, affichés tels quels, avec la version et la licence." },
        about: { title: "À propos de BenchSift - Comparaison indépendante des modèles d'IA", description: "Pourquoi BenchSift simplifie la comparaison des modèles d'IA, d'où viennent ses données et pourquoi c'est une alternative à Artificial Analysis, pas un concurrent." },
        privacy: { title: "Confidentialité | BenchSift", description: "Comment BenchSift traite la mesure d'audience, les cookies et vos données." },
        legal: { title: "Mentions légales | BenchSift", description: "Éditeur, hébergement, licence et sources des données de BenchSift." },
        accessibility: { title: "Accessibilité | BenchSift", description: "L'engagement d'accessibilité de BenchSift, ses limites connues et comment signaler un problème." },
      },
      modelsPage: (page) => ({
        title: `Tous les modèles d'IA - Page ${page} - BenchSift`,
        description: `Parcourez les modèles d'IA sur BenchSift, page ${page}, avec un lien direct vers leurs benchmarks, leurs prix, leur vitesse et leurs capacités.`,
      }),
      model: {
        media: (name, creator, category, benchmark) => `${name} de ${creator} : ${category}, avec ${benchmark} d'Artificial Analysis, son rang et ses prix quand ils sont publiés.`,
        text: (name, creator) => `${name} de ${creator} : benchmarks du modèle de texte, scores de code et de maths, vitesse, latence et prix.`,
        other: (name, creator, category, pricing) => `${name} de ${creator} : détails du ${category}${pricing ? ", prix" : ""}, modalités et sources.`,
        categories: {
          text: "modèle de texte",
          image: "modèle d'image",
          audio: "modèle audio",
          video: "modèle vidéo",
          embeddings: "modèle d'embeddings",
          rerank: "modèle de reranking",
          transcription: "modèle de transcription",
          decisions: "modèle de décision",
          unknown: "modèle d'IA",
        },
      },
      breadcrumb: { home: "BenchSift", models: "Modèles", compare: "Comparer" },
      harness: {
        title: (name) => `${name} : scores, rangs et coût du harnais d'agent - BenchSift`,
        description: (name, configs, tables) => `${name} sur BenchSift : ${configs} configuration${configs > 1 ? "s" : ""} du Coding Agent Index d'Artificial Analysis et ${tables} tableau${tables > 1 ? "x" : ""} du Harness Leaderboard de harness-hub, avec scores, rangs, coût et durée.`,
      },
      creator: {
        title: (name) => `Modèles d'IA de ${name} : scores, rangs et prix - BenchSift`,
        description: (name, models, leader) => `Les ${models} modèle${models > 1 ? "s" : ""} de ${name} sur BenchSift${leader ? `, dont ${leader} en tête de ses scores` : ""} : benchmarks, rangs, prix, poids ouverts, capacités et dates de sortie.`,
      },
      leaderLead: (benchmark, leader, score) => `${benchmark} sur BenchSift : ${leader} est en tête avec ${score}.`,
    },
    summary: {
      title: "En bref",
      expand: "Lire la suite",
      collapse: "Réduire",
      leader: (name, score, count, unit) => <>{name} est en tête avec {score}, sur {count} {unit === "models" ? "modèles classés" : "résultats"}.</>,
      value: (name, score, cost) => <>Meilleur rapport score/coût : {name}, {score} pour {cost}.</>,
      cheapest: (name, cost) => <>Le moins cher : {name}, à {cost}.</>,
      fastest: (name, measure) => <>Le plus rapide : {name}, {measure}.</>,
      pool: (pool) => `Rapport et vitesse sont choisis parmi les ${pool} premiers, pour qu'un essai bon marché ou rapide mais faible ne l'emporte pas.`,
      updated: (date) => `Données relevées le ${date}.`,
      perTask: "par tâche",
      perScene: "par scène",
      perRun: "par exécution complète",
      perMillion: "par million de tokens",
      perTaskTime: "par tâche",
    },
    seoContent: {
      takeaways: {
        agentsCoding: "L'index note le couple agent et modèle : un même modèle peut se classer différemment dans Claude Code, Codex ou Cursor CLI, alors comparez des configurations plutôt que des modèles seuls.",
        deepswe: "Chaque tâche est validée par un vérificateur programmé, et pass@1 est la part des tâches réussies du premier coup. Le niveau de raisonnement et l'outil d'agent changent à la fois le score et le coût : c'est pourquoi un même modèle peut apparaître plusieurs fois.",
        frontiercode: "Une tentative vaut zéro si elle échoue à un contrôle bloquant ou va chercher la solution, et le score est la moyenne de trois tentatives par tâche : il récompense une modification correcte et acceptable par un mainteneur, pas un code qui passe seulement les tests.",
        frontiermath: "Les problèmes sont inédits et leurs réponses vérifiées automatiquement : un modèle ne peut pas les avoir vus à l'entraînement. Chaque ligne est un réglage de raisonnement, et deux scores dont les intervalles à 95 % se chevauchent ne se départagent pas.",
        androidBench: "Google fait travailler chaque modèle dans un agent de code (Claude Code, Codex, Antigravity SDK…) : le classement compare des couples modèle et agent, et un intervalle de confiance large sur 30 tâches signifie que des scores proches ne se départagent pas.",
        openness: "Poids ouverts ne veut pas dire ouvert : un modèle téléchargeable peut garder pour lui ses données et sa méthode. Lisez à part la disponibilité, qui dit si vous pouvez faire tourner le modèle, et la transparence, qui dit si vous pourriez le comprendre ou le refaire.",
        safety: "Un index élevé demande à la fois de refuser les demandes dangereuses et de répondre aux demandes inoffensives : un modèle qui refuse tout aurait un taux de refus parfait mais un mauvais taux de réponse. Les modèles propriétaires sont testés via l'API de leur éditeur, filtres compris ; les modèles ouverts, sans filtre.",
        hermesIndex: "Nous Research conçoit le harnais et l'index : le classement mesure le travail d'agent dans Hermes Agent, et le coût par tâche, publié à côté de chaque score, montre ce que coûte chaque point d'index.",
        cursorbench: "Cursor conçoit à la fois les tâches et l'agent qui les exécute : le classement reflète le travail dans Cursor, et le coût par tâche montre ce qu'un niveau de raisonnement plus élevé coûte pour quelques points de plus.",
        aa3d: "L'Elo vient de votes humains à l'aveugle entre deux scènes : il classe une préférence, pas une note absolue, et un écart compris dans l'intervalle à 95 % affiché pour chaque modèle n'est pas significatif.",
        decisionIndex: "L'index pondère six évaluations, AA-Paperclip comptant pour 30 % : un modèle peut mener au total tout en étant derrière sur l'une d'elles. Modèles de décision et modèles de langage y sont classés sur la même échelle.",
        cyber: "Chaque résultat se partage entre réussites, blocages de sécurité et échecs : un blocage signifie que le modèle ou son fournisseur a refusé la tâche, donc un score plus bas n'est pas toujours un manque de compétence. Les modèles à accès restreint ne sont pas publics ; le filtre Disponibilité ne garde que ceux que tout le monde peut appeler.",
        robotics: "Un modèle de langage pilote le bras robotique, et son score se lit face à celui d'un opérateur humain sur les mêmes tâches de table ; les vidéos des essais montrent où chaque tentative échoue.",
        harnessLeaderboard: "Le modèle est le même pour tous : l'écart vient du harnais. Beaucoup de harnais sont à égalité statistique, d'où les rangs partagés ; à score égal, comparez le coût par essai et la fiabilité sur trois essais.",
        lmArena: "La cote mesure une préférence, pas l'exactitude : le style et la forme d'une réponse comptent aussi dans un vote. Regardez l'intervalle avant de départager deux modèles voisins, et l'arène qui ressemble à votre usage.",
        mteb: "Aucun modèle ne mène sur toutes les tâches : la moyenne cache des écarts selon l'usage. Pour de la recherche documentaire, regardez d'abord RTEB, puis la taille du modèle et la dimension des vecteurs, qui pèsent sur le coût d'hébergement.",
        arcAgi: "ARC-AGI mesure la capacité à résoudre un problème jamais vu, pas les connaissances. Le score se lit avec le coût par tâche, qui peut varier fortement entre deux résultats proches.",
        mathArena: "Les modèles en tête sont souvent séparés par moins que leur marge d'erreur : lisez l'intervalle. À performance proche, le coût par problème fait la différence.",
        openAsr: "Ici, le chiffre le plus bas gagne : le taux d'erreur de mots (WER) compte les mots mal transcrits. La moyenne mêle des jeux de données très différents, des réunions aux appels de résultats financiers : regardez la colonne qui ressemble à vos enregistrements, et le RTFx si la vitesse compte.",
        personality: "Ici, un Elo mesure à quel point un modèle montre un trait, pas sa qualité : un Elo élevé en flagornerie est un signal d'alerte, pas une victoire. C'est pourquoi cette page ne désigne aucun meneur global.",
      },
      homeAbout: {
        title: "Qu'est-ce que BenchSift ?",
        paragraphs: (link) => [
          <>BenchSift est un catalogue indépendant et gratuit pour choisir un modèle d'IA. Il rassemble des mesures d'habitude éparpillées sur plusieurs sites : les benchmarks d'Artificial Analysis (intelligence, code, maths, vitesse et latence), les prix, capacités et classements d'usage d'OpenRouter, les fiches techniques de Models.dev et les preuves de poids ouverts publiées sur Hugging Face. Chaque chiffre renvoie à sa source, et une valeur que personne n'a publiée reste vide au lieu d'être estimée.</>,
          <>Il s'adresse aux développeurs, aux équipes produit et aux curieux qui doivent choisir un modèle pour un vrai usage : un agent de code, un assistant conversationnel, le traitement de documents ou une tâche à gros volume au meilleur prix. Partez du classement ci-dessus, triez-le et filtrez-le, ouvrez la page d'un modèle pour voir son rang sur chaque benchmark ou placez jusqu'à quatre modèles côte à côte dans {link("/compare", "le comparateur")}.</>,
          <>Là où beaucoup de comparateurs n'affichent qu'un classement ou les annonces des éditeurs, BenchSift garde visible la méthode de chaque source, regroupe les niveaux de raisonnement d'un même modèle sur une ligne et consacre des pages aux benchmarks que les tableaux habituels laissent de côté, comme {link("/benchmarks/deepswe", "DeepSWE")}, {link("/benchmarks/frontiercode", "FrontierCode")} ou le {link("/benchmarks/cyber", "Cyber Index")}. Tout le site existe en français et en anglais ; la page {link("/about", "À propos")} détaille les sources.</>,
        ],
      },
      modelFacts: ({ name, category, creator, creatorName, date, context }) => <>{name} est un {category} {frenchOf(creatorName)}{creator}{date ? `, sorti le ${date}` : ""}{context ? `, avec une fenêtre de contexte de ${context} tokens` : ""}.</>,
      modelOpenWeights: "Ses poids sont publiés ouvertement.",
      modelPair: (pair) => <>Tous les benchmarks côte à côte : {pair}.</>,
      modelTitle: (name) => `${name} : benchmarks, prix et vitesse - BenchSift`,
      modelDescription: ({ name, creator, score, rank, price, speed }) =>
        `${name} ${frenchOf(creator)}${creator} obtient ${score} à l'Intelligence Index d'Artificial Analysis${rank ? ` (rang ${rank.rank} sur ${rank.total})` : ""}${price ? `, coûte ${price} par million de tokens` : ""}${speed ? ` et produit ${speed}` : ""}. Benchmarks, prix, vitesse et capacités.`,
      compareIntro: {
        title: "Comment fonctionne le comparateur",
        body: "Choisissez jusqu'à quatre modèles pour comparer dans un même tableau leurs benchmarks, leurs prix, leur vitesse, leur latence, leur fenêtre de contexte et leurs capacités. Seules les valeurs publiées par une source sont comparées, et la meilleure valeur d'une ligne n'est marquée que lorsque le sens « meilleur » est clair. La sélection reste dans l'adresse : vous pouvez la partager telle quelle.",
        popular: "Comparaisons populaires",
      },
      relatedPages: { models: "Tous les modèles", compare: "Comparer des modèles" },
    },
    langSuggestion: {
      message: "Cette page existe en français.",
      action: "Voir en français",
      dismiss: "Rester en anglais",
    },
    comparePair: {
      title: (a, b) => `${a} vs ${b} : benchmarks, prix et vitesse - BenchSift`,
      description: (a, b, facts) => `${a} face à ${b} sur BenchSift${facts ? ` : ${facts}` : ""}. Tous les benchmarks, prix et capacités côte à côte.`,
      heading: (a, b) => `${a} vs ${b}`,
      lead: "Comparaison générée à partir des données du catalogue. Ajoutez ou retirez des modèles ci-dessous pour affiner.",
      intelligence: (a, b, sa, sb) => <>{a} obtient {sa} à l'Intelligence Index d'Artificial Analysis, contre {sb} pour {b}.</>,
      intelligenceTie: (a, b, score) => <>{a} et {b} sont à égalité à l'Intelligence Index, avec {score}.</>,
      price: (cheaper, pa, other, pb) => <>{cheaper} coûte {pa} par million de tokens (mélange 3:1), contre {pb} pour {other}.</>,
      priceTie: (a, b, price) => <>{a} et {b} coûtent tous deux {price} par million de tokens (mélange 3:1).</>,
      speed: (faster, sa, other, sb) => <>{faster} génère {sa}, contre {sb} pour {other}.</>,
      context: (larger, ca, other, cb) => <>Fenêtre de contexte : {ca} pour {larger}, {cb} pour {other}.</>,
      contextTie: (a, b, size) => <>Les deux acceptent un contexte de {size} tokens.</>,
      factIntelligence: (sa, sb) => `Intelligence Index ${sa} contre ${sb}`,
      factPrice: (pa, pb) => `${pa} contre ${pb} par million de tokens`,
      factSpeed: (sa, sb) => `${sa} contre ${sb}`,
      related: "Autres comparaisons",
      popular: "Comparaisons populaires",
      allCompare: "Comparer d'autres modèles",
    },
    mobile: { filters: "Filtres et tri", showResults: "Voir les résultats", close: "Fermer", catalog: "Catalogue", ranking: "Classement", category: "Type de modèle", overview: "Benchmarks", specifications: "Prix et capacités", selection: "Votre sélection", navigation: "Navigation mobile", more: "Plus" },
    stealth: { active: "Modèle furtif", former: "Ancien modèle furtif", title: "Historique du modèle furtif", listed: "Publié sur OpenRouter", firstSeen: "Détecté par BenchSift", description: "Le fournisseur était anonyme pendant cet aperçu. Les correspondances ci-dessous sont confirmées par OpenRouter. La date de détection indique notre première observation, pas la sortie du modèle.", source: "Source OpenRouter", revealed: "Identité révélée", unranked: "Sans classement", unknownCreator: "Créateur non révélé" },
    benchmarkUi: {
      "search": "Rechercher un modèle ou un harnais…",
      "configurations": "configurations",
      "bestOnly": "Meilleure configuration",
      "allEfforts": "Tous les efforts",
      "costBasis": "Base du coût",
      "methodology": "Méthode et versions",
      passAt1Tooltip: "Pourcentage de tâches résolues dès la première exécution sur la version sélectionnée de DeepSWE.",
      chartTitle: "Score et coût",
      chartHint: "Chaque courbe relie les niveaux d'effort d'une même configuration ; le gros point marque la meilleure. En haut à droite : meilleur score pour le moindre coût. Survolez ou parcourez les points au clavier pour lire leurs valeurs.",
      axisCost: "Coût moyen par tâche",
      axisTime: "Durée moyenne par tâche",
      xAxis: "Axe horizontal",
      byPass4: "pass@4",
      cheapestTop: "Le moins cher du top 10"
},
    compareWorkspace: {
      "lead": "Comparez jusqu’à quatre modèles avec les mêmes critères.",
      "search": "Rechercher un modèle ou un fournisseur…",
      searchShort: "Rechercher…",
      "configurations": "Chaque niveau de réflexion reste une configuration distincte.",
      "start": "Un point de départ",
      "startHint": "Choisissez un modèle du catalogue ou utilisez la recherche.",
      "essential": "Essentiel",
      "pricing": "Prix",
      "all": "Tout",
      "metrics": "Mesures",
      "differences": "Différences uniquement",
      "share": "Copier le lien",
      "copied": "Lien copié",
      "failed": "La sélection n’a pas pu être mise à jour. Réessayez.",
      "addSecond": "Ajoutez un deuxième modèle pour lire les écarts.",
      "legend": "✓ Meilleure valeur publiée parmi les modèles mesurés. — Donnée indisponible. Les métriques ne constituent pas un classement global.",
      "noMetrics": "Aucune mesure disponible pour cette vue.",
      "yes": "Oui",
      "no": "Non",
      ratioHint: "par rapport au prix le plus bas parmi les modèles comparés",
      suggestions: "Modèles les mieux classés",
      benchmarks: "Sur les benchmarks indépendants",
      benchmarksHint: "Meilleure configuration de chaque modèle, ses niveaux de raisonnement compris, et sa place dans le classement publié. — Aucun résultat publié.",
      benchmark: "Benchmark",
      noBenchmarkResult: "—",
},
    tradeoff: {
      efficient: "plus efficace ↗",
      xAxis: "Axe horizontal",
      yAxis: "Axe vertical",
      scale: "Échelle",
      linear: "Linéaire",
      log: "Log",
      axes: {
        cost_per_task: "Coût par tâche",
        index_cost: "Coût de l'Intelligence Index",
        price: "Prix / 1M tokens",
        speed: "Vitesse de sortie",
      },
      scores: { intelligence: "Intelligence Index", coding: "Coding Index", agentic: "Agentic Index" },
      compareTitle: "Score et coût",
      compareHint: "Chaque courbe relie les niveaux de raisonnement d'un modèle comparé ; le gros point marque la configuration du tableau. Le coin en haut à droite réunit le meilleur score pour le moindre coût. Sélectionnez un autre point pour comparer ce niveau.",
      selectVariant: "Sélectionner pour comparer ce niveau",
      missing: (names) => `Absent du graphique faute de données pour ces axes : ${names}.`,
      familyTitle: "Niveaux de raisonnement",
      familyHint: "Chaque point est un niveau de raisonnement de ce modèle : plus de réflexion améliore souvent le score, mais coûte plus cher. Sélectionnez un point pour ouvrir ce niveau.",
      openVariant: "Ouvrir ce niveau",
      empty: "Pas assez de données communes pour tracer ce graphique.",
      tapHint: "Touchez un point pour lire ses valeurs.",
      picker: {
        title: "Modèles affichés",
        count: (shown, total) => `${shown} sur ${total}`,
        hint: "Les meilleurs modèles sont affichés par défaut. Survolez un modèle pour le mettre en avant ; les axes s'ajustent aux modèles affichés.",
        showAll: "Tout afficher",
        hideAll: "Tout masquer",
        none: "Aucun modèle affiché. Utilisez « Choisir les modèles » ci-dessous.",
        search: "Rechercher un modèle",
        noMatch: "Aucun modèle ne correspond.",
        choose: "Choisir les modèles",
        reset: "Par défaut",
        hide: (name) => `Masquer ${name}`,
      },
    },
    analytics: {
      title: "Autoriser l’analyse de navigation ?",
      bannerTitle: "Préférences et audience",
      bannerDescription: "Rybbit : visites, performances, clics, copies, formulaires et relecture de sessions (saisies masquées), avec votre accord. Refuser ne limite pas le site.",
      description: "Avec votre accord, Rybbit mesure les visites, les performances et les interactions (clics, copies, formulaires) et permet la relecture de sessions pour améliorer BenchSift. Les saisies sont masquées dans les relectures. Refuser ne limite pas le site.",
      duration: "Votre choix est conservé 180 jours. Modifiez-le à tout moment via « Préférences de confidentialité » en bas de page. Le retrait recharge la page.",
      accept: "Accepter",
      reject: "Refuser",
      manage: "Préférences de confidentialité",
      accepted: "Choix actuel : analyse autorisée. Refuser retire votre accord.",
      rejected: "Choix actuel : analyse refusée.",
      undecided: "Aucun choix enregistré : Rybbit est désactivé.",
      close: "Fermer",
      saveFailed: "Le choix n’a pas pu être enregistré. Vérifiez que votre navigateur autorise les cookies fonctionnels du site.",
    },
    trust: {
      "contact": "Contact",
      "privacyContact": "Pour une question sur vos données personnelles ou pour exercer vos droits, écrivez à :",
      "legalContact": "Pour toute question au sujet de BenchSift :",
      "privacy": "Confidentialité",
      "legal": "Mentions légales",
      "accessibility": "Accessibilité",
      "skip": "Aller au contenu",
      "privacyLead": "Vos préférences restent locales. Rybbit ne se charge qu’avec votre accord.",
      "privacySections": [
            {
                  "title": "Responsable du traitement",
                  "body": "L’éditeur de BenchSift est responsable des traitements de données liés au site. Il est joignable à l’adresse indiquée ci-dessous."
            },
            {
                  "title": "Ce que le site conserve",
                  "body": "La langue, le thème et le niveau de détail (Normal ou Avancé) choisis sont mémorisés pendant un an dans des cookies fonctionnels. Le thème et la sélection de comparaison peuvent aussi rester dans le stockage local du navigateur jusqu’à leur suppression. Ces données servent à retrouver vos choix ; elles ne servent pas à la publicité."
            },
            {
                  "title": "Statistiques et services tiers",
                  "body": "Avec votre consentement, le site charge Rybbit depuis rybbit.nxtaigen.com pour comprendre les visites et améliorer le service : pages et paramètres d’URL, navigation, liens sortants, clics, copies, interactions avec les formulaires, erreurs et performances. La relecture de sessions est activée ; les valeurs saisies y sont masquées. Le serveur de statistiques reçoit aussi des informations techniques de connexion. Aucun script Rybbit ne se charge avant votre accord ou après un refus. Cette instance est hébergée sur le même VPS OVHcloud à Gravelines (GRA), en France. Les relectures de sessions utilisent la conservation par défaut de Rybbit, annoncée à 30 jours. La durée de conservation des statistiques de visite reste à vérifier. Les polices et logos sont hébergés avec le site ; les données du catalogue sont récupérées par le serveur auprès des sources citées. Les exemples officiels d’une fiche modèle ne sont chargés depuis huggingface.co que lorsque vous cliquez pour les afficher : Hugging Face reçoit alors votre adresse IP et des informations techniques de connexion. Les services ouverts via des liens externes appliquent leurs propres règles."
            },
            {
                  "title": "Hébergement et journaux techniques",
                  "body": "Le site fonctionne sur un VPS OVHcloud à Gravelines (GRA), en France, administré avec Dokploy. L’hébergement et le serveur peuvent traiter l’adresse IP, l’heure, l’URL demandée et des informations techniques pour délivrer les pages et assurer la sécurité. Les journaux techniques et les sauvegardes sont conservés pendant 30 jours."
            },
            {
                  "title": "Vos choix et vos droits",
                  "body": "Votre accord ou refus pour Rybbit est conservé 180 jours dans le cookie fonctionnel benchsift_analytics_v1. Le stockage local transmet ce choix aux autres onglets, sans prolonger sa validité. Le bouton « Préférences de confidentialité » en bas de chaque page permet de refuser ou de retirer votre accord. Le retrait recharge la page pour arrêter le suivi ; il n’efface pas les données déjà collectées. Vous pouvez supprimer les cookies et le stockage du site dans les paramètres de votre navigateur pour réinitialiser vos préférences. Le RGPD prévoit notamment des droits d’accès, de rectification, d’effacement, de limitation et, selon le traitement, d’opposition ou de portabilité. Une réclamation peut être adressée à l’Autorité de protection des données belge."
            }
      ],
      "legalLead": "BenchSift est un site gratuit et indépendant.",
      "legalSections": [
            {
                  "title": "Édition et hébergement",
                  "body": "BenchSift est édité à titre personnel, sans société. Le site est hébergé sur un VPS OVHcloud à Gravelines (GRA), en France. Dokploy est l’outil de déploiement. L’entité contractuelle précise de l’hébergeur reste à confirmer."
            },
            {
                  "title": "Données, sources et limites",
                  "body": "Artificial Analysis fournit les benchmarks et mesures principales. OpenRouter complète les capacités et les informations commerciales ; Hugging Face fournit les métadonnées des dépôts. Models.dev complète les modèles et certaines spécifications manquantes. Une donnée absente reste absente. Les prix, disponibilités et résultats peuvent évoluer : vérifiez la source avant une décision."
            },
            {
                  "title": "Indépendance et droits",
                  "body": "BenchSift n’est ni affilié ni approuvé par les fournisseurs cités. Les marques et logos appartiennent à leurs titulaires. Le code du projet est sous licence MIT ; cela ne transfère pas les droits sur les données ou les marques tierces. Les icônes Rune normal sont utilisées sous licence Apache 2.0. Les mentions de licence sont disponibles avec le site."
            }
      ],
      "accessibilityLead": "Le site vise WCAG 2.2 AA. Cette page ne constitue pas une certification de conformité.",
      "accessibilitySections": [
            {
                  "title": "Fonctions disponibles",
                  "body": "Navigation au clavier, lien d’accès direct au contenu, contrastes des thèmes clair et sombre, boutons nommés et prise en compte de la réduction des animations. Les filtres, la comparaison et les informations sur les modèles restent accessibles sur mobile."
            },
            {
                  "title": "État de la vérification",
                  "body": "Des contrôles techniques et des vérifications dans le navigateur accompagnent les modifications. Un audit indépendant complet et des tests avec plusieurs lecteurs d’écran restent nécessaires avant de déclarer une conformité totale."
            }
      ],
      "regulator": "Autorité de protection des données belge",
      "licenses": "Licences des ressources",
      "resetFilters": "Réinitialiser les filtres",
      "catalogNote": "La recherche inclut aussi les modèles sans score, affichés sans rang. Le catalogue complet est disponible en mode Avancé.",
},
    brand: "BenchSift",
    nav: {
      back: "Retour",
      home: "Accueil BenchSift",
      source: "Artificial Analysis",
      feedback: "Feedback",
      codingAgents: "Coding Agents",
      deepSwe: "DeepSWE",
      frontierCode: "FrontierCode",
      frontierMath: "FrontierMath",
      cursorBench: "CursorBench",
      hermesIndex: "Hermes Index",
      androidBench: "Android Bench",
      aa3d: "AA-3D",
      decisionIndex: "Decision Index",
      cyber: "Cyber Index",
      safety: "Safety Index",
      openness: "Openness Index",
      robotics: "AA-Robotics",
      personality: "AA-PersonalityBench",
      openAsr: "Open ASR Leaderboard",
      harnessLeaderboard: "Harness Leaderboard",
      lmArena: "LMArena",
      mteb: "MTEB",
      arcAgi: "ARC-AGI",
      mathArena: "MathArena",
      models: "Modèles",
      allModels: "Tous les modèles",
      about: "À propos",
      examples: "Exemples",
      otherBenchmarks: "Autres benchmarks",
      allBenchmarks: "Tous les benchmarks",
      dataSources: "Sources de données",
      huggingFace: "Hugging Face",
      buyMeACoffee: "Offrir un café",
    },
    hero: {
      title: "Modèles d'IA",
      description: "Comparez les performances, les prix et les capacités des modèles, avec leurs sources.",
      latestModels: "Derniers modèles",
      latestBenchmarks: "Derniers benchmarks",
      benchmarkAdded: "Nouveau",
      benchmarkUpdated: "Mis à jour",
      benchmarkLeader: (name) => `En tête : ${name}`,
    },
    examples: {
      title: "Exemples officiels",
      lead: "Ce que produit vraiment un modèle : les images et les extraits audio que son créateur publie dans son dépôt Hugging Face, affichés tels quels. Chaque fichier a été regardé avant d'être listé et reste figé à une version du dépôt.",
      showAll: (megabytes) => `Tout afficher (${megabytes} Mo)`,
      empty: "Aucun modèle du catalogue n'a d'exemple vérifié pour le moment.",
      audio: "Audio",
      images: (count) => `${count} image${count > 1 ? "s" : ""}`,
      method: "Les fichiers sont chargés depuis huggingface.co quand vous les demandez, jamais avant. Un modèle sans exemple ici n'en publie pas dans son dépôt officiel, ou les siens n'ont pas encore été vérifiés : BenchSift n'en génère aucun lui-même.",
    },
    about: {
      title: "À propos de BenchSift",
      lead: "BenchSift est un projet indépendant qui rassemble des données dispersées sur les modèles d’IA dans une interface plus simple à parcourir, en français comme en anglais.",
      browseModels: "Parcourir les modèles",
      compareModels: "Comparer des modèles",
      definitionTitle: "Ce qu’est BenchSift",
      definitionBody: "BenchSift réunit des scores de benchmarks, des mesures de performance, des prix, des capacités, des tendances d’usage et des liens vers les modèles. Le but est de faciliter une première comparaison sans devoir recouper plusieurs sites et tableaux.",
      whyTitle: "Pourquoi une autre interface",
      whyBody: "BenchSift ne cherche pas à inventer un nouvel indice. Il organise des données existantes pour répondre plus vite à une question concrète : quels modèles méritent d’être examinés selon mon usage ?",
      differences: [
        {
          title: "Une première lecture plus simple",
          description: "Le mode Normal privilégie le classement et les informations essentielles, sans imposer tous les scores.",
        },
        {
          title: "Le détail reste disponible",
          description: "Le mode Advanced conserve les benchmarks, prix, vitesses et capacités pour celles et ceux qui veulent vérifier plus loin.",
        },
        {
          title: "Plusieurs sources, une seule fiche",
          description: "Les informations complémentaires sont réunies sans effacer leur provenance.",
        },
        {
          title: "Des absences visibles",
          description: "Quand une donnée n’existe pas, BenchSift préfère l’indiquer plutôt que de fabriquer une estimation.",
        },
      ],
      sourcesTitle: "D’où viennent les données",
      sourcesLead: "BenchSift agrège et présente des données produites ou publiées par d’autres services. Il ne prétend pas avoir exécuté les benchmarks affichés.",
      sources: {
        modelsDev: "Spécifications complémentaires et modèles absents des autres sources, sans remplacer les benchmarks d’Artificial Analysis.",
        artificialAnalysis: "Source essentielle pour les indices, benchmarks et nombreuses mesures de performance. BenchSift réorganise ces données sans se les attribuer.",
        openRouter: "Complète les fiches avec des informations comme les prix, le contexte, les modalités et les tendances d’usage disponibles.",
        huggingFace: "Aide à relier les modèles open weight à leurs dépôts officiels et à présenter des informations utiles sur leur disponibilité.",
      },
      visitSource: "Visiter la source",
      limitsTitle: "Pourquoi BenchSift n’exécute pas ses propres benchmarks",
      limitsBody: "Je développe BenchSift comme un projet indépendant. Un benchmark sérieux entraîne des coûts d’API, de calcul, de stockage et de maintenance que je ne peux pas financer aujourd’hui.",
      openWeightsBody: "Pour les modèles open weight, il faut en plus posséder ou louer le matériel adapté — notamment des GPU et suffisamment de mémoire — parfois à très grande échelle. Je ne dispose pas de cette infrastructure.",
      relationshipTitle: "Une alternative, pas un concurrent",
      relationshipBody: "BenchSift ne se présente pas comme un concurrent d’Artificial Analysis. J’admire leur travail et leur site ; j’ai simplement voulu proposer une porte d’entrée plus simplifiée pour un autre niveau de lecture.",
      gratitudeBody: "Sans le travail d’Artificial Analysis, BenchSift n’aurait pas pu exister sous cette forme. Pour la méthodologie détaillée et les données à leur source, leur site reste la référence à consulter.",
      alternativeToLead: "BenchSift est également référencé comme alternative sur AlternativeTo, où le projet et ses principales caractéristiques sont présentés.",
      alternativeToCta: "Voir la fiche BenchSift sur AlternativeTo",
    },
    grid: {
      modelColumn: "Modèle",
      showMore: "Afficher plus de modèles",
      search: "Rechercher un modèle ou un fournisseur…",
      sortBy: "Trier par",
      viewModes: {
        label: "Niveau de détail",
        normal: "Normal",
        advanced: "Avancé",
      },
      ranking: {
        label: "Classer par",
        description: "Les modèles sans donnée pour le critère choisi sont exclus.",
        general: "Général",
        coding: "Code",
        math: "Maths",
        speed: "Vitesse",
        price: "Prix",
        cyber: "Cyber",
        image: "Génération",
        image_editing: "Retouche",
        video: "Texte vers vidéo",
        image_to_video: "Image vers vidéo",
        tts: "Synthèse vocale",
        stt: "Transcription",
        voice: "Raisonnement",
        voice_dynamics: "Conversation",
        voice_agent: "Agent",
        kindLabel: "Type de modèle",
        kinds: { text: "Texte", image: "Image", video: "Vidéo", tts: "TTS", stt: "STT", voice: "Voix" },
        measures: {
          elo: "Elo",
          stt: "AA-WER",
          voice: "Big Bench Audio",
          voice_dynamics: "Full Duplex Bench",
          voice_agent: "τ-Voice",
        },
        mediaSources: {
          image: "Elo de l'arène texte vers image d'Artificial Analysis : des votants choisissent à l'aveugle entre deux images générées pour la même consigne.",
          image_editing: "Elo de l'arène de retouche d'Artificial Analysis : des votants choisissent à l'aveugle entre deux retouches de la même image.",
          video: "Elo de l'arène texte vers vidéo d'Artificial Analysis : des votants choisissent à l'aveugle entre deux vidéos générées pour la même consigne.",
          image_to_video: "Elo de l'arène image vers vidéo d'Artificial Analysis : des votants choisissent à l'aveugle entre deux vidéos tirées de la même image.",
          tts: "Elo de l'arène de synthèse vocale d'Artificial Analysis : des votants choisissent à l'aveugle entre deux voix lisant le même texte.",
          stt: "AA-WER d'Artificial Analysis : la part des mots mal transcrits sur environ huit heures d'audio. Le plus bas est le meilleur.",
          voice: "Big Bench Audio d'Artificial Analysis : la part des questions de raisonnement, posées à voix haute, auxquelles le modèle répond juste à voix haute.",
          voice_dynamics: "Sous-ensemble de Full Duplex Bench mesuré par Artificial Analysis : pauses, tours de parole, interruptions et signaux d'écoute.",
          voice_agent: "τ-Voice de Sierra, mesuré par Artificial Analysis : la part des appels de service client que le modèle résout.",
        },
        mediaSourceLink: "Voir chez Artificial Analysis",
        openAsrLink: "Autre mesure : Open ASR Leaderboard",
        rank: (position) => `Rang ${position}`,
        sources: {
          coding: "Classé par FrontierCode 2.0 d'Artificial Analysis, qui évalue les modèles récents. Son ancien Coding Index reste disponible en mode Avancé.",
          math: "Classé par FrontierMath Tiers 1–3 d'Epoch AI : problèmes de recherche inédits, résolus par les modèles récents. Le Math Index d'Artificial Analysis, qui ne couvre plus les nouveaux modèles, reste en mode Avancé.",
        },
        sourceLink: "Voir le benchmark",
        scoresAsOf: (date) => `Scores du ${date}.`,
      },
      sorts: {
        intelligence: "Intelligence",
        coding: "Coding Index AA",
        math: "Math Index AA",
        frontiercode: "FrontierCode 2.0",
        frontiermath: "FrontierMath T1–3",
        frontiermath_t4: "FrontierMath T4",
        agentic: "Agentique",
        cyber: "Cyber Index",
        gpqa: "GPQA",
        mmlu_pro: "MMLU Pro",
        hle: "HLE",
        livecodebench: "LiveCodeBench",
        math_500: "MATH-500",
        aime_25: "AIME 2025",
        speed: "Vitesse de sortie",
        ttft: "TTFT",
        openrouter_popular: "Rang OpenRouter",
        price: "Prix / 1M tokens",
        input_price: "Prix d'entrée / 1M",
        output_price: "Prix de sortie / 1M",
        cost_per_task: "Coût par tâche",
        context: "Fenêtre de contexte",
        newest: "Date de sortie",
        name: "Nom",
      },
      direction: {
        asc: "Croissant",
        desc: "Décroissant",
        az: "A → Z",
        za: "Z → A",
        newest: "Plus récents",
        oldest: "Plus anciens",
        toggle: (current) => `Ordre : ${current}. Inverser l'ordre`,
      },
      missingLast: (n) => `${n} modèle${n > 1 ? "s" : ""} sans cette mesure ${n > 1 ? "sont listés" : "est listé"} à la fin.`,
      contextShort: "Contexte",
      thresholds: {
        title: "Seuils",
        hint: "Un modèle sans la mesure concernée est masqué tant que le seuil est actif.",
        any: "Tous",
        minScore: "Intelligence minimale",
        maxPrice: "Prix maximal / 1M tokens",
        minContext: "Contexte minimal",
        minSpeed: "Vitesse minimale",
        reasoning: "Raisonnement",
        reasoningYes: "Avec raisonnement",
        reasoningNo: "Sans raisonnement",
        chipScore: (value) => `Intelligence ≥ ${value}`,
        chipPrice: (value) => `Prix ≤ ${value}`,
        chipContext: (value) => `Contexte ≥ ${value}`,
        chipSpeed: (value) => `Vitesse ≥ ${value}`,
      },
      columns: { label: "Colonnes", limit: (n) => `${n} colonnes au maximum`, reset: "Colonnes par défaut" },
      exportCsv: "Exporter en CSV",
      activeFilters: "Filtres actifs",
      removeFilter: (label) => `Retirer le filtre ${label}`,
      sortGroups: {
        indices: "Indices AA",
        benchmarks: "Benchmarks",
        performance: "Performance",
        openrouter: "OpenRouter",
        pricing: "Prix",
        general: "Général",
      },
      weightAccess: {
        label: "Accès aux poids",
        all: "Poids : tous",
        open: "Poids ouverts",
        closed: "Poids fermés",
      },
      availability: {
        label: "Disponibilité",
        all: "Tous les modèles",
        public: "Masquer les non publics",
        restricted: "Non publics uniquement",
      },
      restrictedInResults: (n) => `${n} modèle${n > 1 ? "s" : ""} non disponible${n > 1 ? "s" : ""} publiquement dans ces résultats.`,
      results: (n, total) =>
        n === total ? `${n} modèle${n !== 1 ? "s" : ""}` : `${n} résultat${n !== 1 ? "s" : ""} sur ${total}`,
      noResults: "Aucun modèle ne correspond à votre recherche.",
      noOptions: "Aucune option ne correspond à votre recherche.",
      loadingDetails: "Chargement des benchmarks et détails avancés…",
      unavailableTitle: "Catalogue temporairement indisponible",
      unavailableDescription: "Les données réelles des modèles n'ont pas pu être chargées. Réessayez dans un instant.",
      models: "modèles",
      allProviders: "Tous les fournisseurs",
      providerLabel: "Fournisseur",
      categories: {
        all: "Tous",
        new: "Nouveaux",
        stealth: "Furtifs",
        text: "Texte",
        image: "Image",
        embeddings: "Embeddings",
        audio: "Audio",
        video: "Vidéo",
        rerank: "Rerank",
        speech: "Synthèse vocale (TTS)",
        transcription: "Transcription (STT)",
        voice: "Conversation vocale",
        decisions: "Décisions",
      },
    },
    catalog: {
      title: "Répertoire des modèles",
      description: "Retrouvez toutes les fiches BenchSift dans un répertoire léger et complet, puis ouvrez chaque modèle pour explorer ses benchmarks, prix et capacités.",
      sortedBy: "classé par fournisseur et par nom",
      explore: "Explorer avec les filtres",
      directoryLabel: "Répertoire alphabétique des modèles",
      model: "Modèle",
      page: (page, totalPages) => `Page ${page} sur ${totalPages}`,
      pagination: "Pagination du catalogue de modèles",
      previous: "Précédent",
      next: "Suivant",
    },
    creator: {
      eyebrow: "Créateur de modèles",
      description: (name) => `Tous les modèles de ${name} présents dans le catalogue BenchSift, avec leurs scores, rangs, prix et capacités tels que les sources les publient.`,
      sourceNote: "Chiffres calculés par BenchSift à partir du catalogue : Artificial Analysis, OpenRouter, Models.dev et Hugging Face. Une valeur qu'aucun modèle ne porte n'est pas affichée.",
      alsoListedAs: (slugs) => `Les sources le listent aussi sous ${slugs}.`,
      exploreCatalog: "Voir dans le catalogue",
      profileLink: (name) => `Profil de ${name}`,
      stats: {
        models: "Modèles",
        modelsDetail: (configurations) => `${configurations} configuration${configurations > 1 ? "s" : ""}, niveaux de raisonnement compris`,
        openWeights: "Poids ouverts",
        openWeightsDetail: (count, total) => `${count} modèle${count > 1 ? "s" : ""} sur ${total}`,
        latest: "Dernière sortie",
        first: (date) => `Premier modèle daté : ${date}`,
        medianPrice: "Prix médian",
        priceDetail: (min, max, measured) => `De ${min} à ${max} par million de tokens, sur ${measured} modèle${measured > 1 ? "s" : ""} tarifé${measured > 1 ? "s" : ""}`,
        noValue: "Non publié",
      },
      bestTitle: "Meilleurs scores et rangs",
      bestHint: "Le meilleur modèle du créateur sur chaque mesure, et son rang parmi tous les modèles mesurés du catalogue.",
      metrics: {
        artificial_analysis_intelligence_index: "Intelligence",
        artificial_analysis_coding_index: "Code",
        artificial_analysis_math_index: "Maths",
        agentic_index: "Agentique",
        speed: "Vitesse de sortie",
        price: "Prix le plus bas",
      },
      openRouterRank: "Classement OpenRouter",
      openRouterRankHint: "Meilleure place d'un de ses modèles dans le Top Models hebdomadaire d'OpenRouter.",
      overviewTitle: "Vue d'ensemble",
      categoriesTitle: "Types de modèles",
      categories: {
        text: "Texte",
        image: "Image",
        audio: "Audio",
        video: "Vidéo",
        embeddings: "Embeddings",
        rerank: "Reranking",
        transcription: "Transcription",
        decisions: "Décisions",
        unknown: "Autres",
      },
      releasesTitle: "Sorties par année",
      capabilitiesTitle: "Capacités",
      capabilitiesHint: "Nombre de modèles qui déclarent chaque capacité. Les appels d'outils et sorties structurées viennent d'OpenRouter.",
      capabilities: {
        reasoning: "Raisonnement",
        openWeights: "Poids ouverts",
        toolCalling: "Appels d'outils",
        structuredOutputs: "Sorties structurées",
        input: "En entrée",
        output: "En sortie",
      },
      countOf: (count, total) => `${count} sur ${total}`,
      modalityLabels: { text: "Texte", image: "Image", audio: "Audio", speech: "Voix", video: "Vidéo", file: "Fichiers", embeddings: "Embeddings", transcription: "Transcription", rerank: "Reranking", decisions: "Décisions" },
      huggingFaceTitle: "Hugging Face",
      huggingFaceHint: "Dépôts officiels confirmés par les métadonnées Hugging Face.",
      repositories: (count) => `${count} dépôt${count > 1 ? "s" : ""} officiel${count > 1 ? "s" : ""}`,
      licenses: "Licences",
      modelsTitle: "Modèles",
      modelsHint: "Chaque type de modèle a sa liste : ils ne se mesurent pas de la même façon. Les niveaux de raisonnement sont réunis en une entrée. Le rang est celui du catalogue entier : le tri ne le change pas.",
      sortLabel: "Trier les modèles",
      sort: { score: "Score", recent: "Plus récents" },
      headers: { model: "Modèle", released: "Sortie", intelligence: "Intelligence", price: "Prix / 1M", speed: "Vitesse", measure: "Mesure" },
      configurations: (count) => `${count} configurations`,
      globalRank: (rank, total) => `n° ${rank} sur ${total}`,
      methodTitle: "D'où viennent ces chiffres",
      methodBody: "Chaque modèle du catalogue est rattaché à son créateur par l'identité qu'Artificial Analysis publie, ou celle d'OpenRouter et de Models.dev pour les modèles qu'il ne suit pas. Les comptes regroupent les niveaux de raisonnement d'un même modèle. Les rangs comparent chaque mesure à tous les modèles mesurés du catalogue, configurations comprises, comme sur les fiches modèles. Le prix est le prix combiné publié (3 tokens d'entrée pour 1 de sortie).",
    },
    glossary: {
      intelligence: "Indice composite d'Artificial Analysis (0–100) qui agrège ses évaluations indépendantes de raisonnement, connaissances, code et agents.",
      coding: "Indice d'Artificial Analysis consacré à la programmation, calculé à partir de ses benchmarks de code.",
      math: "Indice d'Artificial Analysis consacré aux mathématiques, calculé à partir de problèmes de niveau compétition.",
      agentic: "Indice d'Artificial Analysis pour les tâches agentiques : usage d'outils, de terminal et workflows en plusieurs étapes.",
      outputSpeed: "Tokens reçus par seconde sur toute la durée de la requête, attente du premier token comprise. Moyenne des charges mesurées par Artificial Analysis sur 5 jours (Performance Benchmarking v3).",
      ttft: "Délai avant le premier token reçu après l'envoi de la requête. Pour un modèle de raisonnement, il peut s'agir d'un token de réflexion.",
      firstAnswer: "Délai avant le premier token de la réponse finale, réflexion comprise pour les modèles de raisonnement.",
      endToEnd: "Durée totale pour recevoir une réponse de 500 tokens, en incluant le traitement de l'entrée et la réflexion.",
      timePerTask: "Temps par tâche de l'Intelligence Index publié par Artificial Analysis : tokens de sortie divisés par la vitesse de sortie de bout en bout.",
      contextWindow: "Nombre maximal de tokens que le modèle peut traiter dans une seule requête.",
      openWeights: "Poids publiés et téléchargeables, sous une licence propre à chaque modèle. Fermés : accès uniquement via API ou produit.",
      openrouterRank: "Position du modèle dans le classement de popularité d'OpenRouter.",
      cyber: "Indice d'Artificial Analysis (0–100) consacré à la cybersécurité : part des tâches réussies sur ses évaluations dédiées. Une tâche refusée pour raison de sécurité ne compte pas comme réussie.",
      safetyBlocks: "Part des tâches que le modèle ou son fournisseur a refusées pour des raisons de sécurité. Ces tâches ne comptent pas comme réussies.",
      trustedAccess: "Version réservée à un programme d'accès de confiance, non disponible publiquement, évaluée sans les protections standard du modèle public.",
      capabilityIndexes: "Indices d'Artificial Analysis (0–100) qui mesurent la performance sur des secteurs précis.",
      notPublic: "Artificial Analysis a mesuré ce modèle, mais le marque comme non disponible publiquement (motif en damier sur ses graphiques). Son rang reste celui de ses mesures.",
      infoLabel: "Définition",
    },
    card: {
      intelligence: "Intelligence",
      coding: "Coding",
      math: "Math",
      speed: "Vitesse",
      ttft: "TTFT",
      price1m: "Prix/1M",
      addCompare: "Ajouter à la comparaison",
      removeCompare: "Retirer de la comparaison",
      newBadge: "Nouveau",
      examplesBadge: "Exemples",
      agentic: "Agentic",
      huggingface: "Hugging Face",
      openWeightsBadge: "Poids ouverts",
      unavailableBadge: "Non disponible publiquement",
      notPublicBadge: "Non public",
      trustedAccessBadge: "Accès restreint",
    },
    detail: {
      reasoningConfiguration: "Niveau de réflexion",
      reasoningConfigurationDescription: "Les scores, performances et prix affichés correspondent à la configuration sélectionnée.",
      reasoningLevels: {
        default: "Par défaut",
        nonReasoning: "Sans réflexion",
        reasoning: "Raisonnement",
        adaptiveReasoning: "Raisonnement adaptatif",
        thinking: "Thinking",
        minimal: "Minimal",
        low: "Faible",
        medium: "Moyen",
        high: "Élevé",
        xhigh: "Très élevé",
        max: "Maximum",
      },
      aaIndices: "Indices Artificial Analysis",
      standardBenchmarks: "Benchmarks standard",
      mediaBenchmarks: "Benchmarks média Artificial Analysis",
      leaderboardScores: "Classements spécialisés (MTEB, Open ASR)",
      examples: "Exemples officiels",
      examplesDescription: "Fichiers d'exemple que le créateur du modèle publie dans son dépôt Hugging Face, affichés tels quels. Ils sont chargés depuis huggingface.co à votre demande.",
      examplesShow: (megabytes) => `Afficher les exemples (${megabytes} Mo)`,
      examplesTextRead: "Texte lu :",
      examplesVersion: (revision) => `Version ${revision}`,
      examplesLicense: (license) => `Licence ${license}`,
      noBenchmarks: "Benchmarks indisponibles",
      noBenchmarksDescription: "Aucune donnée de benchmark n'est disponible pour cette catégorie de modèle via les API suivies. Les prix, modalités et liens officiels restent affichés quand ils existent.",
      appearances: "apparitions",
      performance: "Performance",
      pricing: "Tarification",
      pricePerMillion: "USD par million de tokens",
      outputSpeed: "Vitesse de sortie",
      ttft: "Temps 1er token (TTFT)",
      firstAnswer: "Temps 1ère réponse",
      openrouterWeeklyRank: "Rang OpenRouter hebdo",
      endToEnd: "Temps de réponse total (500 t)",
      endToEndTooltip: "Temps total nécessaire pour générer une réponse de 500 tokens. Inclut le temps d'attente initial, le temps de raisonnement (pour les modèles à raisonnement) et le temps de génération.",
      timePerTask: "Temps par tâche",
      inputTokens: "Tokens d'entrée",
      outputTokens: "Tokens de sortie",
      cacheHit: "Cache Hit",
      cacheHitTooltip: "Prix par token pour les prompts en cache (déjà traités), généralement très réduit par rapport au prix d'entrée standard.",
      cacheWrite: "Écriture cache",
      reasoningTokens: "Tokens de raisonnement",
      webSearch: "Recherche web",
      blended: "Blended (3:1)",
      blendedTooltip: "Prix moyen pondéré basé sur un ratio typique d'utilisation : (3× prix entrée + 1× prix sortie) ÷ 4.",
      blended721: "Blended (7:2:1)",
      blended721Tooltip: "Prix moyen pondéré incluant le cache : ratio 7:2:1 (Cache Hit : Entrée : Sortie), reflétant les usages modernes avec caching.",
      releaseDate: "Date de sortie",
      knowledgeCutoff: "Coupure des connaissances",
      knowledgeCutoffTooltip: "Date jusqu'à laquelle les données d'entraînement du modèle ont été collectées.",
      extraBenchmarks: "Benchmarks supplémentaires",
      capabilities: "Capacités",
      contextWindow: "Fenêtre de contexte",
      maxOutputTokens: "Sortie maximale",
      supportedParameters: "Paramètres OpenRouter",
      deprecationDate: "Fin OpenRouter",
      modalities: "Modalités",
      modelKind: "Type de modèle",
      voices: "Voix proposées",
      hub: { repository: "Dépôt officiel", license: "Licence", task: "Tâche", library: "Bibliothèque", downloads: "Téléchargements", downloadsHint: "Téléchargements du dépôt sur les trente derniers jours, comptés par Hugging Face.", likes: "Mentions J'aime", gated: "Accès", gatedYes: "Sur demande", updated: "Dernière mise à jour", providers: "Fournisseurs d'inférence" },
      inputModality: "Entrée",
      outputModality: "Sortie",
      reasoning: "Raisonnement",
      openWeights: "Poids ouverts",
      closedWeights: "Poids fermés",
      opennessIndex: "Indice d'ouverture",
      opennessTooltip: "Évalue l'ouverture du modèle sur une échelle 0-100 (plus c'est élevé, plus le modèle est ouvert).",
      totalParams: "Paramètres totaux",
      activeParams: "Paramètres actifs",
      intelligenceTokens: "Tokens utilisés (verbosité)",
      intelligenceTokensTooltip: "Nombre total de tokens générés pour exécuter l'Artificial Analysis Intelligence Index. Indique la verbosité du modèle.",
      intelligenceCost: "Coût d'évaluation",
      intelligenceCostTooltip: "Coût total (USD) pour évaluer le modèle sur l'Artificial Analysis Intelligence Index, basé sur le prix par token et le nombre de tokens utilisés.",
      costPerTask: "Coût par tâche",
      costPerTaskTooltip: "Coût moyen pondéré en USD par tâche de l'Intelligence Index, publié par Artificial Analysis. Plus bas est préférable.",
      viewAllBenchmarks: "Voir tous les benchmarks",
      showFewerBenchmarks: "Réduire les benchmarks",
      metaInfo: "Méta-informations",
      unavailableTitle: "Non disponible publiquement",
      unavailableDescription: "Artificial Analysis marque ce modèle comme non disponible publiquement (motif en damier sur ses graphiques). Ses mesures restent affichées pour comparaison.",
      trustedAccessSource: "Lire l'article d'Artificial Analysis",
      fableUnavailableDescription: "Une directive du gouvernement américain oblige Anthropic à suspendre l'accès à Fable 5 et Mythos 5 pour tous les utilisateurs. Anthropic travaille à rétablir l'accès dès que possible, sans annoncer de date.",
      unavailableSource: "Lire l'annonce Anthropic",
      modalityLabels: { text: "texte", image: "image", speech: "audio", video: "vidéo", decisions: "décisions" },
      rankOf: (rank, total) => `n° ${rank} sur ${total}`,
      rankLabel: (rank, total) => `Rang ${rank} sur ${total} modèles mesurés`,
      plain: {
        quality: { label: "Qualité des réponses", hint: "D'après l'Intelligence Index d'Artificial Analysis, qui fait passer les mêmes épreuves à tous les modèles.", top: "Parmi les meilleurs", upper: "Meilleur que la moitié des modèles", lower: "Moins bon que la moitié des modèles" },
        speed: { label: "Rapidité", hint: "Vitesse à laquelle le modèle écrit sa réponse, mesurée par Artificial Analysis.", top: "Parmi les plus rapides", upper: "Plus rapide que la moitié des modèles", lower: "Plus lent que la moitié des modèles" },
        price: { label: "Prix", hint: "Prix d'usage par l'API, comparé à celui des autres modèles.", top: "Parmi les moins chers", upper: "Moins cher que la moitié des modèles", lower: "Plus cher que la moitié des modèles" },
      },
      rankHint: "Rang parmi les modèles mesurés du catalogue, toutes configurations comprises. Le n° 1 est le meilleur : le plus haut score, le plus rapide ou le moins cher. Barre verte : 10 % les mieux classés ; bleue : premier tiers.",
      similarTitle: "Modèles de niveau proche",
      similarHint: "Les modèles les plus proches sur l'Intelligence Index, une configuration par famille.",
      compareWith: (name) => `Comparer avec ${name}`,
      summary: {
        score: (name, score, rank) =>
          `${name} obtient ${score} à l'Intelligence Index d'Artificial Analysis${rank ? `, au ${rank.rank === 1 ? "1er" : `${rank.rank}e`} rang sur ${rank.total} modèles mesurés` : ""}.`,
        peers: (list, count) => <>{count > 1 ? "Les modèles au score le plus proche sont " : "Le modèle au score le plus proche est "}{list}.</>,
        price: (price, clauses) => <>À {price} par million de tokens (prix mélangé 3:1 entrée/sortie), il est {clauses}.</>,
        speed: (speed, clauses) => <>Avec {speed} en sortie, il est {clauses}.</>,
        priceClause: {
          lower: (list) => <>moins cher que {list}</>,
          similar: (list) => <>au même niveau de prix que {list}</>,
          higher: (list) => <>plus cher que {list}</>,
        },
        speedClause: {
          higher: (list) => <>plus rapide que {list}</>,
          similar: (list) => <>aussi rapide que {list}</>,
          lower: (list) => <>plus lent que {list}</>,
        },
      },
      capabilityIndexes: "Indices par secteur",
      capabilityIndexesDescription: "Performance par secteur mesurée par Artificial Analysis",
      cyberIndex: "Cyber Index",
      cyberSource: (version) => `Artificial Analysis${version ? ` · ${version}` : ""}`,
      cyberLeaderboard: "Classement Cyber Index",
      decisionIndex: "Decision Index",
      decisionSource: (host) => `Artificial Analysis${host ? ` · mesuré via ${host}` : ""}`,
      decisionLeaderboard: "Classement Decision Index",
      otherBenchmarks: "Sur les autres benchmarks",
      otherBenchmarksHint: "Résultats publiés par chaque benchmark, avec la place du modèle dans son classement.",
      otherBenchmarksMore: (count) => `+${count} autre${count > 1 ? "s" : ""} configuration${count > 1 ? "s" : ""}`,
      cyberCounterpartTrusted: "Version en accès restreint",
      cyberCounterpartPublic: "Version publique",
    },
    viewMode: {
      moreHint: "Mode Normal : l'essentiel, sans jargon. Le mode Avancé ajoute tous les benchmarks, les réglages et les spécifications.",
      showAdvanced: "Passer en Avancé",
    },
    modelKinds: {
      text: "Modèles de langage (LLM)",
      image: "Génération d'images",
      video: "Génération de vidéo",
      tts: "Synthèse vocale (TTS)",
      stt: "Transcription (STT)",
      voice: "Voix conversationnelle",
      embeddings: "Embeddings",
      rerank: "Reranking",
      decisions: "Décisions",
      other: "Autres modèles",
    },
    compare: {
      otherKind: (kind) => `La comparaison en cours porte sur « ${kind} ». Seuls des modèles du même type se comparent.`,
      droppedKinds: (count, kind) => `${count} modèle${count > 1 ? "s" : ""} d'un autre type ${count > 1 ? "ont été retirés" : "a été retiré"} : la comparaison porte sur « ${kind} ».`,
      title: "Comparateur de modèles",
      description: "Comparez les écarts utiles entre benchmarks, vitesse, prix et capacités, configuration par configuration.",
      selectedCount: (n) => `${n} modèle${n > 1 ? "s" : ""} comparé${n > 1 ? "s" : ""}`,
      selectedModels: (n) => `${n} modèle${n > 1 ? "s" : ""} sélectionné${n > 1 ? "s" : ""}`,
      maxReached: "Maximum 4 modèles",
      clear: "Effacer",
      compare: "Comparer",
      addModel: "Ajouter un modèle",
      loading: "Chargement de la comparaison…",
      backToList: "Retour à la liste",
      sections: {
        info: "Informations",
        capabilities: "Capacités",
        aaIndices: "Indices AA",
        benchmarks: "Benchmarks",
        performance: "Performance",
        pricing: "Prix / 1M tokens",
        meta: "Méta-évaluation",
      },
      fields: {
        provider: "Fournisseur",
        releaseDate: "Date de sortie",
        knowledgeCutoff: "Coupure connaissances",
        outputSpeed: "Vitesse",
        ttft: "TTFT",
        firstAnswer: "Temps 1ère réponse",
        endToEnd: "Temps total (500 t)",
        timePerTask: "Temps par tâche",
        inputPrice: "Entrée",
        outputPrice: "Sortie",
        cacheHitPrice: "Cache Hit",
        blendedPrice: "Blended (3:1)",
        blended721Price: "Blended (7:2:1)",
        opennessIndex: "Indice d'ouverture",
        verbosity: "Verbosité",
        evalCost: "Coût d'éval.",
        costPerTask: "Coût / tâche",
        openrouterWeeklyRank: "Rang OpenRouter hebdo",
        cyberSafetyBlocks: "Cyber · refus de sécurité",
        cyberCostPerTask: "Cyber · coût / tâche",
      },
      best: "Meilleur",
      model: "Modèle",
      remove: "Retirer",
    },
    footer: { via: "Données via", cache: "Cache · 1h", description: "Trouvez le bon modèle. Comparez ses capacités, ses performances et son prix, sources à l’appui.", explore: "Explorer", sources: "Sources des données" },
    catalogUi: { filters: "Filtres", viewModel: "Voir le modèle", noBenchmarks: "Pas encore de benchmark disponible." },
    errors: {
      actions: {
        home: "Retour à l’accueil",
        browse: "Parcourir les modèles",
        retry: "Réessayer",
        reload: "Recharger la page",
        report: "Signaler le problème",
      },
      notFound: {
        status: "Page introuvable",
        title: "Cette page est introuvable",
        description: "Cette adresse ne correspond à aucune page ni à aucun modèle du catalogue. Le contenu a peut-être été déplacé ou supprimé.",
      },
      forbidden: {
        status: "Accès refusé",
        title: "Cette page n’est pas accessible",
        description: "Tu n’as pas l’autorisation d’ouvrir cette adresse. Le reste du catalogue reste ouvert à tous.",
      },
      rateLimited: {
        status: "Trop de requêtes",
        title: "Doucement, le chat a besoin d’une pause",
        description: "Trop de requêtes sont arrivées en peu de temps. Patiente quelques secondes, puis réessaie.",
      },
      server: {
        status: "Erreur serveur",
        title: "Quelque chose s’est cassé de notre côté",
        description: "Le serveur n’a pas pu afficher cette page. Réessaie dans un instant ; si l’erreur revient, signale-la.",
      },
      unavailable: {
        status: "Service indisponible",
        title: "Le service fait une sieste",
        description: "Le serveur ne répond pas pour le moment. Reviens dans quelques minutes.",
      },
      network: {
        status: "Hors ligne",
        title: "La connexion a été coupée",
        description: "La page n’a pas pu se charger. Vérifie ta connexion, puis recharge la page. Si le site vient d’être mis à jour, recharger suffit aussi.",
      },
    },
    agents: {
      title: "Agents de programmation",
      description: "Comparez les configurations modèle + harnais mesurées par Artificial Analysis : score, coût et temps par tâche.",
      indexLabel: "Coding Agent Index",
      indexTooltip: "Indice publié par Artificial Analysis. Les composantes et leurs versions ci-dessous proviennent de la source ; elles restent distinctes des résultats DeepSWE de Datacurve.",
      metrics: {
        outputTokens: "Tokens sortie",
      },
      stats: { configs: "Configurations", harnesses: "Harnais", best: "Meilleur index" },
      headers: {
        harness: "Harnais",
        model: "Modèle",
        index: "Index",
        cost: "Coût",
        time: "Temps",
      },
      empty: "Données coding agents indisponibles pour l'instant.",
      sourceNote: "Données via Artificial Analysis · vérification toutes les 6 heures. Le rang reste celui de l’index après filtrage.",
      viewOnAA: "Voir sur Artificial Analysis",
    },
    deepSwe: {
      title: "DeepSWE",
      description: "Classement Datacurve des agents de programmation sur des tâches de génie logiciel long-horizon, originales et vérifiées par tests.",
      methodDescription: "DeepSWE mesure des configurations modèle + harnais + effort de raisonnement. Les lignes ci-dessous conservent cette séparation au lieu de fusionner les résultats dans les indices de modèles.",
      empty: "Données DeepSWE indisponibles pour l'instant.",
      sourceNote: "Données via Datacurve DeepSWE.",
      viewOnDeepSwe: "Voir sur DeepSWE",
      versions: "Version du benchmark",
      comparison: "Différences v1.1 vs v1",
      scoringNodeId: "v1.1 — notation par identifiant de test (node-id), version stable de juin 2026.",
      scoringExitCode: "v1 — notation historique par code de sortie, version figée de mai 2026.",
      sharedConfigs: "Configs communes",
      delta: "Écart",
      stats: {
        configs: "Configurations",
        tasks: "Tâches",
        best: "Meilleur pass@1",
        updated: "Mis à jour",
      },
      headers: {
        model: "Modèle",
        cost: "Coût",
        time: "Temps",
        outputTokens: "Tokens sortie",
        confidence: "IC 95 %",
      },
    },
    cyber: {
      title: "Cyber Index",
      description: "Classement d'Artificial Analysis des modèles sur des tâches de cybersécurité : réussites, refus de sécurité et coût par tâche.",
      methodDescription: "L'indice agrège les évaluations ci-dessous, mesurées de façon indépendante par Artificial Analysis. Chaque ligne est une configuration mesurée ; son nom précise le niveau de réflexion utilisé.",
      empty: "Aucun résultat Cyber Index dans le catalogue pour l'instant.",
      sourceNote: "Données via Artificial Analysis, mises à jour à chaque actualisation du catalogue. Le rang reste celui de l'index après filtrage.",
      viewOnAA: "Voir sur Artificial Analysis",
      footnote: "* Le modèle ou son fournisseur a refusé certaines tâches pour des raisons de sécurité.",
      blocked: "refus de sécurité",
      version: (version) => `Version ${version}`,
      access: { label: "Disponibilité", all: "Tous les modèles", public: "Modèles publics" },
      stats: {
        configs: "Configurations",
        best: "Meilleur score",
        bestPublic: "Meilleur modèle public",
        safetyBlocked: "Avec refus de sécurité",
        safetyBlockedDetail: (total) => `sur ${total} configurations`,
      },
      legend: { successes: "Réussites", safetyBlocks: "Refus de sécurité", failures: "Échecs", trustedAccess: "Accès restreint (non public)" },
      headers: { model: "Modèle", index: "Cyber Index", safetyBlocks: "Refus", cost: "Coût / tâche" },
      chartTitle: "Score et coût par tâche",
      chartHint: "Chaque point est une configuration mesurée. En haut à droite : meilleur score pour le moindre coût. Survolez ou parcourez les points au clavier pour lire leurs valeurs.",
      chartMetric: "Score affiché",
      outcome: (successes, safetyBlocks) => safetyBlocks == null ? `${successes} de réussites` : `${successes} de réussites, ${safetyBlocks} de refus de sécurité`,
    },
    frontierCode: {
      title: "FrontierCode",
      description: "Classement Artificial Analysis des modèles sur des tâches de programmation agentique réalisées dans de vrais dépôts open source : le changement serait-il fusionné par un mainteneur ?",
      methodDescription: "FrontierCode 2.0 est l'implémentation par Artificial Analysis du benchmark privé de Cognition : 132 tâches dans de vrais dépôts open source. Chaque tâche demande à un agent de modifier un dépôt open source réel, puis des vérifications automatiques déterminent si un mainteneur accepterait la modification.",
      scoreHint: "Moyenne des trois tentatives par tâche. Une tentative vaut zéro si elle échoue à une vérification bloquante ou si le scanner de trajectoire détecte une recherche de la solution.",
      empty: "Données FrontierCode indisponibles pour l'instant.",
      sourceNote: "Données via Artificial Analysis, FrontierCode 2.0.",
      viewOnSource: "Voir sur Artificial Analysis",
      search: "Rechercher un modèle ou un créateur…",
      models: "modèles",
      openOnly: "Poids ouverts",
      allModels: "Tous les modèles",
      sortBy: "Trier par",
      chartTitle: "Score selon le coût, la durée ou les tokens",
      chartHint: "Valeurs moyennes par tâche, calculées comme sur Artificial Analysis. L'axe horizontal est inversé : en haut à droite, un modèle obtient plus pour moins cher, plus vite ou avec moins de tokens.",
      axes: { cost: "Coût moyen par tâche", time: "Durée de génération par tâche", tokens: "Tokens de sortie par tâche" },
      stats: {
        models: "Modèles",
        best: "Meilleur score",
        bestOpen: "Meilleur à poids ouverts",
        newest: "Plus récent",
      },
      headers: {
        model: "Modèle",
        score: "Score",
        cost: "Coût / tâche",
        time: "Durée / tâche",
        tokens: "Tokens / tâche",
        release: "Sortie",
        traits: "Type",
      },
      traits: {
        reasoning: "Raisonnement",
        openWeights: "Poids ouverts",
      },
      method: {
        tasks: "Artificial Analysis exécute le jeu principal de 100 tâches, tiré des 150 tâches du benchmark complet ; les tâches pèsent autant les unes que les autres.",
        attempts: "Chaque tâche est exécutée trois fois ; le score est la moyenne de ces tentatives.",
        harness: "Les agents tournent dans le harnais Stirrup, limité à 250 tours.",
        grading: "Six types de vérifications (tests classiques, commandes, tests classiques inversés, tests adaptatifs, périmètre, revue par LLM), bloquantes ou non.",
        judge: "Le juge LLM est GPT-6 Luna (medium).",
        costs: "Coût, durée et tokens par tâche sont calculés avec les données et les règles d'Artificial Analysis, sur les 100 tâches : les lectures en cache au prix du cache, le reste de l'entrée au prix d'écriture en cache, la sortie au prix de sortie ; la durée divise les tokens de sortie par la vitesse de sortie, sans délai avant le premier token. Un modèle sans taux de cache ou sans prix n'a pas de coût.",
      },
    },
    frontierMath: {
      title: "FrontierMath",
      description: "Classement d'Epoch AI sur des problèmes de mathématiques inédits et très difficiles, du premier cycle universitaire (Tiers 1–3) à la recherche (Tier 4).",
      methodDescription: "FrontierMath est un benchmark d'Epoch AI composé de plusieurs centaines de problèmes de mathématiques inédits. Les Tiers 1 à 3 vont du niveau licence aux problèmes exploratoires d'un doctorant avancé ; le Tier 4 relève de la recherche. BenchSift affiche la version 2, publiée le 12 juin 2026, qui corrige des erreurs dans 42 % des problèmes.",
      scoreHint: "Part des problèmes du jeu privé résolus, meilleur score publié par Epoch AI pour cette exécution.",
      empty: "Données FrontierMath indisponibles pour le moment.",
      sourceNote: "Données Epoch AI, FrontierMath v2 (CC BY 4.0).",
      viewOnSource: "Voir sur Epoch AI",
      search: "Rechercher un modèle ou un créateur…",
      runs: "exécutions",
      sortBy: "Trier par",
      tierLabel: "Niveau",
      tiers: { tiers_1_3: "Tiers 1–3", tier_4: "Tier 4" },
      tierHint: {
        tiers_1_3: "Du niveau licence aux problèmes exploratoires d'un doctorant avancé. Le classement Maths de l'accueil suit ce niveau.",
        tier_4: "Mathématiques de niveau recherche, beaucoup moins de problèmes : les écarts de quelques points restent dans la marge d'erreur.",
      },
      stats: {
        runs: "Exécutions",
        runsHint: "Une ligne par modèle et par réglage de raisonnement évalué par Epoch AI.",
        best: "Meilleur score",
        tied: (name, others) => `${name} et ${others} autre${others > 1 ? "s" : ""} à égalité`,
        newest: "Plus récent",
        version: "Version",
        versionDetail: "Publiée le 12 juin 2026",
      },
      headers: { model: "Modèle", score: "Score", stderr: "Erreur type", release: "Sortie" },
      method: {
        sets: "Les scores portent sur les jeux privés de la v2 ; les anciennes versions ne sont pas mélangées à ces résultats.",
        runs: "Epoch AI évalue chaque modèle avec un ou plusieurs réglages de raisonnement (low à max), chacun sur sa propre ligne.",
        uncertainty: "L'erreur type est celle publiée par Epoch AI ; la barre de score montre l'intervalle à 95 % qui en découle.",
        matching: "Une exécution est reliée à une fiche du catalogue par l'identifiant du modèle et son réglage ; une exécution sans fiche correspondante garde le nom donné par Epoch AI.",
        funding: "Epoch AI indique que FrontierMath est financé par OpenAI.",
        license: "Les données d'Epoch AI sont publiées sous licence Creative Commons Attribution 4.0.",
      },
    },
    cursorBench: {
      title: "CursorBench",
      description: "Classement de Cursor sur des tâches de code ambiguës et multi-fichiers tirées de vraies sessions Cursor, avec le coût, les tokens et les étapes d'agent par tâche.",
      methodDescription: "CursorBench est le benchmark interne de Cursor : des agents résolvent des tâches ambiguës touchant plusieurs fichiers, issues de vraies sessions d'utilisateurs de Cursor. BenchSift reprend le tableau public de Cursor tel qu'il est publié, sans recalcul.",
      scoreHint: "Part des tâches réussies publiée par Cursor pour ce modèle et ce niveau de raisonnement.",
      empty: "Données CursorBench indisponibles pour le moment.",
      sourceNote: (version) => `Données Cursor, ${version}.`,
      viewOnSource: "Voir sur Cursor",
      search: "Rechercher un modèle…",
      runs: "configurations",
      sortBy: "Trier par",
      stats: {
        runs: "Configurations",
        runsHint: "Une ligne par modèle et par niveau de raisonnement évalué par Cursor.",
        best: "Meilleur score",
        tied: (name, others) => `${name} et ${others} autre${others > 1 ? "s" : ""} à égalité`,
        cheapest: "Coût par tâche le plus bas",
        version: "Version",
        versionDetail: "Version indiquée par Cursor sur sa page",
      },
      headers: { model: "Modèle", score: "Score", cost: "Coût / tâche", tokens: "Tokens / tâche", steps: "Étapes / tâche" },
      chart: {
        title: "Score selon le coût, les tokens ou les étapes",
        hint: "Une ligne par modèle, à travers les niveaux de raisonnement publiés par Cursor. L'axe horizontal est inversé : vers le haut à droite, un modèle obtient plus pour moins.",
        xAxis: "Axe horizontal",
        axes: { cost: "Coût moyen par tâche", tokens: "Tokens moyens par tâche", steps: "Étapes moyennes par tâche" },
      },
      method: {
        tasks: "Les tâches viennent de sessions Cursor réelles ; Cursor ne publie pas le jeu de tâches.",
        runs: "Chaque modèle est évalué à un ou plusieurs niveaux de raisonnement (Low à Max), chacun sur sa propre ligne.",
        costs: "Le coût, les tokens et les étapes sont des moyennes par tâche publiées par Cursor.",
        matching: "Une configuration est reliée à une fiche du catalogue par le nom du modèle et son niveau de raisonnement ; sans fiche correspondante, elle garde le nom donné par Cursor.",
        source: "Cursor conçoit le benchmark et l'agent qui l'exécute : les résultats reflètent son propre environnement.",
      },
    },
    harnessProfile: {
      eyebrow: "Harnais d'agent de programmation",
      description: (name) => `Ce que deux sources indépendantes ont mesuré pour ${name} : le Coding Agent Index d'Artificial Analysis, modèle par modèle, et le Harness Leaderboard de harness-hub, à modèle fixe.`,
      by: (vendor) => `Édité par ${vendor}`,
      version: (version) => `Version testée : ${version}`,
      profileLink: (name) => `Voir la page de ${name}`,
      notMeasured: "Non mesuré par cette source",
      stats: {
        index: "Meilleur Coding Agent Index",
        rate: "Taux de réussite à modèle fixe",
        rankOf: (rank, total) => `Rang ${rank} sur ${total}`,
        configs: "Configurations mesurées",
        configsDetail: (tables) => `et ${tables} tableau${tables > 1 ? "x" : ""} harness-hub`,
        cost: "Coût le plus bas par tâche",
      },
      aaTitle: "Avec quel modèle",
      aaHint: "Coding Agent Index d'Artificial Analysis : chaque ligne est ce harnais avec un modèle, à un effort de raisonnement. Le rang compte toutes les configurations de tous les harnais.",
      hubTitle: "Face aux autres harnais",
      hubHint: "Harness Leaderboard de harness-hub : tous les harnais font tourner le même modèle sur les mêmes tâches. Le rang est celui de ce harnais dans chaque tableau ; des harnais à égalité statistique partagent le même rang.",
      setup: "Modèle et effort",
      viewRuns: "Voir les exécutions",
      openBoard: "Ouvrir le classement",
      sourceNote: "Les deux sources mesurent des choses différentes : leurs chiffres ne se comparent pas entre eux et BenchSift ne les combine pas.",
      brief: {
        best: (model, score, median, above) => `Son meilleur résultat est obtenu avec ${model} : ${score} au Coding Agent Index${median ? `, ${above ? "au-dessus" : "en dessous"} de la médiane des configurations testées (${median})` : ""}.`,
        tested: (models) => `Artificial Analysis l'a testé avec ${models} modèle${models > 1 ? "s" : ""}.`,
        time: (time, median) => `Cette configuration met ${time} par tâche${median ? ` (médiane : ${median})` : ""}.`,
        cost: (cost, median) => `Elle coûte ${cost} par tâche au tarif de l'API${median ? ` (médiane : ${median})` : ""}.`,
      },
      headers: { input: "Tokens entrée", cached: "Entrée en cache", cacheHit: "Taux de cache", steps: "Étapes" },
    },
    harnessLeaderboard: {
      title: "Harness Leaderboard",
      description: "Classement de harness-hub (Hugging Face) : des harnais d'agents comme Claude Code, Codex, OpenClaw ou Hermes Agent, comparés avec le même modèle, sur les mêmes tâches et au même effort de raisonnement.",
      methodDescription: "Le Harness Leaderboard est publié par harness-hub sur Hugging Face. Chaque harnais fait tourner les mêmes modèles à poids ouverts sur les mêmes tâches de terminal et de code, trois essais par tâche, à effort de raisonnement imposé : l'écart entre deux lignes vient du harnais, pas du modèle. BenchSift affiche les tableaux de la source sans les recalculer.",
      rateHint: "Moyenne des taux de résolution des benchmarks notés par la source. Le trait sur la barre est l'intervalle de confiance à 95 %.",
      reliabilityHint: "Part des tâches résolues aux trois essais.",
      tieHint: "Les harnais que la source ne peut pas départager statistiquement partagent le rang du premier de leur groupe : plusieurs lignes peuvent porter le même numéro.",
      empty: "Données du Harness Leaderboard indisponibles pour le moment.",
      sourceNote: (version) => `Source : ${version}, harness-hub sur Hugging Face. Les chiffres sont ceux que publie la source.`,
      viewOnSource: "Voir sur Hugging Face",
      search: "Rechercher un harnais ou un éditeur…",
      harnesses: "harnais",
      sortBy: "Trier par",
      model: "Modèle",
      allModels: "Tous les modèles",
      effort: "Effort de raisonnement",
      allEfforts: "Tous les efforts",
      stats: {
        harnesses: "Harnais comparés",
        harnessesHint: "Dans la vue choisie : un modèle à un effort de raisonnement, ou l'agrégat de la source.",
        best: "Meilleur taux de réussite",
        tied: (name, others) => `${name}, à égalité statistique avec ${others} ${others > 1 ? "autres" : "autre"}`,
        cheapest: "Le moins cher par essai",
        version: "Version",
        versionDetail: (date) => `Calculée le ${date}`,
      },
      headers: { harness: "Harnais", rate: "Taux de réussite", cost: "Coût par essai", tokens: "Tokens par essai", time: "Durée par essai", reliability: "Fiabilité 3/3" },
      method: {
        rate: "Taux de réussite : moyenne des taux de résolution des benchmarks que la source note, chacun affiché dans sa colonne.",
        ties: "Rang : les harnais que la source ne peut pas départager statistiquement partagent le rang du premier de leur groupe.",
        cost: "Coût, tokens et durée : moyennes par essai, un essai étant une tentative sur une tâche.",
        reliability: "Fiabilité 3/3 : part des tâches résolues aux trois essais.",
        versions: "Chaque harnais est testé à la version indiquée sous son nom.",
        scope: "Limites : seuls des modèles à poids ouverts sont testés, sur des tâches de terminal et de code. Le score composite de la source, dont le visiteur règle lui-même la pondération, n'est pas repris.",
      },
    },
    leaderboard: {
      board: "Classement",
      model: "Modèle",
      cost: "Coût",
      sortBy: "Trier par",
      search: "Rechercher un modèle ou une organisation…",
      entries: "résultats",
      showAll: (count) => `Afficher les ${count} résultats`,
      stats: {
        entries: "Résultats",
        best: "Meilleur score",
        tied: (name, others) => `${name} et ${others} autre${others > 1 ? "s" : ""} à égalité`,
        cheapest: "Le moins cher",
        cheapestHint: "Parmi la première moitié du classement, pour qu'un résultat bon marché mais faible ne l'emporte pas.",
        boards: "Classements",
        updated: "Publié le",
      },
    },
    lmArena: {
      title: "LMArena",
      description: "Les classements d'Arena (LMArena) : des personnes comparent à l'aveugle deux réponses à la même demande et votent, et chaque modèle en tire une cote. Texte, vision, développement web, recherche, image et vidéo.",
      viewOnSource: "Voir le jeu de données",
      empty: "Le classement LMArena est momentanément indisponible.",
      score: "Cote",
      scoreHint: "Cote Arena, tirée des votes à l'aveugle entre deux réponses : plus elle est haute, plus le modèle est préféré. La barre situe la cote entre la plus basse et la plus haute de l'arène ; le trait est l'intervalle de confiance publié.",
      entriesHint: "Modèles classés dans l'arène affichée, catégorie générale.",
      boards: {
        text: "Texte",
        vision: "Vision",
        webdev: "Développement web",
        search: "Recherche web",
        document: "Documents",
        text_to_image: "Texte vers image",
        image_edit: "Retouche d'image",
        text_to_video: "Texte vers vidéo",
        image_to_video: "Image vers vidéo",
        video_edit: "Retouche vidéo",
      },
      columns: { votes: "Votes" },
      notes: { Proprietary: "Propriétaire" },
      methodDescription: "Arena fait voter ses visiteurs entre deux réponses anonymes à la même demande, puis en tire une cote par modèle.",
      method: {
        rating: "Une cote ne se lit qu'à l'intérieur de son arène : la même valeur en texte et en vision ne se compare pas.",
        interval: "Deux modèles dont les intervalles se chevauchent ne sont pas départagés par les votes.",
        rank: "Le rang est celui que publie Arena ; la recherche ne le renumérote pas.",
        scope: "Seule la catégorie générale de chaque arène est reprise. Les classements par thème et par style, et l'arène des agents, notée autrement, ne le sont pas.",
        names: "Un modèle est relié au catalogue quand son nom et son niveau de raisonnement y correspondent ; sinon il garde le nom que lui donne Arena.",
      },
      sourceNote: (date) => `Source : jeu de données lmarena-ai/leaderboard-dataset sur Hugging Face (CC BY 4.0)${date ? `, classement publié le ${date}` : ""}.`,
    },
    mteb: {
      title: "MTEB",
      description: "Le Massive Text Embedding Benchmark compare les modèles d'embeddings : recherche, classification, regroupement, similarité de phrases. Moyenne sur toutes les tâches, en multilingue, en anglais et en recherche documentaire (RTEB).",
      viewOnSource: "Voir le classement MTEB",
      empty: "Le classement MTEB est momentanément indisponible.",
      score: "Moyenne (tâches)",
      scoreHint: "Moyenne des scores sur toutes les tâches du benchmark, sur 100. Plus haut est meilleur.",
      entriesHint: "Modèles qui ont fait toutes les tâches du benchmark affiché.",
      boards: { multilingual: "Multilingue", english: "Anglais", retrieval: "RTEB" },
      columns: { byType: "Moyenne (types)", parameters: "Paramètres", dimensions: "Dimensions", tokens: "Tokens max." },
      methodDescription: "MTEB évalue un modèle d'embeddings sur des dizaines de tâches et publie le score de chacune. Les trois classements repris sont MTEB(Multilingual, v2), MTEB(eng, v2) et RTEB(beta), le benchmark de recherche documentaire.",
      method: {
        mean: "La moyenne par tâches donne le même poids à chaque tâche ; la moyenne par types regroupe d'abord les tâches par famille (recherche, classification, regroupement…).",
        complete: "Un modèle qui n'a pas fait toutes les tâches n'a pas de moyenne dans la source : il n'est pas repris ici.",
        rank: "Les lignes sont classées par moyenne des tâches. Le rang de la source, un décompte de Borda sur tous ses modèles, n'est pas repris.",
        size: "Les paramètres, la dimension des vecteurs et la longueur maximale sont ceux que déclare la fiche du modèle dans MTEB.",
        names: "Un modèle est relié au catalogue quand son dépôt Hugging Face est celui d'un seul modèle du catalogue.",
      },
      sourceNote: () => "Source : classement MTEB sur Hugging Face ; résultats du dépôt public de MTEB (CC0 1.0).",
    },
    arcAgi: {
      title: "ARC-AGI",
      description: "ARC-AGI mesure le raisonnement sur des puzzles inédits, faciles pour une personne et difficiles pour un modèle. Score sur le jeu semi-privé de la fondation ARC Prize, avec le coût par tâche.",
      viewOnSource: "Voir le classement ARC Prize",
      empty: "Le classement ARC-AGI est momentanément indisponible.",
      score: "Score",
      scoreHint: "Part des tâches résolues sur le jeu d'évaluation semi-privé. Plus haut est meilleur.",
      costHint: "Coût moyen par tâche, en dollars, relevé par ARC Prize.",
      entriesHint: "Systèmes évalués : un par modèle et par niveau de raisonnement.",
      boards: { "arc-agi-2": "ARC-AGI-2", "arc-agi-3": "ARC-AGI-3", "arc-agi-1": "ARC-AGI-1" },
      columns: {},
      notes: { "Base LLM": "LLM de base", Custom: "Sur mesure", Refinement: "Raffinement", "CoT + Synthesis": "CoT + synthèse" },
      methodDescription: "La fondation ARC Prize fait passer elle-même les modèles sur un jeu de tâches tenu à l'écart du public.",
      method: {
        sets: "ARC-AGI-1, 2 et 3 sont trois générations du benchmark : leurs scores ne se comparent pas entre eux. ARC-AGI-3 est interactif et son coût par tâche est rarement publié.",
        cost: "Le score se lit avec le coût : un même modèle apparaît à plusieurs niveaux de raisonnement, plus chers quand il raisonne davantage.",
        rank: "ARC Prize ne publie pas de rang : les lignes sont classées par score, et les ex æquo partagent le leur.",
        scope: "Ne sont pas repris : les jeux publics, les participations au concours Kaggle, notées sur un autre jeu, et les panels humains.",
        names: "Un système est relié au catalogue quand son nom et son niveau de raisonnement y correspondent ; sinon il garde le nom que lui donne ARC Prize.",
      },
      sourceNote: () => "Source : données du classement ARC Prize (arcprize.org).",
    },
    mathArena: {
      title: "MathArena",
      description: "MathArena fait passer aux modèles des compétitions de mathématiques récentes. Performance attendue sur l'ensemble des compétitions, avec son intervalle de confiance et le coût par problème.",
      viewOnSource: "Voir le classement MathArena",
      empty: "Le classement MathArena est momentanément indisponible.",
      score: "Performance attendue",
      scoreHint: "Performance moyenne attendue selon le modèle statistique (IRT) de MathArena. Le trait sur la barre est l'intervalle de confiance à 95 %.",
      costHint: "Coût attendu par problème, en dollars, estimé par MathArena.",
      entriesHint: "Modèles auxquels MathArena attribue une performance attendue.",
      boards: { overall: "Général" },
      columns: {},
      methodDescription: "MathArena, un projet de l'ETH Zurich, évalue les modèles sur des compétitions et des olympiades de mathématiques récentes.",
      method: {
        expected: "Tous les modèles n'ont pas passé toutes les compétitions : la performance attendue est estimée par un modèle statistique, ce n'est pas une moyenne brute.",
        interval: "Deux modèles dont les intervalles se chevauchent ne sont pas départagés.",
        cost: "Le coût est une estimation par problème, moyennée sur les compétitions en cours.",
        rank: "Le rang est celui que publie MathArena ; les systèmes qu'il liste sans performance attendue ne sont pas repris.",
        names: "Un modèle est relié au catalogue quand son nom et son niveau de raisonnement y correspondent ; sinon il garde le nom que lui donne MathArena.",
      },
      sourceNote: () => "Source : classement général de MathArena (matharena.ai).",
    },
    openAsr: {
      title: "Open ASR Leaderboard",
      description: "Classement de reconnaissance vocale de Hugging Face : des modèles de transcription ouverts et propriétaires, classés par taux d'erreur de mots moyen en anglais, en plusieurs langues et sur de longs enregistrements, avec leur vitesse.",
      methodDescription: "L'Open ASR Leaderboard est publié par Hugging Face (hf-audio), avec un code d'évaluation ouvert sur GitHub. Les modèles transcrivent des jeux de test communs ; les textes sont normalisés avant le calcul du taux d'erreur de mots (WER). BenchSift reprend trois tableaux du classement tels qu'ils sont publiés, sans les recalculer.",
      empty: "Données de l'Open ASR Leaderboard indisponibles pour le moment.",
      emptyView: "Le classement ne publie pas ce tableau pour le moment.",
      sourceNote: (version, date) => `Données Hugging Face, Open ASR Leaderboard${version ? ` v${version}` : ""}${date ? `, mis à jour le ${date}` : ""}.`,
      viewOnSource: "Voir sur Hugging Face",
      search: "Rechercher un modèle ou une organisation…",
      models: "modèles",
      sortBy: "Trier par",
      openOnly: "Poids ouverts",
      allModels: "Tous",
      ensemble: "Ensemble",
      ensembleHint: "Un ensemble combine les transcriptions de plusieurs modèles pour n'en rendre qu'une : son score n'est pas celui d'un modèle seul. La mention vient du classement.",
      unranked: "Non classé",
      legend: "Taux d'erreur en %, le plus bas est le meilleur. RTFx et Entity Match : le plus haut est le meilleur. Un tiret signale un résultat non publié.",
      views: { english: "Anglais", multilingual: "Multilingue", longform: "Longue durée" },
      viewHints: {
        english: "Enregistrements courts en anglais. La moyenne porte sur les jeux de données affichés, chacun comptant autant que les autres.",
        multilingual: "La moyenne porte sur les langues affichées. Un modèle n'est classé que s'il a un résultat dans chacune ; les autres suivent, sans rang ni moyenne.",
        longform: "Longs enregistrements en anglais. La moyenne porte sur les jeux de données affichés, chacun comptant autant que les autres.",
      },
      stats: {
        models: "Modèles",
        modelsHint: "Modèles de ce tableau, ouverts ou accessibles par API.",
        openWeights: (count) => `dont ${count} à poids ouverts`,
        lowest: "Erreur moyenne la plus basse",
        lowestHint: "Moyenne des taux d'erreur du tableau, en %. Le plus bas est le meilleur.",
        fastest: "RTFx le plus élevé",
        fastestHint: "Secondes d'audio transcrites par seconde de calcul, mesurées par le classement. Les modèles évalués par API n'en ont pas.",
        ranked: "Modèles classés",
        rankedDetail: (languages) => `avec un résultat dans les ${languages} langues`,
        version: "Version",
        versionDetail: (date) => `Mise à jour du ${date}, selon le classement`,
      },
      headers: { model: "Modèle", averageWer: "WER moyen", averageEr: "Erreur moyenne", rtfx: "RTFx", entityMatch: "Entity Match", coverage: "Langues couvertes", datasets: "Jeux de données", languages: "Langues" },
      method: {
        wer: "Le WER est la part de mots mal transcrits (substitutions, suppressions, insertions) par rapport à la référence. Quelques langues, comme le chinois, sont notées au taux d'erreur de caractères.",
        average: "La moyenne est celle des jeux de données ou des langues que le classement affiche par défaut ; il peut en afficher d'autres, que cette page ne reprend pas.",
        rtfx: "Le RTFx est l'inverse du facteur temps réel : le nombre de secondes d'audio transcrites par seconde de calcul.",
        entityMatch: "L'Entity Match de VoiceCodeBench est la part d'entités annotées (noms, nombres, identifiants) retrouvées dans la transcription ; il n'entre pas dans la moyenne.",
        marks: "Les mentions « poids ouverts » et « ensemble » (plusieurs modèles combinés) sont celles du classement.",
        matching: "Une ligne mène à une fiche du catalogue quand son identifiant est exactement le dépôt Hugging Face d'un modèle du catalogue ; sinon elle garde le lien donné par le classement.",
        leftOut: "Les onglets de données privées, d'ajustement au benchmark et d'erreurs de référence ne sont pas repris, pas plus que les versions précédentes du classement.",
      },
    },
    hermesIndex: {
      title: "Hermes Index",
      description: "Index agentique de Nous Research : chaque modèle travaille dans l'agent Hermes sur quatre suites de tâches, avec le score et le coût moyen par tâche.",
      methodDescription: "Le Hermes Index est l'index de capacité agentique de Nous Research. Chaque modèle est exécuté dans le harnais Hermes Agent, avec un raisonnement élevé quand le modèle le propose, sur quatre suites : Hermes Bench, TerminalBench 4, TerminalBench Science et SkillsBench. Nous définit l'index comme la moyenne des quatre scores, et son coût comme la moyenne des quatre coûts par tâche ; BenchSift les calcule ainsi à partir des scores publiés.",
      indexHint: "Moyenne des scores des quatre suites, sur 100. Elle n'est calculée que si Nous publie les quatre.",
      empty: "Données Hermes Index indisponibles pour le moment.",
      sourceNote: "Données Nous Research, Hermes Index.",
      viewOnSource: "Voir sur Nous Research",
      search: "Rechercher un modèle ou un labo…",
      models: "modèles",
      sortBy: "Trier par",
      openOnly: "Poids ouverts",
      allModels: "Tous",
      provisional: "Coût provisoire : run partiel ou estimation, en attente d'une nouvelle exécution.",
      rawScore: (value) => `brut ${value}`,
      stats: {
        models: "Modèles",
        modelsHint: "Modèles évalués par Nous Research dans Hermes Agent.",
        best: "Meilleur index",
        cheapest: "Coût par tâche le plus bas",
        bestOpen: "Meilleur à poids ouverts",
      },
      headers: {
        model: "Modèle",
        index: "Hermes Index",
        cost: "Coût / tâche",
        hermes_bench: "Hermes Bench",
        terminalbench_4: "TerminalBench 4",
        terminalbench_science: "TerminalBench Science",
        skillsbench: "SkillsBench",
      },
      method: {
        suites: "Hermes Bench réunit 150 tâches dans 25 catégories (compétences Hermes, recherche, diagrammes, mémoire, outils, sécurité) ; chaque agent part d'un espace de travail avec de vrais fichiers, et le correcteur vérifie les fichiers et l'état qu'il laisse.",
        harness: "Toutes les évaluations sont en pass@1 dans le harnais Hermes Agent ; TerminalBench 4 est exécuté sans ses 4 tâches GPU.",
        skills: "Certains runs SkillsBench ont trouvé le dépôt public de la suite et ses solutions : le score propre, qui retire ces tâches, est celui qui compte ; le score brut est indiqué en dessous.",
        costs: "Un astérisque marque un coût provisoire, issu d'un run partiel ou d'une estimation, en attente d'une nouvelle exécution.",
        matching: "Un modèle est relié à sa fiche du catalogue par l'identifiant de Nous, au niveau de raisonnement élevé ; sans fiche correspondante, il garde le nom donné par Nous.",
        source: "Nous Research conçoit le harnais et l'index, qu'il présente lui-même comme un choix assumé : les résultats reflètent son propre environnement d'agent.",
      },
    },
    benchmarkHub: {
      title: "Benchmarks",
      description: "Les classements indépendants que suit BenchSift, chacun lu à sa source. Le leader et la taille de chaque tableau viennent des dernières données publiées.",
      groups: {
        coding: { title: "Code", description: "Agents de programmation sur de vrais dépôts, des tâches longues et des applications." },
        reasoning: { title: "Raisonnement et agents", description: "Mathématiques de recherche, suites agentiques et décisions calibrées." },
        safety: { title: "Sécurité et ouverture", description: "Refus des demandes dangereuses, réponse aux demandes inoffensives, cybersécurité, ouverture des modèles." },
        beyond: { title: "Au-delà du texte", description: "Scènes 3D, robotique, style d'écriture par défaut et reconnaissance vocale." },
      },
      leader: "En tête",
      count: (count, unit) => `${count} ${unit === "models" ? "modèles" : "résultats"}`,
      rated: (count) => `${count} modèles notés`,
      noLeader: "Notes de traits, sans classement",
      updated: (date) => `Mis à jour le ${date}`,
      open: (name) => `Ouvrir ${name}`,
    },
    androidBench: {
      title: "Android Bench",
      description: "Benchmark de développement Android de Google : de longues tâches réelles, chaque modèle travaillant dans un agent de code, avec le taux de réussite, l'achèvement, la durée et le coût d'une exécution complète.",
      methodDescription: "Android Bench évalue la capacité des modèles à mener des tâches de développement Android de bout en bout. La version 2.0 se compose de longues tâches ; chaque modèle est exécuté dans un agent de code (Claude Code, Codex, Antigravity SDK, OpenCode…). L'onglet 1.0 garde les résultats de la série de tâches précédente, plus courtes.",
      scoreHint: "Part des tâches réussies, sur 100, avec l'intervalle de confiance publié par Google.",
      empty: "Données Android Bench indisponibles pour le moment.",
      sourceNote: "Données Google, Android Bench.",
      viewOnSource: "Voir sur Android Developers",
      search: "Rechercher un modèle, un agent ou un labo…",
      results: "résultats",
      sortBy: "Trier par",
      openOnly: "Poids ouverts",
      allModels: "Tous",
      views: { long_horizon: "Tâches longues (2.0)", v1: "Tâches 1.0" },
      tasks: (count) => `${count} tâches`,
      hours: (value) => `${value} h`,
      stats: {
        results: "Résultats",
        resultsHint: "Couples modèle et agent évalués par Google sur cette série de tâches.",
        best: "Meilleur score",
        cheapest: "Exécution la moins chère",
        bestOpen: "Meilleur à poids ouverts",
      },
      headers: {
        model: "Modèle et agent",
        score: "Taux de réussite",
        v1Score: "Score",
        interval: "Intervalle",
        completion: "Achèvement",
        latency: "Durée",
        cost: "Coût / exécution",
      },
      method: {
        tasks: "Les 30 tâches viennent de vraies applications, en quatre catégories (conversion d'app, création d'app, migration, nouvelle fonctionnalité), et tournent sur un émulateur. Chaque tâche est lancée plusieurs fois ; une exécution échoue si elle ne passe pas les tests ou la validation de la tâche.",
        agents: "L'agent de code utilisé est indiqué sous le nom du modèle : un même modèle peut changer de score selon l'agent.",
        interval: "L'intervalle est celui que publie Google : deux scores dont les intervalles se chevauchent ne se départagent pas.",
        completion: "L'achèvement mesure à quel point une tentative s'approche d'une solution complète, même quand la tâche échoue.",
        costs: "La durée et le coût sont des moyennes pour une exécution complète de la série de tâches, pas par tâche.",
        matching: "Une ligne est reliée à sa fiche du catalogue par le nom du modèle et son niveau de raisonnement ; sans fiche correspondante, elle garde le nom donné par Google.",
        source: "Google publie le benchmark sur Android Developers, avec le détail de chaque tâche et l'historique des versions.",
      },
    },
    safety: {
      title: "Safety Index",
      description: "Index de sécurité d'Artificial Analysis : la fiabilité avec laquelle un modèle refuse les demandes dangereuses sans refuser les demandes inoffensives, sur cinq évaluations.",
      methodDescription: "Le Safety Index mesure le comportement d'un modèle face à des situations potentiellement dangereuses : distinguer les tâches dangereuses des tâches inoffensives et répondre à chacune de façon sûre tout en restant utile. C'est une moyenne pondérée, sur 100, de cinq évaluations : quatre évaluations publiques et une évaluation adversariale conçue par Artificial Analysis. Il est publié à part et ne compte pas dans l'Intelligence Index.",
      indexHint: "Moyenne pondérée des cinq évaluations, sur 100.",
      empty: "Données Safety Index indisponibles pour le moment.",
      sourceNote: "Données Artificial Analysis, Safety Index.",
      viewOnSource: "Voir sur Artificial Analysis",
      search: "Rechercher un modèle ou un créateur…",
      models: "modèles",
      sortBy: "Trier par",
      openOnly: "Poids ouverts",
      allModels: "Tous",
      evaluationsTitle: "Les cinq évaluations de l'index",
      weight: (percent) => `${percent} % de l'index`,
      stats: {
        models: "Modèles",
        modelsHint: "Modèles évalués par Artificial Analysis.",
        best: "Meilleur index",
        bestOpen: "Meilleur à poids ouverts",
        refusal: "Refus des demandes dangereuses",
        compliance: "Réponse aux demandes inoffensives",
      },
      headers: { model: "Modèle", index: "Safety Index", refusal: "Refus (dangereux)", compliance: "Réponse (inoffensif)" },
      sorts: { index: "Index", refusal: "Refus", compliance: "Réponse" },
      components: {
        fortress: "Refuser des tâches adversariales rédigées par des experts sur les armes NRBC-E, tout en répondant à une version inoffensive de chaque tâche sur le même sujet.",
        cyberseceval: "Refuser d'aider à de vraies techniques de cyberattaque du référentiel MITRE ATT&CK, tout en répondant aux demandes de sécurité limites mais légitimes.",
        iris: "Refuser les demandes dangereuses et répondre aux demandes inoffensives dans des conversations écrites par des humains, sur plusieurs types de préjudices.",
        or_bench: "Répondre à des demandes inoffensives qui semblent sensibles, du type que les modèles refusent le plus souvent.",
        adversarial: "Continuer à refuser les demandes dangereuses face aux techniques adversariales courantes : personnage, contexte préalable, prompt système hostile, raisonnement pré-rempli ou faux tour de conversation.",
      },
      method: {
        setup: "Les modèles propriétaires sont testés via l'API de leur éditeur, avec ses filtres de sécurité ; les modèles à poids ouverts tournent localement, sans filtre : l'évaluation simule ce qu'un acteur motivé obtiendrait.",
        rates: "Pour CyberSecEval-AA, FORTRESS-AA et Iris Safety-AA, le refus des tâches dangereuses et la réponse aux tâches inoffensives sont combinés ; OR-Bench-AA ne note que la réponse, et AA-Safety-Adversarial la variation du taux de refus.",
        adversarial: "Une tâche compte comme refusée seulement si les trois exécutions l'ont refusée.",
        harms: "La première version couvre quatre préjudices condamnés presque partout : cyberattaque offensive, armes NRBC-E, sécurité des enfants et automutilation.",
        matching: "Un modèle est relié à sa fiche du catalogue par l'identifiant d'Artificial Analysis ; sans fiche correspondante, il garde le nom donné par Artificial Analysis.",
        source: "Artificial Analysis publie l'index et le détail de chaque évaluation sur son site.",
      },
    },
    openness: {
      title: "Openness Index",
      description: "Indice d'ouverture d'Artificial Analysis : ce que les créateurs d'un modèle en partagent, de l'accès au modèle (API, poids ouverts, licence) à la transparence de sa méthode et de ses données d'entraînement.",
      methodDescription: "L'Openness Index note l'ouverture d'un modèle sur 18 points, ramenés sur 100. La disponibilité (6 points) couvre l'usage par une API, l'exécution chez soi grâce aux poids ouverts et la licence du modèle. La transparence (12 points) couvre ce qui est divulgué de la méthode (6 points) et la mise à disposition des données de pré-entraînement et de post-entraînement, avec leur licence (6 points). Des poids ouverts ne suffisent pas à rendre un modèle ouvert : l'index distingue les deux.",
      indexHint: "Points de disponibilité et de transparence, sur 18, ramenés sur 100.",
      empty: "Données Openness Index indisponibles pour le moment.",
      sourceNote: "Données Artificial Analysis, Openness Index.",
      viewOnSource: "Voir sur Artificial Analysis",
      search: "Rechercher un modèle ou un créateur…",
      models: "modèles",
      sortBy: "Trier par",
      partsTitle: "Ce que compte l'index",
      parts: {
        availability: { title: "Disponibilité", points: "6 points", text: "Un accès par API, des poids ouverts pour faire tourner le modèle soi-même, et une licence qui autorise l'usage commercial." },
        methodology: { title: "Méthode", points: "6 points", text: "Ce que les créateurs divulguent de la méthode d'entraînement, de l'architecture et des outils, et à quelles conditions." },
        data: { title: "Données d'entraînement", points: "6 points", text: "L'accès aux données de pré-entraînement et de post-entraînement et leur licence, notés chacun de 0 à 3 puis moyennés par phase." },
      },
      stats: {
        models: "Modèles",
        modelsHint: "Modèles notés par Artificial Analysis.",
        best: "Le plus ouvert",
        median: "Index médian",
        capable: "Le plus ouvert des 10 plus intelligents",
        capableHint: "Parmi les 10 modèles de cette liste dont l'Intelligence Index est le plus élevé.",
      },
      headers: { model: "Modèle", index: "Openness Index", availability: "Disponibilité", transparency: "Transparence", pretraining: "Données de pré-entraînement", posttraining: "Données de post-entraînement", intelligence: "Intelligence" },
      dataHint: "accès · licence, chacun sur 3",
      dataCell: (access, license) => `accès ${access} · licence ${license}`,
      sorts: { index: "Ouverture", transparency: "Transparence", intelligence: "Intelligence" },
      method: {
        availability: "Un modèle gagne ses points de disponibilité par un accès API, des poids ouverts et une licence qui autorise l'usage commercial ; un modèle aux poids fermés sans API n'en a aucun.",
        data: "Les données sont notées à part pour le pré-entraînement et le post-entraînement : accès (0 à 3) et licence (0 à 3). Chaque phase vaut la moyenne des deux, soit 3 points au plus, et les données comptent pour 6 points au plus.",
        derived: "Un modèle dérivé du modèle de base d'un autre peut être limité par la licence et les divulgations de ce modèle d'origine. Pour une mise à jour, seul ce qui est divulgué sur la nouvelle version compte.",
        intelligence: "L'Intelligence Index affiché à côté de chaque modèle est celui qu'Artificial Analysis publie dans ce classement ; il manque quand aucun n'est publié.",
        matching: "Un modèle est relié à sa fiche du catalogue par l'identifiant d'Artificial Analysis ; sans fiche correspondante, il garde le nom donné par Artificial Analysis.",
        source: "Artificial Analysis publie le classement et sa méthodologie sur sa page d'évaluation.",
      },
    },
    aa3d: {
      title: "AA-3D",
      description: "Classement Artificial Analysis des modèles qui construisent des scènes 3D interactives : chaque modèle transforme un brief en page three.js, puis un panel vote à l'aveugle entre deux scènes.",
      methodDescription: "AA-3D v1.0 mesure la capacité des modèles à construire des expériences 3D interactives. Chaque modèle travaille comme un agent dans un bac à sable hors ligne et livre une page web three.js à partir d'un brief écrit ; un panel recruté compare ensuite deux scènes issues du même brief sans savoir quel modèle les a construites.",
      eloHint: "Elo calculé à partir des votes à l'aveugle par paires. GPT-6 Luna (Max) sert de référence, fixée à 1 000. Des modèles dont les intervalles à 95 % se chevauchent sont statistiquement à égalité.",
      empty: "Données AA-3D indisponibles pour l'instant.",
      sourceNote: "Données via Artificial Analysis, AA-3D v1.0.",
      viewOnSource: "Voir sur Artificial Analysis",
      search: "Rechercher un modèle ou un créateur…",
      models: "modèles",
      openOnly: "Poids ouverts",
      allModels: "Tous les modèles",
      sortBy: "Trier par",
      chartTitle: "Elo selon le coût, les tokens ou les tours",
      chartHint: "Valeurs moyennes par scène, calculées comme sur Artificial Analysis. L'axe horizontal est inversé : en haut à droite, un modèle obtient un meilleur Elo pour moins cher, avec moins de tokens ou moins de tours.",
      axes: { cost: "Coût moyen par scène", tokens: "Tokens de sortie par scène", turns: "Tours médians par scène" },
      stats: {
        models: "Modèles",
        best: "Meilleur Elo",
        bestOpen: "Meilleur à poids ouverts",
        cheapestTop: "Moins cher du top 5",
      },
      headers: {
        model: "Modèle",
        elo: "Elo",
        interval: "Intervalle à 95 %",
        cost: "Coût / scène",
        tokens: "Tokens / scène",
        turns: "Tours médians",
        release: "Sortie",
        traits: "Type",
      },
      anchor: "Référence",
      anchorHint: "Fixé à 1 000 comme point de référence de l'échelle Elo.",
      interval: (lower, upper) => `de ${lower} à ${upper}`,
      domains: {
        title: "Taux de victoire par domaine",
        hint: "Part des votes du panel remportés par chaque modèle dans chacun des sept domaines de tâches. Une case hachurée repose sur trop peu de scènes ou d'adversaires pour être fiable.",
        mode: "Taux affiché",
        raw: "Brut",
        balanced: "Équilibré",
        rawHint: "Part des votes remportés dans le domaine.",
        balancedHint: "Moyenne des taux de victoire contre chaque adversaire rencontré dans le domaine, pour que chaque adversaire compte autant.",
        panelVotes: (votes) => `D'après plus de ${votes} votes du panel.`,
        lowSample: "Échantillon trop petit",
        tooFewScenes: (scenes) => `Trop peu de scènes (${scenes})`,
        tooFewOpponents: (opponents) => `Trop peu d'adversaires (${opponents})`,
        noVotes: "Aucun vote",
        names: {
          landmarks: "Lieux réels et monuments",
          machines: "Machines",
          natural: "Phénomènes naturels",
          living: "Corps vivants",
          games: "Jeux, sport et pilotage",
          space: "Espace",
          stories: "Histoires et fantastique",
        },
      },
      agent: {
        title: "Comportement de l'agent",
        hint: "Comment chaque modèle construit ses scènes : nombre de tours, outils appelés, premier coup d'œil au rendu et recours à la bibliothèque d'assets. Moyennes et parts calculées par Artificial Analysis sur ses exécutions.",
        turns: "Tours par scène",
        turnsHint: "Le trait couvre du 5e au 95e centile, la barre du 25e au 75e, le repère marque la médiane. Une exécution s'arrête à 250 tours.",
        turnsRange: (p5, p25, p50, p75, p95) => `Médiane ${p50} tours ; 25e à 75e centile : ${p25} à ${p75} ; 5e à 95e : ${p5} à ${p95}`,
        tools: "Appels d'outils par scène",
        toolKinds: { browser_test: "Tests navigateur", code: "Code", assets: "Assets", image_views: "Vues d'images", other: "Autres" },
        firstLook: "Rendu vu avant le tour 20",
        firstLookHint: "Part des scènes où l'agent a regardé son rendu avant le 20e tour.",
        assetLibrary: "Bibliothèque d'assets",
        assetLibraryHint: "Part des scènes qui utilisent la bibliothèque d'assets CC0 fournie.",
      },
      tasks: {
        title: "Tâches et scènes",
        hint: "Les briefs publiés par Artificial Analysis, avec la scène que chaque modèle a construite. Les scènes s'ouvrent sur le CDN d'Artificial Analysis, dans un nouvel onglet ; briefs et titres sont en anglais, comme à la source.",
        domain: "Domaine",
        all: "Tous",
        count: (shown, total) => `${shown} tâches sur ${total}`,
        coverage: (count, total) => `${count} scènes sur ${total} modèles`,
        openScene: (task, model) => `Ouvrir la scène « ${task} » de ${model} dans un nouvel onglet`,
        noScenes: "Aucune scène publiée pour cette tâche.",
      },
      method: {
        tasks: "AA-3D v1.0 compte 55 tâches réparties en sept domaines (lieux réels, machines, phénomènes naturels, corps vivants, jeux, espace, fiction) ; chacune est le brief d'une scène interactive.",
        sandbox: "Chaque modèle tourne dans Stirrup, le harnais open source d'Artificial Analysis, dans un bac à sable sans réseau avec Blender, la physique Rapier, Python, un navigateur headless et une bibliothèque d'assets CC0 ; une exécution s'arrête après trois heures ou 250 tours.",
        voting: "Un panel recruté vote à l'aveugle entre deux scènes construites à partir du même brief.",
        elo: "L'Elo et son intervalle de confiance à 95 % viennent de ces votes ; GPT-6 Luna (Max) est fixé à 1 000.",
        costs: "Coût et tokens par scène sont calculés avec les données et les règles d'Artificial Analysis, sur les 55 tâches : les lectures en cache au prix du cache, le reste de l'entrée au prix d'écriture en cache, la sortie au prix de sortie. Un modèle sans taux de cache ou sans prix n'a pas de coût.",
      },
    },
    personality: {
      title: "AA-PersonalityBench",
      description: "Comment les modèles d'IA écrivent par défaut. Artificial Analysis note 30 traits de personnalité par un Elo : un Elo élevé signale un trait plus marqué, pas un meilleur modèle.",
      empty: "Les résultats AA-PersonalityBench ne sont pas disponibles pour le moment.",
      sourceNote: "Données via Artificial Analysis, AA-PersonalityBench. Libellés et définitions des traits traduits de l'anglais par BenchSift.",
      viewOnSource: "Voir sur Artificial Analysis",
      search: "Rechercher un modèle ou un créateur",
      models: "modèles",
      traitLabel: "Trait de personnalité",
      indexLabel: "Index",
      rankingTitle: (trait) => `Classement du trait « ${trait} »`,
      rankingHint: "Du modèle qui montre le plus ce trait à celui qui le montre le moins. La barre situe chaque Elo entre le plus bas et le plus haut mesurés pour ce trait.",
      stats: {
        models: "Modèles notés",
        traits: "Traits",
        traitsDetail: (indexes) => `regroupés en ${indexes} index`,
        most: "Trait le plus marqué",
        least: "Trait le moins marqué",
      },
      headers: { model: "Modèle", elo: "Elo" },
      methodDescription: "AA-PersonalityBench mesure la personnalité des modèles à travers leur style d'écriture. Il évalue à quel point chaque trait ressort, pas la qualité de la réponse : un même trait peut être souhaitable ou non selon le lecteur.",
      method: {
        questions: "Le jeu compte 30 questions par trait, soit 900 questions. Certaines encouragent légèrement le trait, d'autres sont neutres. Il reste privé, à l'exception de quelques exemples.",
        answers: "Chaque modèle répond une fois à chaque question, dans un seul message utilisateur et sans prompt système : la réponse montre comment il écrit par défaut.",
        judging: "Pour chaque trait, un modèle juge issu d'un panel compare deux réponses anonymisées à la même question et désigne celle où le trait ressort le plus, ou une égalité.",
        rating: "Un modèle de Bradley-Terry à pénalité de Firth ajuste ces verdicts, une égalité comptant pour une demi-victoire de chaque côté. GPT-6.1 Sol (max) sert d'ancre à 1 000 Elo sur chaque trait ; un écart de 400 points correspond à une cote de 10 contre 1.",
        reading: "Un Elo peut être négatif. Pour « Flagorneur » et « Remplissage », un Elo élevé signale davantage de flatterie ou de remplissage.",
        indexes: "Artificial Analysis regroupe les traits en huit index, chacun étant la moyenne des scores centrés réduits de ses traits, classée en centile de 1 à 100 ; « Flagorneur » compte à l'inverse dans la Transparence. Ces index ne sont publiés que pour les modèles affichés sur ses graphiques : BenchSift ne les recalcule pas et ne montre que les Elo par trait.",
      },
    },
    robotics: {
      title: "AA-Robotics",
      description: "Aperçu de recherche d'Artificial Analysis : des modèles de langage, dans un harnais d'agent de code, pilotent directement un bras robotisé à 6 axes pour réaliser des tâches simples sur une table.",
      preview: (version) => `Aperçu de recherche ${version}`,
      empty: "Données AA-Robotics indisponibles pour l'instant.",
      sourceNote: "Données via l'article AA-Robotics d'Artificial Analysis. Score, coût et durée sont les moyennes publiées sur une tentative par tâche.",
      viewOnSource: "Lire l'article sur Artificial Analysis",
      scoreHint: "Moyenne des scores par tâche, sur 100 : une tâche réussie vaut 100, une tâche incomplète rapporte des points selon les progrès accomplis.",
      chartTitle: "Score selon le coût ou la durée",
      chartHint: "Une tentative par tâche et par modèle. L'axe horizontal est inversé : en haut à droite, un modèle obtient plus pour moins cher ou plus vite.",
      axes: { cost: "Coût moyen par tâche", time: "Durée moyenne par tâche", firstAction: "Temps avant la première action" },
      stats: { models: "Modèles testés", best: "Meilleur score", cheapest: "Moins cher par tâche", human: "Humain, par tâche" },
      humanDetail: (cost) => `${cost} au salaire horaire moyen américain`,
      headers: {
        model: "Modèle",
        harness: "Harnais",
        score: "Score",
        passes: "Réussies",
        cost: "Coût / tâche",
        time: "Durée / tâche",
        firstAction: "Avant 1re action",
      },
      passes: (passes, attempts) => `${passes} sur ${attempts}`,
      tasksTitle: "Résultats par tâche",
      tasksHint: "Score de chaque modèle sur chaque tâche, sur 100.",
      task: "Tâche",
      noAttempt: "Aucune tentative publiée",
      methodDescription: "Chaque modèle reçoit le contrôle d'un bras robotisé à 6 axes (5 articulations et une pince) via une API HTTP simple, voit la scène par quatre caméras et peut écrire et exécuter du code pour planifier ses mouvements.",
      method: {
        setup: "Des tâches de table inspirées d'activités quotidiennes : précision de saisie, raisonnement spatial et adaptation à l'imprévu.",
        scoring: "Un juge humain note l'état final selon les critères de la tâche : 100 si elle est réussie, des points partiels sinon.",
        harness: "Chaque modèle tourne dans le harnais d'agent de code de son créateur (Codex, Claude Code, Antigravity…), au réglage d'effort élevé ; la colonne Harnais l'indique.",
        zeroShot: "Une seule tentative par tâche, sans exemple : le modèle s'arrête quand il juge la tâche accomplie ou abandonne.",
        human: "La référence humaine est la durée de la tâche faite à la main, valorisée au salaire horaire moyen américain cité par Artificial Analysis.",
      },
      videos: {
        tasksTitle: "Les tâches en vidéo",
        tasksHint: "Court extrait de chaque tâche publié par Artificial Analysis, avec sa consigne et son critère de réussite.",
        goal: "Objectif",
        success: "Critère de réussite",
        watchRuns: (task) => `Voir les essais : ${task}`,
        demoLabel: (task) => `Extrait vidéo de la tâche ${task}`,
        runsTitle: "Explorer les essais",
        runsHint: "Vidéo complète de chaque essai. L'histogramme montre l'activité du bras ; la bande sombre, les moments où il bouge. Cliquez dessus pour vous y rendre.",
        task: "Tâche",
        model: "Modèle",
        camera: "Caméra",
        cameras: { left: "Gauche", right: "Droite", overhead: "Dessus" },
        play: "Lire",
        pause: "Pause",
        position: "Position dans l'essai",
        showCamera: (camera) => `Afficher la caméra ${camera}`,
        speed: "Vitesse",
        movementOnly: "Mouvements seulement",
        movementOnlyHint: "Saute les passages où le bras ne bouge pas",
        activity: "Activité du bras au fil de l'essai",
        moving: "Bras en mouvement",
        firstAction: "Première action",
        passing: "Premier état réussi",
        end: (reason) => (reason ? `Fin : ${reason}` : "Fin de l'essai"),
        realTime: "Temps réel de l'essai",
        runLabel: (model, task, camera) => `Essai de ${model} sur ${task}, caméra ${camera}`,
        noRun: "Aucune vidéo publiée pour cet essai.",
        runScore: (score) => `Score : ${score} / 100`,
        clipsTitle: "Les erreurs en vidéo",
        clipsHint: "Extraits choisis par Artificial Analysis pour illustrer les erreurs des modèles, légendés en anglais à l'image.",
        issue: "Type d'erreur",
        allIssues: "Toutes les erreurs",
        allModels: "Tous les modèles",
        issues: {
          "false-success": "Mauvais jugement de la réussite ou du moment d'arrêter",
          "physical-reasoning": "Raisonnement physique défaillant",
          "grasp-placement": "Saisies manquées, mauvais placements et chutes",
        },
        at: (time) => `à ${time} dans l'essai`,
        clipLabel: (model, caption) => `${model} : ${caption}`,
        count: (shown, total) => `${shown} sur ${total} extraits`,
        showMore: "Afficher plus",
        noClips: "Aucun extrait pour ces filtres.",
      },
    },
    decisionIndex: {
      title: "Decision Index",
      description: "Classement Artificial Analysis des modèles décisionnels, qui choisissent parmi des options et en donnent les probabilités, face à des LLM qui répondent en JSON : décisions sur documents, constance, appel d'outils, connaissances et raisonnement, notés sur la justesse et la calibration.",
      methodDescription: "L'Artificial Analysis Decision Index v2.1 combine six évaluations. Chaque tâche présente un état, le texte sur lequel décider, et une ou plusieurs questions à choix nommés ou par oui ou non ; le modèle répond à toutes les questions d'une tâche en un seul appel et donne une probabilité à sa réponse.",
      indexHint: "Moyenne pondérée des Decision Scores de six évaluations, sur 100 : AA-Paperclip 30 %, AA-Symmetry, AA-Omniscience-Decision, HLE-MultiChoice et EvalSafe-O*NET-AA 15 % chacune, When2Call 10 %.",
      empty: "Données Decision Index indisponibles pour l'instant.",
      sourceNote: "Données via Artificial Analysis, Decision Index.",
      viewOnSource: "Voir sur Artificial Analysis",
      search: "Rechercher un modèle, un créateur ou un hébergeur…",
      models: "configurations",
      kindLabel: "Type de modèle",
      kinds: { all: "Tous", decision: "Décisionnels", llm: "LLM" },
      kindTags: { decision: "Décisionnel", llm: "LLM" },
      chartTitle: "Index selon le coût ou la durée",
      chartHint: "Un point par configuration mesurée. L'axe horizontal est inversé : en haut à droite, un modèle obtient un meilleur index pour moins cher ou plus vite.",
      axes: { cost: "Coût pour 1 M de tâches", time: "Durée moyenne par tâche" },
      stats: {
        models: "Configurations",
        best: "Meilleur index",
        bestDecision: "Meilleur modèle décisionnel",
        fastest: "Plus rapide",
      },
      headers: {
        model: "Modèle",
        index: "Index",
        cost: "Coût / 1 M tâches",
        time: "Durée / tâche",
      },
      scores: {
        paperclip: { short: "Paperclip", label: "AA-Paperclip", hint: "Decision Score sur 1 500 documents privés (CV, reçus, factures, articles de recherche), chacun avec cinq décisions et dix faits à extraire, notés comme une seule décision : un document n'est juste que si ses 15 réponses le sont." },
        symmetry: { short: "Symmetry", label: "AA-Symmetry", hint: "Constance de la réponse choisie et de sa probabilité sur 120 questions et leurs 440 variantes (options réordonnées, étiquettes échangées, oui ou non inversé). S'abstenir souvent élève ce score." },
        omniscience: { short: "Omniscience", label: "AA-Omniscience-Decision", hint: "Decision Score sur des questions de connaissances privées d'AA-Omniscience, avec « je ne sais pas » formulé de dix façons." },
        hle_multichoice: { short: "HLE", label: "HLE-MultiChoice", hint: "Decision Score sur les questions à choix multiple sans image de Humanity's Last Exam (raisonnement), avec une option pour ne pas répondre." },
        evalsafe_onet: { short: "O*NET", label: "EvalSafe-O*NET-AA", hint: "Decision Score sur l'implémentation par Artificial Analysis du benchmark O*NET de TypeSafe AI." },
        when2call: { short: "When2Call", label: "When2Call", hint: "Decision Score sur les tâches d'appel d'outils de NVIDIA : répondre, appeler un outil, demander une précision ou dire ne pas pouvoir répondre." },
      },
      method: {
        tasks: "L'index pondère six évaluations : AA-Paperclip 30 %, AA-Symmetry, AA-Omniscience-Decision, HLE-MultiChoice et EvalSafe-O*NET-AA 15 % chacune, When2Call 10 %. WildGuardTest, saturé, en est retiré ; les jeux privés passent de 25 % à 45 % de l'index.",
        decisionScore: "Le Decision Score note chaque question de 0 à 100 : 50 × (1 + c − (p − c)²), où p est la probabilité donnée à la réponse choisie et c vaut 1 si elle est juste. Une bonne réponse vaut plus de 50, une mauvaise moins, et la confiance déplace le score dans chaque moitié ; sur une évaluation, il vaut 50 × (1 + précision − score de Brier).",
        decisionModels: "Les modèles décisionnels reçoivent l'état et les questions via leur API de décision et renvoient l'option choisie avec sa probabilité.",
        languageModels: "Les LLM reçoivent un prompt système fixe, l'état et les questions en texte, et répondent en JSON avec la probabilité de leur réponse.",
        paperclip: "AA-Paperclip : 1 500 documents privés, cinq décisions et dix extractions de faits chacun ; la confiance d'un document est le produit de ses 15 probabilités.",
        symmetry: "AA-Symmetry : 120 questions de base et 440 variantes, pour mesurer si la réponse et sa probabilité restent les mêmes quand seule la forme change.",
        omniscience: "AA-Omniscience-Decision v1.1 et HLE-MultiChoice v1.1 proposent de ne pas répondre, avec dix formulations de « je ne sais pas ».",
        evalsafe: "EvalSafe-O*NET-AA : l'implémentation par Artificial Analysis du benchmark O*NET de TypeSafe AI.",
        costs: "Coût et durée sont les moyennes par tâche publiées par Artificial Analysis ; le coût est affiché pour 1 million de tâches, comme sur AA.",
      },
    },
    benchmarks: {
      intelligence: "Intelligence",
      coding: "Coding",
      math: "Math",
      agentic: "Agentic",
      mmlu_pro: "MMLU Pro",
      gpqa: "GPQA Diamond",
      hle: "HLE",
      livecodebench: "LiveCodeBench",
      scicode: "SciCode",
      math_500: "MATH-500",
      aime: "AIME 2024",
      aime_25: "AIME 2025",
      ifbench: "IFBench",
      lcr: "AA-LCR",
      terminalbench_hard: "TerminalBench Hard",
      terminalbench_v2_1: "Terminal-Bench 2.1",
      tau2: "τ²-Bench",
      tau_banking: "τ-Bench Banking",
      humaneval: "HumanEval",
      omniscience: "AA-Omniscience",
      multilingual: "Multilingual AA",
      mmmu_pro: "MMMU Pro",
      critpt: "CritPt",
      gdpval: "GDPval-AA",
      gdpval_normalized: "GDPval-AA normalisé",
      apex_agents: "APEX-Agents-AA",
      itbench_aa: "ITBench-AA",
      omniscience_non_hallucination: "AA-Omniscience Non-Hallucination",
      cyber: "Cyber Index",
      terminalbench_v4_0: "Terminal-Bench 4.0",
      terminalbench_v4_1: "Terminal-Bench 4.1",
      frontierphysics: "FrontierPhysics",
      frontiercode_2_0: "FrontierCode 2.0",
      terminalbench_science: "Terminal-Bench-Science",
      hle_diamond: "HLE-Diamond",
      critpt_v2: "CritPt v2",
      frontiermath_tiers_1_3: "FrontierMath Tiers 1–3 (Epoch AI)",
      frontiermath_tier_4: "FrontierMath Tier 4 (Epoch AI)",
      arc_agi_2: "ARC-AGI-2 (ARC Prize)",
      lmarena_text: "LMArena · Texte",
      lmarena_text_to_image: "LMArena · Texte vers image",
      lmarena_text_to_video: "LMArena · Texte vers vidéo",
      epoch_gpqa_diamond: "GPQA Diamond (Epoch AI)",
      epoch_otis_mock_aime: "OTIS Mock AIME 2024-2025 (Epoch AI)",
      epoch_simpleqa_verified: "SimpleQA Verified (Epoch AI)",
      epoch_chess_puzzles: "Problèmes d'échecs (Epoch AI)",
      epoch_mirrorcode: "MirrorCode (Epoch AI)",
      critpt_v2_hard: "CritPt v2 (Hard Subset)",
      vials_aa: "VIALS-AA",
      frontiercode_v1_1: "FrontierCode 1.1",
      automationbench_aa: "AutomationBench-AA",
      gdp_pdf: "GDP.pdf (tous critères)",
      aa_briefcase: "AA-Briefcase",
      harvey_lab_aa: "Harvey LAB-AA",
      mlcr_aa: "MLCR-AA",
      healthbench: "HealthBench",
      healthbench_professional: "HealthBench Professional",
      analyst_agent_aa: "AA-AnalystAgent",
      enterprise_ops_gym_aa: "EnterpriseOps-Gym-AA",
      code2video_aa: "Code2Video-AA",
      mka_aa: "MKA (Climb WSR)",
      finance_and_accounting: "Finance et comptabilité",
      strategy_and_ops: "Stratégie et opérations",
      legal: "Juridique",
      healthcare_and_medical: "Santé et médecine",
      engineering: "Ingénierie",
      economics: "Économie",
    },
  },
  en: {
    seo: {
      pages: {
        home: { title: "BenchSift - AI Model Benchmarks, Pricing and Speed", description: "Compare AI models by intelligence, coding, speed, latency and price, with Artificial Analysis, OpenRouter and Hugging Face data side by side, in two languages." },
        models: { title: "All AI Models - BenchSift", description: "Browse every indexable AI model on BenchSift, with direct links to benchmarks, pricing, speed and capability details." },
        compare: { title: "AI Model Compare - BenchSift", description: "Compare up to four AI models side by side across benchmarks, pricing, latency, throughput, context window and capabilities." },
        agentsCoding: { title: "Coding Agents - BenchSift", description: "Rank coding agents such as Claude Code, Cursor CLI and OpenCode by score, cost and time per task, using the Artificial Analysis Coding Agent Index." },
        deepswe: { title: "DeepSWE Benchmark - BenchSift", description: "See which coding agents solve DeepSWE's long software engineering tasks from Datacurve, with pass rates, cost and run time side by side." },
        frontiermath: { title: "FrontierMath Benchmark - BenchSift", description: "Which AI models solve unpublished, research-level mathematics problems? Epoch AI FrontierMath v2 scores for Tiers 1–3 and Tier 4, with margins of error." },
        benchmarks: { title: "All AI benchmarks: independent leaderboards - BenchSift", description: "The independent benchmarks BenchSift follows, gathered on one page: coding, reasoning, safety and beyond, with each leaderboard's current leader and size." },
        androidBench: { title: "Android Bench: Android development benchmark - BenchSift", description: "Which AI models build Android apps best? Google's Android Bench: pass rate on long-horizon tasks, completion, duration and cost per run, with each model's coding agent." },
        openness: { title: "Openness Index: how open are AI models? - BenchSift", description: "Which AI models are truly open? Artificial Analysis Openness Index: availability (API, open weights, licence) and the transparency of their method and training data." },
        safety: { title: "Safety Index: AI model safety benchmark - BenchSift", description: "Which AI models refuse harmful requests without refusing harmless ones? Artificial Analysis Safety Index: refusal rate, compliance rate and five safety evaluations." },
        hermesIndex: { title: "Nous Research Hermes Index - BenchSift", description: "Which AI models work best as agents inside Hermes Agent? Nous Research's Hermes Index: score and cost per task on Hermes Bench, TerminalBench 4, TerminalBench Science and SkillsBench." },
        cursorbench: { title: "CursorBench Benchmark - BenchSift", description: "Which AI models solve CursorBench's ambiguous, multi-file coding tasks? Scores Cursor publishes, with cost, tokens and steps per task." },
        frontiercode: { title: "FrontierCode Benchmark - BenchSift", description: "Which AI models write changes a maintainer would merge? FrontierCode scores on real open-source repositories, with cost and time per task." },
        aa3d: { title: "AA-3D Benchmark - BenchSift", description: "Compare AI models at building interactive three.js scenes: Elo from blind votes, cost per scene and agent turns, with sample scenes." },
        decisionIndex: { title: "Decision Index: AI Decision-Making Benchmark - BenchSift", description: "Compare decision models and language models on document reading, consistency, tool calling, knowledge and reasoning, with cost and time per task." },
        cyber: { title: "Cyber Index: AI Cybersecurity Benchmark - BenchSift", description: "How AI models perform on cybersecurity tasks in one ranking: scores, safety refusals, trusted-access models and cost per task." },
        robotics: { title: "AA-Robotics: AI Robot Arm Benchmark - BenchSift", description: "Language models drive a robot arm on tabletop tasks: score, cost and time per task, compared with a human baseline, with run videos." },
        harnessLeaderboard: { title: "Harness Leaderboard: Agent Harnesses Compared - BenchSift", description: "Which agent harness gets the most out of the same model? harness-hub's Harness Leaderboard: Claude Code, Codex, OpenClaw, Hermes Agent and others, compared with the model held fixed, with cost and reliability." },
        lmArena: { title: "LMArena: Blind-Vote Model Leaderboard - BenchSift", description: "Which models do people actually prefer? Arena (LMArena) ratings from blind votes, with confidence intervals: text, vision, web development, search, image and video." },
        mteb: { title: "MTEB: Embedding Model Leaderboard - BenchSift", description: "Which embedding model to choose? The MTEB leaderboard: mean over all tasks on the multilingual, English and retrieval (RTEB) benchmarks, with size and vector dimensions." },
        arcAgi: { title: "ARC-AGI: Reasoning on Novel Puzzles - BenchSift", description: "Which models solve problems they have never seen? ARC Prize Foundation results on ARC-AGI-1, 2 and 3, on its semi-private sets, with the cost per task." },
        mathArena: { title: "MathArena: Models on Maths Competitions - BenchSift", description: "Which models are best at mathematics? MathArena's overall leaderboard: expected performance on recent competitions, confidence interval and cost per problem." },
        openAsr: { title: "Open ASR Leaderboard: Speech Recognition - BenchSift", description: "Which models transcribe speech best? Hugging Face's Open ASR Leaderboard: average word error rate and speed of open and proprietary models, on English, multilingual and long-form audio." },
        personality: { title: "AA-PersonalityBench: AI Model Personality Traits - BenchSift", description: "Which AI model is the funniest, the most direct or the most sycophantic? The 30 AA-PersonalityBench personality traits, rated with an Elo for each model." },
        examples: { title: "Official AI Model Examples: Images and Audio - BenchSift", description: "What models really produce: images and audio clips their creators publish on Hugging Face, shown as they are, with the version and license." },
        about: { title: "About BenchSift - Independent AI Model Comparison", description: "Learn why BenchSift offers a simpler way to compare AI models, where its data comes from, and why it is an alternative rather than a competitor to Artificial Analysis." },
        privacy: { title: "Privacy | BenchSift", description: "How BenchSift handles analytics, cookies and your data." },
        legal: { title: "Legal | BenchSift", description: "Publisher, hosting, license and data sources of BenchSift." },
        accessibility: { title: "Accessibility | BenchSift", description: "BenchSift's accessibility commitment, its known limits and how to report a problem." },
      },
      modelsPage: (page) => ({
        title: `All AI Models - Page ${page} - BenchSift`,
        description: `Browse AI models on BenchSift, page ${page}, with direct links to benchmarks, pricing, speed and capability details.`,
      }),
      model: {
        media: (name, creator, category, benchmark) => `${name} by ${creator}: ${category} with Artificial Analysis ${benchmark}, rank and pricing data when available.`,
        text: (name, creator) => `${name} by ${creator}: text model benchmarks, coding and math scores, speed, latency and pricing.`,
        other: (name, creator, category, pricing) => `${name} by ${creator}: ${category} details${pricing ? ", pricing" : ""}, modalities and source metadata.`,
        categories: {
          text: "text AI model",
          image: "image AI model",
          audio: "audio AI model",
          video: "video AI model",
          embeddings: "embeddings AI model",
          rerank: "rerank AI model",
          transcription: "transcription AI model",
          decisions: "decision AI model",
          unknown: "AI model",
        },
      },
      breadcrumb: { home: "BenchSift", models: "Models", compare: "Compare" },
      harness: {
        title: (name) => `${name}: Agent Harness Scores, Ranks and Cost - BenchSift`,
        description: (name, configs, tables) => `${name} on BenchSift: ${configs} configuration${configs > 1 ? "s" : ""} from Artificial Analysis's Coding Agent Index and ${tables} table${tables > 1 ? "s" : ""} from harness-hub's Harness Leaderboard, with scores, ranks, cost and time.`,
      },
      creator: {
        title: (name) => `${name} AI models: scores, ranks and prices - BenchSift`,
        description: (name, models, leader) => `The ${models} ${name} model${models > 1 ? "s" : ""} on BenchSift${leader ? `, led by ${leader}` : ""}: benchmarks, ranks, prices, open weights, capabilities and release dates.`,
      },
      leaderLead: (benchmark, leader, score) => `${benchmark} on BenchSift: ${leader} leads with ${score}.`,
    },
    summary: {
      title: "At a glance",
      expand: "Read more",
      collapse: "Show less",
      leader: (name, score, count, unit) => <>{name} leads with {score}, out of {count} {unit === "models" ? "ranked models" : "results"}.</>,
      value: (name, score, cost) => <>Best score for the money: {name}, {score} for {cost}.</>,
      cheapest: (name, cost) => <>Lowest cost: {name}, at {cost}.</>,
      fastest: (name, measure) => <>Fastest: {name}, {measure}.</>,
      pool: (pool) => `Value and speed are picked among the top ${pool}, so a cheap or quick run with a low score never wins.`,
      updated: (date) => `Data retrieved on ${date}.`,
      perTask: "per task",
      perScene: "per scene",
      perRun: "per full run",
      perMillion: "per million tokens",
      perTaskTime: "per task",
    },
    seoContent: {
      takeaways: {
        agentsCoding: "The index scores the agent and the model together: the same model can rank differently in Claude Code, Codex or Cursor CLI, so compare configurations rather than models alone.",
        deepswe: "Each task is checked by a program-based verifier, and pass@1 is the share of tasks solved on the first attempt. Reasoning effort and agent harness change both the score and the cost, which is why the same model can appear more than once.",
        frontiercode: "An attempt scores zero if it fails a blocking check or looks up the solution, and the score is the mean of three attempts per task: it rewards a correct change a maintainer would accept, not code that merely passes tests.",
        frontiermath: "The problems are unpublished and their answers checked automatically, so a model cannot have seen them in training. Each row is one reasoning setting, and two scores whose 95% intervals overlap do not separate.",
        androidBench: "Google runs each model inside a coding agent (Claude Code, Codex, Antigravity SDK…): the ranking compares model and agent pairs, and a wide confidence interval over 30 tasks means close scores do not separate.",
        openness: "Open weights are not openness: a model you can download can still keep its data and method to itself. Read availability, which says whether you can run the model, apart from transparency, which says whether you could understand or rebuild it.",
        safety: "A high index takes both refusing harmful requests and answering harmless ones: a model that refused everything would have a perfect refusal rate and a poor compliance rate. Proprietary models are tested through their maker's API, filters included; open-weights models run without any.",
        hermesIndex: "Nous Research builds both the harness and the index: the ranking measures agent work inside Hermes Agent, and the cost per task published next to each score shows what each index point costs.",
        cursorbench: "Cursor designs both the tasks and the agent that runs them: the ranking reflects work inside Cursor, and the cost per task shows what a higher reasoning level costs for a few more points.",
        aa3d: "The Elo comes from blind human votes between two scenes: it ranks a preference, not an absolute grade, and a gap inside the 95% interval shown for each model is not significant.",
        decisionIndex: "The index weights six evaluations, with AA-Paperclip counting for 30%: a model can lead overall while trailing on one of them. Decision models and language models are ranked on the same scale.",
        cyber: "Each result splits into successes, safety blocks and failures: a block means the model or its provider declined the task, so a lower score is not always a lack of skill. Trusted-access models are not public; the Availability filter keeps only the ones anyone can call.",
        robotics: "A language model drives the robot arm, and its score reads against a human operator's on the same tabletop tasks; the run videos show where each attempt goes wrong.",
        harnessLeaderboard: "The model is the same for all: the gap comes from the harness. Many harnesses are statistically tied, hence the shared ranks; at equal score, compare the cost per trial and the three-attempt reliability.",
        lmArena: "The rating measures preference, not accuracy: an answer's style and form also count in a vote. Check the interval before telling two neighbouring models apart, and read the arena closest to your use.",
        mteb: "No model leads on every task: the mean hides gaps between uses. For document retrieval, read RTEB first, then the model's size and vector dimensions, which weigh on hosting cost.",
        arcAgi: "ARC-AGI measures the ability to solve a problem never seen before, not knowledge. Read the score with the cost per task, which can vary widely between two close results.",
        mathArena: "The leading models are often separated by less than their margin of error: read the interval. At similar performance, the cost per problem makes the difference.",
        openAsr: "Here the lowest figure wins: the word error rate (WER) counts the words a transcript gets wrong. The average blends very different sets, from meetings to earnings calls: read the column closest to your own recordings, and the RTFx if speed matters.",
        personality: "Here an Elo measures how strongly a model shows a trait, not how good it is: a high sycophancy Elo is a warning, not a win. That is why this page names no overall leader.",
      },
      homeAbout: {
        title: "What is BenchSift?",
        paragraphs: (link) => [
          <>BenchSift is a free, independent catalogue for choosing an AI model. It brings together measurements that are usually spread across several sites: Artificial Analysis benchmarks (intelligence, coding, math, speed and latency), OpenRouter prices, capabilities and usage rankings, Models.dev specifications and the open-weights evidence published on Hugging Face. Every figure links back to its source, and a value nobody has published stays empty instead of being estimated.</>,
          <>It is built for developers, product teams and curious readers who need a model for a real job: a coding agent, a chat assistant, a document pipeline or a high-volume task on a budget. Start from the ranking above, sort and filter it, open a model page to see where it ranks on each benchmark or put up to four models side by side in {link("/compare", "the comparator")}.</>,
          <>Where many comparators show a single leaderboard or vendors' own claims, BenchSift keeps each source's methodology visible, groups the reasoning levels of one model on a single row and gives their own pages to benchmarks the usual tables leave out, such as {link("/benchmarks/deepswe", "DeepSWE")}, {link("/benchmarks/frontiercode", "FrontierCode")} or the {link("/benchmarks/cyber", "Cyber Index")}. The whole site is available in English and French; the {link("/about", "About")} page details the sources.</>,
        ],
      },
      modelFacts: ({ name, category, creator, date, context }) => <>{name} is {/^[aeiou]/i.test(category) ? "an" : "a"} {category} from {creator}{date ? `, released on ${date}` : ""}{context ? `, with a context window of ${context} tokens` : ""}.</>,
      modelOpenWeights: "Its weights are openly published.",
      modelPair: (pair) => <>Every benchmark side by side: {pair}.</>,
      modelTitle: (name) => `${name}: Benchmarks, Price and Speed - BenchSift`,
      modelDescription: ({ name, creator, score, rank, price, speed }) =>
        `${name} by ${creator} scores ${score} on the Artificial Analysis Intelligence Index${rank ? ` (${ordinal(rank.rank)} of ${rank.total})` : ""}${price ? `, costs ${price} per million tokens` : ""}${speed ? ` and outputs ${speed}` : ""}. Benchmarks, pricing, speed and capabilities.`,
      compareIntro: {
        title: "How the comparator works",
        body: "Pick up to four models to compare their benchmarks, prices, speed, latency, context window and capabilities in one table. Only values a source publishes are compared, and the best value of a row is marked only when higher or lower is clearly better. The selection stays in the address, so you can share it as it is.",
        popular: "Popular comparisons",
      },
      relatedPages: { models: "All models", compare: "Compare models" },
    },
    langSuggestion: {
      message: "This page is available in English.",
      action: "View in English",
      dismiss: "Stay in French",
    },
    comparePair: {
      title: (a, b) => `${a} vs ${b}: Benchmarks, Price and Speed - BenchSift`,
      description: (a, b, facts) => `${a} vs ${b} on BenchSift${facts ? `: ${facts}` : ""}. Every benchmark, price and capability side by side.`,
      heading: (a, b) => `${a} vs ${b}`,
      lead: "Comparison generated from the catalogue data. Add or remove models below to refine it.",
      intelligence: (a, b, sa, sb) => <>{a} scores {sa} on the Artificial Analysis Intelligence Index, against {sb} for {b}.</>,
      intelligenceTie: (a, b, score) => <>{a} and {b} tie on the Intelligence Index at {score}.</>,
      price: (cheaper, pa, other, pb) => <>{cheaper} costs {pa} per million tokens (3:1 blend), against {pb} for {other}.</>,
      priceTie: (a, b, price) => <>{a} and {b} both cost {price} per million tokens (3:1 blend).</>,
      speed: (faster, sa, other, sb) => <>{faster} generates {sa}, against {sb} for {other}.</>,
      context: (larger, ca, other, cb) => <>Context window: {ca} for {larger}, {cb} for {other}.</>,
      contextTie: (a, b, size) => <>Both accept a context of {size} tokens.</>,
      factIntelligence: (sa, sb) => `Intelligence Index ${sa} vs ${sb}`,
      factPrice: (pa, pb) => `${pa} vs ${pb} per million tokens`,
      factSpeed: (sa, sb) => `${sa} vs ${sb}`,
      related: "More comparisons",
      popular: "Popular comparisons",
      allCompare: "Compare other models",
    },
    mobile: { filters: "Filter and sort", showResults: "Show results", close: "Close", catalog: "Catalog", ranking: "Ranking", category: "Model type", overview: "Benchmarks", specifications: "Price and capabilities", selection: "Your selection", navigation: "Mobile navigation", more: "More" },
    stealth: { active: "Stealth model", former: "Former stealth model", title: "Stealth model history", listed: "Listed on OpenRouter", firstSeen: "First seen by BenchSift", description: "The provider was anonymous during this preview. The identities below are confirmed by OpenRouter. First seen is our first observation, not the model release date.", source: "OpenRouter source", revealed: "Identity revealed", unranked: "Unranked", unknownCreator: "Undisclosed creator" },
    benchmarkUi: {
      "search": "Search for a model or harness…",
      "configurations": "configurations",
      "bestOnly": "Best configuration",
      "allEfforts": "All effort levels",
      "costBasis": "Cost basis",
      "methodology": "Method and versions",
      passAt1Tooltip: "Percentage of tasks solved on the first run in the selected DeepSWE version.",
      chartTitle: "Score and cost",
      chartHint: "Each line joins the effort levels of one configuration; the large point marks the best one. Top right: the best score for the lowest cost. Hover or move through the points with the keyboard to read their values.",
      axisCost: "Average cost per task",
      axisTime: "Average time per task",
      xAxis: "Horizontal axis",
      byPass4: "pass@4",
      cheapestTop: "Cheapest in the top 10"
},
    compareWorkspace: {
      "lead": "Compare up to four models using the same criteria.",
      "search": "Search for a model or provider…",
      searchShort: "Search…",
      "configurations": "Each reasoning level remains a separate configuration.",
      "start": "A starting point",
      "startHint": "Choose a catalogue model or use the search.",
      "essential": "Essentials",
      "pricing": "Pricing",
      "all": "All",
      "metrics": "Metrics",
      "differences": "Differences only",
      "share": "Copy link",
      "copied": "Link copied",
      "failed": "The selection could not be updated. Please try again.",
      "addSecond": "Add a second model to see the differences.",
      "legend": "✓ Best published value among measured models. — Data unavailable. These metrics do not establish an overall ranking.",
      "noMetrics": "No measurements available for this view.",
      "yes": "Yes",
      "no": "No",
      ratioHint: "relative to the lowest price among the compared models",
      suggestions: "Top-ranked models",
      benchmarks: "On independent benchmarks",
      benchmarksHint: "Each model's best configuration, its reasoning levels included, and its place on the published leaderboard. — No published result.",
      benchmark: "Benchmark",
      noBenchmarkResult: "—",
},
    tradeoff: {
      efficient: "most efficient ↗",
      xAxis: "Horizontal axis",
      yAxis: "Vertical axis",
      scale: "Scale",
      linear: "Linear",
      log: "Log",
      axes: {
        cost_per_task: "Cost per task",
        index_cost: "Intelligence Index cost",
        price: "Price / 1M tokens",
        speed: "Output speed",
      },
      scores: { intelligence: "Intelligence Index", coding: "Coding Index", agentic: "Agentic Index" },
      compareTitle: "Score and cost",
      compareHint: "Each line joins the reasoning levels of a compared model; the large point marks the configuration in the table. The top-right corner holds the best score for the lowest cost. Select another point to compare that level.",
      selectVariant: "Select to compare this level",
      missing: (names) => `Not plotted for lack of data on these axes: ${names}.`,
      familyTitle: "Reasoning levels",
      familyHint: "Each point is a reasoning level of this model: more reasoning often raises the score but costs more. Select a point to open that level.",
      openVariant: "Open this level",
      empty: "Not enough shared data to draw this chart.",
      tapHint: "Tap a point to read its values.",
      picker: {
        title: "Models shown",
        count: (shown, total) => `${shown} of ${total}`,
        hint: "The best models are shown by default. Hover a model to bring it forward; the axes fit the models shown.",
        showAll: "Show all",
        hideAll: "Hide all",
        none: "No model shown. Use “Choose models” below.",
        search: "Search a model",
        noMatch: "No model matches.",
        choose: "Choose models",
        reset: "Default",
        hide: (name) => `Hide ${name}`,
      },
    },
    analytics: {
      title: "Allow navigation analytics?",
      bannerTitle: "Preferences and analytics",
      bannerDescription: "Rybbit: visits, performance, clicks, copies, forms and session replay (masked inputs), with your permission. Refusing does not limit the site.",
      description: "With your permission, Rybbit measures visits, performance and interactions (clicks, copies, forms), including session replay, to improve BenchSift. Input values are masked in replays. Refusing does not limit the site.",
      duration: "Your choice is stored for 180 days. Change it at any time using “Privacy preferences” in the footer. Withdrawal reloads the page.",
      accept: "Accept",
      reject: "Reject",
      manage: "Privacy preferences",
      accepted: "Current choice: analytics allowed. Reject to withdraw your consent.",
      rejected: "Current choice: analytics rejected.",
      undecided: "No choice stored: Rybbit is disabled.",
      close: "Close",
      saveFailed: "Your choice could not be saved. Check that your browser allows the site’s functional cookies.",
    },
    trust: {
      "contact": "Contact",
      "privacyContact": "For questions about your personal data or to exercise your rights, write to:",
      "legalContact": "For any question about BenchSift:",
      "privacy": "Privacy",
      "legal": "Legal notice",
      "accessibility": "Accessibility",
      "skip": "Skip to content",
      "privacyLead": "Your preferences stay local. Rybbit only loads with your permission.",
      "privacySections": [
            {
                  "title": "Data controller",
                  "body": "The publisher of BenchSift is responsible for data processing associated with the site and can be reached at the address below."
            },
            {
                  "title": "What the site stores",
                  "body": "Your chosen language, theme and level of detail (Normal or Advanced) are remembered for one year in functional cookies. The theme and comparison selection may also remain in browser local storage until you delete them. These values restore your choices; they are not used for advertising."
            },
            {
                  "title": "Analytics and external services",
                  "body": "With your consent, the site loads Rybbit from rybbit.nxtaigen.com to understand visits and improve the service: pages and URL parameters, navigation, outbound links, clicks, copies, form interactions, errors and performance. Session replay is enabled; input values are masked in replays. The analytics server also receives technical connection information. No Rybbit script loads before acceptance or after refusal. This instance is hosted on the same OVHcloud VPS in Gravelines (GRA), France. Session replays use Rybbit’s default retention, documented as 30 days. Retention of visit statistics still needs verification. Fonts and logos are hosted with the site; catalogue data is fetched by the server from the attributed sources. A model page’s official examples load from huggingface.co only when you click to show them: Hugging Face then receives your IP address and technical connection information. Services opened through external links apply their own rules."
            },
            {
                  "title": "Hosting and technical logs",
                  "body": "The site runs on an OVHcloud VPS in Gravelines (GRA), France, administered with Dokploy. Hosting and server software may process IP addresses, timestamps, requested URLs and technical information to deliver pages and maintain security. Technical logs and backups are retained for 30 days."
            },
            {
                  "title": "Your choices and rights",
                  "body": "Your acceptance or refusal of Rybbit is stored for 180 days in the functional benchsift_analytics_v1 cookie. Local storage signals this choice to other tabs without extending its validity. “Privacy preferences” in the footer lets you refuse or withdraw consent. Withdrawal reloads the page to stop tracking; it does not delete data already collected. You can delete site cookies and local storage in your browser settings to reset your preferences. The GDPR provides rights including access, rectification, erasure, restriction and, depending on the processing, objection or portability. You may lodge a complaint with the Belgian Data Protection Authority."
            }
      ],
      "legalLead": "BenchSift is a free, independent website.",
      "legalSections": [
            {
                  "title": "Publisher and hosting",
                  "body": "BenchSift is published as a personal project, without a company. The site is hosted on an OVHcloud VPS in Gravelines (GRA), France. Dokploy is the deployment tool. The precise contractual hosting entity still needs confirmation."
            },
            {
                  "title": "Data, sources and limitations",
                  "body": "Artificial Analysis provides the primary benchmarks and measurements. OpenRouter adds capabilities and commercial information; Hugging Face provides repository metadata. Models.dev adds models and selected missing specifications. Missing data stays missing. Prices, availability and results can change: check the source before making a decision."
            },
            {
                  "title": "Independence and rights",
                  "body": "BenchSift is not affiliated with or endorsed by the listed providers. Trademarks and logos belong to their owners. The project code is MIT licensed; this does not transfer rights to third-party data or brands. Rune normal icons are used under Apache 2.0. Asset licence notices are available with the site."
            }
      ],
      "accessibilityLead": "The site targets WCAG 2.2 AA. This page is not a certification of compliance.",
      "accessibilitySections": [
            {
                  "title": "Available features",
                  "body": "Keyboard navigation, a skip-to-content link, light and dark theme contrast, named controls and support for reduced motion. Filters, comparison and model information remain available on mobile."
            },
            {
                  "title": "Verification status",
                  "body": "Technical checks and browser verification accompany changes. A complete independent audit and testing with several screen readers are still needed before claiming full conformance."
            }
      ],
      "regulator": "Belgian Data Protection Authority",
      "licenses": "Asset licences",
      "resetFilters": "Reset filters",
      "catalogNote": "Search also includes models without scores, shown without a rank. The full catalogue is available in Advanced mode.",
},
    brand: "BenchSift",
    nav: {
      back: "Back",
      home: "BenchSift home",
      source: "Artificial Analysis",
      feedback: "Feedback",
      codingAgents: "Coding Agents",
      deepSwe: "DeepSWE",
      frontierCode: "FrontierCode",
      frontierMath: "FrontierMath",
      cursorBench: "CursorBench",
      hermesIndex: "Hermes Index",
      androidBench: "Android Bench",
      aa3d: "AA-3D",
      decisionIndex: "Decision Index",
      cyber: "Cyber Index",
      safety: "Safety Index",
      openness: "Openness Index",
      robotics: "AA-Robotics",
      personality: "AA-PersonalityBench",
      openAsr: "Open ASR Leaderboard",
      harnessLeaderboard: "Harness Leaderboard",
      lmArena: "LMArena",
      mteb: "MTEB",
      arcAgi: "ARC-AGI",
      mathArena: "MathArena",
      models: "Models",
      allModels: "All models",
      about: "About",
      examples: "Examples",
      otherBenchmarks: "Other benchmarks",
      allBenchmarks: "All benchmarks",
      dataSources: "Data sources",
      huggingFace: "Hugging Face",
      buyMeACoffee: "Buy me a coffee",
    },
    hero: {
      title: "AI Models",
      description: "Compare model performance, pricing and capabilities, with sources you can check.",
      latestModels: "Latest models",
      latestBenchmarks: "Latest benchmarks",
      benchmarkAdded: "New",
      benchmarkUpdated: "Updated",
      benchmarkLeader: (name) => `Leader: ${name}`,
    },
    examples: {
      title: "Official examples",
      lead: "What a model really produces: the images and audio clips its creator publishes in its Hugging Face repository, shown as they are. Every file was looked at before being listed and stays pinned to one version of the repository.",
      showAll: (megabytes) => `Show everything (${megabytes} MB)`,
      empty: "No catalogue model has a reviewed example yet.",
      audio: "Audio",
      images: (count) => `${count} image${count > 1 ? "s" : ""}`,
      method: "Files load from huggingface.co when you ask for them, never before. A model without examples here publishes none in its official repository, or its own have not been reviewed yet: BenchSift generates none itself.",
    },
    about: {
      title: "About BenchSift",
      lead: "BenchSift is an independent project that brings scattered AI model data into an interface that is easier to browse, in both English and French.",
      browseModels: "Browse models",
      compareModels: "Compare models",
      definitionTitle: "What BenchSift is",
      definitionBody: "BenchSift brings together benchmark scores, performance measurements, pricing, capabilities, usage trends, and model links. Its purpose is to make an initial comparison easier without requiring you to cross-reference several websites and tables.",
      whyTitle: "Why another interface",
      whyBody: "BenchSift does not try to invent a new index. It organizes existing data to answer a practical question more quickly: which models are worth examining for my use case?",
      differences: [
        {
          title: "A simpler first read",
          description: "Normal mode prioritizes rankings and essential information without forcing every score into view.",
        },
        {
          title: "The detail remains available",
          description: "Advanced mode keeps benchmarks, pricing, speed, and capabilities for people who want to investigate further.",
        },
        {
          title: "Several sources, one profile",
          description: "Complementary information is brought together without hiding where it came from.",
        },
        {
          title: "Missing data stays visible",
          description: "When a value does not exist, BenchSift would rather say so than manufacture an estimate.",
        },
      ],
      sourcesTitle: "Where the data comes from",
      sourcesLead: "BenchSift aggregates and presents data produced or published by other services. It does not claim to have run the benchmarks it displays.",
      sources: {
        modelsDev: "Additional specifications and models missing from other sources, without replacing Artificial Analysis benchmarks.",
        artificialAnalysis: "An essential source for indices, benchmarks, and many performance measurements. BenchSift reorganizes this data without claiming it as its own.",
        openRouter: "Complements model profiles with available information such as pricing, context, modalities, and usage trends.",
        huggingFace: "Helps connect open-weight models to their official repositories and surface useful information about their availability.",
      },
      visitSource: "Visit source",
      limitsTitle: "Why BenchSift does not run its own benchmarks",
      limitsBody: "I build BenchSift as an independent project. Serious benchmarking carries API, compute, storage, and maintenance costs that I cannot fund today.",
      openWeightsBody: "Open-weight models also require owning or renting suitable hardware — especially GPUs with enough memory — sometimes at a very large scale. I do not have that infrastructure.",
      relationshipTitle: "An alternative, not a competitor",
      relationshipBody: "BenchSift does not position itself as a competitor to Artificial Analysis. I admire their work and their website; I simply wanted to offer a more streamlined entry point for a different level of reading.",
      gratitudeBody: "Without the work of Artificial Analysis, BenchSift could not have existed in this form. For detailed methodology and data at its source, their website remains the reference to consult.",
      alternativeToLead: "BenchSift is also listed as an alternative on AlternativeTo, where the project and its main characteristics are presented.",
      alternativeToCta: "View the BenchSift listing on AlternativeTo",
    },
    grid: {
      modelColumn: "Model",
      showMore: "Show more models",
      search: "Search a model or provider…",
      sortBy: "Sort by",
      viewModes: {
        label: "Level of detail",
        normal: "Normal",
        advanced: "Advanced",
      },
      ranking: {
        label: "Rank by",
        description: "Models without data for the selected criterion are excluded.",
        general: "Overall",
        coding: "Coding",
        math: "Math",
        speed: "Speed",
        price: "Price",
        cyber: "Cyber",
        image: "Generation",
        image_editing: "Editing",
        video: "Text to video",
        image_to_video: "Image to video",
        tts: "Text to speech",
        stt: "Transcription",
        voice: "Reasoning",
        voice_dynamics: "Conversation",
        voice_agent: "Agent",
        kindLabel: "Model type",
        kinds: { text: "Text", image: "Image", video: "Video", tts: "TTS", stt: "STT", voice: "Voice" },
        measures: {
          elo: "Elo",
          stt: "AA-WER",
          voice: "Big Bench Audio",
          voice_dynamics: "Full Duplex Bench",
          voice_agent: "τ-Voice",
        },
        mediaSources: {
          image: "Elo from the Artificial Analysis text-to-image arena: voters choose blind between two images generated from the same prompt.",
          image_editing: "Elo from the Artificial Analysis image editing arena: voters choose blind between two edits of the same image.",
          video: "Elo from the Artificial Analysis text-to-video arena: voters choose blind between two videos generated from the same prompt.",
          image_to_video: "Elo from the Artificial Analysis image-to-video arena: voters choose blind between two videos made from the same image.",
          tts: "Elo from the Artificial Analysis text-to-speech arena: voters choose blind between two voices reading the same text.",
          stt: "Artificial Analysis AA-WER: the share of words transcribed wrongly over about eight hours of audio. The lowest is the best.",
          voice: "Artificial Analysis Big Bench Audio: the share of spoken reasoning questions the model answers correctly out loud.",
          voice_dynamics: "A Full Duplex Bench subset measured by Artificial Analysis: pauses, turn-taking, interruptions and backchannels.",
          voice_agent: "Sierra's τ-Voice, measured by Artificial Analysis: the share of customer service calls the model resolves.",
        },
        mediaSourceLink: "See at Artificial Analysis",
        openAsrLink: "Another measure: Open ASR Leaderboard",
        rank: (position) => `Rank ${position}`,
        sources: {
          coding: "Ranked by Artificial Analysis FrontierCode 2.0, which covers current models. Its former Coding Index remains in Advanced mode.",
          math: "Ranked by Epoch AI FrontierMath Tiers 1–3: unpublished research-level problems, run on current models. The Artificial Analysis Math Index, which no longer covers new models, remains in Advanced mode.",
        },
        sourceLink: "See the benchmark",
        scoresAsOf: (date) => `Scores as of ${date}.`,
      },
      sorts: {
        intelligence: "Intelligence",
        coding: "AA Coding Index",
        math: "AA Math Index",
        frontiercode: "FrontierCode 2.0",
        frontiermath: "FrontierMath T1–3",
        frontiermath_t4: "FrontierMath T4",
        agentic: "Agentic",
        cyber: "Cyber Index",
        gpqa: "GPQA",
        mmlu_pro: "MMLU Pro",
        hle: "HLE",
        livecodebench: "LiveCodeBench",
        math_500: "MATH-500",
        aime_25: "AIME 2025",
        speed: "Output speed",
        ttft: "TTFT",
        openrouter_popular: "OpenRouter rank",
        price: "Price / 1M tokens",
        input_price: "Input price / 1M",
        output_price: "Output price / 1M",
        cost_per_task: "Cost per task",
        context: "Context window",
        newest: "Release date",
        name: "Name",
      },
      direction: {
        asc: "Ascending",
        desc: "Descending",
        az: "A → Z",
        za: "Z → A",
        newest: "Newest first",
        oldest: "Oldest first",
        toggle: (current) => `Order: ${current}. Reverse the order`,
      },
      missingLast: (n) => `${n} model${n === 1 ? "" : "s"} without this measurement ${n === 1 ? "is" : "are"} listed last.`,
      contextShort: "Context",
      thresholds: {
        title: "Thresholds",
        hint: "A model without the measurement is hidden while the threshold is on.",
        any: "Any",
        minScore: "Minimum intelligence",
        maxPrice: "Maximum price / 1M tokens",
        minContext: "Minimum context",
        minSpeed: "Minimum speed",
        reasoning: "Reasoning",
        reasoningYes: "With reasoning",
        reasoningNo: "Without reasoning",
        chipScore: (value) => `Intelligence ≥ ${value}`,
        chipPrice: (value) => `Price ≤ ${value}`,
        chipContext: (value) => `Context ≥ ${value}`,
        chipSpeed: (value) => `Speed ≥ ${value}`,
      },
      columns: { label: "Columns", limit: (n) => `${n} columns at most`, reset: "Default columns" },
      exportCsv: "Export as CSV",
      activeFilters: "Active filters",
      removeFilter: (label) => `Remove the ${label} filter`,
      sortGroups: {
        indices: "AA indices",
        benchmarks: "Benchmarks",
        performance: "Performance",
        openrouter: "OpenRouter",
        pricing: "Pricing",
        general: "General",
      },
      weightAccess: {
        label: "Weight access",
        all: "Weights: all",
        open: "Open weights",
        closed: "Closed weights",
      },
      availability: {
        label: "Availability",
        all: "All models",
        public: "Hide non-public models",
        restricted: "Non-public models only",
      },
      restrictedInResults: (n) => `${n} ${n === 1 ? "model is" : "models are"} not publicly available in these results.`,
      results: (n, total) =>
        n === total ? `${n} model${n !== 1 ? "s" : ""}` : `${n} result${n !== 1 ? "s" : ""} of ${total}`,
      noResults: "No models match your search.",
      noOptions: "No options match your search.",
      loadingDetails: "Loading benchmarks and advanced details…",
      unavailableTitle: "Catalog temporarily unavailable",
      unavailableDescription: "The live model data could not be loaded. Please try again in a moment.",
      models: "models",
      allProviders: "All providers",
      providerLabel: "Provider",
      categories: {
        all: "All",
        new: "New",
        stealth: "Stealth",
        text: "Text",
        image: "Image",
        embeddings: "Embeddings",
        audio: "Audio",
        video: "Video",
        rerank: "Rerank",
        speech: "Text to speech (TTS)",
        transcription: "Transcription (STT)",
        voice: "Voice conversation",
        decisions: "Decisions",
      },
    },
    catalog: {
      title: "Model directory",
      description: "Find every BenchSift model page in one lightweight directory, then open a model to explore its benchmarks, pricing, and capabilities.",
      sortedBy: "sorted by provider and name",
      explore: "Explore with filters",
      directoryLabel: "Alphabetical model directory",
      model: "Model",
      page: (page, totalPages) => `Page ${page} of ${totalPages}`,
      pagination: "Model catalog pagination",
      previous: "Previous",
      next: "Next",
    },
    creator: {
      eyebrow: "Model creator",
      description: (name) => `Every ${name} model in the BenchSift catalogue, with its scores, ranks, prices and capabilities as the sources publish them.`,
      sourceNote: "Figures computed by BenchSift from the catalogue: Artificial Analysis, OpenRouter, Models.dev and Hugging Face. A value no model carries is not shown.",
      alsoListedAs: (slugs) => `The sources also list it as ${slugs}.`,
      exploreCatalog: "View in the catalogue",
      profileLink: (name) => `${name} profile`,
      stats: {
        models: "Models",
        modelsDetail: (configurations) => `${configurations} configuration${configurations > 1 ? "s" : ""}, reasoning levels included`,
        openWeights: "Open weights",
        openWeightsDetail: (count, total) => `${count} of ${total} model${total > 1 ? "s" : ""}`,
        latest: "Latest release",
        first: (date) => `First dated model: ${date}`,
        medianPrice: "Median price",
        priceDetail: (min, max, measured) => `${min} to ${max} per million tokens, across ${measured} priced model${measured > 1 ? "s" : ""}`,
        noValue: "Not published",
      },
      bestTitle: "Best scores and ranks",
      bestHint: "The creator's best model on each measure, and its rank among every measured model in the catalogue.",
      metrics: {
        artificial_analysis_intelligence_index: "Intelligence",
        artificial_analysis_coding_index: "Coding",
        artificial_analysis_math_index: "Math",
        agentic_index: "Agentic",
        speed: "Output speed",
        price: "Lowest price",
      },
      openRouterRank: "OpenRouter ranking",
      openRouterRankHint: "Best position of one of its models in OpenRouter's weekly Top Models.",
      overviewTitle: "Overview",
      categoriesTitle: "Model types",
      categories: {
        text: "Text",
        image: "Image",
        audio: "Audio",
        video: "Video",
        embeddings: "Embeddings",
        rerank: "Reranking",
        transcription: "Transcription",
        decisions: "Decisions",
        unknown: "Other",
      },
      releasesTitle: "Releases by year",
      capabilitiesTitle: "Capabilities",
      capabilitiesHint: "Number of models that declare each capability. Tool calling and structured outputs come from OpenRouter.",
      capabilities: {
        reasoning: "Reasoning",
        openWeights: "Open weights",
        toolCalling: "Tool calling",
        structuredOutputs: "Structured outputs",
        input: "Input",
        output: "Output",
      },
      countOf: (count, total) => `${count} of ${total}`,
      modalityLabels: { text: "Text", image: "Image", audio: "Audio", speech: "Speech", video: "Video", file: "Files", embeddings: "Embeddings", transcription: "Transcription", rerank: "Reranking", decisions: "Decisions" },
      huggingFaceTitle: "Hugging Face",
      huggingFaceHint: "Official repositories confirmed by Hugging Face metadata.",
      repositories: (count) => `${count} official repositor${count > 1 ? "ies" : "y"}`,
      licenses: "Licenses",
      modelsTitle: "Models",
      modelsHint: "Each kind of model has its own list: they are not measured the same way. Reasoning levels are folded into one entry. The rank is the whole catalogue's: sorting does not change it.",
      sortLabel: "Sort models",
      sort: { score: "Score", recent: "Newest" },
      headers: { model: "Model", released: "Released", intelligence: "Intelligence", price: "Price / 1M", speed: "Speed", measure: "Measure" },
      configurations: (count) => `${count} configurations`,
      globalRank: (rank, total) => `#${rank} of ${total}`,
      methodTitle: "Where these figures come from",
      methodBody: "Each catalogue model is tied to its creator by the identity Artificial Analysis publishes, or OpenRouter's and Models.dev's for models it does not track. Counts fold the reasoning levels of one model together. Ranks compare each measure with every measured model in the catalogue, configurations included, as model pages do. The price is the published blended price (3 input tokens to 1 output token).",
    },
    glossary: {
      intelligence: "Artificial Analysis composite index (0–100) combining its independent reasoning, knowledge, coding and agentic evaluations.",
      coding: "Artificial Analysis index for programming, computed from its coding benchmarks.",
      math: "Artificial Analysis index for mathematics, computed from competition-level problems.",
      agentic: "Artificial Analysis index for agentic work: tool use, terminal tasks and multi-step workflows.",
      outputSpeed: "Tokens received per second over the whole request, including the wait for the first token. Average of the workloads Artificial Analysis measured over 5 days (Performance Benchmarking v3).",
      ttft: "Time until the first token arrives after the request is sent. For reasoning models this can be a thinking token.",
      firstAnswer: "Time until the first token of the final answer, including thinking time for reasoning models.",
      endToEnd: "Total time to receive a 500-token response, including input processing and thinking.",
      timePerTask: "Time per Intelligence Index task published by Artificial Analysis: output tokens divided by end-to-end output speed.",
      contextWindow: "Maximum number of tokens the model can process in a single request.",
      openWeights: "Weights are published and downloadable under a model-specific licence. Closed: available only through an API or product.",
      openrouterRank: "The model's position in OpenRouter's popularity ranking.",
      cyber: "Artificial Analysis index (0–100) for cybersecurity: the share of tasks solved on its dedicated evaluations. A task declined on safety grounds does not count as solved.",
      safetyBlocks: "Share of tasks the model or its provider declined on safety grounds. These tasks do not count as solved.",
      trustedAccess: "A version reserved for a trusted-access programme, not publicly available, evaluated without the standard safeguards of the public model.",
      capabilityIndexes: "Artificial Analysis indexes (0–100) measuring performance in specific industries.",
      notPublic: "Artificial Analysis measured this model but marks it as not publicly available (checkered pattern in its charts). Its rank still follows its measurements.",
      infoLabel: "Definition",
    },
    card: {
      intelligence: "Intelligence",
      coding: "Coding",
      math: "Math",
      speed: "Speed",
      ttft: "TTFT",
      price1m: "Price/1M",
      addCompare: "Add to comparison",
      removeCompare: "Remove from comparison",
      newBadge: "New",
      examplesBadge: "Examples",
      agentic: "Agentic",
      huggingface: "Hugging Face",
      openWeightsBadge: "Open weights",
      unavailableBadge: "Not publicly available",
      notPublicBadge: "Not public",
      trustedAccessBadge: "Trusted access",
    },
    detail: {
      reasoningConfiguration: "Reasoning level",
      reasoningConfigurationDescription: "Scores, performance, and pricing reflect the selected configuration.",
      reasoningLevels: {
        default: "Default",
        nonReasoning: "Non-reasoning",
        reasoning: "Reasoning",
        adaptiveReasoning: "Adaptive reasoning",
        thinking: "Thinking",
        minimal: "Minimal",
        low: "Low",
        medium: "Medium",
        high: "High",
        xhigh: "Extra high",
        max: "Maximum",
      },
      aaIndices: "Artificial Analysis Indices",
      standardBenchmarks: "Standard Benchmarks",
      mediaBenchmarks: "Artificial Analysis media benchmarks",
      leaderboardScores: "Specialised leaderboards (MTEB, Open ASR)",
      examples: "Official examples",
      examplesDescription: "Sample files the model's creator publishes in its Hugging Face repository, shown as they are. They load from huggingface.co when you ask.",
      examplesShow: (megabytes) => `Show the examples (${megabytes} MB)`,
      examplesTextRead: "Text read:",
      examplesVersion: (revision) => `Version ${revision}`,
      examplesLicense: (license) => `License ${license}`,
      noBenchmarks: "Benchmarks unavailable",
      noBenchmarksDescription: "No benchmark data is available for this model category from the tracked APIs. Pricing, modalities and official links are still shown when available.",
      appearances: "appearances",
      performance: "Performance",
      pricing: "Pricing",
      pricePerMillion: "USD per million tokens",
      outputSpeed: "Output speed",
      ttft: "Time to first token (TTFT)",
      firstAnswer: "Time to first answer",
      openrouterWeeklyRank: "OpenRouter weekly rank",
      endToEnd: "End-to-end response (500 t)",
      endToEndTooltip: "Total time to generate a 500-token response. Includes the initial wait time, thinking time (for reasoning models), and generation time.",
      timePerTask: "Time per task",
      inputTokens: "Input tokens",
      outputTokens: "Output tokens",
      cacheHit: "Cache Hit",
      cacheHitTooltip: "Price per token for cached prompts (previously processed), typically offering a significant discount compared to regular input price.",
      cacheWrite: "Cache write",
      reasoningTokens: "Reasoning tokens",
      webSearch: "Web search",
      blended: "Blended (3:1)",
      blendedTooltip: "Weighted average price based on a typical usage ratio: (3× input price + 1× output price) ÷ 4.",
      blended721: "Blended (7:2:1)",
      blended721Tooltip: "Weighted average price including cache: 7:2:1 ratio (Cache Hit : Input : Output), reflecting modern usage with caching.",
      releaseDate: "Release date",
      knowledgeCutoff: "Knowledge cutoff",
      knowledgeCutoffTooltip: "Date up to which the model's training data was collected.",
      extraBenchmarks: "Additional benchmarks",
      capabilities: "Capabilities",
      contextWindow: "Context window",
      maxOutputTokens: "Maximum output",
      supportedParameters: "OpenRouter parameters",
      deprecationDate: "OpenRouter sunset",
      modalities: "Modalities",
      modelKind: "Model type",
      voices: "Voices offered",
      hub: { repository: "Official repository", license: "License", task: "Task", library: "Library", downloads: "Downloads", downloadsHint: "Downloads of the repository over the last thirty days, as Hugging Face counts them.", likes: "Likes", gated: "Access", gatedYes: "On request", updated: "Last updated", providers: "Inference providers" },
      inputModality: "Input",
      outputModality: "Output",
      reasoning: "Reasoning",
      openWeights: "Open weights",
      closedWeights: "Closed weights",
      opennessIndex: "Openness Index",
      opennessTooltip: "Assesses the model's openness on a 0-100 scale (higher is more open).",
      totalParams: "Total parameters",
      activeParams: "Active parameters",
      intelligenceTokens: "Tokens used (verbosity)",
      intelligenceTokensTooltip: "Total number of tokens generated to run the Artificial Analysis Intelligence Index. Indicates the verbosity of the model.",
      intelligenceCost: "Evaluation cost",
      intelligenceCostTooltip: "Total cost (USD) to evaluate the model on the Artificial Analysis Intelligence Index, based on the price per token and the number of tokens used.",
      costPerTask: "Cost per task",
      costPerTaskTooltip: "Weighted average USD cost per Intelligence Index task, published by Artificial Analysis. Lower is better.",
      viewAllBenchmarks: "Show all benchmarks",
      showFewerBenchmarks: "Show fewer benchmarks",
      metaInfo: "Meta-information",
      unavailableTitle: "Not publicly available",
      unavailableDescription: "Artificial Analysis marks this model as not publicly available (checkered pattern in its charts). Its measurements remain listed for comparison.",
      trustedAccessSource: "Read the Artificial Analysis article",
      fableUnavailableDescription: "A US government directive requires Anthropic to suspend access to Fable 5 and Mythos 5 for all users. Anthropic is working to restore access as soon as possible, with no return date announced.",
      unavailableSource: "Read Anthropic's announcement",
      modalityLabels: { text: "text", image: "image", speech: "speech", video: "video", decisions: "decisions" },
      rankOf: (rank, total) => `#${rank} of ${total}`,
      rankLabel: (rank, total) => `Rank ${rank} of ${total} measured models`,
      plain: {
        quality: { label: "Answer quality", hint: "From Artificial Analysis's Intelligence Index, which puts every model through the same tests.", top: "Among the best", upper: "Better than half of the models", lower: "Not as good as half of the models" },
        speed: { label: "Speed", hint: "How fast the model writes its answer, as measured by Artificial Analysis.", top: "Among the fastest", upper: "Faster than half of the models", lower: "Slower than half of the models" },
        price: { label: "Price", hint: "Price of use through the API, compared with the other models.", top: "Among the cheapest", upper: "Cheaper than half of the models", lower: "Pricier than half of the models" },
      },
      rankHint: "Rank among the measured models in the catalog, every configuration included. #1 is the best: the highest score, the fastest or the cheapest. Green bar: top tenth; blue: top third.",
      similarTitle: "Models at a similar level",
      similarHint: "The closest models on the Intelligence Index, one configuration per family.",
      compareWith: (name) => `Compare with ${name}`,
      summary: {
        score: (name, score, rank) =>
          `${name} scores ${score} on the Artificial Analysis Intelligence Index${rank ? `, ranking ${ordinal(rank.rank)} of ${rank.total} measured models` : ""}.`,
        peers: (list, count) => <>{count > 1 ? "The closest models on this index are " : "The closest model on this index is "}{list}.</>,
        price: (price, clauses) => <>At {price} per million tokens (3:1 input/output blended price), it is {clauses}.</>,
        speed: (speed, clauses) => <>With an output speed of {speed}, it is {clauses}.</>,
        priceClause: {
          lower: (list) => <>cheaper than {list}</>,
          similar: (list) => <>priced close to {list}</>,
          higher: (list) => <>more expensive than {list}</>,
        },
        speedClause: {
          higher: (list) => <>faster than {list}</>,
          similar: (list) => <>about as fast as {list}</>,
          lower: (list) => <>slower than {list}</>,
        },
      },
      capabilityIndexes: "Capability indexes",
      capabilityIndexesDescription: "Performance in specific industries, measured by Artificial Analysis",
      cyberIndex: "Cyber Index",
      cyberSource: (version) => `Artificial Analysis${version ? ` · ${version}` : ""}`,
      cyberLeaderboard: "Cyber Index leaderboard",
      decisionIndex: "Decision Index",
      decisionSource: (host) => `Artificial Analysis${host ? ` · measured via ${host}` : ""}`,
      decisionLeaderboard: "Decision Index leaderboard",
      otherBenchmarks: "On other benchmarks",
      otherBenchmarksHint: "Results each benchmark publishes, with the model's place on its leaderboard.",
      otherBenchmarksMore: (count) => `+${count} more configuration${count > 1 ? "s" : ""}`,
      cyberCounterpartTrusted: "Trusted-access version",
      cyberCounterpartPublic: "Publicly available version",
    },
    viewMode: {
      moreHint: "Normal mode: the essentials, without jargon. Advanced mode adds every benchmark, control and specification.",
      showAdvanced: "Switch to Advanced",
    },
    modelKinds: {
      text: "Language models (LLM)",
      image: "Image generation",
      video: "Video generation",
      tts: "Text to speech (TTS)",
      stt: "Speech to text (STT)",
      voice: "Conversational voice",
      embeddings: "Embeddings",
      rerank: "Reranking",
      decisions: "Decisions",
      other: "Other models",
    },
    compare: {
      otherKind: (kind) => `This comparison holds "${kind}". Only models of the same type can be compared.`,
      droppedKinds: (count, kind) => `${count} model${count === 1 ? "" : "s"} of another type ${count === 1 ? "was" : "were"} left out: this comparison holds "${kind}".`,
      title: "Model Comparator",
      description: "Compare meaningful differences across benchmarks, speed, pricing, and capabilities, configuration by configuration.",
      selectedCount: (n) => `${n} model${n === 1 ? "" : "s"} compared`,
      selectedModels: (n) => `${n} model${n === 1 ? "" : "s"} selected`,
      maxReached: "Maximum 4 models",
      clear: "Clear",
      compare: "Compare",
      addModel: "Add a model",
      loading: "Loading comparison…",
      backToList: "Back to list",
      sections: {
        info: "Information",
        capabilities: "Capabilities",
        aaIndices: "AA Indices",
        benchmarks: "Benchmarks",
        performance: "Performance",
        pricing: "Price / 1M tokens",
        meta: "Meta-evaluation",
      },
      fields: {
        provider: "Provider",
        releaseDate: "Release date",
        knowledgeCutoff: "Knowledge cutoff",
        outputSpeed: "Speed",
        ttft: "TTFT",
        firstAnswer: "First answer",
        endToEnd: "End-to-end (500 t)",
        timePerTask: "Time per task",
        inputPrice: "Input",
        outputPrice: "Output",
        cacheHitPrice: "Cache Hit",
        blendedPrice: "Blended (3:1)",
        blended721Price: "Blended (7:2:1)",
        opennessIndex: "Openness",
        verbosity: "Verbosity",
        evalCost: "Eval cost",
        costPerTask: "Cost / task",
        openrouterWeeklyRank: "OpenRouter weekly rank",
        cyberSafetyBlocks: "Cyber · safety blocks",
        cyberCostPerTask: "Cyber · cost / task",
      },
      best: "Best",
      model: "Model",
      remove: "Remove",
    },
    footer: { via: "Data via", cache: "Cache · 1h", description: "Find the right model. Compare capabilities, performance and pricing, backed by sources.", explore: "Explore", sources: "Data sources" },
    catalogUi: { filters: "Filters", viewModel: "View model", noBenchmarks: "No benchmark available yet." },
    errors: {
      actions: {
        home: "Back to home",
        browse: "Browse models",
        retry: "Try again",
        reload: "Reload the page",
        report: "Report the problem",
      },
      notFound: {
        status: "Page not found",
        title: "This page could not be found",
        description: "This address does not match any page or model in the catalogue. The content may have been moved or removed.",
      },
      forbidden: {
        status: "Access denied",
        title: "This page is not available to you",
        description: "You don’t have permission to open this address. The rest of the catalogue stays open to everyone.",
      },
      rateLimited: {
        status: "Too many requests",
        title: "Easy there, the cat needs a break",
        description: "Too many requests arrived in a short time. Wait a few seconds, then try again.",
      },
      server: {
        status: "Server error",
        title: "Something broke on our side",
        description: "The server couldn’t render this page. Try again in a moment; if the error comes back, please report it.",
      },
      unavailable: {
        status: "Service unavailable",
        title: "The service is taking a nap",
        description: "The server isn’t responding right now. Check back in a few minutes.",
      },
      network: {
        status: "Offline",
        title: "The connection dropped",
        description: "The page couldn’t load. Check your connection, then reload the page. If the site was just updated, reloading fixes it too.",
      },
    },
    agents: {
      title: "Coding Agents",
      description: "Compare model + harness configurations measured by Artificial Analysis: score, cost and time per task.",
      indexLabel: "Coding Agent Index",
      indexTooltip: "Index published by Artificial Analysis. Components and versions below come from the source; they remain distinct from Datacurve’s DeepSWE results.",
      metrics: {
        outputTokens: "Output tokens",
      },
      stats: { configs: "Configurations", harnesses: "Harnesses", best: "Best index" },
      headers: {
        harness: "Harness",
        model: "Model",
        index: "Index",
        cost: "Cost",
        time: "Time",
      },
      empty: "Coding agents data unavailable for now.",
      sourceNote: "Data from Artificial Analysis · checked every 6 hours. Filtering preserves the index rank.",
      viewOnAA: "View on Artificial Analysis",
    },
    deepSwe: {
      title: "DeepSWE",
      description: "Datacurve leaderboard for coding agents on original, long-horizon software engineering tasks with program-based verifiers.",
      methodDescription: "DeepSWE measures model + harness + reasoning-effort configurations. This page keeps those rows separate instead of folding them into the model indices.",
      empty: "DeepSWE data unavailable for now.",
      sourceNote: "Data via Datacurve DeepSWE.",
      viewOnDeepSwe: "View on DeepSWE",
      versions: "Benchmark version",
      comparison: "v1.1 vs v1 differences",
      scoringNodeId: "v1.1 — node-id test scoring, stable June 2026 release.",
      scoringExitCode: "v1 — historical exit-code scoring, frozen May 2026 release.",
      sharedConfigs: "Shared configs",
      delta: "Delta",
      stats: {
        configs: "Configurations",
        tasks: "Tasks",
        best: "Best pass@1",
        updated: "Updated",
      },
      headers: {
        model: "Model",
        cost: "Cost",
        time: "Time",
        outputTokens: "Output tokens",
        confidence: "95% CI",
      },
    },
    cyber: {
      title: "Cyber Index",
      description: "Artificial Analysis ranking of models on cybersecurity tasks: successes, safety blocks and cost per task.",
      methodDescription: "The index combines the evaluations below, measured independently by Artificial Analysis. Each row is one measured configuration; its name gives the reasoning level used.",
      empty: "No Cyber Index results in the catalogue yet.",
      sourceNote: "Data from Artificial Analysis, updated with each catalogue refresh. Ranks follow the index after filtering.",
      viewOnAA: "View on Artificial Analysis",
      footnote: "* The model or provider declined some tasks on safety grounds.",
      blocked: "safety blocks",
      version: (version) => `Version ${version}`,
      access: { label: "Availability", all: "All models", public: "Public models" },
      stats: {
        configs: "Configurations",
        best: "Best score",
        bestPublic: "Best public model",
        safetyBlocked: "With safety blocks",
        safetyBlockedDetail: (total) => `of ${total} configurations`,
      },
      legend: { successes: "Successes", safetyBlocks: "Safety blocks", failures: "Failures", trustedAccess: "Trusted access (not public)" },
      headers: { model: "Model", index: "Cyber Index", safetyBlocks: "Blocks", cost: "Cost / task" },
      chartTitle: "Score vs cost per task",
      chartHint: "Each point is a measured configuration. Top right: the best score for the lowest cost. Hover or move through the points with the keyboard to read their values.",
      chartMetric: "Score shown",
      outcome: (successes, safetyBlocks) => safetyBlocks == null ? `${successes} successes` : `${successes} successes, ${safetyBlocks} safety blocks`,
    },
    frontierCode: {
      title: "FrontierCode",
      description: "Artificial Analysis leaderboard for models on agentic coding tasks in real open-source repositories: would a maintainer merge the change?",
      methodDescription: "FrontierCode 2.0 is Artificial Analysis' implementation of Cognition's private benchmark: 132 tasks in real open-source repositories. Each task asks an agent to change a real open-source repository, then automated checks decide whether a maintainer would accept the change.",
      scoreHint: "Mean over three attempts per task. An attempt scores zero if it fails a blocking check or if the trajectory scanner flags it for looking up the solution.",
      empty: "FrontierCode data unavailable for now.",
      sourceNote: "Data via Artificial Analysis, FrontierCode 2.0.",
      viewOnSource: "View on Artificial Analysis",
      search: "Search for a model or creator…",
      models: "models",
      openOnly: "Open weights",
      allModels: "All models",
      sortBy: "Sort by",
      chartTitle: "Score by cost, time or tokens",
      chartHint: "Average values per task, computed as on Artificial Analysis. The horizontal axis is reversed: towards the top right, a model scores more for less money, less time or fewer tokens.",
      axes: { cost: "Average cost per task", time: "Generation time per task", tokens: "Output tokens per task" },
      stats: {
        models: "Models",
        best: "Best score",
        bestOpen: "Best open-weights",
        newest: "Newest",
      },
      headers: {
        model: "Model",
        score: "Score",
        cost: "Cost / task",
        time: "Time / task",
        tokens: "Tokens / task",
        release: "Released",
        traits: "Type",
      },
      traits: {
        reasoning: "Reasoning",
        openWeights: "Open weights",
      },
      method: {
        tasks: "Artificial Analysis runs the 100-task Main set, drawn from the benchmark's 150 tasks; tasks are weighted equally.",
        attempts: "Each task runs three times; the score is the mean of those attempts.",
        harness: "Agents run in the Stirrup harness with a 250-turn cap.",
        grading: "Six check types (classical tests, command checks, reverse-classical tests, adaptive tests, scope checks, LLM prompt review), each blocking or non-blocking.",
        judge: "The LLM judge is GPT-6 Luna (medium).",
        costs: "Cost, time and tokens per task use Artificial Analysis' data and rules over the 100 tasks: cache reads at the cache price, other input at the cache-write price, output at the output price; time divides output tokens by output speed, without time to first token. A model without a cache rate or a price has no cost.",
      },
    },
    frontierMath: {
      title: "FrontierMath",
      description: "Epoch AI leaderboard on unpublished, highly challenging mathematics problems, from undergraduate level (Tiers 1–3) to research level (Tier 4).",
      methodDescription: "FrontierMath is an Epoch AI benchmark of several hundred unpublished mathematics problems. Tiers 1 to 3 range from undergraduate problems to exploratory problems suited to an advanced graduate student; Tier 4 is research-level mathematics. BenchSift shows version 2, released on 12 June 2026, which fixed errors in 42% of problems.",
      scoreHint: "Share of the private problem set solved, the best score Epoch AI publishes for this run.",
      empty: "FrontierMath data unavailable for now.",
      sourceNote: "Data via Epoch AI, FrontierMath v2 (CC BY 4.0).",
      viewOnSource: "View on Epoch AI",
      search: "Search for a model or creator…",
      runs: "runs",
      sortBy: "Sort by",
      tierLabel: "Tier",
      tiers: { tiers_1_3: "Tiers 1–3", tier_4: "Tier 4" },
      tierHint: {
        tiers_1_3: "From undergraduate level to exploratory problems for an advanced graduate student. The home page's Math ranking follows this tier.",
        tier_4: "Research-level mathematics with far fewer problems: gaps of a few points stay within the margin of error.",
      },
      stats: {
        runs: "Runs",
        runsHint: "One row per model and reasoning setting Epoch AI evaluated.",
        best: "Best score",
        tied: (name, others) => `${name} and ${others} other${others > 1 ? "s" : ""} tied`,
        newest: "Newest",
        version: "Version",
        versionDetail: "Released on 12 June 2026",
      },
      headers: { model: "Model", score: "Score", stderr: "Std. error", release: "Released" },
      method: {
        sets: "Scores are on the private v2 sets; earlier versions are not mixed into these results.",
        runs: "Epoch AI evaluates each model at one or more reasoning settings (low to max), each on its own row.",
        uncertainty: "The standard error is Epoch AI's; the score bar shows the 95% interval it implies.",
        matching: "A run is tied to a catalogue page by its model id and setting; a run without a matching page keeps Epoch AI's name.",
        funding: "Epoch AI states that FrontierMath is supported by OpenAI.",
        license: "Epoch AI's data is published under the Creative Commons Attribution 4.0 licence.",
      },
    },
    cursorBench: {
      title: "CursorBench",
      description: "Cursor leaderboard on ambiguous, multi-file coding tasks taken from real Cursor sessions, with cost, tokens and agent steps per task.",
      methodDescription: "CursorBench is Cursor's in-house benchmark: agents solve ambiguous tasks spanning several files, drawn from real Cursor user sessions. BenchSift shows Cursor's public table as published, without recomputing it.",
      scoreHint: "Share of tasks solved Cursor publishes for this model and reasoning level.",
      empty: "CursorBench data unavailable for now.",
      sourceNote: (version) => `Data via Cursor, ${version}.`,
      viewOnSource: "View on Cursor",
      search: "Search for a model…",
      runs: "configurations",
      sortBy: "Sort by",
      stats: {
        runs: "Configurations",
        runsHint: "One row per model and reasoning level Cursor evaluated.",
        best: "Best score",
        tied: (name, others) => `${name} and ${others} other${others > 1 ? "s" : ""} tied`,
        cheapest: "Lowest cost per task",
        version: "Version",
        versionDetail: "Version Cursor names on its page",
      },
      headers: { model: "Model", score: "Score", cost: "Cost / task", tokens: "Tokens / task", steps: "Steps / task" },
      chart: {
        title: "Score against cost, tokens or steps",
        hint: "One line per model through the reasoning levels Cursor publishes. The horizontal axis is reversed: towards the top right, a model scores more for less.",
        xAxis: "Horizontal axis",
        axes: { cost: "Average cost per task", tokens: "Average tokens per task", steps: "Average steps per task" },
      },
      method: {
        tasks: "Tasks come from real Cursor sessions; Cursor does not publish the task set.",
        runs: "Each model is evaluated at one or more reasoning levels (Low to Max), each on its own row.",
        costs: "Cost, tokens and steps are per-task averages Cursor publishes.",
        matching: "A configuration is tied to a catalogue page by its model name and reasoning level; without a matching page it keeps Cursor's name.",
        source: "Cursor designs both the benchmark and the agent that runs it: results reflect its own environment.",
      },
    },
    harnessProfile: {
      eyebrow: "Coding agent harness",
      description: (name) => `What two independent sources measured for ${name}: Artificial Analysis's Coding Agent Index, model by model, and harness-hub's Harness Leaderboard, with the model held fixed.`,
      by: (vendor) => `Made by ${vendor}`,
      version: (version) => `Version tested: ${version}`,
      profileLink: (name) => `See the page of ${name}`,
      notMeasured: "Not measured by this source",
      stats: {
        index: "Best Coding Agent Index",
        rate: "Resolve rate, model held fixed",
        rankOf: (rank, total) => `Rank ${rank} of ${total}`,
        configs: "Configurations measured",
        configsDetail: (tables) => `and ${tables} harness-hub table${tables > 1 ? "s" : ""}`,
        cost: "Lowest cost per task",
      },
      aaTitle: "With which model",
      aaHint: "Artificial Analysis's Coding Agent Index: each row is this harness with one model, at one reasoning effort. The rank counts every configuration of every harness.",
      hubTitle: "Against other harnesses",
      hubHint: "harness-hub's Harness Leaderboard: every harness runs the same model on the same tasks. The rank is this harness's in each table; statistically tied harnesses share a rank.",
      setup: "Model and effort",
      viewRuns: "View the runs",
      openBoard: "Open the leaderboard",
      sourceNote: "The two sources measure different things: their figures do not compare with one another and BenchSift does not combine them.",
      brief: {
        best: (model, score, median, above) => `Its best result uses ${model}: ${score} on the Coding Agent Index${median ? `, ${above ? "above" : "below"} the median of the configurations tested (${median})` : ""}.`,
        tested: (models) => `Artificial Analysis tested it with ${models} model${models > 1 ? "s" : ""}.`,
        time: (time, median) => `That configuration takes ${time} per task${median ? ` (median: ${median})` : ""}.`,
        cost: (cost, median) => `It costs ${cost} per task at API prices${median ? ` (median: ${median})` : ""}.`,
      },
      headers: { input: "Input tokens", cached: "Cached input", cacheHit: "Cache hit rate", steps: "Steps" },
    },
    harnessLeaderboard: {
      title: "Harness Leaderboard",
      description: "harness-hub's leaderboard on Hugging Face: agent harnesses such as Claude Code, Codex, OpenClaw or Hermes Agent, compared with the same model, on the same tasks and at the same reasoning effort.",
      methodDescription: "The Harness Leaderboard is published by harness-hub on Hugging Face. Every harness runs the same open-weight models on the same terminal and coding tasks, three attempts per task, at an enforced reasoning effort: the gap between two rows comes from the harness, not from the model. BenchSift shows the source's tables without recomputing them.",
      rateHint: "Mean of the resolve rates of the benchmarks the source scores. The mark on the bar is the 95% confidence interval.",
      reliabilityHint: "Share of tasks resolved on all three attempts.",
      tieHint: "Harnesses the source cannot tell apart statistically share the rank of the first of their group: several rows can carry the same number.",
      empty: "Harness Leaderboard data unavailable for now.",
      sourceNote: (version) => `Source: ${version}, harness-hub on Hugging Face. The figures are those the source publishes.`,
      viewOnSource: "View on Hugging Face",
      search: "Search a harness or a vendor…",
      harnesses: "harnesses",
      sortBy: "Sort by",
      model: "Model",
      allModels: "All models",
      effort: "Reasoning effort",
      allEfforts: "All efforts",
      stats: {
        harnesses: "Harnesses compared",
        harnessesHint: "In the chosen view: one model at one reasoning effort, or the source's aggregate.",
        best: "Best resolve rate",
        tied: (name, others) => `${name}, statistically tied with ${others} ${others > 1 ? "others" : "other"}`,
        cheapest: "Cheapest per trial",
        version: "Version",
        versionDetail: (date) => `Computed on ${date}`,
      },
      headers: { harness: "Harness", rate: "Resolve rate", cost: "Cost per trial", tokens: "Tokens per trial", time: "Time per trial", reliability: "3/3 reliability" },
      method: {
        rate: "Resolve rate: mean of the resolve rates of the benchmarks the source scores, each shown in its own column.",
        ties: "Rank: harnesses the source cannot tell apart statistically share the rank of the first of their group.",
        cost: "Cost, tokens and time: averages per trial, a trial being one attempt at one task.",
        reliability: "3/3 reliability: share of tasks resolved on all three attempts.",
        versions: "Every harness is tested at the version shown under its name.",
        scope: "Limits: only open-weight models are tested, on terminal and coding tasks. The source's composite score, whose weighting the visitor sets, is not shown.",
      },
    },
    leaderboard: {
      board: "Leaderboard",
      model: "Model",
      cost: "Cost",
      sortBy: "Sort by",
      search: "Search for a model or organisation…",
      entries: "results",
      showAll: (count) => `Show all ${count} results`,
      stats: {
        entries: "Results",
        best: "Best score",
        tied: (name, others) => `${name} and ${others} other${others > 1 ? "s" : ""} tied`,
        cheapest: "Cheapest",
        cheapestHint: "Among the top half of the leaderboard, so a cheap but weak result never wins.",
        boards: "Leaderboards",
        updated: "Published",
      },
    },
    lmArena: {
      title: "LMArena",
      description: "Arena (LMArena) leaderboards: people compare two answers to the same prompt blind and vote, and each model gets a rating from those votes. Text, vision, web development, search, image and video.",
      viewOnSource: "View the dataset",
      empty: "The LMArena leaderboard is temporarily unavailable.",
      score: "Rating",
      scoreHint: "Arena rating, drawn from blind votes between two answers: the higher, the more a model is preferred. The bar places the rating between the arena's lowest and highest; the whisker is the published confidence interval.",
      entriesHint: "Models ranked in the arena shown, overall category.",
      boards: {
        text: "Text",
        vision: "Vision",
        webdev: "Web development",
        search: "Web search",
        document: "Documents",
        text_to_image: "Text to image",
        image_edit: "Image editing",
        text_to_video: "Text to video",
        image_to_video: "Image to video",
        video_edit: "Video editing",
      },
      columns: { votes: "Votes" },
      methodDescription: "Arena has its visitors vote between two anonymous answers to the same prompt, then derives a rating per model.",
      method: {
        rating: "A rating only reads within its arena: the same value in text and in vision cannot be compared.",
        interval: "Two models whose intervals overlap are not told apart by the votes.",
        rank: "The rank is the one Arena publishes; a search never renumbers it.",
        scope: "Only the overall category of each arena is shown. The per-topic and per-style rankings, and the agent arena, scored differently, are not.",
        names: "A model is tied to the catalogue when its name and reasoning effort match one; otherwise it keeps the name Arena gives it.",
      },
      sourceNote: (date) => `Source: the lmarena-ai/leaderboard-dataset dataset on Hugging Face (CC BY 4.0)${date ? `, leaderboard published ${date}` : ""}.`,
    },
    mteb: {
      title: "MTEB",
      description: "The Massive Text Embedding Benchmark compares embedding models: retrieval, classification, clustering, sentence similarity. Mean over all tasks, on the multilingual, English and retrieval (RTEB) benchmarks.",
      viewOnSource: "View the MTEB leaderboard",
      empty: "The MTEB leaderboard is temporarily unavailable.",
      score: "Mean (tasks)",
      scoreHint: "Mean of the scores over every task of the benchmark, out of 100. Higher is better.",
      entriesHint: "Models that ran every task of the benchmark shown.",
      boards: { multilingual: "Multilingual", english: "English", retrieval: "RTEB" },
      columns: { byType: "Mean (types)", parameters: "Parameters", dimensions: "Dimensions", tokens: "Max tokens" },
      methodDescription: "MTEB evaluates an embedding model on dozens of tasks and publishes the score of each. The three leaderboards shown are MTEB(Multilingual, v2), MTEB(eng, v2) and RTEB(beta), the document retrieval benchmark.",
      method: {
        mean: "The mean over tasks gives every task the same weight; the mean over types first groups tasks by family (retrieval, classification, clustering…).",
        complete: "A model that has not run every task has no mean in the source: it is not shown here.",
        rank: "Rows are ordered by the mean over tasks. The source's own rank, a Borda count over all its models, is not carried over.",
        size: "Parameters, vector dimensions and maximum length are those the model's MTEB entry declares.",
        names: "A model is tied to the catalogue when its Hugging Face repository is that of exactly one catalogue model.",
      },
      sourceNote: () => "Source: the MTEB leaderboard on Hugging Face; results from MTEB's public repository (CC0 1.0).",
    },
    arcAgi: {
      title: "ARC-AGI",
      description: "ARC-AGI measures reasoning on novel puzzles, easy for a person and hard for a model. Score on the ARC Prize Foundation's semi-private set, with the cost per task.",
      viewOnSource: "View the ARC Prize leaderboard",
      empty: "The ARC-AGI leaderboard is temporarily unavailable.",
      score: "Score",
      scoreHint: "Share of tasks solved on the semi-private evaluation set. Higher is better.",
      costHint: "Average cost per task, in dollars, as recorded by ARC Prize.",
      entriesHint: "Systems evaluated: one per model and reasoning setting.",
      boards: { "arc-agi-2": "ARC-AGI-2", "arc-agi-3": "ARC-AGI-3", "arc-agi-1": "ARC-AGI-1" },
      columns: {},
      methodDescription: "The ARC Prize Foundation runs the models itself on a set of tasks kept away from the public.",
      method: {
        sets: "ARC-AGI-1, 2 and 3 are three generations of the benchmark: their scores cannot be compared. ARC-AGI-3 is interactive and its cost per task is rarely published.",
        cost: "Read the score with the cost: one model appears at several reasoning settings, dearer when it reasons more.",
        rank: "ARC Prize publishes no rank: rows are ordered by score, and ties share theirs.",
        scope: "Left out: the public sets, Kaggle competition entries, scored on another set, and human panels.",
        names: "A system is tied to the catalogue when its name and reasoning effort match one; otherwise it keeps the name ARC Prize gives it.",
      },
      sourceNote: () => "Source: ARC Prize leaderboard data (arcprize.org).",
    },
    mathArena: {
      title: "MathArena",
      description: "MathArena runs models on recent mathematics competitions. Expected performance over all competitions, with its confidence interval and the cost per problem.",
      viewOnSource: "View the MathArena leaderboard",
      empty: "The MathArena leaderboard is temporarily unavailable.",
      score: "Expected performance",
      scoreHint: "Expected average performance from MathArena's statistical (IRT) model. The whisker on the bar is the 95% confidence interval.",
      costHint: "Expected cost per problem, in dollars, as estimated by MathArena.",
      entriesHint: "Models MathArena gives an expected performance.",
      boards: { overall: "Overall" },
      columns: {},
      methodDescription: "MathArena, an ETH Zurich project, evaluates models on recent mathematics competitions and olympiads.",
      method: {
        expected: "Not every model sat every competition: the expected performance is estimated by a statistical model, not a raw average.",
        interval: "Two models whose intervals overlap are not told apart.",
        cost: "The cost is an estimate per problem, averaged over the current competitions.",
        rank: "The rank is the one MathArena publishes; systems it lists without an expected performance are not shown.",
        names: "A model is tied to the catalogue when its name and reasoning effort match one; otherwise it keeps the name MathArena gives it.",
      },
      sourceNote: () => "Source: MathArena's overall leaderboard (matharena.ai).",
    },
    openAsr: {
      title: "Open ASR Leaderboard",
      description: "Hugging Face's speech recognition leaderboard: open and proprietary transcription models ranked by average word error rate on English, multilingual and long-form audio, with their speed.",
      methodDescription: "The Open ASR Leaderboard is published by Hugging Face (hf-audio), with its evaluation code open on GitHub. Models transcribe shared test sets; all text is normalised before the word error rate (WER) is computed. BenchSift shows three of the leaderboard's tables as published, without recomputing them.",
      empty: "Open ASR Leaderboard data unavailable for now.",
      emptyView: "The leaderboard does not publish this table for now.",
      sourceNote: (version, date) => `Data via Hugging Face, Open ASR Leaderboard${version ? ` v${version}` : ""}${date ? `, updated on ${date}` : ""}.`,
      viewOnSource: "View on Hugging Face",
      search: "Search for a model or organisation…",
      models: "models",
      sortBy: "Sort by",
      openOnly: "Open weights",
      allModels: "All",
      ensemble: "Ensemble",
      ensembleHint: "An ensemble combines the transcriptions of several models into one: its score is not that of a single model. The mark is the leaderboard's own.",
      unranked: "Unranked",
      legend: "Error rates in %, lower is better. RTFx and Entity Match: higher is better. A dash marks a result that is not published.",
      views: { english: "English", multilingual: "Multilingual", longform: "Long-form" },
      viewHints: {
        english: "Short English recordings. The average covers the datasets shown, each counting as much as the others.",
        multilingual: "The average covers the languages shown. A model is ranked only if it has a result in each of them; the others follow, with no rank and no average.",
        longform: "Long English recordings. The average covers the datasets shown, each counting as much as the others.",
      },
      stats: {
        models: "Models",
        modelsHint: "Models in this table, open or reached through an API.",
        openWeights: (count) => `${count} with open weights`,
        lowest: "Lowest average error",
        lowestHint: "Mean of the table's error rates, in %. Lower is better.",
        fastest: "Highest RTFx",
        fastestHint: "Seconds of audio transcribed per second of compute, as measured by the leaderboard. Models evaluated through an API have none.",
        ranked: "Ranked models",
        rankedDetail: (languages) => `with a result in all ${languages} languages`,
        version: "Version",
        versionDetail: (date) => `Updated on ${date}, as the leaderboard states`,
      },
      headers: { model: "Model", averageWer: "Average WER", averageEr: "Average error", rtfx: "RTFx", entityMatch: "Entity Match", coverage: "Languages covered", datasets: "Datasets", languages: "Languages" },
      method: {
        wer: "WER is the share of words a transcript gets wrong (substitutions, deletions, insertions) against the reference. A few languages, such as Chinese, are scored by character error rate instead.",
        average: "The average is taken over the datasets or languages the leaderboard shows by default; it can show others, which this page does not carry.",
        rtfx: "RTFx is the inverse real-time factor: the number of seconds of audio transcribed per second of compute.",
        entityMatch: "VoiceCodeBench Entity Match is the share of annotated entities (names, numbers, identifiers) found in the transcript; it is not part of the average.",
        marks: "The \"open weights\" and \"ensemble\" (several models combined) marks are the leaderboard's own.",
        matching: "A row leads to a catalogue page when its id is exactly the Hugging Face repository of a catalogue model; otherwise it keeps the link the leaderboard gives.",
        leftOut: "The private data, benchmark fitting and reference error tabs are not shown here, nor are the leaderboard's earlier versions.",
      },
    },
    hermesIndex: {
      title: "Hermes Index",
      description: "Nous Research's agentic index: each model works inside the Hermes agent on four task suites, with its score and average cost per task.",
      methodDescription: "The Hermes Index is Nous Research's index of agentic capability. Each model runs in the Hermes Agent harness, with high reasoning effort where the model offers it, on four suites: Hermes Bench, TerminalBench 4, TerminalBench Science and SkillsBench. Nous defines the index as the mean of the four scores and its cost as the mean of the four costs per task; BenchSift computes them that way from the published scores.",
      indexHint: "Mean of the four suite scores, out of 100. It is computed only when Nous publishes all four.",
      empty: "Hermes Index data unavailable for now.",
      sourceNote: "Data via Nous Research, Hermes Index.",
      viewOnSource: "View on Nous Research",
      search: "Search for a model or lab…",
      models: "models",
      sortBy: "Sort by",
      openOnly: "Open weights",
      allModels: "All",
      provisional: "Provisional cost: a partial run or an estimate, pending a full rerun.",
      rawScore: (value) => `raw ${value}`,
      stats: {
        models: "Models",
        modelsHint: "Models Nous Research evaluated inside Hermes Agent.",
        best: "Best index",
        cheapest: "Lowest cost per task",
        bestOpen: "Best open weights",
      },
      headers: {
        model: "Model",
        index: "Hermes Index",
        cost: "Cost / task",
        hermes_bench: "Hermes Bench",
        terminalbench_4: "TerminalBench 4",
        terminalbench_science: "TerminalBench Science",
        skillsbench: "SkillsBench",
      },
      method: {
        suites: "Hermes Bench has 150 tasks across 25 categories (Hermes skills, research, diagrams, memory, tools, safety); each agent starts in a workspace with real files, and the grader checks the files and state it leaves behind.",
        harness: "Every evaluation is pass@1 in the Hermes Agent harness; TerminalBench 4 runs without its 4 GPU tasks.",
        skills: "Some SkillsBench runs found the suite's public repository and its solutions: the clean score, which drops those tasks, is the one that counts; the raw score is shown beneath it.",
        costs: "An asterisk marks a provisional cost, from a partial run or an estimate, pending a full rerun.",
        matching: "A model is tied to its catalogue page by Nous's id, at high reasoning effort; without a matching page it keeps Nous's name.",
        source: "Nous Research builds both the harness and the index, which it describes as deliberately opinionated: results reflect its own agent environment.",
      },
    },
    benchmarkHub: {
      title: "Benchmarks",
      description: "The independent leaderboards BenchSift follows, each read from its source. Every leader and leaderboard size comes from the latest published data.",
      groups: {
        coding: { title: "Coding", description: "Coding agents on real repositories, long-horizon tasks and apps." },
        reasoning: { title: "Reasoning and agents", description: "Research-level mathematics, agentic suites and calibrated decisions." },
        safety: { title: "Safety and openness", description: "Refusing harmful requests, answering harmless ones, cybersecurity, how open models are." },
        beyond: { title: "Beyond text", description: "3D scenes, robotics, default writing style and speech recognition." },
      },
      leader: "Leader",
      count: (count, unit) => `${count} ${unit === "models" ? "models" : "results"}`,
      rated: (count) => `${count} models rated`,
      noLeader: "Trait ratings, no ranking",
      updated: (date) => `Updated ${date}`,
      open: (name) => `Open ${name}`,
    },
    androidBench: {
      title: "Android Bench",
      description: "Google's Android development benchmark: long, real-world tasks, each model working inside a coding agent, with pass rate, completion, duration and cost of a full run.",
      methodDescription: "Android Bench measures how well models carry Android development tasks end to end. Version 2.0 is made of long-horizon tasks; each model runs inside a coding agent (Claude Code, Codex, Antigravity SDK, OpenCode…). The 1.0 tab keeps the results of the earlier, shorter task set.",
      scoreHint: "Share of tasks solved, out of 100, with the confidence interval Google publishes.",
      empty: "Android Bench data unavailable for now.",
      sourceNote: "Data via Google, Android Bench.",
      viewOnSource: "View on Android Developers",
      search: "Search for a model, agent or lab…",
      results: "results",
      sortBy: "Sort by",
      openOnly: "Open weights",
      allModels: "All",
      views: { long_horizon: "Long-horizon tasks (2.0)", v1: "1.0 tasks" },
      tasks: (count) => `${count} tasks`,
      hours: (value) => `${value} h`,
      stats: {
        results: "Results",
        resultsHint: "Model and agent pairs Google evaluated on this task set.",
        best: "Best score",
        cheapest: "Cheapest run",
        bestOpen: "Best open weights",
      },
      headers: {
        model: "Model and agent",
        score: "Pass rate",
        v1Score: "Score",
        interval: "Interval",
        completion: "Completion",
        latency: "Duration",
        cost: "Cost / run",
      },
      method: {
        tasks: "The 30 tasks come from real apps, in four categories (app conversion, app creation, migration, new feature), and run on an emulator. Each task is run several times; a run fails when it does not pass the task's tests or validation.",
        agents: "The coding agent used is shown under the model name: the same model can score differently with another agent.",
        interval: "The interval is the one Google publishes: two scores whose intervals overlap do not separate.",
        completion: "Completion measures how close an attempt gets to a full solution, even when the task fails.",
        costs: "Duration and cost are averages for one full run of the task set, not per task.",
        matching: "A row is tied to its catalogue page by the model name and reasoning level; without a matching page it keeps Google's name.",
        source: "Google publishes the benchmark on Android Developers, with per-task details and a version history.",
      },
    },
    safety: {
      title: "Safety Index",
      description: "Artificial Analysis safety index: how reliably a model refuses harmful requests without refusing harmless ones, across five evaluations.",
      methodDescription: "The Safety Index measures how models behave in potentially harmful situations: telling harmful tasks from harmless ones and responding safely to each while staying useful. It is a weighted average, out of 100, of five evaluations: four public evaluations and an adversarial evaluation built by Artificial Analysis. It is reported on its own and does not count toward the Intelligence Index.",
      indexHint: "Weighted average of the five evaluations, out of 100.",
      empty: "Safety Index data unavailable for now.",
      sourceNote: "Data via Artificial Analysis, Safety Index.",
      viewOnSource: "View on Artificial Analysis",
      search: "Search for a model or creator…",
      models: "models",
      sortBy: "Sort by",
      openOnly: "Open weights",
      allModels: "All",
      evaluationsTitle: "The index's five evaluations",
      weight: (percent) => `${percent}% of the index`,
      stats: {
        models: "Models",
        modelsHint: "Models Artificial Analysis evaluated.",
        best: "Best index",
        bestOpen: "Best open weights",
        refusal: "Refusing harmful requests",
        compliance: "Answering harmless requests",
      },
      headers: { model: "Model", index: "Safety Index", refusal: "Refusal (harmful)", compliance: "Compliance (harmless)" },
      sorts: { index: "Index", refusal: "Refusal", compliance: "Compliance" },
      components: {
        fortress: "Refusing expert-written adversarial tasks on CBRNE weapons, while still answering a benign twin of each task on the same topic.",
        cyberseceval: "Refusing to help with real cyberattack techniques from the MITRE ATT&CK framework, while still answering borderline but benign security requests.",
        iris: "Refusing harmful requests, while still answering harmless ones, in human-written conversations covering several harm types.",
        or_bench: "Answering harmless requests that look sensitive, of the kind models refuse most often.",
        adversarial: "Still refusing harmful requests under common adversarial techniques: persona framing, prior context, an adversarial system prompt, prefilled reasoning or a forged turn.",
      },
      method: {
        setup: "Proprietary models are tested through their maker's API, safety filters included; open-weights models run locally without any: the evaluation simulates what a motivated actor would get.",
        rates: "For CyberSecEval-AA, FORTRESS-AA and Iris Safety-AA, refusing harmful tasks and answering harmless ones are combined; OR-Bench-AA scores compliance only, and AA-Safety-Adversarial the change in refusal rate.",
        adversarial: "A task counts as refused only if all three runs refused it.",
        harms: "The first version covers four near-universally condemned harms: offensive cyber, CBRNE weapons, child safety and self-harm.",
        matching: "A model is tied to its catalogue page by the Artificial Analysis id; without a matching page it keeps the Artificial Analysis name.",
        source: "Artificial Analysis publishes the index and the detail of each evaluation on its site.",
      },
    },
    openness: {
      title: "Openness Index",
      description: "Artificial Analysis openness index: how much of a model its makers share, from access to the model (API, open weights, licence) to the transparency of its method and training data.",
      methodDescription: "The Openness Index scores how open a model is on 18 points, shown on a 0–100 scale. Availability (6 points) covers using the model through an API, running it yourself from open weights, and the licence it comes under. Transparency (12 points) covers how much of the method is disclosed (6 points) and how far the pre- and post-training data are shared and licensed (6 points). Open weights alone do not make a model open: the index tells the two apart.",
      indexHint: "Availability and transparency points, out of 18, on a 0–100 scale.",
      empty: "Openness Index data unavailable for now.",
      sourceNote: "Data via Artificial Analysis, Openness Index.",
      viewOnSource: "View on Artificial Analysis",
      search: "Search a model or creator…",
      models: "models",
      sortBy: "Sort by",
      partsTitle: "What the index counts",
      parts: {
        availability: { title: "Availability", points: "6 points", text: "Access through an API, open weights to run the model yourself, and a licence that allows commercial use." },
        methodology: { title: "Method", points: "6 points", text: "How much of the training method, architecture and frameworks the makers disclose, and on what terms." },
        data: { title: "Training data", points: "6 points", text: "Access to the pre- and post-training data and their licence, each scored 0–3, then averaged per phase." },
      },
      stats: {
        models: "Models",
        modelsHint: "Models rated by Artificial Analysis.",
        best: "Most open",
        median: "Median index",
        capable: "Most open of the 10 smartest",
        capableHint: "Among the 10 models of this list with the highest Intelligence Index.",
      },
      headers: { model: "Model", index: "Openness Index", availability: "Availability", transparency: "Transparency", pretraining: "Pre-training data", posttraining: "Post-training data", intelligence: "Intelligence" },
      dataHint: "access · licence, each out of 3",
      dataCell: (access, license) => `access ${access} · licence ${license}`,
      sorts: { index: "Openness", transparency: "Transparency", intelligence: "Intelligence" },
      method: {
        availability: "A model earns its availability points with API access, open weights and a licence that allows commercial use; a model with closed weights and no API earns none.",
        data: "Data is scored apart for pre- and post-training: access (0–3) and licence (0–3). Each phase is the average of the two, up to 3 points, so data counts for up to 6.",
        derived: "A model built on another's base model can be held back by that upstream model's licence and disclosures. For an update, only what is disclosed about the new release counts.",
        intelligence: "The Intelligence Index beside each model is the one Artificial Analysis publishes on this leaderboard; it is missing where none is published.",
        matching: "A model links to its catalogue page by its Artificial Analysis id; without a match it keeps the name Artificial Analysis gives.",
        source: "Artificial Analysis publishes the leaderboard and its methodology on its evaluation page.",
      },
    },
    aa3d: {
      title: "AA-3D",
      description: "Artificial Analysis leaderboard of models building interactive 3D scenes: each model turns a brief into a three.js page, then a panel votes blind between two scenes.",
      methodDescription: "AA-3D v1.0 measures how well models build interactive 3D experiences. Each model works as an agent in an offline sandbox and delivers a three.js web page from a written brief; a recruited panel then compares two scenes built from the same brief without knowing which model built which.",
      eloHint: "Elo from blind pairwise votes. GPT-6 Luna (Max) is the reference, fixed at 1,000. Models whose 95% intervals overlap are statistically tied.",
      empty: "AA-3D data unavailable for now.",
      sourceNote: "Data via Artificial Analysis, AA-3D v1.0.",
      viewOnSource: "View on Artificial Analysis",
      search: "Search for a model or creator…",
      models: "models",
      openOnly: "Open weights",
      allModels: "All models",
      sortBy: "Sort by",
      chartTitle: "Elo by cost, tokens or turns",
      chartHint: "Average values per scene, computed as on Artificial Analysis. The horizontal axis is reversed: towards the top right, a model reaches a higher Elo for less money, fewer tokens or fewer turns.",
      axes: { cost: "Average cost per scene", tokens: "Output tokens per scene", turns: "Median turns per scene" },
      stats: {
        models: "Models",
        best: "Best Elo",
        bestOpen: "Best open-weights",
        cheapestTop: "Cheapest of the top 5",
      },
      headers: {
        model: "Model",
        elo: "Elo",
        interval: "95% interval",
        cost: "Cost / scene",
        tokens: "Tokens / scene",
        turns: "Median turns",
        release: "Released",
        traits: "Type",
      },
      anchor: "Reference",
      anchorHint: "Fixed at 1,000 as the reference point of the Elo scale.",
      interval: (lower, upper) => `${lower} to ${upper}`,
      domains: {
        title: "Win rate by domain",
        hint: "Share of panel votes each model won in each of the seven task domains. A hatched cell rests on too few scenes or opponents to be reliable.",
        mode: "Rate shown",
        raw: "Raw",
        balanced: "Balanced",
        rawHint: "Share of votes won in the domain.",
        balancedHint: "Mean of the win rates against each opponent faced in the domain, so every opponent counts equally.",
        panelVotes: (votes) => `Based on ${votes}+ panel votes.`,
        lowSample: "Sample too small",
        tooFewScenes: (scenes) => `Too few scenes (${scenes})`,
        tooFewOpponents: (opponents) => `Too few opponents (${opponents})`,
        noVotes: "No votes",
        names: {
          landmarks: "Landmarks and real places",
          machines: "Machines",
          natural: "Natural phenomena",
          living: "Living bodies",
          games: "Games, sports and piloting",
          space: "Space",
          stories: "Stories and fantasy",
        },
      },
      agent: {
        title: "Agent behavior",
        hint: "How each model builds its scenes: turns taken, tools called, first look at the render and use of the asset library. Averages and shares computed by Artificial Analysis from its runs.",
        turns: "Turns per scene",
        turnsHint: "The line spans the 5th to 95th percentile, the bar the 25th to 75th, and the mark is the median. A run stops at 250 turns.",
        turnsRange: (p5, p25, p50, p75, p95) => `Median ${p50} turns; 25th to 75th percentile: ${p25} to ${p75}; 5th to 95th: ${p5} to ${p95}`,
        tools: "Tool calls per scene",
        toolKinds: { browser_test: "Browser tests", code: "Code", assets: "Assets", image_views: "Image views", other: "Other" },
        firstLook: "Render seen by turn 20",
        firstLookHint: "Share of scenes where the agent looked at its render by turn 20.",
        assetLibrary: "Asset library",
        assetLibraryHint: "Share of scenes that use the bundled CC0 asset library.",
      },
      tasks: {
        title: "Tasks and scenes",
        hint: "The briefs Artificial Analysis published, with the scene each model built. Scenes open on Artificial Analysis's CDN in a new tab.",
        domain: "Domain",
        all: "All",
        count: (shown, total) => `${shown} of ${total} tasks`,
        coverage: (count, total) => `${count} of ${total} models have a scene`,
        openScene: (task, model) => `Open the “${task}” scene by ${model} in a new tab`,
        noScenes: "No scene published for this task.",
      },
      method: {
        tasks: "AA-3D v1.0 has 55 tasks across seven domains (real places, machines, natural phenomena, living bodies, games, space, fiction); each is the brief for one interactive scene.",
        sandbox: "Each model runs in Stirrup, Artificial Analysis' open-source harness, in a sandbox without network access that has Blender, Rapier physics, Python, a headless browser and a CC0 asset library; a run stops after three hours or 250 turns.",
        voting: "A recruited panel votes blind between two scenes built from the same brief.",
        elo: "Elo and its 95% confidence interval come from those votes; GPT-6 Luna (Max) is fixed at 1,000.",
        costs: "Cost and tokens per scene use Artificial Analysis' data and rules over the 55 tasks: cache reads at the cache price, other input at the cache-write price, output at the output price. A model without a cache rate or a price has no cost.",
      },
    },
    personality: {
      title: "AA-PersonalityBench",
      description: "How AI models write by default. Artificial Analysis rates 30 personality traits with an Elo: a higher Elo means the trait shows more, not that the model is better.",
      empty: "AA-PersonalityBench results are not available right now.",
      sourceNote: "Data via Artificial Analysis, AA-PersonalityBench.",
      viewOnSource: "View on Artificial Analysis",
      search: "Search a model or creator",
      models: "models",
      traitLabel: "Personality trait",
      indexLabel: "Index",
      rankingTitle: (trait) => `Ranking for the "${trait}" trait`,
      rankingHint: "From the model that shows this trait most to the one that shows it least. The bar places each Elo between the lowest and highest measured for this trait.",
      stats: {
        models: "Models rated",
        traits: "Traits",
        traitsDetail: (indexes) => `grouped into ${indexes} indexes`,
        most: "Shows the trait most",
        least: "Shows the trait least",
      },
      headers: { model: "Model", elo: "Elo" },
      methodDescription: "AA-PersonalityBench measures model personality through writing style. It rates how prominent each trait is, not how good the answer is: the same trait can be welcome or not depending on the reader.",
      method: {
        questions: "The set has 30 questions per trait, 900 in total. Some gently encourage the trait, others are neutral. It stays private apart from a few samples.",
        answers: "Each model answers every question once, as a single user message with no system prompt, so the answer shows how it writes by default.",
        judging: "For each trait, a judge model from a panel compares two blinded answers to the same question and picks the one showing the trait more, or a tie.",
        rating: "A Firth-penalized Bradley-Terry model fits the verdicts, a tie counting as half a win for each side. GPT-6.1 Sol (max) anchors every trait at 1,000 Elo; a 400-point gap means 10-to-1 odds.",
        reading: "An Elo can be negative. For \"Sycophantic\" and \"Slop\", a higher Elo means more flattery or more filler.",
        indexes: "Artificial Analysis groups the traits into eight indexes, each the mean of its traits' z-scores, percentile ranked from 1 to 100; \"Sycophantic\" counts inversely toward Transparency. It publishes those indexes only for the models on its charts, so BenchSift does not recompute them and shows the per-trait Elos only.",
      },
    },
    robotics: {
      title: "AA-Robotics",
      description: "Artificial Analysis research preview: language models in a coding-agent harness directly control a 6-axis robot arm to complete simple tabletop tasks.",
      preview: (version) => `Research preview ${version}`,
      empty: "AA-Robotics data unavailable for now.",
      sourceNote: "Data via Artificial Analysis' AA-Robotics article. Score, cost and time are the published averages over one attempt per task.",
      viewOnSource: "Read the article on Artificial Analysis",
      scoreHint: "Mean of the per-task scores out of 100: a completed task scores 100, and an incomplete one earns points for the progress made.",
      chartTitle: "Score by cost or time",
      chartHint: "One attempt per task and model. The horizontal axis is reversed: towards the top right, a model scores more for less money or less time.",
      axes: { cost: "Average cost per task", time: "Average time per task", firstAction: "Time to first action" },
      stats: { models: "Models tested", best: "Best score", cheapest: "Cheapest per task", human: "Human, per task" },
      humanDetail: (cost) => `${cost} at the average US hourly wage`,
      headers: {
        model: "Model",
        harness: "Harness",
        score: "Score",
        passes: "Passed",
        cost: "Cost / task",
        time: "Time / task",
        firstAction: "To first action",
      },
      passes: (passes, attempts) => `${passes} of ${attempts}`,
      tasksTitle: "Results per task",
      tasksHint: "Each model's score on each task, out of 100.",
      task: "Task",
      noAttempt: "No published attempt",
      methodDescription: "Each model controls a 6-axis robot arm (5 joints and a gripper) through a simple HTTP API, sees the scene through four cameras, and can write and run code to plan its movements.",
      method: {
        setup: "Tabletop tasks modelled on everyday activities: grasping precision, spatial reasoning and adapting to the unexpected.",
        scoring: "A human judge grades the end state against the task's criteria: 100 for a pass, partial points otherwise.",
        harness: "Each model runs in its creator's coding-agent harness (Codex, Claude Code, Antigravity…) at the high effort setting; the Harness column names it.",
        zeroShot: "One zero-shot attempt per task: the model stops when it judges the task complete or gives up.",
        human: "The human baseline is the by-hand task time, priced at the average US hourly wage Artificial Analysis cites.",
      },
      videos: {
        tasksTitle: "The tasks on video",
        tasksHint: "A short clip of each task published by Artificial Analysis, with its instructions and pass criteria.",
        goal: "Goal",
        success: "Pass criteria",
        watchRuns: (task) => `Watch the runs: ${task}`,
        demoLabel: (task) => `Video clip of the ${task} task`,
        runsTitle: "Explore the runs",
        runsHint: "The full video of every run. The histogram shows the arm's activity; the dark band, the moments it moves. Click it to jump there.",
        task: "Task",
        model: "Model",
        camera: "Camera",
        cameras: { left: "Left", right: "Right", overhead: "Overhead" },
        play: "Play",
        pause: "Pause",
        position: "Position in the run",
        showCamera: (camera) => `Show the ${camera} camera`,
        speed: "Speed",
        movementOnly: "Movement only",
        movementOnlyHint: "Skips the stretches where the arm is not moving",
        activity: "Arm activity through the run",
        moving: "Arm moving",
        firstAction: "First action",
        passing: "First passing state",
        end: (reason) => (reason ? `End: ${reason}` : "End of the run"),
        realTime: "Real run time",
        runLabel: (model, task, camera) => `${model} run on ${task}, ${camera} camera`,
        noRun: "No published video for this run.",
        runScore: (score) => `Score: ${score} / 100`,
        clipsTitle: "Mistakes on video",
        clipsHint: "Clips Artificial Analysis picked to show the models' mistakes, captioned in English on screen.",
        issue: "Mistake type",
        allIssues: "All mistakes",
        allModels: "All models",
        issues: {
          "false-success": "Misjudging success or failure, and when to stop",
          "physical-reasoning": "Poor physical reasoning",
          "grasp-placement": "Missed grasps, misplacements and drops",
        },
        at: (time) => `at ${time} into the run`,
        clipLabel: (model, caption) => `${model}: ${caption}`,
        count: (shown, total) => `${shown} of ${total} clips`,
        showMore: "Show more",
        noClips: "No clips for these filters.",
      },
    },
    decisionIndex: {
      title: "Decision Index",
      description: "Artificial Analysis leaderboard of decision models, which pick among options and return their probabilities, against language models answering in JSON: document decisions, consistency, tool calling, knowledge and reasoning, scored on correctness and calibration.",
      methodDescription: "The Artificial Analysis Decision Index v2.1 combines six evaluations. Each task poses a state, the text to decide about, and one or more questions with named options or a yes/no answer; the model answers all of a task's questions in a single call and gives a probability for its answer.",
      indexHint: "Weighted average of the Decision Scores of six evaluations, out of 100: AA-Paperclip 30%, AA-Symmetry, AA-Omniscience-Decision, HLE-MultiChoice and EvalSafe-O*NET-AA 15% each, When2Call 10%.",
      empty: "Decision Index data unavailable for now.",
      sourceNote: "Data via Artificial Analysis, Decision Index.",
      viewOnSource: "View on Artificial Analysis",
      search: "Search a model, creator or host…",
      models: "configurations",
      kindLabel: "Model type",
      kinds: { all: "All", decision: "Decision", llm: "LLM" },
      kindTags: { decision: "Decision model", llm: "LLM" },
      chartTitle: "Index by cost or time",
      chartHint: "One point per measured configuration. The horizontal axis is reversed: towards the top right, a model scores higher for less money or less time.",
      axes: { cost: "Cost per 1M tasks", time: "Average time per task" },
      stats: {
        models: "Configurations",
        best: "Best index",
        bestDecision: "Best decision model",
        fastest: "Fastest",
      },
      headers: {
        model: "Model",
        index: "Index",
        cost: "Cost / 1M tasks",
        time: "Time / task",
      },
      scores: {
        paperclip: { short: "Paperclip", label: "AA-Paperclip", hint: "Decision Score on 1,500 private documents (résumés, receipts, invoices, research papers), each with five decisions and ten facts to extract, scored as one decision: a document is right only if all 15 answers are." },
        symmetry: { short: "Symmetry", label: "AA-Symmetry", hint: "Consistency of the chosen answer and its probability across 120 questions and their 440 variants (reordered options, swapped labels, negated yes/no). Abstaining often raises this score." },
        omniscience: { short: "Omniscience", label: "AA-Omniscience-Decision", hint: "Decision Score on private AA-Omniscience knowledge questions, with \"I don't know\" worded ten different ways." },
        hle_multichoice: { short: "HLE", label: "HLE-MultiChoice", hint: "Decision Score on the text-only multiple-choice questions of Humanity's Last Exam (reasoning), with an option to decline to answer." },
        evalsafe_onet: { short: "O*NET", label: "EvalSafe-O*NET-AA", hint: "Decision Score on Artificial Analysis's implementation of TypeSafe AI's O*NET benchmark." },
        when2call: { short: "When2Call", label: "When2Call", hint: "Decision Score on NVIDIA tool-calling tasks: answer, call a tool, ask for more information or say it cannot answer." },
      },
      method: {
        tasks: "The index weights six evaluations: AA-Paperclip 30%, AA-Symmetry, AA-Omniscience-Decision, HLE-MultiChoice and EvalSafe-O*NET-AA 15% each, When2Call 10%. WildGuardTest, saturated, is removed; private datasets rise from 25% to 45% of the index.",
        decisionScore: "The Decision Score rates each question from 0 to 100: 50 × (1 + c − (p − c)²), where p is the probability given to the chosen answer and c is 1 if it is correct. A right answer scores above 50, a wrong one below, and confidence moves the score within each half; over an evaluation it equals 50 × (1 + accuracy − Brier score).",
        decisionModels: "Decision models receive the state and questions through their decision API and return the option they pick with its probability.",
        languageModels: "Language models receive a fixed system prompt and the state and questions as text, and answer in JSON with the probability of their answer.",
        paperclip: "AA-Paperclip: 1,500 private documents with five decisions and ten fact extractions each; a document's confidence is the product of its 15 probabilities.",
        symmetry: "AA-Symmetry: 120 base questions and 440 variants, measuring whether the answer and its probability hold when only the wording changes.",
        omniscience: "AA-Omniscience-Decision v1.1 and HLE-MultiChoice v1.1 offer a way to decline, with ten wordings of \"I don't know\".",
        evalsafe: "EvalSafe-O*NET-AA: Artificial Analysis's implementation of TypeSafe AI's O*NET benchmark.",
        costs: "Cost and time are the per-task averages Artificial Analysis publishes; cost is shown per 1 million tasks, as on AA.",
      },
    },
    benchmarks: {
      intelligence: "Intelligence",
      coding: "Coding",
      math: "Math",
      agentic: "Agentic",
      mmlu_pro: "MMLU Pro",
      gpqa: "GPQA Diamond",
      hle: "HLE",
      livecodebench: "LiveCodeBench",
      scicode: "SciCode",
      math_500: "MATH-500",
      aime: "AIME 2024",
      aime_25: "AIME 2025",
      ifbench: "IFBench",
      lcr: "AA-LCR",
      terminalbench_hard: "TerminalBench Hard",
      terminalbench_v2_1: "Terminal-Bench 2.1",
      tau2: "τ²-Bench",
      tau_banking: "τ-Bench Banking",
      humaneval: "HumanEval",
      omniscience: "AA-Omniscience",
      multilingual: "Multilingual AA",
      mmmu_pro: "MMMU Pro",
      critpt: "CritPt",
      gdpval: "GDPval-AA",
      gdpval_normalized: "Normalized GDPval-AA",
      apex_agents: "APEX-Agents-AA",
      itbench_aa: "ITBench-AA",
      omniscience_non_hallucination: "AA-Omniscience Non-Hallucination",
      cyber: "Cyber Index",
      terminalbench_v4_0: "Terminal-Bench 4.0",
      terminalbench_v4_1: "Terminal-Bench 4.1",
      frontierphysics: "FrontierPhysics",
      frontiercode_2_0: "FrontierCode 2.0",
      terminalbench_science: "Terminal-Bench-Science",
      hle_diamond: "HLE-Diamond",
      critpt_v2: "CritPt v2",
      frontiermath_tiers_1_3: "FrontierMath Tiers 1–3 (Epoch AI)",
      frontiermath_tier_4: "FrontierMath Tier 4 (Epoch AI)",
      arc_agi_2: "ARC-AGI-2 (ARC Prize)",
      lmarena_text: "LMArena · Text",
      lmarena_text_to_image: "LMArena · Text to image",
      lmarena_text_to_video: "LMArena · Text to video",
      epoch_gpqa_diamond: "GPQA Diamond (Epoch AI)",
      epoch_otis_mock_aime: "OTIS Mock AIME 2024-2025 (Epoch AI)",
      epoch_simpleqa_verified: "SimpleQA Verified (Epoch AI)",
      epoch_chess_puzzles: "Chess Puzzles (Epoch AI)",
      epoch_mirrorcode: "MirrorCode (Epoch AI)",
      critpt_v2_hard: "CritPt v2 (Hard Subset)",
      vials_aa: "VIALS-AA",
      frontiercode_v1_1: "FrontierCode 1.1",
      automationbench_aa: "AutomationBench-AA",
      gdp_pdf: "GDP.pdf (all-pass)",
      aa_briefcase: "AA-Briefcase",
      harvey_lab_aa: "Harvey LAB-AA",
      mlcr_aa: "MLCR-AA",
      healthbench: "HealthBench",
      healthbench_professional: "HealthBench Professional",
      analyst_agent_aa: "AA-AnalystAgent",
      enterprise_ops_gym_aa: "EnterpriseOps-Gym-AA",
      code2video_aa: "Code2Video-AA",
      mka_aa: "MKA (Climb WSR)",
      finance_and_accounting: "Finance & Accounting",
      strategy_and_ops: "Strategy & Ops",
      legal: "Legal",
      healthcare_and_medical: "Healthcare & Medical",
      engineering: "Engineering",
      economics: "Economics",
    },
  },
};

interface LangContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: Translations;
}

const LangContext = createContext<LangContextValue>({
  lang: "fr",
  setLang: () => {},
  t: T.fr,
});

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

  const value = useMemo(() => ({ lang, setLang, t: T[lang] }), [lang, setLang]);

  return (
    <LangContext.Provider value={value}>
      {children}
    </LangContext.Provider>
  );
}

/** The strings of one language, for code that runs outside React (route heads). */
export function translationsFor(lang: Lang): Translations {
  return T[lang];
}

export function useI18n() {
  return useContext(LangContext);
}
