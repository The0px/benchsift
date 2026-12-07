import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

import { createServer } from "vite";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
let server;
let logic;

before(async () => {
  server = await createServer({
    configFile: false,
    root: projectRoot,
    logLevel: "silent",
    resolve: { alias: { "@": projectRoot } },
    server: { middlewareMode: true },
  });
  logic = await server.ssrLoadModule("/lib/model-grid-logic.ts");
});

after(async () => {
  await server?.close();
});

function model(slug, overrides = {}) {
  return {
    id: slug,
    name: slug,
    slug,
    release_date: null,
    model_creator: { id: "test", name: "Test Lab", slug: "test" },
    evaluations: {
      artificial_analysis_intelligence_index: null,
      artificial_analysis_coding_index: null,
      artificial_analysis_math_index: null,
    },
    pricing: {
      price_1m_blended_3_to_1: null,
      price_1m_input_tokens: null,
      price_1m_output_tokens: null,
    },
    median_output_tokens_per_second: null,
    median_time_to_first_token_seconds: null,
    median_time_to_first_answer_token: null,
    output_modality_text: true,
    ...overrides,
  };
}

test("sorts advanced metrics in the expected direction and keeps missing values last", () => {
  const models = [
    model("middle", {
      evaluations: { artificial_analysis_intelligence_index: 50 },
      median_time_to_first_token_seconds: 2,
    }),
    model("missing"),
    model("best", {
      evaluations: { artificial_analysis_intelligence_index: 80 },
      median_time_to_first_token_seconds: 0.5,
    }),
  ];

  assert.deepEqual(
    logic.sortAdvancedModels(models, "intelligence").map(({ slug }) => slug),
    ["best", "middle", "missing"],
  );
  assert.deepEqual(
    logic.sortAdvancedModels(models, "ttft").map(({ slug }) => slug),
    ["best", "middle", "missing"],
  );
});

test("reverses any sort while keeping missing values last and ties stable", () => {
  const models = [
    model("b-tie", { name: "B tie", evaluations: { artificial_analysis_intelligence_index: 40 }, median_output_tokens_per_second: 100 }),
    model("none", { name: "None" }),
    model("slow", { name: "Slow", median_output_tokens_per_second: 20 }),
    model("a-tie", { name: "A tie", evaluations: { artificial_analysis_intelligence_index: 60 }, median_output_tokens_per_second: 100 }),
  ];
  assert.deepEqual(
    logic.sortAdvancedModels(models, "speed").map(({ slug }) => slug),
    ["a-tie", "b-tie", "slow", "none"],
  );
  assert.deepEqual(
    logic.sortAdvancedModels(models, "speed", "asc").map(({ slug }) => slug),
    ["slow", "a-tie", "b-tie", "none"],
  );
  assert.deepEqual(
    logic.sortAdvancedModels(models, "name", "desc").map(({ slug }) => slug),
    ["slow", "none", "b-tie", "a-tie"],
  );
  assert.equal(logic.DEFAULT_SORT_DIRECTION.price, "asc");
  assert.equal(logic.advancedSortValue(models[1], "speed"), null);
});

test("uses display pricing as the fallback for price sorting", () => {
  const models = [
    model("display", {
      pricing: {
        price_1m_blended_3_to_1: null,
        openrouter_display_prices: [
          { label: "A", price: 4, unit: "unit" },
          { label: "B", price: 2, unit: "unit" },
        ],
      },
    }),
    model("blended", {
      pricing: { price_1m_blended_3_to_1: 1 },
    }),
    model("missing"),
  ];

  assert.deepEqual(
    logic.sortAdvancedModels(models, "price").map(({ slug }) => slug),
    ["blended", "display", "missing"],
  );
  assert.deepEqual(
    logic.sortAdvancedModels(models, "price", "desc").map(({ slug }) => slug),
    ["display", "blended", "missing"],
  );
});

test("filters normal rankings, search tokens, weight access, and output categories", () => {
  const ranked = model("ranked", {
    evaluations: { artificial_analysis_intelligence_index: 70 },
  });
  const missing = model("missing");
  const speech = model("voice-model", {
    name: "Voice Model",
    model_creator: { id: "acme", name: "Acme Audio", slug: "acme" },
    output_modality_text: false,
    output_modality_speech: true,
  });

  assert.equal(logic.hasNormalRankingValue(ranked, "intelligence"), true);
  assert.equal(logic.hasNormalRankingValue(missing, "intelligence"), false);
  assert.equal(logic.matchesSearch(speech, "acme voice"), true);
  assert.equal(logic.matchesSearch(speech, "image"), false);
  assert.equal(logic.matchesWeightAccess(true, "all"), true);
  assert.equal(logic.matchesWeightAccess(true, "open"), true);
  assert.equal(logic.matchesWeightAccess(true, "closed"), false);
  assert.equal(logic.matchesWeightAccess(false, "closed"), true);
  assert.equal(logic.matchesCategory(speech, "audio"), true);
  assert.equal(logic.matchesCategory(speech, "image"), false);
});

test("ranks Math by FrontierMath Tiers 1–3 and Coding by FrontierCode 2.0, never by the frozen AA indices", () => {
  const models = [
    model("lower-math", {
      evaluations: { frontiermath_tiers_1_3: 0.61, frontiercode_2_0: 0.45 },
    }),
    model("aa-index-only", {
      evaluations: { artificial_analysis_math_index: 99, artificial_analysis_coding_index: 80 },
    }),
    model("higher-math", {
      evaluations: { frontiermath_tiers_1_3: 0.87, frontiercode_2_0: 0 },
    }),
  ];

  assert.equal(logic.hasNormalRankingValue(models[0], "math"), true);
  assert.equal(logic.hasNormalRankingValue(models[1], "math"), false);
  assert.equal(logic.hasNormalRankingValue(models[1], "coding"), false);
  assert.equal(logic.hasNormalRankingValue(models[2], "coding"), true, "a measured zero still ranks");
  assert.deepEqual(
    logic.sortHomeModels(models, "math").map(({ slug }) => slug),
    ["higher-math", "lower-math", "aa-index-only"],
  );
  assert.deepEqual(
    logic.sortHomeModels(models, "coding").map(({ slug }) => slug),
    ["lower-math", "higher-math", "aa-index-only"],
  );
});

test("groups OpenRouter decision models in their own category", async () => {
  const metrics = await server.ssrLoadModule("/lib/model-metrics.ts");
  const decision = model("jev-1-13", {
    output_modality_text: false,
    input_modality_text: true,
    openrouter_input_modalities: ["text"],
    openrouter_output_modalities: ["decisions"],
  });
  const chat = model("chat-model", { openrouter_output_modalities: ["text"] });

  assert.equal(logic.matchesCategory(decision, "decisions"), true);
  assert.equal(logic.matchesCategory(decision, "text"), false);
  assert.equal(logic.matchesCategory(chat, "decisions"), false);
  assert.equal(metrics.getPrimaryCategory(decision), "decisions");
  assert.equal(metrics.isTextOutputModel(decision), false);
});

test("advanced thresholds exclude models without the measured value", () => {
  const none = { minScore: null, maxPrice: null, minContext: null, minSpeed: null, reasoning: "all" };
  const cheap = model("cheap", {
    evaluations: { artificial_analysis_intelligence_index: 45 },
    pricing: { price_1m_blended_3_to_1: 0.8 },
    context_window_tokens: 200_000,
    median_output_tokens_per_second: 120,
    reasoning_model: true,
  });
  const unknown = model("unknown");
  assert.equal(logic.matchesThresholds(cheap, none), true);
  assert.equal(logic.matchesThresholds(unknown, none), true);
  assert.equal(logic.matchesThresholds(cheap, { ...none, minScore: 40, maxPrice: 1, minContext: 128_000, minSpeed: 100 }), true);
  assert.equal(logic.matchesThresholds(cheap, { ...none, minScore: 50 }), false);
  assert.equal(logic.matchesThresholds(unknown, { ...none, maxPrice: 1 }), false);
  assert.equal(logic.matchesThresholds(cheap, { ...none, reasoning: "no" }), false);
  assert.equal(logic.matchesThresholds(unknown, { ...none, reasoning: "no" }), true);
});

test("every kind of model has its own rankings, and an error rate ranks the lowest first", () => {
  const home = (slug, evaluations) => ({
    name: slug,
    slug,
    model_creator: { name: "Test Lab", slug: "test" },
    evaluations,
    pricing: {},
  });
  const models = [
    home("careless", { artificial_analysis_media_speech_to_text_wer: 0.09 }),
    home("careful", { artificial_analysis_media_speech_to_text_wer: 0.02 }),
    home("painter", { artificial_analysis_media_text_to_image_elo: 1200 }),
    home("sketcher", { artificial_analysis_media_text_to_image_elo: 1000 }),
  ];
  const ranked = (ranking) =>
    logic.sortHomeModels(models.filter((entry) => logic.hasNormalRankingValue(entry, ranking)), ranking).map(({ slug }) => slug);

  assert.deepEqual(ranked("stt"), ["careful", "careless"]);
  assert.deepEqual(ranked("image"), ["painter", "sketcher"]);
  // A model enters only the rankings it was measured for.
  assert.deepEqual(ranked("tts"), []);
  assert.equal(logic.isLowestFirstRanking("stt"), true);
  assert.equal(logic.isLowestFirstRanking("image"), false);

  assert.equal(logic.rankingKind("intelligence"), "text");
  assert.equal(logic.rankingKind("image_editing"), "image");
  assert.equal(logic.rankingKind("image_to_video"), "video");
  assert.equal(logic.rankingKind("stt"), "stt");
  assert.equal(logic.rankingKind("voice_agent"), "voice");
  // Each ranking belongs to exactly one kind.
  const listed = Object.values(logic.KIND_RANKINGS).flat();
  assert.equal(new Set(listed).size, listed.length);
  for (const ranking of Object.keys(logic.MEDIA_RANKING_KEYS)) assert.equal(listed.includes(ranking), true);
});

test("tells transcription, speech synthesis and voice conversation apart", async () => {
  const metrics = await server.ssrLoadModule("/lib/model-metrics.ts");
  // As written by caches from before transcription was told apart from speech.
  const transcriber = model("scribe", {
    output_modality_text: false,
    output_modality_speech: true,
    input_modality_speech: true,
    openrouter_input_modalities: ["audio"],
    openrouter_output_modalities: ["transcription"],
  });
  const reader = model("reader", {
    output_modality_text: false,
    output_modality_speech: true,
    input_modality_text: true,
    openrouter_input_modalities: ["text"],
    openrouter_output_modalities: ["speech"],
  });
  const talker = model("talker", {
    output_modality_text: false,
    output_modality_speech: true,
    input_modality_speech: true,
    openrouter_input_modalities: ["audio"],
    openrouter_output_modalities: ["speech"],
  });

  assert.equal(metrics.getPrimaryCategory(transcriber), "transcription");
  assert.equal(logic.matchesCategory(transcriber, "transcription"), true);
  assert.equal(logic.matchesCategory(transcriber, "speech"), false);
  assert.equal(logic.matchesCategory(transcriber, "voice"), false);
  assert.equal(logic.matchesCategory(reader, "speech"), true);
  assert.equal(logic.matchesCategory(reader, "voice"), false);
  assert.equal(logic.matchesCategory(talker, "voice"), true);
  assert.equal(metrics.getPrimaryCategory(talker), "audio");
});
