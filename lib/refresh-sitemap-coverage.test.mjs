import { test } from "bun:test";
import assert from "node:assert/strict";
import { mergeModelHistory } from "./model-history";
import { checkPartialSitemapCoverage, isTruncatedApiAnswer } from "./refresh-sitemap-coverage";

const prior = { apiModels: 780, mediaModels: 295, sitemapSlugs: 549, apiModelsInSitemap: 509 };
const current = { ...prior, mediaModels: 420, sitemapSlugs: 548 };

test("refreshes with a single unavailable page and retains the prior row without fabricating data", () => {
  assert.equal(checkPartialSitemapCoverage(0, 1, current, prior), "degraded");
  const fresh = [{ slug: "fresh", score: 20 }];
  const preserved = { slug: "missing", score: 15 };
  assert.deepEqual(mergeModelHistory(fresh, [preserved]), {
    models: [...fresh, preserved],
    retainedCount: 1,
  });
  assert.deepEqual(mergeModelHistory(fresh, []).models, fresh);
});

test("rejects the isolated failure without a prior full cron baseline", () => {
  assert.equal(checkPartialSitemapCoverage(0, 1, current, undefined), "reject");
  assert.equal(checkPartialSitemapCoverage(0, 1, current, {}), "reject");
  assert.equal(checkPartialSitemapCoverage(0, 1, current, { ...prior, mediaModels: 0 }), "reject");
});

test("rejects a core source drop rather than treating it as an isolated sitemap failure", () => {
  for (const [key, count] of Object.entries(prior)) {
    const degraded = { ...current, [key]: Math.floor(count * 0.85) };
    assert.equal(checkPartialSitemapCoverage(0, 1, degraded, prior), "reject", key);
  }
});

test("keeps the existing cutoff for broader losses and the no-missing case", () => {
  assert.equal(checkPartialSitemapCoverage(0, 2, current, prior), "reject");
  assert.equal(checkPartialSitemapCoverage(1, 3, current, prior), "reject");
  assert.equal(checkPartialSitemapCoverage(1, 2, current, undefined), "accept");
  assert.equal(checkPartialSitemapCoverage(0, 0, current, undefined), "accept");
});

test("rejects an API answer that lost half its models since the last refresh, and judges nothing without a baseline", () => {
  assert.equal(isTruncatedApiAnswer(300, prior), true);
  assert.equal(isTruncatedApiAnswer(700, prior), false);
  assert.equal(isTruncatedApiAnswer(300, undefined), false);
  assert.equal(isTruncatedApiAnswer(0, { apiModels: 0 }), false);
});
