import assert from "node:assert/strict";
import { testModel } from "./test-fixtures.ts";
import test from "node:test";
import * as logic from "./model-grid-logic.ts";
import { buildHomeCatalogData } from "./home-catalog.ts";
import * as metrics from "./model-metrics.ts";

/** @param {string} slug */
function model(slug, overrides = {}) {
  return testModel({ slug, model_creator: { slug: "test", name: "Test Lab" }, output_modality_text: true, ...overrides });
}

/** @param {string} slug */
function home(slug, evaluations = {}) {
  return buildHomeCatalogData([model(slug, { evaluations })]).models[0];
}

test("filters normal rankings, search tokens, weight access, and output kinds", () => {
  const ranked = { ...home("ranked"), benchsift_score: 70 };
  const missing = home("missing");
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
  assert.equal(buildHomeCatalogData([speech]).models[0].kind, "tts");
  assert.equal(metrics.getPrimaryCategory(speech), "audio");
});

test("ranks Math by FrontierMath Tiers 1–3 and Coding by FrontierCode 2.0, never by the frozen AA indices", () => {
  const models = [
    home("lower-math", { frontiermath_tiers_1_3: 0.61, frontiercode_2_0: 0.45 }),
    home("aa-index-only", { artificial_analysis_math_index: 99, artificial_analysis_coding_index: 80 }),
    home("higher-math", { frontiermath_tiers_1_3: 0.87, frontiercode_2_0: 0 }),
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

test("the home ranking sends only the measurements it displays and keeps measured zeroes", () => {
  const source = model("example", {
    release_date: "2026-03-01",
    evaluations: {
      artificial_analysis_intelligence_index: 68,
      artificial_analysis_coding_index: 82,
      artificial_analysis_math_index: 75,
      agentic_index: 55,
      frontiercode_2_0: 0,
      frontiermath_tiers_1_3: null,
      cyber_index: 41,
      artificial_analysis_media_text_to_image_elo: 1200,
    },
  });
  const { models: [row], latestModels } = buildHomeCatalogData([source]);
  assert.deepEqual(row.evaluations, {
    frontiercode_2_0: 0,
    cyber_index: 41,
    artificial_analysis_media_text_to_image_elo: 1200,
  });
  assert.equal(logic.normalRankingValue(row, "coding"), 0);
  assert.equal(logic.normalRankingValue(row, "math"), null);
  assert.equal(logic.normalRankingValue(row, "image"), 1200);
  assert.equal(source.evaluations.artificial_analysis_intelligence_index, 68);
  assert.deepEqual(latestModels.map((entry) => entry.slug), ["example"]);
});

test("groups OpenRouter decision models in their own category", () => {
  const decision = model("jev-1-13", {
    output_modality_text: false,
    input_modality_text: true,
    openrouter_input_modalities: ["text"],
    openrouter_output_modalities: ["decisions"],
  });
  const chat = model("chat-model", { openrouter_output_modalities: ["text"] });

  const { models } = buildHomeCatalogData([decision, chat]);
  assert.deepEqual(models.map((row) => row.kind ?? "text"), ["decisions", "text"]);
  assert.equal(metrics.getPrimaryCategory(decision), "decisions");
  assert.equal(metrics.isTextOutputModel(decision), false);
});

test("every kind of model has its own rankings, and an error rate ranks the lowest first", () => {
  const models = [
    home("careless", { artificial_analysis_media_speech_to_text_wer: 0.09 }),
    home("careful", { artificial_analysis_media_speech_to_text_wer: 0.02 }),
    home("painter", { artificial_analysis_media_text_to_image_elo: 1200 }),
    home("sketcher", { artificial_analysis_media_text_to_image_elo: 1000 }),
  ];
  /** @param {logic.NormalRankingKey} ranking */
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
  for (const ranking of Object.keys(logic.MEDIA_RANKING_KEYS)) assert.ok(listed.some((key) => key === ranking));
});

test("tells transcription, speech synthesis and voice conversation apart", () => {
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
  const { models } = buildHomeCatalogData([transcriber, reader, talker]);
  assert.deepEqual(models.map((row) => row.kind), ["stt", "tts", "voice"]);
  assert.equal(metrics.getPrimaryCategory(talker), "audio");
});

test("the home page lists the latest releases in order and skips undated or invalid entries", () => {
  const { latestModels } = buildHomeCatalogData([
    model("older", { release_date: "2026-01-02" }),
    model("undated"),
    model("invalid", { release_date: "nope" }),
    model("newer", { release_timestamp: "2026-03-01T10:00:00Z" }),
  ]);
  assert.deepEqual(latestModels.map((row) => row.slug), ["newer", "older"]);
  assert.deepEqual(buildHomeCatalogData([model("undated")]).latestModels, []);
});

test("the Special tab lists restricted models, newest first, and ranks none", () => {
  /** @param {string} slug @param {string} [release_date] */
  const restricted = (slug, release_date) => ({ ...home(slug), access_restriction: /** @type {const} */ ("limited_access"), release_date });
  const rows = [restricted("old", "2026-01-01"), home("open"), restricted("new", "2026-06-01"), restricted("undated")];
  const listed = logic.sortHomeModels(rows.filter((row) => logic.hasNormalRankingValue(row, "special")), "special");
  assert.deepEqual(listed.map(({ slug }) => slug), ["new", "old", "undated"]);
  assert.equal(logic.rankingKind("special"), "text");
});
