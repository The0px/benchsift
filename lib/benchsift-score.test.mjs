import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

import { createServer } from "vite";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
let server;
let score;

before(async () => {
  server = await createServer({
    configFile: false,
    root: projectRoot,
    logLevel: "silent",
    resolve: { alias: { "@": projectRoot } },
    server: { middlewareMode: true },
  });
  score = await server.ssrLoadModule("/lib/benchsift-score.ts");
});

after(async () => {
  await server?.close();
});

const model = (slug, evaluations) => ({ slug, evaluations });

test("turns each source into percentiles and weights the Intelligence Index twice", () => {
  const scores = score.benchSiftScores([
    model("a", { artificial_analysis_intelligence_index: 70, lmarena_text: 1500 }),
    model("b", { artificial_analysis_intelligence_index: 60, lmarena_text: 1450 }),
    model("c", { artificial_analysis_intelligence_index: 50 }),
  ]);
  // a : AA 100 (×2), Arena 100, neutre 50 → (200 + 100 + 50) / 4.
  assert.equal(scores.get("a").score, 87.5);
  // b : AA 50 (×2), Arena 0, neutre 50 → (100 + 0 + 50) / 4.
  assert.equal(scores.get("b").score, 37.5);
  // c : AA 0 (×2), neutre 50 → 50 / 3.
  assert.equal(scores.get("c").score, 16.7);
  assert.deepEqual(scores.get("a").parts.map((part) => [part.key, part.percentile, part.measured]), [
    ["artificial_analysis_intelligence_index", 100, 3],
    ["lmarena_text", 100, 2],
  ]);
});

test("ranks a model absent from Artificial Analysis by the sources that measured it", () => {
  const scores = score.benchSiftScores([
    model("aa-only", { artificial_analysis_intelligence_index: 50 }),
    model("arena-top", { lmarena_text: 1600, arc_agi_2: 0.4 }),
    model("arena-low", { lmarena_text: 1200, arc_agi_2: 0.1 }),
  ]);
  assert.equal(scores.get("arena-top").score, 83.3);
  assert.equal(scores.has("aa-only"), true);
});

test("gives tied models the same percentile and leaves unmeasured models out", () => {
  const scores = score.benchSiftScores([
    model("x", { frontiermath_tiers_1_3: 0.3 }),
    model("y", { frontiermath_tiers_1_3: 0.3 }),
    model("z", { frontiermath_tiers_1_3: 0.1 }),
    model("none", { frontiercode_2_0: 0.9 }),
  ]);
  assert.equal(scores.get("x").parts[0].percentile, 75);
  assert.equal(scores.get("y").parts[0].percentile, 75);
  assert.equal(scores.get("z").parts[0].percentile, 0);
  assert.equal(scores.has("none"), false);
});

test("reads a source's order at the level of the models it chose to measure", () => {
  // Vingt et un modèles sur l'échelle, dont les onze meilleurs seulement passent le Vals Index, dans l'ordre inverse.
  const models = Array.from({ length: 21 }, (_, index) => model(`m${index}`, {
    artificial_analysis_intelligence_index: 100 - index,
    ...(index <= 10 ? { vals_index_v2: index / 100 } : {}),
  }));
  const part = (slug) => score.benchSiftScores(models).get(slug).parts.find(({ key }) => key === "vals_index_v2");
  assert.deepEqual([part("m10").place, part("m10").percentile], [1, 100]);
  assert.deepEqual([part("m0").place, part("m0").percentile], [11, 50], "last of a strong list is not last of all");
  assert.equal(part("m5").percentile, 75);
  assert.equal(part("m5").measured, 11);
});
