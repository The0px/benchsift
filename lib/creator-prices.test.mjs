import assert from "node:assert/strict";
import { required, testModel } from "./test-fixtures.ts";
import test from "node:test";

import { blendedThreeToOne, creatorPrice, fillPrices } from "./creator-prices.ts";

/** @param {string} slug */
const model = (slug, pricing = {}) => testModel({ slug, pricing });

test("a creator's price fills a missing one, with its page, and never replaces a source's", () => {
  const [mythos, priced] = fillPrices([
    model("modelsdev-anthropic-claude-mythos-5-1"),
    model("gpt-6-cyber", { price_1m_input_tokens: 1, price_1m_output_tokens: 2 }),
  ]);
  assert.equal(mythos.pricing.price_1m_input_tokens, 10);
  assert.equal(mythos.pricing.price_1m_output_tokens, 50);
  assert.equal(mythos.pricing.price_1m_blended_3_to_1, 20);
  assert.match(required(mythos.pricing.price_source_url), /platform\.claude\.com/);
  assert.equal(priced.pricing.price_1m_input_tokens, 1);
  assert.equal(priced.pricing.price_source_url, undefined);
});

test("versions and effort variants are told apart", () => {
  assert.equal(creatorPrice("modelsdev-anthropic-claude-mythos-5")?.input, 10);
  assert.equal(creatorPrice("claude-mythos-5-2-max")?.input, 8);
  assert.equal(creatorPrice("claude-mythos-5-3"), null);
  assert.equal(creatorPrice("gpt-6-sol"), null);
});

test("a missing blended price comes from the input and output prices only", () => {
  assert.equal(blendedThreeToOne(8, 40), 16);
  assert.equal(blendedThreeToOne(8, null), null);
  const [astra, unknown] = fillPrices([model("gpt-6-2-astra", { price_1m_input_tokens: 8, price_1m_output_tokens: 40 }), model("nothing-known")]);
  assert.equal(astra.pricing.price_1m_blended_3_to_1, 16);
  assert.equal(unknown.pricing.price_1m_blended_3_to_1, null);
});
