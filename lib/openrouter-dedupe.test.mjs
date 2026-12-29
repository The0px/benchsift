import assert from "node:assert/strict";
import { testModel } from "./test-fixtures.ts";
import test from "node:test";

const { dedupeOpenRouterVariantModels } = await import("./openrouter.ts");

test("merges Qwen duplicates with source-aware field precedence", () => {
  const primary = testModel({
    id: "aa-qwen3-8-max",
    name: "Qwen3.8 Max",
    slug: "qwen3-8-max",
    release_date: "2026-08-03",
    release_timestamp: "2026-08-03T04:33:32.000Z",
    model_creator: { id: "alibaba", name: "Alibaba", slug: "alibaba" },
    evaluations: {
      artificial_analysis_intelligence_index: 53.4,
      artificial_analysis_coding_index: 68.9,
      artificial_analysis_math_index: null,
      agentic_index: 48.2,
      openrouter_da_text_win_rate: null,
    },
    pricing: {
      price_1m_blended_3_to_1: 3,
      price_1m_input_tokens: null,
      price_1m_output_tokens: 6,
    },
    median_output_tokens_per_second: 49.314,
    median_time_to_first_token_seconds: 1.57,
    median_time_to_first_answer_token: null,
    context_window_tokens: 262_144,
    input_modality_video: false,
    openrouter_supported_parameters: ["reasoning"],
    provider_icon_url: null,
    openrouter_weekly_rank: 112,
  });
  const duplicate = testModel({
    ...primary,
    id: "openrouter:qwen/qwen3.8-max",
    slug: "qwen3.8-max",
    model_creator: { id: "qwen", name: "Qwen", slug: "qwen" },
    evaluations: {
      artificial_analysis_intelligence_index: 53.4,
      artificial_analysis_coding_index: 68.9,
      artificial_analysis_math_index: 91.2,
      agentic_index: 49.9,
      openrouter_da_text_win_rate: 60.7,
    },
    pricing: {
      price_1m_blended_3_to_1: 3,
      price_1m_input_tokens: 2,
      price_1m_output_tokens: 6,
    },
    median_output_tokens_per_second: null,
    median_time_to_first_token_seconds: null,
    context_window_tokens: 1_000_000,
    input_modality_image: true,
    input_modality_video: true,
    openrouter_supported_parameters: ["reasoning", "tools"],
    provider_icon_url: "https://example.com/qwen.png",
    openrouter_weekly_rank: 111,
  });

  for (const models of [
    [primary, duplicate],
    [duplicate, primary],
  ]) {
    const result = dedupeOpenRouterVariantModels(models);

    assert.equal(result.length, 1);
    assert.equal(result[0].id, primary.id);
    assert.equal(result[0].slug, primary.slug);
    assert.equal(result[0].model_creator.slug, "alibaba");
    assert.equal(result[0].median_output_tokens_per_second, 49.314);
    assert.equal(result[0].median_time_to_first_token_seconds, 1.57);
    assert.equal(result[0].openrouter_weekly_rank, 111);
    assert.equal(result[0].context_window_tokens, 1_000_000);
    assert.equal(result[0].input_modality_image, true);
    assert.equal(result[0].input_modality_video, true);
    assert.deepEqual(result[0].openrouter_supported_parameters, [
      "reasoning",
      "tools",
    ]);
    assert.equal(result[0].evaluations.agentic_index, 49.9);
    assert.equal(result[0].evaluations.artificial_analysis_math_index, 91.2);
    assert.equal(result[0].evaluations.openrouter_da_text_win_rate, 60.7);
    assert.equal(result[0].pricing.price_1m_input_tokens, 2);
    assert.equal(result[0].provider_icon_url, "https://example.com/qwen.png");
  }
});

const { fillMissingOpenRouterPricing } = await import("./openrouter.ts");

/**
 * An OpenRouter listing with the given prices per token.
 * @param {{ prompt: string; completion: string; input_cache_read?: string; web_search?: string }} pricing
 */
function listing(pricing) {
  return {
    id: "perplexity/sonar-pro",
    canonical_slug: "perplexity/sonar-pro",
    hugging_face_id: null,
    name: "Sonar Pro",
    created: 1_780_000_000,
    context_length: 200_000,
    architecture: { modality: "text->text", input_modalities: ["text"], output_modalities: ["text"], tokenizer: "Other", instruct_type: null },
    pricing,
    top_provider: null,
    supported_parameters: null,
  };
}

test("fills a first-party model's missing prices from OpenRouter, never over a price it has", () => {
  const listed = listing({ prompt: "0.000003", completion: "0.000015", input_cache_read: "0.0000003", web_search: "0.005" });
  const none = { price_1m_blended_3_to_1: null, price_1m_input_tokens: null, price_1m_output_tokens: null };
  const filled = fillMissingOpenRouterPricing(none, listed);
  assert.equal(filled.price_1m_input_tokens, 3);
  assert.equal(filled.price_1m_output_tokens, 15);
  assert.equal(filled.price_1m_blended_3_to_1, 6);
  assert.ok(Math.abs((filled.price_1m_cache_hit_tokens ?? 0) - 0.3) < 1e-9);
  assert.equal(filled.price_web_search, 0.005);

  // A source's own prices stay whole: only the detail it lacks is added.
  const sourced = { price_1m_blended_3_to_1: 5, price_1m_input_tokens: 2, price_1m_output_tokens: 14 };
  const kept = fillMissingOpenRouterPricing(sourced, listed);
  assert.equal(kept.price_1m_input_tokens, 2);
  assert.equal(kept.price_1m_output_tokens, 14);
  assert.equal(kept.price_1m_blended_3_to_1, 5);
  assert.equal(kept.price_1m_cache_hit_tokens, undefined);
  assert.equal(kept.price_web_search, 0.005);

  // Half a tariff is no tariff, and a model OpenRouter does not price is left as it was.
  assert.equal(fillMissingOpenRouterPricing(none, listing({ prompt: "0.000001", completion: "" })), none);
  assert.equal(fillMissingOpenRouterPricing(sourced, listing({ prompt: "", completion: "" })), sourced);
});
