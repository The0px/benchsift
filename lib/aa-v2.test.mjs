import assert from "node:assert/strict";
import { required } from "./test-fixtures.ts";
import test from "node:test";
import { createEmptyEvaluations } from "./model-metrics.ts";

const {
  collectAAPaginatedData,
  normaliseAAV2LanguageModel,
  normaliseAAV2LanguageModels,
  normaliseCachedEvaluations,
  refreshedPerformance,
} = await import("./aa-v2.ts");

test("collects every page from the paginated V2 language model endpoint", async () => {
  /** @type {string[]} */
  const requested = [];
  const rows = await collectAAPaginatedData(
    "/language/models/free?prompt_type=long",
    {
      data: ["page-1"],
      pagination: {
        page: 1,
        page_size: 1,
        total_pages: 3,
        has_more: true,
      },
    },
    async (endpoint) => {
      requested.push(endpoint);
      const page = Number(new URL(endpoint, "https://example.com").searchParams.get("page"));
      return {
        data: [`page-${page}`],
        pagination: {
          page,
          page_size: 1,
          total_pages: 3,
          has_more: page < 3,
        },
      };
    },
  );

  assert.deepEqual(rows, ["page-1", "page-2", "page-3"]);
  assert.deepEqual(requested, [
    "/language/models/free?prompt_type=long&page=2",
    "/language/models/free?prompt_type=long&page=3",
  ]);
});

test("rejects invalid V2 pagination metadata instead of returning a partial catalogue", async () => {
  await assert.rejects(
    collectAAPaginatedData(
      "/language/models/free",
      {
        data: [],
        pagination: {
          page: 0,
          page_size: 200,
          total_pages: 2,
          has_more: true,
        },
      },
      async () => ({ data: [] }),
    ),
    /invalid pagination metadata/,
  );
});

test("normalises the nested Artificial Analysis V2 language model schema", () => {
  const model = normaliseAAV2LanguageModel({
    id: "36f73aaf-d38a-4b56-a2b3-d04d17186910",
    name: "gpt-oss-20B (high)",
    slug: "gpt-oss-20b",
    release_date: "2025-08-05",
    model_creator: {
      id: "e67e56e3-15cd-43db-b679-da4660a69f41",
      name: "OpenAI",
      slug: "open-ai",
    },
    reasoning_model: true,
    evaluations: {
      artificial_analysis_intelligence_index: 24.5,
      artificial_analysis_coding_index: 18.5,
      artificial_analysis_agentic_index: 27.6,
      gpqa_diamond: 0.69,
      aa_lcr: 0.31,
      aa_omniscience_accuracy: 0.16,
      aa_omniscience_index: -63.92,
      tau2_telecom: 0.6,
      artificial_analysis_multilingual_index: 0.8,
      unavailable_metric: null,
    },
    artificial_analysis_intelligence_index_cost: {
      total_cost: 20.69,
      cost_per_task: { total_cost: 0.32 },
    },
    artificial_analysis_intelligence_index_token_counts: {
      output_tokens: 61_344_686,
    },
    pricing: {
      price_1m_blended_3_to_1: 0.09,
      price_1m_blended_7_to_2_to_1: 0.04,
      price_1m_input_tokens: 0.06,
      price_1m_output_tokens: 0.2,
      price_1m_cache_hit_tokens: 0.015,
      price_1m_cache_write_tokens: 0.075,
    },
    performance: {
      median_output_tokens_per_second: 296.47,
      median_time_to_first_token_seconds: 0.65,
      median_time_to_first_answer_token_seconds: 7.4,
      median_end_to_end_response_time_seconds: 9.09,
    },
    performance_v3: {
      mean_output_tokens_per_second: 251.3,
      mean_time_to_first_token_seconds: 0.71,
      mean_time_to_first_answer_token_seconds: 6.8,
    },
    context_window_tokens: 131_072,
    parameters: { total: 21, active: 4 },
    modalities: {
      input: { text: true, image: false, video: false, speech: false },
      output: { text: true, image: false, video: false, speech: false },
    },
    licensing: { is_open_weights: true },
    huggingface_url: "https://huggingface.co/openai/gpt-oss-20b",
    openrouter_api_id: "openai/gpt-oss-20b",
  });

  assert.ok(model);
  assert.deepEqual(model.model_creator, {
    id: "e67e56e3-15cd-43db-b679-da4660a69f41",
    name: "OpenAI",
    slug: "open-ai",
  });
  assert.equal(model.evaluations.agentic_index, 27.6);
  assert.equal(model.evaluations.gpqa, 0.69);
  assert.equal(model.evaluations.lcr, 0.31);
  assert.equal(model.evaluations.omniscience, 0.16);
  assert.equal(model.evaluations.aa_omniscience_index, -63.92);
  assert.equal(model.evaluations.tau2, 0.6);
  assert.equal(model.evaluations.multilingual_aa, 0.8);
  assert.equal(model.evaluations.artificial_analysis_agentic_index, undefined);
  assert.equal(model.evaluations.unavailable_metric, null);
  assert.equal(model.pricing.price_1m_blended_7_2_1, 0.04);
  assert.equal(model.median_output_tokens_per_second, 251.3);
  assert.equal(model.median_time_to_first_answer_token, 6.8);
  assert.equal(model.end_to_end_response_time_seconds, 9.09);
  assert.equal(model.total_parameters_b, 21);
  assert.equal(model.active_parameters_b, 4);
  assert.equal(model.is_open_weights, true);
  assert.equal(model.intelligence_index_tokens, 61_344_686);
  assert.equal(model.intelligence_index_cost_usd, 20.69);
  assert.equal(model.intelligence_index_cost_per_task_usd, 0.32);
  assert.equal(model.openrouter_api_id, "openai/gpt-oss-20b");
});

test("keeps unavailable Free-tier fields missing and drops malformed rows", () => {
  const models = normaliseAAV2LanguageModels([
    {
      id: "free-model-id",
      name: "Free Model",
      slug: "free-model",
      model_creator: { id: "creator-id", name: "Z.AI" },
      evaluations: {},
      pricing: {},
      performance: {},
    },
    {
      id: "missing-slug",
      name: "Malformed",
      model_creator: { name: "Example" },
    },
  ]);

  assert.equal(models.length, 1);
  assert.equal(models[0].model_creator.slug, "zai");
  assert.equal(models[0].release_date, null);
  assert.equal(models[0].context_window_tokens, undefined);
  assert.equal(models[0].is_open_weights, undefined);
  assert.equal(models[0].median_output_tokens_per_second, null);
});

/** @param {object} overrides */
const v3Model = (overrides) => normaliseAAV2LanguageModel({
  id: "v3-id",
  name: "Example 3",
  slug: "example-3",
  model_creator: { id: "creator", name: "Example AI", slug: "example" },
  evaluations: {},
  pricing: {},
  performance: {
    median_output_tokens_per_second: 140.2,
    median_time_to_first_token_seconds: 0.9,
    median_time_to_first_answer_token_seconds: 12.5,
    median_end_to_end_response_time_seconds: 16.1,
  },
  ...overrides,
});

test("maps the V2 evaluation keys that differ from the catalogue keys", () => {
  const model = v3Model({
    evaluations: {
      aa_briefcase_elo: 1785.18,
      frontiercode_v2_0: 0.4876,
      frontiercode_v1_1: 0.5621,
      mlcr_overall: 0.2778,
      critpt_v2_hard: 0,
    },
  });
  assert.ok(model != null);
  assert.equal(model.evaluations.aa_briefcase, 1785.18);
  assert.equal(model.evaluations.frontiercode_2_0, 0.4876);
  assert.equal(model.evaluations.frontiercode_v1_1, 0.5621);
  assert.equal(model.evaluations.mlcr_aa, 0.2778);
  assert.equal(model.evaluations.critpt_v2_hard, 0);
  assert.equal(model.evaluations.aa_briefcase_elo, undefined);
  assert.equal(model.evaluations.frontiercode_v2_0, undefined);
  assert.equal(model.evaluations.mlcr_overall, undefined);
});

test("names the version AA runs and leaves out what is no benchmark score", () => {
  const { evaluations } = required(v3Model({
    evaluations: {
      automationbench_aa: 0.82,
      gdp_pdf: 0.476,
      // No version stated: the evaluation page supplies VIALS-AA v2.
      vials_aa: 0.67,
      harvey_lab_aa_v1_1: 0.175,
      apex_agents_aa: 0.4,
      aa_analyst_agent: 0.3875,
      code2video_aa_elo: 1535.57,
      mka_climb_wsr: 0.558,
      atlas_finance_aa: 0.2933,
      atlas_finance_aa_rubric_score: 0.6,
      artificial_analysis_openness_index: 33,
      artificial_analysis_cyber_index: 36,
      artificial_analysis_cyber_index_refusal_rate: 0,
      cwe_bench_aa: 0.56,
      deepsecbench_aa_refusal_rate: 0,
      aa_personalitybench_slop_index: 40,
    },
  }));
  const sent = Object.fromEntries(Object.entries(evaluations).filter(([, value]) => value !== null));
  assert.deepEqual(sent, {
    automationbench_aa_v1_5: 0.82,
    gdp_pdf_v1_1: 0.476,
    harvey_lab_aa_v1_1: 0.175,
    apex_agents: 0.4,
    analyst_agent_aa: 0.3875,
    code2video_aa: 1535.57,
    mka_aa: 0.558,
    atlas_finance_aa: 0.2933,
  });
});

test("cached evaluations move to today's keys, never over a value already there", () => {
  assert.deepEqual(
    normaliseCachedEvaluations({ ...createEmptyEvaluations(), hle: 0.4, apex_agents_aa: 0.4, mka_climb_wsr: 0.5, mka_aa: 0, cwe_bench_aa: 0.5, automationbench_aa: 0.7 }),
    { ...createEmptyEvaluations(), hle: 0.4, apex_agents: 0.4, mka_aa: 0, automationbench_aa: 0.7 },
  );
  const current = { ...createEmptyEvaluations(), hle: 0.4, lmarena_text: 1500 };
  assert.equal(normaliseCachedEvaluations(current), current);
});

test("reads Performance Benchmarking v3 means when AA sends the block", () => {
  const model = v3Model({
    performance_v3: {
      mean_output_tokens_per_second: 62.36,
      time_per_task_seconds: 1907.94,
      mean_time_to_first_token_seconds: 3.45,
      mean_time_to_first_answer_token_seconds: 79.11,
      bucket_date: "2026-10-30",
    },
  });
  assert.ok(model != null);
  assert.equal(model.performance_version, 3);
  assert.equal(model.median_output_tokens_per_second, 62.36);
  assert.equal(model.median_time_to_first_token_seconds, 3.45);
  assert.equal(model.median_time_to_first_answer_token, 79.11);
  assert.equal(model.time_per_task_seconds, 1907.94);
  assert.equal(model.end_to_end_response_time_seconds, 16.1);

  const freeTier = v3Model({ performance_v3: { mean_output_tokens_per_second: 62.36 } });
  assert.ok(freeTier != null);
  assert.equal(freeTier.time_per_task_seconds, null);
});

const V3 = {
  mean_output_tokens_per_second: 62.36,
  time_per_task_seconds: 1907.94,
  mean_time_to_first_token_seconds: 3.45,
  mean_time_to_first_answer_token_seconds: 79.11,
  bucket_date: "2026-12-05",
};

test("reads v3 speed and latencies when AA sends performance as null", () => {
  const model = v3Model({ performance: null, performance_v3: V3 });
  assert.ok(model != null);
  assert.equal(model.performance_version, 3);
  assert.equal(model.median_output_tokens_per_second, 62.36);
  assert.equal(model.median_time_to_first_token_seconds, 3.45);
  assert.equal(model.median_time_to_first_answer_token, 79.11);
  assert.equal(model.time_per_task_seconds, 1907.94);
  // v3 publishes no 500-token response time, and the time per task is another measure.
  assert.equal(model.end_to_end_response_time_seconds, null);
});

test("leaves a null v3 block unavailable, with or without the earlier block", () => {
  const earlier = { median_output_tokens_per_second: 140.2, median_time_to_first_token_seconds: 0.9, median_time_to_first_answer_token_seconds: 12.5 };
  for (const performance of [null, undefined, earlier]) {
    const model = v3Model({ performance, performance_v3: null });
    assert.ok(model != null);
    assert.equal(model.median_output_tokens_per_second, null);
    assert.equal(model.median_time_to_first_token_seconds, null);
    assert.equal(model.median_time_to_first_answer_token, null);
    assert.equal(model.time_per_task_seconds, null);
    assert.equal(model.end_to_end_response_time_seconds, null);
  }
});

test("leaves the fields an incomplete v3 block lacks unavailable instead of the earlier medians", () => {
  // v3Model carries the earlier medians: 140.2 t/s, 0.9 s, 12.5 s.
  const model = v3Model({ performance_v3: { mean_output_tokens_per_second: 62.36, mean_time_to_first_token_seconds: null, mean_time_to_first_answer_token_seconds: "n/a" } });
  assert.ok(model != null);
  assert.equal(model.median_output_tokens_per_second, 62.36);
  assert.equal(model.median_time_to_first_token_seconds, null);
  assert.equal(model.median_time_to_first_answer_token, null);
  assert.equal(model.time_per_task_seconds, null);

  const withoutEarlier = v3Model({ performance: null, performance_v3: { ...V3, mean_time_to_first_token_seconds: undefined } });
  assert.ok(withoutEarlier != null);
  assert.equal(withoutEarlier.median_time_to_first_token_seconds, null);
  assert.equal(withoutEarlier.median_output_tokens_per_second, 62.36);
});

test("never reads the earlier medians, even when the response has no v3 key", () => {
  const model = v3Model({});
  assert.ok(model != null);
  assert.equal(model.median_output_tokens_per_second, null);
  assert.equal(model.median_time_to_first_token_seconds, null);
  assert.equal(model.median_time_to_first_answer_token, null);
  assert.equal(model.time_per_task_seconds, null);
  // The 500-token response time has no v3 counterpart: it is read while AA still sends it.
  assert.equal(model.end_to_end_response_time_seconds, 16.1);
});

test("a refreshed model takes no speed or latency from its earlier cache", () => {
  const cached = { ...v3Model({}), median_output_tokens_per_second: 140.2, median_time_to_first_token_seconds: 0.9, median_time_to_first_answer_token: 12.5, end_to_end_response_time_seconds: 16.1, performance_version: undefined };
  const fresh = v3Model({ performance: null, performance_v3: { mean_output_tokens_per_second: 62.36 } });
  // The catalogue fills a refreshed model's gaps from its cache, then lets the refresh decide these.
  assert.ok(fresh);
  const merged = { ...cached, ...refreshedPerformance(fresh) };
  assert.equal(merged.median_output_tokens_per_second, 62.36);
  assert.equal(merged.median_time_to_first_token_seconds, null);
  assert.equal(merged.median_time_to_first_answer_token, null);
  assert.equal(merged.end_to_end_response_time_seconds, null);
  assert.equal(merged.time_per_task_seconds, null);
  assert.equal(merged.performance_version, 3);
});
