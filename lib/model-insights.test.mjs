import assert from "node:assert/strict";
import test from "node:test";
import * as insights from "./model-insights.ts";
import * as reasoning from "./model-reasoning.ts";
import { required, testModel } from "./test-fixtures.ts";

/**
 * @param {string} slug
 * @param {{ name?: string, creator?: string, intelligence?: number | null, price?: number | null, speed?: number | null, indexCost?: number | null }} [options]
 */
function model(slug, { name = slug, creator = "lab", intelligence = null, price = null, speed = null, indexCost = null } = {}) {
  return testModel({
    name,
    slug,
    model_creator: { name: creator.toUpperCase(), slug: creator },
    evaluations: { artificial_analysis_intelligence_index: intelligence },
    pricing: { price_1m_blended_3_to_1: price },
    median_output_tokens_per_second: speed,
    intelligence_index_cost_usd: indexCost,
    output_modality_text: true,
  });
}

test("ranks a model among measured models, best first, sharing ties", () => {
  const models = [
    model("a", { intelligence: 70, price: 10 }),
    model("b", { intelligence: 60, price: 2 }),
    model("c", { intelligence: 60, price: null }),
    model("d", { intelligence: null, price: 5 }),
  ];
  const ranksOfC = insights.metricRanks(models, models[2]);
  assert.deepEqual(ranksOfC.artificial_analysis_intelligence_index, { rank: 2, total: 3 });
  assert.equal(ranksOfC.price, undefined);
  // Price ranks the cheapest first.
  assert.deepEqual(insights.metricRanks(models, models[1]).price, { rank: 1, total: 3 });
  assert.deepEqual(insights.metricRanks(models, models[0]).price, { rank: 3, total: 3 });
});

test("plots each reasoning level of a family with sourced values only", () => {
  const models = [
    model("sol-low", { name: "Sol (low)", intelligence: 40, indexCost: 100 }),
    model("sol", { name: "Sol (high)", intelligence: 55, indexCost: 900 }),
  ];
  const family = reasoning.getModelReasoningFamily(models, "sol");
  assert.ok(family);
  const points = insights.familyPoints(family);
  assert.deepEqual(points.map((point) => [point.slug, point.effort, point.scores.intelligence, point.axes.index_cost]), [
    ["sol-low", "low", 40, 100],
    ["sol", "high", 55, 900],
  ]);
  assert.equal(points[0].axes.cost_per_task, null);
  assert.equal(points[0].scores.coding, null);
});

test("suggests the closest models outside the family, one per family", () => {
  const models = [
    model("target", { intelligence: 50 }),
    model("target-low", { name: "target (low)", intelligence: 49 }),
    model("near", { intelligence: 52, creator: "other" }),
    model("near-low", { name: "near (low)", intelligence: 51, creator: "other" }),
    model("far", { intelligence: 20, creator: "third" }),
    model("unscored", { creator: "fourth" }),
  ];
  const similar = insights.similarModels(models, models[0], new Set(["target", "target-low"]), 2);
  assert.deepEqual(similar.map((entry) => entry.slug), ["near", "far"]);
  assert.equal(insights.similarModels(models, models[5], new Set(), 2).length, 0);
  const listedTwice = [
    model("target", { intelligence: 50 }),
    model("twin", { intelligence: 52, creator: "other" }),
    model("twin-batch", { name: "twin (batch)", intelligence: 52, creator: "other" }),
    model("next", { intelligence: 47, creator: "third" }),
  ];
  assert.deepEqual(
    insights.similarModels(listedTwice, listedTwice[0], new Set(["target"]), 2).map((entry) => entry.slug),
    ["twin", "next"],
  );
});

test("the model page takes the nearest scores before sorting the selection best first", () => {
  const target = model("target", { intelligence: 50 });
  const candidates = [
    model("far", { intelligence: 58 }),
    model("below", { intelligence: 47 }),
    model("close", { intelligence: 50.5 }),
    model("above", { intelligence: 52 }),
  ];
  const peers = insights.similarModels(candidates, target, new Set(), 3);
  assert.deepEqual(peers.map(({ slug }) => slug), ["above", "close", "below"]);
});

test("the last available place goes to the higher score on a tie", () => {
  const target = model("target", { intelligence: 50 });
  const candidates = [model("below", { intelligence: 48 }), model("above", { intelligence: 52 })];
  assert.equal(insights.similarModels(candidates, target, new Set(), 1)[0].slug, "above");
});

test("no peers appear without a measured target and a measured alternative", () => {
  const target = model("target", { intelligence: 50 });
  const unknown = model("unknown");
  assert.deepEqual(insights.similarModels([target], unknown, new Set()), []);
  assert.deepEqual(insights.similarModels([unknown], target, new Set()), []);
  assert.deepEqual(insights.similarModels([target], target, new Set()), []);
});

test("peer prices and speeds keep measured zeros distinct from missing data", () => {
  const target = model("target", { intelligence: 50 });
  const candidates = [
    model("unknown", { intelligence: 49 }),
    model("zero", { intelligence: 51, price: 0, speed: 0 }),
  ];
  const peers = insights.similarModels(candidates, target, new Set());
  assert.deepEqual(peers.map(({ price, speed }) => [price, speed]), [[0, 0], [null, null]]);
});

test("groups efforts written beside another qualifier, e.g. (Max, Default Fallback)", () => {
  const models = [
    model("opus-max", { name: "Claude Opus 5.5 (Max, Default Fallback)", intelligence: 60 }),
    model("opus-high", { name: "Claude Opus 5.5 (High, Default Fallback)", intelligence: 55 }),
  ];
  const family = reasoning.getModelReasoningFamily(models, "opus-max");
  assert.ok(family != null);
  assert.equal(family.familyName, "Claude Opus 5.5 (Default Fallback)");
  assert.deepEqual(family.variants.map(({ descriptor }) => descriptor.effort), ["high", "max"]);
  assert.equal(reasoning.collapseReasoningVariants(models).length, 1);
});

test("spreads the catalogue into a histogram and marks the model's bucket", () => {
  const models = Array.from({ length: 30 }, (_, index) => model(`m${index}`, { intelligence: index + 1, price: index === 0 ? null : 2 ** (index % 10) / 100 }));
  const top = insights.metricDistributions(models, models[29]);
  const intelligence = top.artificial_analysis_intelligence_index;
  assert.ok(intelligence != null);
  assert.equal(intelligence.bins.reduce((sum, count) => sum + count, 0), 30);
  assert.equal(intelligence.min, 1);
  assert.equal(intelligence.max, 30);
  assert.equal(intelligence.at, intelligence.bins.length - 1);
  assert.equal(required(insights.metricDistributions(models, models[0]).artificial_analysis_intelligence_index).at, 0);
  // Prices spread on a log scale; a model without a price gets no strip.
  assert.ok(top.price != null);
  assert.equal(top.price.log, true);
  assert.equal(insights.metricDistributions(models, models[0]).price, undefined);
  // Too few measured models and the strip says nothing.
  assert.equal(insights.metricDistributions(models.slice(0, 5), models[0]).artificial_analysis_intelligence_index, undefined);
});
