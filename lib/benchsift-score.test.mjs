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

test("averages levels with their weights and half a source's weight of neutral 50", () => {
  const scores = score.benchSiftScores([
    model("a", { artificial_analysis_intelligence_index: 70, lmarena_text: 1500 }),
    model("b", { artificial_analysis_intelligence_index: 60, lmarena_text: 1450 }),
    model("c", { artificial_analysis_intelligence_index: 50 }),
  ]);
  // a : AA 100 (×2), Arena 100 (×½), neutre 50 (×½) → 275 / 3.
  assert.equal(scores.get("a").score, 91.67);
  // b : dernier d'Arena, mais au niveau du milieu (50), le plus bas des deux modèles qu'elle a testés.
  assert.equal(scores.get("b").score, 50);
  // c : AA 0 (×2), neutre 50 (×½) → 25 / 2,5.
  assert.equal(scores.get("c").score, 10);
  assert.deepEqual([...scores.values()].map(({ rank, total }) => [rank, total]), [[1, 3], [2, 3], [3, 3]]);
  assert.deepEqual(scores.get("a").parts.map((part) => [part.key, Math.round(part.percentile), part.place, part.measured]), [
    ["artificial_analysis_intelligence_index", 100, 1, 3],
    ["lmarena_text", 100, 1, 2],
  ]);
});

test("gives tied models the same level and leaves unmeasured models out", () => {
  const scores = score.benchSiftScores([
    model("x", { frontiermath_tiers_1_3: 0.3 }),
    model("y", { frontiermath_tiers_1_3: 0.3 }),
    model("z", { frontiermath_tiers_1_3: 0.1 }),
    model("none", { frontiercode_2_0: 0.9 }),
  ]);
  assert.equal(scores.get("x").score, scores.get("y").score);
  assert.equal(scores.get("x").parts[0].place, 1);
  assert.equal(scores.get("y").parts[0].place, 1);
  assert.ok(scores.get("x").score > scores.get("z").score);
  assert.equal(scores.has("none"), false);
});

test("reads a source's order at the level of the models it chose to measure", () => {
  // Vingt et un modèles à l'index ; seuls les onze meilleurs passent le Vals Index, dans le même ordre.
  const scores = score.benchSiftScores(Array.from({ length: 21 }, (_, index) => model(`m${index}`, {
    artificial_analysis_intelligence_index: 100 - index,
    ...(index <= 10 ? { vals_index_v2: 1 - index / 100 } : {}),
  })));
  const last = scores.get("m10").parts.find(({ key }) => key === "vals_index_v2");
  assert.deepEqual([last.place, last.measured], [11, 11]);
  assert.ok(Math.abs(last.percentile - 50) < 0.5, "last of a strong list is not last of all");
});

test("does not lift older models the Intelligence Index no longer covers", () => {
  // L'index ne mesure que les récents ; GPQA mesure les deux générations et place les anciens derrière.
  const scores = score.benchSiftScores(Array.from({ length: 30 }, (_, index) => model(`m${index}`, {
    epoch_gpqa_diamond: 1 - index / 100,
    ...(index < 15 ? { artificial_analysis_intelligence_index: 60 - index } : {}),
  })));
  const weakestRecent = scores.get("m14").score;
  for (let index = 15; index < 30; index += 1) assert.ok(scores.get(`m${index}`).score < weakestRecent, `m${index}`);
});

const variant = (slug, name, evaluations) => ({ slug, name, model_creator: { slug: "lab", name: "Lab" }, evaluations });

test("gathers a family's best result per source, whichever reasoning level ran", () => {
  const catalog = [
    variant("alpha", "Alpha (Max)", { artificial_analysis_intelligence_index: 60, arc_agi_2: 0.5 }),
    variant("alpha-high", "Alpha (High)", { artificial_analysis_intelligence_index: 55, lmarena_text: 1500, arc_agi_2: 0.6 }),
    variant("beta", "Beta", { artificial_analysis_intelligence_index: 50, lmarena_text: 1400 }),
  ];
  const { rows, measured } = score.benchSiftScoreData(catalog);
  assert.deepEqual(rows.map(({ slug, name }) => [slug, name]), [["alpha", "Alpha"], ["beta", "Beta"]]);
  assert.deepEqual(rows[0].parts.map(({ key, value }) => [key, value]), [
    ["artificial_analysis_intelligence_index", 60],
    ["lmarena_text", 1500],
    ["arc_agi_2", 0.6],
  ]);
  assert.equal(measured.artificial_analysis_intelligence_index, 2, "variants of one family are one model");
  assert.equal(score.benchSiftFamilyScores(catalog).get("alpha").score, rows[0].score);
  assert.equal(score.benchSiftStanding(catalog, "alpha-high").score, rows[0].score, "a variant's page shows its family's score");
  assert.equal(score.benchSiftStanding(catalog, "unknown"), null);
});
