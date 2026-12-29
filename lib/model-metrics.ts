import type { Evaluations, LLMModel } from "@/lib/api";

export type ModelPrimaryCategory =
  | "text"
  | "image"
  | "audio"
  | "video"
  | "music"
  | "embeddings"
  | "rerank"
  | "transcription"
  | "decisions"
  | "unknown";

/** AA Capability Indexes: performance on specific industries, 0–100, in AA's order. */
export const AA_CAPABILITY_INDEX_KEYS = [
  "artificial_analysis_finance_and_accounting_index",
  "artificial_analysis_strategy_and_ops_index",
  "artificial_analysis_legal_index",
  "artificial_analysis_healthcare_and_medical_index",
  "artificial_analysis_engineering_index",
  "artificial_analysis_economics_index",
] as const;

const AA_INDEX_KEYS = new Set<string>([
  "artificial_analysis_intelligence_index",
  "artificial_analysis_coding_index",
  "artificial_analysis_math_index",
  "intelligence_index",
  "coding_index",
  "math_index",
  "agentic_index",
  "cyber_index",
  "aa_progress_index",
  ...AA_CAPABILITY_INDEX_KEYS,
]);

/**
 * Intelligence Index v5 benchmarks published as 0–1 fractions (AA-Briefcase is
 * an Elo): those of v5.1, which replaced CritPt v2 with FrontierPhysics.
 */
export const AA_INDEX_V5_FRACTION_KEYS = [
  "terminalbench_v4_1", "frontiercode_2_0", "terminalbench_science", "hle_diamond", "frontierphysics",
  "automationbench_aa_v1_5", "gdp_pdf_v1_1",
] as const;

/** 0–1 benchmarks Artificial Analysis publishes outside the index itself, versions that left it included. */
export const AA_INDEX_PAGE_FRACTION_KEYS = [
  "critpt_v2_hard", "critpt_v2", "automationbench_aa", "gdp_pdf", "vials_aa_v2", "vials_aa", "harvey_lab_aa_v1_1", "harvey_lab_aa", "mlcr_aa", "healthbench", "healthbench_professional", "analyst_agent_aa",
  "enterprise_ops_gym_aa", "mka_aa", "calendarbench_aa", "inboxbench_aa", "atlas_finance_aa", "tinkerbench_aa",
] as const;

/** Epoch AI's own runs (FrontierMath v2, then its other evaluations), 0–1 fractions written by the catalogue refresh. */
export const EPOCH_FRACTION_KEYS = [
  "frontiermath_tiers_1_3", "frontiermath_tier_4",
  "epoch_gpqa_diamond", "epoch_otis_mock_aime", "epoch_simpleqa_verified", "epoch_chess_puzzles", "epoch_mirrorcode",
  "epoch_ebr_bench", "epoch_mystery_games", "epoch_furniture_assembly", "epoch_spireclimb",
] as const;

/** ARC Prize's own runs on its semi-private set, a 0–1 fraction written by the catalogue refresh. */
export const ARC_FRACTION_KEYS = ["arc_agi_2"] as const;

/** The Vals Index of Vals AI, a 0–1 fraction written by the catalogue refresh. */
export const VALS_FRACTION_KEYS = ["vals_index_v2"] as const;

/** Arena (LMArena) ratings from blind votes, written by the catalogue refresh; each reads within its own arena only. */
export const LMARENA_RATING_KEYS = ["lmarena_text", "lmarena_webdev", "lmarena_text_to_image", "lmarena_text_to_video"] as const;

/** Elo-rated benchmarks; every other text benchmark is a 0–1 fraction. */
export const ELO_BENCHMARK_KEYS = ["gdpval", "aa_briefcase", "code2video_aa", ...LMARENA_RATING_KEYS] as const;

export const TEXT_BENCHMARK_KEYS = new Set([
  ...AA_INDEX_V5_FRACTION_KEYS,
  ...EPOCH_FRACTION_KEYS,
  ...ARC_FRACTION_KEYS,
  ...VALS_FRACTION_KEYS,
  ...LMARENA_RATING_KEYS,
  ...AA_INDEX_PAGE_FRACTION_KEYS,
  "aa_briefcase",
  "code2video_aa",
  "mmlu_pro",
  "gpqa",
  "hle",
  "livecodebench",
  "scicode",
  "math_500",
  "aime",
  "aime_25",
  "aime25",
  "ifbench",
  "lcr",
  "terminalbench_hard",
  "terminalbench_v2_1",
  "terminalbench_v4_0",
  "tau2",
  "tau_banking",
  "humaneval",
  "omniscience",
  "multilingual_aa",
  "mmmu_pro",
  "critpt",
  "gdpval",
  "gdpval_normalized",
  "apex_agents",
  "itbench_aa",
  "omniscience_non_hallucination",
  "frontiercode_v1_1",
]);

export const AA_MEDIA_BENCHMARK_DEFS = [
  {
    kind: "text_to_image",
    eloKey: "artificial_analysis_media_text_to_image_elo",
    rankKey: "artificial_analysis_media_text_to_image_rank",
    appearancesKey: "artificial_analysis_media_text_to_image_appearances",
    label: { fr: "Texte vers image ELO", en: "Text-to-image ELO" },
  },
  {
    kind: "image_editing",
    eloKey: "artificial_analysis_media_image_editing_elo",
    rankKey: "artificial_analysis_media_image_editing_rank",
    appearancesKey: "artificial_analysis_media_image_editing_appearances",
    label: { fr: "Édition d’image ELO", en: "Image editing ELO" },
  },
  {
    kind: "text_to_video",
    eloKey: "artificial_analysis_media_text_to_video_elo",
    rankKey: "artificial_analysis_media_text_to_video_rank",
    appearancesKey: "artificial_analysis_media_text_to_video_appearances",
    label: { fr: "Texte vers vidéo ELO", en: "Text-to-video ELO" },
  },
  {
    kind: "image_to_video",
    eloKey: "artificial_analysis_media_image_to_video_elo",
    rankKey: "artificial_analysis_media_image_to_video_rank",
    appearancesKey: "artificial_analysis_media_image_to_video_appearances",
    label: { fr: "Image vers vidéo ELO", en: "Image-to-video ELO" },
  },
  {
    kind: "text_to_speech",
    eloKey: "artificial_analysis_media_text_to_speech_elo",
    rankKey: "artificial_analysis_media_text_to_speech_rank",
    appearancesKey: "artificial_analysis_media_text_to_speech_appearances",
    label: { fr: "Texte vers voix ELO", en: "Text-to-speech ELO" },
  },
  {
    kind: "video_editing",
    eloKey: "artificial_analysis_media_video_editing_elo",
    rankKey: "artificial_analysis_media_video_editing_rank",
    appearancesKey: "artificial_analysis_media_video_editing_appearances",
    label: { fr: "Édition de vidéo ELO", en: "Video editing ELO" },
  },
  {
    kind: "music_vocals",
    eloKey: "artificial_analysis_media_music_vocals_elo",
    rankKey: "artificial_analysis_media_music_vocals_rank",
    appearancesKey: "artificial_analysis_media_music_vocals_appearances",
    label: { fr: "Musique chantée ELO", en: "Music with vocals ELO" },
  },
  {
    kind: "music_instrumental",
    eloKey: "artificial_analysis_media_music_instrumental_elo",
    rankKey: "artificial_analysis_media_music_instrumental_rank",
    appearancesKey: "artificial_analysis_media_music_instrumental_appearances",
    label: { fr: "Musique instrumentale ELO", en: "Instrumental music ELO" },
  },
] as const;

/**
 * Artificial Analysis speech measurements that are scores, not arena Elos:
 * 0–1 fractions. AA-WER is an error rate, so the lowest is the best.
 */
export const AA_SPEECH_SCORE_DEFS = [
  {
    kind: "speech_to_text",
    key: "artificial_analysis_media_speech_to_text_wer",
    shortLabel: "AA-WER",
    lowerIsBetter: true,
    label: { fr: "AA-WER (mots mal transcrits)", en: "AA-WER (words transcribed wrongly)" },
  },
  {
    kind: "speech_to_speech",
    key: "artificial_analysis_media_speech_to_speech_bba",
    shortLabel: "Big Bench Audio",
    lowerIsBetter: false,
    label: { fr: "Raisonnement vocal (Big Bench Audio)", en: "Speech reasoning (Big Bench Audio)" },
  },
  {
    kind: "speech_to_speech",
    key: "artificial_analysis_media_speech_to_speech_fdb",
    shortLabel: "Full Duplex Bench",
    lowerIsBetter: false,
    label: { fr: "Dynamique de conversation (Full Duplex Bench)", en: "Conversational dynamics (Full Duplex Bench)" },
  },
  {
    kind: "speech_to_speech",
    key: "artificial_analysis_media_speech_to_speech_tau_voice",
    shortLabel: "τ-Voice",
    lowerIsBetter: false,
    label: { fr: "Tâches d'agent vocal (τ-Voice)", en: "Voice agent tasks (τ-Voice)" },
  },
] as const;

/**
 * Scores of the leaderboards that rank a kind of model on their own page,
 * written by the catalogue refresh as 0–1 fractions: MTEB's mean over the
 * tasks of a benchmark, Open ASR's average word error rate over a table.
 */
export const LEADERBOARD_SCORE_DEFS = [
  {
    key: "mteb_multilingual",
    shortLabel: "MTEB",
    lowerIsBetter: false,
    label: { fr: "MTEB multilingue (moyenne des tâches)", en: "MTEB Multilingual (mean over tasks)" },
  },
  {
    key: "mteb_english",
    shortLabel: "MTEB (eng)",
    lowerIsBetter: false,
    label: { fr: "MTEB anglais (moyenne des tâches)", en: "MTEB English (mean over tasks)" },
  },
  {
    key: "mteb_retrieval_english",
    shortLabel: "RTEB (eng)",
    lowerIsBetter: false,
    label: { fr: "RTEB anglais, recherche (moyenne des tâches)", en: "RTEB English, retrieval (mean over tasks)" },
  },
  {
    // MTEB a retiré la version bêta : la clé ne sert qu'aux scores déjà en cache.
    key: "mteb_retrieval",
    shortLabel: "RTEB (beta)",
    lowerIsBetter: false,
    label: { fr: "RTEB bêta, recherche (moyenne des tâches)", en: "RTEB beta, retrieval (mean over tasks)" },
  },
  {
    key: "open_asr_english_wer",
    shortLabel: "Open ASR",
    lowerIsBetter: true,
    label: { fr: "Open ASR anglais (mots mal transcrits)", en: "Open ASR English (words transcribed wrongly)" },
  },
  {
    key: "open_asr_multilingual_wer",
    shortLabel: "Open ASR (multi)",
    lowerIsBetter: true,
    label: { fr: "Open ASR multilingue (mots mal transcrits)", en: "Open ASR Multilingual (words transcribed wrongly)" },
  },
  {
    key: "open_asr_longform_wer",
    shortLabel: "Open ASR (long)",
    lowerIsBetter: true,
    label: { fr: "Open ASR audio long (mots mal transcrits)", en: "Open ASR long-form (words transcribed wrongly)" },
  },
  {
    key: "open_tts_english_wer",
    shortLabel: "Open TTS",
    lowerIsBetter: true,
    label: { fr: "Open TTS anglais (mots mal prononcés)", en: "Open TTS English (words spoken wrongly)" },
  },
] as const;

/** Every score a source publishes as a 0–1 fraction of its own, for the lists and comparisons that show one per model. */
export const SOURCE_SCORE_DEFS = [...AA_SPEECH_SCORE_DEFS, ...LEADERBOARD_SCORE_DEFS] as const;

const LEADERBOARD_SCORE_KEYS: ReadonlySet<string> = new Set(LEADERBOARD_SCORE_DEFS.map((def) => def.key));

/** Benchmarks published as 0–1 fractions, in display order. */
export const FRACTION_BENCHMARK_KEYS = [
  ...AA_INDEX_V5_FRACTION_KEYS,
  ...EPOCH_FRACTION_KEYS,
  ...ARC_FRACTION_KEYS,
  ...VALS_FRACTION_KEYS,
  "mmlu_pro", "gpqa", "hle", "livecodebench", "scicode", "math_500", "aime", "aime_25",
  "ifbench", "lcr", "terminalbench_hard", "terminalbench_v2_1", "terminalbench_v4_0", "tau2", "tau_banking",
  "humaneval", "omniscience", "multilingual_aa", "mmmu_pro", "critpt", "gdpval_normalized",
  "apex_agents", "itbench_aa", "omniscience_non_hallucination", "frontiercode_v1_1",
  ...AA_INDEX_PAGE_FRACTION_KEYS,
] as const;

export function createEmptyEvaluations(): Evaluations {
  return {
    artificial_analysis_intelligence_index: null,
    artificial_analysis_coding_index: null,
    artificial_analysis_math_index: null,
    mmlu_pro: null,
    gpqa: null,
    hle: null,
    livecodebench: null,
    scicode: null,
    math_500: null,
    aime: null,
    aime_25: null,
    ifbench: null,
    lcr: null,
    terminalbench_hard: null,
    terminalbench_v2_1: null,
    tau2: null,
    tau_banking: null,
  };
}

export function numericEval(
  evaluations: Evaluations,
  key: string,
): number | null {
  const value = evaluations[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function hasEvaluationValue(
  evaluations: Evaluations,
  keys: Iterable<string>,
): boolean {
  for (const key of keys) {
    if (numericEval(evaluations, key) !== null) return true;
  }
  return false;
}

function isTextBenchmarkKey(key: string): boolean {
  return AA_INDEX_KEYS.has(key) || TEXT_BENCHMARK_KEYS.has(key);
}

export function outputModalities(model: LLMModel): Set<string> {
  const modalities = new Set<string>();
  for (const modality of model.openrouter_output_modalities ?? []) {
    modalities.add(modality);
  }
  if (model.output_modality_text) modalities.add("text");
  if (model.output_modality_image) modalities.add("image");
  // A transcription model writes text from speech. Caches written before this
  // was told apart flag it as speaking: only a source naming speech counts.
  if (model.output_modality_speech && !modalities.has("transcription")) modalities.add("speech");
  if (model.output_modality_video) modalities.add("video");
  return modalities;
}

export function inputModalities(model: LLMModel): Set<string> {
  const modalities = new Set<string>();
  for (const modality of model.openrouter_input_modalities ?? []) {
    modalities.add(modality);
  }
  if (model.input_modality_text) modalities.add("text");
  if (model.input_modality_image) modalities.add("image");
  if (model.input_modality_speech) modalities.add("audio");
  if (model.input_modality_video) modalities.add("video");
  return modalities;
}

/** Whether a source measured the model as a text model: an Artificial Analysis index or a text benchmark. */
export function hasTextBenchmarks(model: LLMModel): boolean {
  return hasEvaluationValue(model.evaluations, [...AA_INDEX_KEYS, ...TEXT_BENCHMARK_KEYS]);
}

export function isTextOutputModel(model: LLMModel): boolean {
  const output = outputModalities(model);
  if (output.size > 0) return output.has("text");
  return hasEvaluationValue(model.evaluations, [
    ...AA_INDEX_KEYS,
    ...TEXT_BENCHMARK_KEYS,
  ]);
}

const OPEN_WEIGHT_LICENSES = new Set([
  "apache-2.0",
  "mit",
  "bsd-2-clause",
  "bsd-3-clause",
  "cc-by-4.0",
  "cc-by-sa-4.0",
  "cc0-1.0",
  "openrail",
  "bigscience-openrail-m",
  "creativeml-openrail-m",
  "gemma",
  "llama2",
  "llama3",
  "llama3.1",
  "llama3.2",
  "llama3.3",
  "qwen-research",
]);

export function isOpenWeightsModel(
  model: Pick<LLMModel, "is_open_weights" | "huggingface_official" | "huggingface_url" | "huggingface_license">,
): boolean {
  if (model.is_open_weights === true) return true;
  if (model.huggingface_official === true && Boolean(model.huggingface_url)) return true;
  const license = model.huggingface_license?.trim().toLowerCase();
  if (license && OPEN_WEIGHT_LICENSES.has(license)) return true;
  return false;
}

export function getPrimaryCategory(model: LLMModel): ModelPrimaryCategory {
  const output = outputModalities(model);
  if (output.has("text")) return "text";
  if (output.has("image")) return "image";
  if (output.has("video")) return "video";
  if (output.has("music")) return "music";
  if (output.has("audio") || output.has("speech")) return "audio";
  if (output.has("transcription")) return "transcription";
  if (output.has("embeddings")) return "embeddings";
  if (output.has("rerank")) return "rerank";
  if (output.has("decisions")) return "decisions";

  const input = inputModalities(model);
  if (input.has("image")) return "image";
  if (input.has("video")) return "video";
  if (input.has("audio") || input.has("speech")) return "audio";

  return isTextOutputModel(model) ? "text" : "unknown";
}

export function textMetricValue(
  model: LLMModel,
  key: keyof Evaluations | string,
): number | null {
  if (!isTextOutputModel(model)) return null;
  return numericEval(model.evaluations, String(key));
}

export function hasAAIndexBenchmarks(model: LLMModel): boolean {
  return isTextOutputModel(model) && hasEvaluationValue(model.evaluations, [
    "artificial_analysis_intelligence_index",
    "artificial_analysis_coding_index",
    "artificial_analysis_math_index",
    "agentic_index",
  ]);
}

function hasStandardTextBenchmarks(model: LLMModel): boolean {
  return isTextOutputModel(model) && hasEvaluationValue(model.evaluations, TEXT_BENCHMARK_KEYS);
}

export function mediaBenchmarkValues(model: LLMModel) {
  return AA_MEDIA_BENCHMARK_DEFS
    .map((def) => {
      const elo = numericEval(model.evaluations, def.eloKey);
      if (elo === null) return null;
      return {
        ...def,
        elo,
        rank: numericEval(model.evaluations, def.rankKey),
        appearances: numericEval(model.evaluations, def.appearancesKey),
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null);
}

export function speechScoreValues(model: LLMModel) {
  return AA_SPEECH_SCORE_DEFS.flatMap((def) => {
    const value = numericEval(model.evaluations, def.key);
    return value === null ? [] : [{ ...def, value }];
  });
}

export function leaderboardScoreValues(model: LLMModel) {
  return LEADERBOARD_SCORE_DEFS.flatMap((def) => {
    const value = numericEval(model.evaluations, def.key);
    return value === null ? [] : [{ ...def, value }];
  });
}

/** A model's scores outside the text benchmarks, Artificial Analysis's first. */
export function sourceScoreValues(model: LLMModel) {
  return [...speechScoreValues(model), ...leaderboardScoreValues(model)];
}

export function hasMediaBenchmarks(model: LLMModel): boolean {
  return mediaBenchmarkValues(model).length > 0 || sourceScoreValues(model).length > 0;
}

export function hasPricingData(model: LLMModel): boolean {
  const pricing = model.pricing;
  return Boolean(
    pricing.price_1m_blended_3_to_1 != null ||
    pricing.price_1m_input_tokens != null ||
    pricing.price_1m_output_tokens != null ||
    pricing.price_1m_cache_write_tokens != null ||
    pricing.price_1m_reasoning_tokens != null ||
    pricing.price_web_search != null ||
    pricing.price_1m_cache_hit_tokens != null ||
    pricing.price_1m_blended_7_2_1 != null ||
    (pricing.openrouter_display_prices?.length ?? 0) > 0,
  );
}

export function capabilityIndexValues(model: LLMModel) {
  return AA_CAPABILITY_INDEX_KEYS.flatMap((key) => {
    const value = textMetricValue(model, key);
    return value == null ? [] : [{ key, value }];
  });
}

export function hasAnyBenchmarkData(model: LLMModel): boolean {
  return (
    hasAAIndexBenchmarks(model) ||
    textMetricValue(model, "cyber_index") !== null ||
    capabilityIndexValues(model).length > 0 ||
    hasStandardTextBenchmarks(model) ||
    hasMediaBenchmarks(model) ||
    applicableExtraBenchmarkEntries(model).length > 0
  );
}

function hasPerformanceData(model: LLMModel): boolean {
  return Boolean(
    model.median_output_tokens_per_second != null ||
    model.median_time_to_first_token_seconds != null ||
    model.median_time_to_first_answer_token != null ||
    model.end_to_end_response_time_seconds != null,
  );
}

/**
 * Model pages fully measured: an Intelligence Index score, measured
 * performance and a price per token (blended, or else the output or input
 * price, which Artificial Analysis publishes for models it no longer blends).
 * lib/model-indexing.ts indexes all of them, then the most used of the rest.
 */
export function shouldIndexModelPage(model: LLMModel): boolean {
  const { price_1m_blended_3_to_1: blended, price_1m_output_tokens: output, price_1m_input_tokens: input } = model.pricing;
  const price = [blended, output, input].find((value) => typeof value === "number" && Number.isFinite(value) && value >= 0);
  return (
    textMetricValue(model, "artificial_analysis_intelligence_index") !== null &&
    hasPerformanceData(model) &&
    price !== undefined
  );
}

export function applicableExtraBenchmarkEntries(model: LLMModel) {
  return Object.entries(model.evaluations)
    .filter(([key, value]) => {
      if (value === null || value === undefined) return false;
      if (AA_INDEX_KEYS.has(key) || TEXT_BENCHMARK_KEYS.has(key)) return false;
      if (key.startsWith("artificial_analysis_media_")) return false;
      if (LEADERBOARD_SCORE_KEYS.has(key)) return false;
      if (isTextBenchmarkKey(key) && !isTextOutputModel(model)) return false;
      return typeof value === "number" && Number.isFinite(value);
    })
    .sort(([a], [b]) => a.localeCompare(b));
}
