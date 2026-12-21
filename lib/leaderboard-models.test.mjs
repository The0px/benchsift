import assert from "node:assert/strict";
import test from "node:test";

import { matchMtebModels, matchOpenAsrModels, mergeLeaderboardModels, mtebEntries, openAsrEntries } from "./leaderboard-models.ts";
import { applicableExtraBenchmarkEntries, getPrimaryCategory, leaderboardScoreValues } from "./model-metrics.ts";

const boardRow = (id, score, extra = {}) => ({ id, name: id.split("/").pop(), organisation: id.split("/")[0], rank: 1, score, interval: null, cost_usd: null, values: { parameters: 7.5, tokens: 32768 }, note: null, url: `https://huggingface.co/${id}`, ...extra });
const mteb = {
  boards: [
    { id: "multilingual", updated_at: null, rows: [boardRow("Acme/Embed-Large_v2", 0.7), boardRow("vendor/api-embed-3", 0.65, { url: "https://vendor.example/docs" }), boardRow("no-organisation", 0.6)] },
    { id: "english", updated_at: null, rows: [boardRow("Acme/Embed-Large_v2", 0.75)] },
    { id: "unknown-board", updated_at: null, rows: [boardRow("Acme/Other", 0.5)] },
  ],
};
const asrRow = (model, average, extra = {}) => ({ id: model, model, note: null, url: `https://huggingface.co/${model}`, open_weights: true, ensemble: false, rank: 1, average, rtfx: null, entity_match: null, coverage: null, scores: [], ...extra });
const asr = {
  version: "1.0.0",
  updated_on: null,
  tables: {
    english: { columns: [], rows: [
      asrRow("acme/hear-1", 6.5),
      asrRow("acme/hear-1", 7.9, { id: "acme/hear-1 (fast decoding)", note: "fast decoding" }),
      asrRow("vendor/scribe_v2", 5.25, { open_weights: false, url: "https://vendor.example/scribe" }),
      asrRow("acme/duo", 4, { ensemble: true }),
      asrRow("acme/unranked", null),
    ] },
    multilingual: { columns: [], rows: [asrRow("acme/hear-1", 12)] },
    longform: { columns: [], rows: [] },
  },
};
const model = (slug, name, creator, extra = {}) => ({ id: slug, slug, name, release_date: null, model_creator: { id: creator, slug: creator, name: creator }, evaluations: {}, pricing: {}, median_output_tokens_per_second: null, median_time_to_first_token_seconds: null, median_time_to_first_answer_token: null, ...extra });

test("an MTEB row becomes one model with its mean on every board read", () => {
  const entries = mtebEntries(mteb);
  assert.deepEqual(entries.map((entry) => entry.ref), ["Acme/Embed-Large_v2", "vendor/api-embed-3"]);
  assert.deepEqual(entries[0].scores, { mteb_multilingual: 0.7, mteb_english: 0.75 });
  assert.equal(entries[0].repository, "Acme/Embed-Large_v2");
  // A model its vendor documents elsewhere has no repository to point to.
  assert.equal(entries[1].repository, null);

  const { models, added } = mergeLeaderboardModels([], entries);
  assert.equal(added, 2);
  const [embed, api] = models;
  assert.deepEqual([embed.id, embed.slug, embed.name, embed.model_creator.slug], ["mteb:Acme/Embed-Large_v2", "embed-large_v2", "Embed-Large_v2", "acme"]);
  assert.deepEqual([embed.huggingface_id, embed.total_parameters_b, embed.context_window_tokens], ["Acme/Embed-Large_v2", 7.5, 32768]);
  assert.equal(getPrimaryCategory(embed), "embeddings");
  assert.equal(api.huggingface_id, undefined);
  // Nothing the source does not state: no price, no speed, no licence.
  assert.equal(embed.pricing.price_1m_input_tokens, null);
  assert.equal(embed.median_output_tokens_per_second, null);
  assert.equal(embed.is_open_weights, undefined);
  assert.deepEqual(leaderboardScoreValues(embed).map((score) => [score.key, score.value]), [["mteb_multilingual", 0.7], ["mteb_english", 0.75]]);
  assert.deepEqual(applicableExtraBenchmarkEntries(embed), []);
});

test("an Open ASR row keeps the model's own ranked result, as a fraction", () => {
  const entries = openAsrEntries(asr);
  assert.deepEqual(entries.map((entry) => entry.ref), ["acme/hear-1", "vendor/scribe_v2"]);
  assert.deepEqual(entries[0].scores, { open_asr_english_wer: 0.065, open_asr_multilingual_wer: 0.12 });
  // 3.76 % is stored as 0.0376, without the tail a division leaves.
  assert.equal(openAsrEntries({ ...asr, tables: { ...asr.tables, english: { columns: [], rows: [asrRow("acme/hear-1", 3.76)] } } })[0].scores.open_asr_english_wer, 0.0376);

  const { models } = mergeLeaderboardModels([], entries);
  const [open, closed] = models;
  assert.equal(getPrimaryCategory(open), "transcription");
  assert.deepEqual([open.is_open_weights, open.huggingface_id], [true, "acme/hear-1"]);
  assert.deepEqual([closed.is_open_weights, closed.huggingface_id, closed.slug], [false, undefined, "scribe_v2"]);
});

test("a model the catalogue already has takes the scores and no other field", () => {
  const catalogue = [
    model("embed-large-v2", "Embed Large v2", "acme", { context_window_tokens: 8192 }),
    model("hear-one", "Hear One", "acme", { huggingface_id: "ACME/hear-1" }),
    model("openrouter-scribe", "Vendor: Scribe v2", "vendor"),
  ];
  const { models, added, matched } = mergeLeaderboardModels(catalogue, [...mtebEntries(mteb), ...openAsrEntries(asr)]);
  assert.deepEqual([added, matched], [1, 3]);
  const bySlug = Object.fromEntries(models.map((entry) => [entry.slug, entry]));
  // By creator and name, by repository whatever the case, and past OpenRouter's "Creator: " prefix.
  assert.equal(bySlug["embed-large-v2"].evaluations.mteb_english, 0.75);
  assert.equal(bySlug["embed-large-v2"].context_window_tokens, 8192);
  assert.equal(bySlug["embed-large-v2"].total_parameters_b, undefined);
  assert.equal(bySlug["hear-one"].evaluations.open_asr_english_wer, 0.065);
  assert.equal(bySlug["hear-one"].is_open_weights, undefined);
  assert.equal(bySlug["openrouter-scribe"].evaluations.open_asr_english_wer, 0.0525);
  assert.deepEqual(models.slice(3).map((entry) => entry.slug), ["api-embed-3"]);
  // A new model of a creator the catalogue lists is filed under that creator's own name.
  assert.equal(models[3].model_creator.name, "vendor");
  const named = mergeLeaderboardModels([model("other", "Other", "vendor", { model_creator: { id: "v-1", slug: "vendor", name: "Vendor Inc." } })], mtebEntries(mteb)).models;
  assert.deepEqual(named.find((entry) => entry.slug === "api-embed-3").model_creator, { id: "v-1", slug: "vendor", name: "Vendor Inc." });
  assert.equal(named.find((entry) => entry.slug === "embed-large_v2").model_creator.name, "Acme");
});

test("a slug another model holds is not reused, and an ambiguous model matches nothing", () => {
  const taken = [model("api-embed-3", "Something Else", "other"), model("s1", "Shared", "acme", { huggingface_id: "acme/shared" }), model("s2", "Shared 2", "acme", { huggingface_id: "acme/shared" })];
  const { models, added } = mergeLeaderboardModels(taken, mtebEntries({ boards: [{ id: "multilingual", updated_at: null, rows: [boardRow("vendor/api-embed-3", 0.65), boardRow("acme/shared", 0.5)] }] }));
  assert.equal(added, 2);
  assert.deepEqual(models.slice(3).map((entry) => entry.slug), ["vendor-api-embed-3", "shared"]);
  assert.equal(models[1].evaluations.mteb_multilingual, undefined);
});

test("rows lead to the model they name, once the catalogue has it", () => {
  const { models } = mergeLeaderboardModels([model("hear-one", "Hear One", "acme", { huggingface_id: "acme/hear-1" })], [...mtebEntries(mteb), ...openAsrEntries(asr)]);
  const embeddings = matchMtebModels(models, mteb);
  assert.deepEqual(Object.keys(embeddings), ["Acme/Embed-Large_v2", "vendor/api-embed-3"]);
  assert.equal(embeddings["Acme/Embed-Large_v2"].slug, "embed-large_v2");

  const speech = matchOpenAsrModels(models, asr.tables);
  // The noted row is another way of running the same model: it leads to its page too.
  assert.deepEqual([speech["acme/hear-1"].slug, speech["acme/hear-1 (fast decoding)"].slug, speech["vendor/scribe_v2"].slug], ["hear-one", "hear-one", "scribe_v2"]);
  assert.equal(speech["acme/duo"], undefined);
  assert.deepEqual(matchMtebModels([], mteb), {});
});

test("the Decision Index adds only the decision models the catalogue lacks, once each", async () => {
  const { decisionEntries, mergeLeaderboardModels: merge } = await import("./leaderboard-models.ts");
  const row = (host, slug, name, kind = "decision") => ({ id: `${host}_${slug}`, model_slug: slug, name, kind, creator_slug: "acme", creator_name: "Acme", index: 70, scores: {} });
  const known = { id: "openrouter:acme/judge-1.2", slug: "judge-1.2", name: "Judge 1.2", model_creator: { id: "acme", slug: "acme", name: "Acme" }, evaluations: {}, pricing: {} };
  const rows = [row("acme", "judge-1-2", "Judge 1.2"), row("acme", "judge-2", "Judge 2 (Preview)"), row("other", "judge-2", "Judge 2 (Preview)"), row("acme", "atlas-5", "Atlas 5", "llm")];
  const { models, added } = merge([known], decisionEntries(rows, [known]));
  assert.equal(added, 1);
  assert.deepEqual([models[1].slug, models[1].alias_slugs, models[1].openrouter_output_modalities], ["judge-2-preview", ["judge-2"], ["decisions"]]);
  assert.deepEqual(decisionEntries(rows, models), []);
});

test("a decision model another source comes to list is handed over to it, its address kept as an alias", async () => {
  const { handOverDecisionModels } = await import("./leaderboard-models.ts");
  const { mergeModelHistory } = await import("./model-history.ts");
  const previous = [{ id: "decision-index:acme/judge-2", slug: "judge-2-preview", alias_slugs: ["judge-2"], name: "Judge 2 (Preview)", model_creator: { id: "acme", slug: "acme", name: "Acme" }, evaluations: {}, pricing: {} }];
  const fresh = [{ ...previous[0], id: "openrouter:acme/judge-2", slug: "judge-2", alias_slugs: undefined, name: "Judge 2" }];
  const handed = handOverDecisionModels(previous, fresh);
  assert.deepEqual([handed[0].id, handed[0].slug, handed[0].alias_slugs], ["openrouter:acme/judge-2", "judge-2", ["judge-2-preview"]]);
  assert.equal(mergeModelHistory(fresh, handed).models.length, 1);
  assert.equal(handOverDecisionModels(previous, previous)[0], previous[0]);
});
