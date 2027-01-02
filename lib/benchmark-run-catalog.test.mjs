import assert from "node:assert/strict";
import { testModel } from "./test-fixtures.ts";
import test from "node:test";
import { matchCatalogRuns } from "./benchmark-run-catalog.ts";
import { getModelReasoningFamily } from "./model-reasoning.ts";

/** @param {string} slug @param {string} name */
const model = (slug, name, creator = "alibaba") => testModel({ slug, name, model_creator: { id: creator, name: creator, slug: creator }, provider_icon_url: null });
/** @param {{ id: string, effort?: import("./model-reasoning.ts").ReasoningEffort | null }} row */
const run = (row) => ({ id: row.id, candidates: [row.id], effort: row.effort ?? null });

test("a source's other hyphens still name the model, and digits are never joined", () => {
  const models = [model("qwen3-8-max", "Qwen3.8 Max"), model("phi-1-5", "Phi 1.5", "microsoft")];
  const matches = matchCatalogRuns(models, [{ id: "qwen-3-8-max" }, { id: "phi-15" }], run);
  assert.equal(matches["qwen-3-8-max"].slug, "qwen3-8-max");
  assert.equal(matches["qwen-3-8-max"].family, undefined);
  assert.equal(matches["phi-15"], undefined);
});

test("a loose spelling two models share names neither", () => {
  const models = [model("qwen-3-max-v2", "Qwen 3 Max v2"), model("qwen3-max-v-2", "Qwen3 Max V 2")];
  assert.equal(matchCatalogRuns(models, [{ id: "qwen-3-max-v-2" }], run)["qwen-3-max-v-2"], undefined);
  assert.equal(matchCatalogRuns(models.slice(0, 1), [{ id: "qwen-3-max-v-2" }], run)["qwen-3-max-v-2"].slug, "qwen-3-max-v2");
});

test("a run of an unlisted configuration leads to its family, not to another configuration", () => {
  const models = [model("kimi-k3", "Kimi K3 (max)", "moonshotai"), model("kimi-k3-low", "Kimi K3 (low)", "moonshotai")];
  const matches = matchCatalogRuns(models, [{ id: "kimi-k3" }, { id: "kimi-k3", effort: "low" }], run);
  assert.deepEqual([matches["kimi-k3"].slug, matches["kimi-k3"].name, matches["kimi-k3"].family], ["kimi-k3", "Kimi K3", true]);
});

test("a family looked up for every row keeps its configurations in order, per catalogue", () => {
  const models = [model("qwen9-max", "Qwen9 Max (High)"), model("qwen9-max-low", "Qwen9 Max (Low)"), model("qwen9-flash", "Qwen9 Flash")];
  /** @param {string} slug */
  const slugs = (slug, catalogue = models) => getModelReasoningFamily(catalogue, slug)?.variants.map((variant) => variant.model.slug);
  assert.deepEqual(slugs("qwen9-max"), ["qwen9-max-low", "qwen9-max"]);
  assert.deepEqual(slugs("qwen9-max-low"), ["qwen9-max-low", "qwen9-max"], "sorting a family leaves the next lookup intact");
  assert.deepEqual(slugs("qwen9-flash"), ["qwen9-flash"]);
  assert.equal(getModelReasoningFamily(models, "missing"), null);
  assert.deepEqual(slugs("qwen9-max", models.slice(0, 1)), ["qwen9-max"], "another catalogue has its own families");
  const matches = matchCatalogRuns(models, [{ id: "qwen9-max", effort: "low" }], run);
  assert.equal(matches["qwen9-max"].slug, "qwen9-max-low");
});

test("a dated version is found by the name the catalogue shows, written with either date", () => {
  const models = [model("deepseek-v4-1-flash", "DeepSeek V4.1 Flash 1214 (Max)", "deepseek"), model("deepseek-v4-1-flash-0910", "DeepSeek V4.1 Flash (Max)", "deepseek")];
  const matches = matchCatalogRuns(models, [{ id: "deepseek-v4-1-flash-1214" }, { id: "deepseek-v4-1-flash-20261214" }, { id: "deepseek-v4-1-flash-20261017" }], run);
  assert.equal(matches["deepseek-v4-1-flash-1214"].slug, "deepseek-v4-1-flash");
  assert.equal(matches["deepseek-v4-1-flash-20261214"].slug, "deepseek-v4-1-flash");
  assert.equal(matches["deepseek-v4-1-flash-20261017"], undefined, "another date is another version");
});

test("a name two creators share names neither, and a plus sign is part of the name", () => {
  const shared = [model("a-beam", "Beam 1.0", "a"), model("b-beam", "Beam 1.0", "b")];
  assert.equal(matchCatalogRuns(shared, [{ id: "beam-1-0" }], run)["beam-1-0"], undefined);
  assert.equal(matchCatalogRuns(shared.slice(0, 1), [{ id: "beam-1-0" }], run)["beam-1-0"].slug, "a-beam");
  const plus = [model("cohere-r-plus-08-2024", "Command R+", "cohere")];
  assert.equal(matchCatalogRuns(plus, [{ id: "command-r" }], run)["command-r"], undefined);
  assert.equal(matchCatalogRuns(plus, [{ id: "command-r-plus" }], run)["command-r-plus"].slug, "cohere-r-plus-08-2024");
});

test("CursorBench: a name that ends in an effort word stays a model when the catalogue lists it as one", async () => {
  const { matchCursorBenchModels } = await import("./cursorbench-catalog.ts");
  const { splitCursorBenchName } = await import("./cursorbench-data.ts");
  const models = [
    model("qwen3-8", "Qwen3.8"), model("qwen3-8-max", "Qwen3.8 Max"),
    model("kimi-k3", "Kimi K3 (max)", "moonshotai"), model("kimi-k3-low", "Kimi K3 (low)", "moonshotai"),
  ];
  /** @param {string} name */
  const row = (name) => ({ id: name, ...splitCursorBenchName(name), score: 0.5, cost_per_task_usd: null, tokens_per_task: null, steps_per_task: null });
  const matches = matchCursorBenchModels(models, [row("Qwen3.8 Max"), row("Kimi K3 Low")]);
  assert.equal(matches["Qwen3.8 Max"].slug, "qwen3-8-max");
  assert.equal(matches["Kimi K3 Low"].slug, "kimi-k3-low");
});

test("CodeBench: Grok 5 Beta is the catalogue's Grok 5, at the level it ran", async () => {
  const { matchCursorBenchModels } = await import("./cursorbench-catalog.ts");
  const { splitCursorBenchName } = await import("./cursorbench-data.ts");
  const models = [model("grok-5", "Grok 5 (Max)", "xai"), model("grok-5-high", "Grok 5 (High)", "xai")];
  const rows = ["Grok 5 Beta Max", "Grok 5 Beta High", "Grok 5 Beta Low"].map((id) => ({ id, ...splitCursorBenchName(id), score: 0.5, cost_per_task_usd: null, tokens_per_task: null, steps_per_task: null }));
  const matches = matchCursorBenchModels(models, rows);
  assert.deepEqual(rows.map(({ id }) => matches[id].slug), ["grok-5", "grok-5-high", "grok-5"]);
  assert.equal(matches["Grok 5 Beta Low"].family, true);
});
