import assert from "node:assert/strict";
import { required, testModel } from "./test-fixtures.ts";
import test from "node:test";
import * as profiles from "./creator-profile.ts";
import * as providers from "./provider-map.ts";

/**
 * @param {string} slug
 * @param {Partial<import("./model-types.ts").LLMModel> & { creator?: string, creatorName?: string, intelligence?: number | null, price?: number | null, speed?: number | null, release?: string | null }} [options]
 */
function model(slug, {
  name = slug,
  creator = "lab",
  creatorName = creator.toUpperCase(),
  intelligence = null,
  price = null,
  speed = null,
  release = null,
  ...extra
} = {}) {
  return testModel({
    name,
    slug,
    release_date: release,
    model_creator: { id: creator, name: creatorName, slug: creator },
    evaluations: { artificial_analysis_intelligence_index: intelligence },
    pricing: { price_1m_blended_3_to_1: price, price_1m_input_tokens: null, price_1m_output_tokens: null },
    median_output_tokens_per_second: speed,
    output_modality_text: true,
    ...extra,
  });
}

test("profile slugs follow the shared creator identity", () => {
  for (const spelling of ["xai", "x-ai", "spacex", "spacexsi"]) assert.equal(providers.getCreatorProfileSlug(spelling), "spacexsi");
  assert.equal(providers.getCreatorProfileSlug("aws"), "amazon");
  assert.equal(providers.getCreatorProfileSlug("qwen"), "alibaba");
  assert.equal(providers.getCreatorProfileSlug("stealth"), null);
  assert.equal(providers.getCreatorProfileSlug("bad/slug"), null);
  assert.equal(providers.creatorProfileHref("Google"), "/creators/google");
  assert.equal(providers.creatorProfileHref(""), null);
});

test("a creator absent from the catalogue has no profile", () => {
  assert.equal(profiles.creatorProfile([model("a")], "other"), null);
  assert.equal(profiles.creatorProfile([model("a", { creator: "stealth" })], "stealth"), null);
});

test("reasoning levels fold into one model while configurations are counted", () => {
  const catalogue = [
    model("alpha", { name: "Alpha (Reasoning)", intelligence: 60, release: "2026-01-10", reasoning_model: true }),
    model("alpha-non-reasoning", { name: "Alpha (Non-reasoning)", intelligence: 40, release: "2026-01-10" }),
    model("beta", { name: "Beta", intelligence: 50, release: "2025-03-01" }),
    model("rival", { creator: "other", intelligence: 70 }),
  ];
  const profile = profiles.creatorProfile(catalogue, "lab");
  assert.ok(profile != null);
  assert.equal(profile.modelCount, 2);
  assert.equal(profile.variantCount, 3);
  const alpha = profile.models.find((entry) => entry.slug === "alpha");
  assert.ok(alpha != null);
  assert.equal(alpha.name, "Alpha");
  assert.equal(alpha.variants, 2);
  assert.equal(alpha.reasoning, true);
  assert.deepEqual(profile.releasesByYear, [{ key: "2026", count: 1 }, { key: "2025", count: 1 }]);
  assert.deepEqual(profile.firstRelease, { date: "2025-03-01", slug: "beta", name: "Beta" });
});

test("best scores carry the global rank, never a rank among the creator's own models", () => {
  const catalogue = [
    model("rival-top", { creator: "other", intelligence: 80, speed: 500, price: 0.1 }),
    model("lab-top", { intelligence: 60, speed: 100, price: 2 }),
    model("lab-cheap", { intelligence: 20, speed: 300, price: 0.5 }),
  ];
  const profile = profiles.creatorProfile(catalogue, "lab");
  assert.ok(profile != null);
  const by = Object.fromEntries(profile.best.map((best) => [best.metric, best]));
  assert.equal(by.artificial_analysis_intelligence_index.slug, "lab-top");
  assert.deepEqual(by.artificial_analysis_intelligence_index.rank, { rank: 2, total: 3 });
  assert.equal(by.price.slug, "lab-cheap");
  assert.deepEqual(by.price.rank, { rank: 2, total: 3 });
  assert.equal(by.speed.slug, "lab-cheap");
  // No coding index is published: no entry rather than a zero.
  assert.equal(by.artificial_analysis_coding_index, undefined);
  assert.deepEqual(required(profile.models.find((entry) => entry.slug === "lab-top")).scoreRank, { rank: 2, total: 3 });
});

test("unpublished values stay null", () => {
  const profile = profiles.creatorProfile([model("solo")], "lab");
  assert.ok(profile != null);
  assert.equal(profile.pricing, null);
  assert.equal(profile.huggingFace, null);
  assert.equal(profile.openRouterRank, null);
  assert.equal(profile.latestRelease, null);
  assert.equal(profile.capabilities.toolCalling, null);
  assert.equal(profile.capabilities.structuredOutputs, null);
  assert.deepEqual(profile.best, []);
  assert.equal(profile.models[0].score, null);
  assert.equal(profile.models[0].scoreRank, null);
});

test("prices, capabilities and Hugging Face repositories come from the models", () => {
  const catalogue = [
    model("a", { price: 1, openrouter_supported_parameters: ["tools", "response_format"], openrouter_weekly_rank: 12 }),
    model("b", { price: 3, openrouter_supported_parameters: [], openrouter_weekly_rank: 4, huggingface_official: true, huggingface_id: "lab-org/b", huggingface_license: "Apache-2.0", is_open_weights: true }),
    model("c", { price: 2, huggingface_official: true, huggingface_id: "lab-org/c", huggingface_license: "apache-2.0" }),
    // An unofficial match is evidence of nothing.
    model("d", { huggingface_official: false, huggingface_id: "someone/d" }),
  ];
  const profile = profiles.creatorProfile(catalogue, "lab");
  assert.ok(profile != null);
  assert.deepEqual(profile.pricing, { measured: 3, min: 1, median: 2, max: 3 });
  assert.equal(profile.capabilities.toolCalling, 1);
  assert.equal(profile.capabilities.structuredOutputs, 1);
  assert.equal(profile.capabilities.openWeights, 2);
  assert.deepEqual(profile.openRouterRank, { rank: 4, slug: "b", name: "b" });
  assert.deepEqual(profile.huggingFace, {
    organizations: [{ id: "lab-org", url: "https://huggingface.co/lab-org", repositories: 2, verified: false }],
    repositories: 2,
    licenses: [{ key: "apache-2.0", count: 2 }],
  });
  const verified = profiles.creatorProfile([...catalogue, model("e", { huggingface_official: true, huggingface_id: "lab-org/e", huggingface_org_verified: true })], "lab");
  assert.equal(verified?.huggingFace?.organizations[0].verified, true);
});

test("one company listed under two source slugs gets one profile named after its own slug", () => {
  const catalogue = [
    model("nova-pro", { creator: "aws", creatorName: "Amazon" }),
    model("polly", { creator: "amazon", creatorName: "Amazon" }),
    model("qwen3", { creator: "qwen", creatorName: "Qwen" }),
    model("qwen-max", { creator: "alibaba", creatorName: "Alibaba" }),
  ];
  const amazon = profiles.creatorProfile(catalogue, "aws");
  assert.ok(amazon != null);
  assert.equal(amazon.slug, "amazon");
  assert.deepEqual(amazon.sourceSlugs, ["amazon", "aws"]);
  assert.equal(amazon.modelCount, 2);
  const alibaba = profiles.creatorProfile(catalogue, "alibaba");
  assert.ok(alibaba != null);
  assert.equal(alibaba.name, "Alibaba");
  assert.equal(alibaba.modelCount, 2);
  assert.deepEqual(
    profiles.creatorProfileIndex(catalogue).map((entry) => entry.slug).sort(),
    ["alibaba", "amazon"],
  );
});

test("sorting reorders models without touching their global rank", () => {
  const catalogue = [
    model("old-strong", { intelligence: 60, release: "2024-01-01" }),
    model("new-weak", { intelligence: 30, release: "2026-01-01" }),
    model("unscored", { release: "2025-01-01" }),
  ];
  const { models } = required(profiles.creatorProfile(catalogue, "lab"));
  assert.deepEqual(models.map((entry) => entry.slug), ["old-strong", "new-weak", "unscored"]);
  const recent = profiles.sortCreatorModels(models, "recent");
  assert.deepEqual(recent.map((entry) => entry.slug), ["new-weak", "unscored", "old-strong"]);
  assert.deepEqual(recent[0].scoreRank, models[1].scoreRank);
  assert.deepEqual(profiles.parseCreatorSearch({ sort: "recent" }), { sort: "recent" });
  assert.deepEqual(profiles.parseCreatorSearch({ sort: "score" }), {});
  assert.deepEqual(profiles.parseCreatorSearch({ sort: ["recent"] }), {});
});
