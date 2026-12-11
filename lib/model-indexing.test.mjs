import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

import { createServer } from "vite";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
let server;
let indexing;
let analysis;
let catalog;
let en;
let fr;

before(async () => {
  server = await createServer({
    configFile: false,
    root: projectRoot,
    logLevel: "silent",
    resolve: { alias: { "@": projectRoot } },
    server: { middlewareMode: true },
  });
  indexing = await server.ssrLoadModule("/lib/model-indexing.ts");
  analysis = await server.ssrLoadModule("/lib/model-analysis.ts");
  catalog = await server.ssrLoadModule("/lib/model-catalog.ts");
  en = (await server.ssrLoadModule("/lib/i18n-en.tsx")).en;
  fr = (await server.ssrLoadModule("/lib/i18n-fr.tsx")).fr;
});

after(async () => {
  await server?.close();
});

function model(slug, { intelligence = null, gpqa = null, blended = null, output = null, speed = null, weekly = null, downloads = null } = {}) {
  return {
    id: slug,
    name: slug.toUpperCase(),
    slug,
    model_creator: { id: "lab", name: "Lab", slug: "lab" },
    evaluations: { artificial_analysis_intelligence_index: intelligence, gpqa },
    pricing: { price_1m_blended_3_to_1: blended, price_1m_input_tokens: null, price_1m_output_tokens: output },
    median_output_tokens_per_second: speed,
    median_time_to_first_token_seconds: null,
    output_modality_text: true,
    openrouter_weekly_rank: weekly,
    huggingface_downloads: downloads,
  };
}

/** Twelve models measured on GPQA, with an output price and a speed: a field large enough to rank in. */
function field() {
  return Array.from({ length: 12 }, (_, index) =>
    model(`peer-${index}`, { gpqa: 0.3 + index * 0.05, output: 1 + index, speed: 50 + index * 10 }));
}

test("a model measured among too few others has no analysis", () => {
  const few = [model("a", { gpqa: 0.9, output: 2, speed: 100 }), model("b", { gpqa: 0.5, output: 1, speed: 50 })];
  assert.equal(analysis.modelAnalysis(few, few[0]), null);
});

test("the analysis places a model on its best benchmark, its price and its speed", () => {
  const models = field();
  const best = models[11];
  const result = analysis.modelAnalysis(models, best);
  assert.deepEqual(result.strengths, [{ key: "gpqa", rank: 1, total: 12 }]);
  assert.equal(analysis.standing(result), "leading");
  // The most expensive and the fastest of twelve.
  assert.deepEqual(result.price, { basis: "output", value: 12, third: "high", total: 12 });
  assert.deepEqual(result.speed, { value: 160, third: "low", total: 12 });

  const copy = en.seoContent.modelAnalysis;
  const label = analysis.analysisLabel("gpqa", en);
  assert.equal(label, "GPQA Diamond");
  assert.equal(copy.strengths("Best", [{ label, rank: 1, total: 12 }], "leading"), "Best stands out on GPQA Diamond (1st of 12 models measured).");
  assert.match(copy.position({ price: { ...result.price, value: "$12" }, speed: { ...result.speed, value: "160 t/s" } }), /^At \$12 per million output tokens, it sits in the most expensive third of the 12 priced models, and its 160 t\/s put it in the fastest third/);
  assert.match(fr.seoContent.modelAnalysis.strengths("Best", [{ label, rank: 1, total: 12 }], "leading"), /^Best se distingue sur GPQA Diamond \(1er sur 12 modèles mesurés\)\.$/);
  assert.equal(analysis.analysisLabel("artificial_analysis_intelligence_index", fr), "l'Intelligence Index");
});

test("the most used models are opened first, up to the limit", () => {
  const models = [
    ...field(),
    model("unused", { gpqa: 0.95, output: 3, speed: 90 }),
    model("downloaded", { gpqa: 0.2, output: 3, speed: 90, downloads: 5000 }),
    model("weekly", { gpqa: 0.2, output: 3, speed: 90, weekly: 4 }),
    model("bare", { weekly: 1 }),
  ];
  const slugs = [...indexing.indexedModelSlugs(models)];
  // "bare" is the most used, but its page would have nothing of its own to say.
  assert.equal(slugs.includes("bare"), false);
  assert.deepEqual(slugs.slice(0, 2), ["weekly", "downloaded"]);
  assert.equal(slugs.length, Math.min(indexing.MODEL_INDEX_LIMIT, 15));
  assert.equal(indexing.isIndexedModel(models, "unused"), true);
});

test("a fully measured model is indexed with an output price when no blended price is published", () => {
  const measured = model("measured", { intelligence: 40, output: 4, speed: 80 });
  const models = [measured];
  assert.equal(indexing.isIndexedModel(models, "measured"), true);
  assert.deepEqual(catalog.getIndexableCatalogModels(models).map((m) => m.slug), ["measured"]);
  assert.equal(indexing.isIndexedModel([model("unpriced", { intelligence: 40, speed: 80 })], "unpriced"), false);
});
