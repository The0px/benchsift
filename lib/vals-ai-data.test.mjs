import assert from "node:assert/strict";
import { required, testModel } from "./test-fixtures.ts";
import test from "node:test";
import { matchValsAiModels, mergeValsAiScores } from "./leaderboard-catalog.ts";
import { VALS_AI_BOARDS, parseValsAiIndex, valsAiDetailUrl } from "./vals-ai-data.ts";

/** @param {unknown} value @returns {unknown} */
const encode = (value) => Array.isArray(value)
  ? [1, value.map(encode)]
  : [0, value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, encode(entry)])) : value];
/** @param {string} component @param {object} props */
const island = (component, props) =>
  `<astro-island uid="1" component-url="/_astro/${component}.Ab1_-x.js?dpl=1" props="${JSON.stringify(Object.fromEntries(Object.entries(props).map(([key, value]) => [key, encode(value)]))).replace(/&/g, "&amp;").replace(/"/g, "&quot;")}" ssr></astro-island>`;
/** @param {number} rank @param {string} slug @param {string} name */
const row = (rank, slug, name) => `<tr> <td>${rank}</td> <th scope="row"> <a href="/models/${slug}">${name}</a> </th> <td>1%</td></tr>`;

/** @param {number | null} accuracy */
const run = (accuracy, extra = {}) => ({ accuracy, stderr: 1, cost_per_test: 2.5, latency: 600, ...extra });
const page = (version = "2.3") => [
  island("ValsIndexSection", { regularLeaderboardItems: [{ slug: "acme_atlas-5.1", sections: [{ label: "Finance", score: 72 }, { label: "Other", score: 10 }] }] }),
  island("ScatterGraph", { benchmarkView: {
    metadata: { benchmark: "Vals Index", version, updated: "2026-12-22" },
    tasks: { overall: { "acme/atlas-5.1": run(70), "baseten/nova-2": run(60, { cost_per_test: 0 }), "acme/no-score": run(null), "acme/mixed": run(40) } },
  } }),
  island("BenchmarkViewLoader", { benchmarkViewUrl: "/_astro/benchmark_view_vals_index.BIUUkKz-.json" }),
  `<table aria-labelledby="benchmark-leaderboard-title"><tr><th>#</th></tr>`,
  row(2, "baseten_nova-2", "Nova 2 &amp; Co"), row(1, "acme_atlas-5.1", "Atlas 5.1"), row(3, "acme_no-score", "No score"), row(4, "acme_mixed", "Mixed"), row(5, "acme_absent", "Absent"),
  "</table>",
].join("");
const detail = { tasks: {
  overall: {},
  one: { "acme/atlas-5.1": { reasoning_effort: "max" }, "acme/mixed": { reasoning_effort: "high" } },
  two: { "acme/atlas-5.1": { compute_effort: "max" }, "acme/mixed": { reasoning_effort: "xhigh" } },
} };
/** @param {string} slug @param {string} name */
const model = (slug, name) => testModel({ slug, name, model_creator: { id: "acme", name: "Acme", slug: "acme" }, provider_icon_url: null });

test("reads the ranking, the figures of each model and the sectors", () => {
  const board = parseValsAiIndex(VALS_AI_BOARDS[0], page(), detail);
  assert.ok(board != null);
  assert.equal(board.title, "Vals Index v2.3");
  assert.equal(board.updated_at, "2026-12-22");
  assert.deepEqual(board.rows.map((entry) => [entry.rank, entry.name]), [[1, "Atlas 5.1 (max)"], [2, "Nova 2 & Co"], [4, "Mixed"]], "a row without a score is left out, and efforts that differ are not stated");
  const [atlas, nova] = board.rows;
  assert.equal(atlas.score, 0.7);
  assert.ok(atlas.interval != null);
  assert.deepEqual(atlas.interval.map((bound) => Math.round(bound * 100)), [69, 71]);
  assert.deepEqual(atlas.values, { sector_finance: 0.72, duration: 600 });
  assert.equal(nova.organisation, null, "a host is not the model's creator");
  assert.equal(nova.cost_usd, null, "a cost of zero is one the source does not have");
});

test("stands without the detail file, and yields nothing from another page", () => {
  assert.equal(required(parseValsAiIndex(VALS_AI_BOARDS[0], page(), null)).rows[0].name, "Atlas 5.1");
  assert.equal(parseValsAiIndex(VALS_AI_BOARDS[0], "<html></html>", null), null);
});

test("only follows a detail file of the site itself", () => {
  assert.equal(valsAiDetailUrl(page()), "https://www.vals.ai/_astro/benchmark_view_vals_index.BIUUkKz-.json");
  assert.equal(valsAiDetailUrl(island("BenchmarkViewLoader", { benchmarkViewUrl: "https://example.com/x.json" })), null);
  assert.equal(valsAiDetailUrl(island("BenchmarkViewLoader", { benchmarkViewUrl: "/_astro/../secret.json" })), null);
});

test("ties a row by its page's slug and stores only the version the key names", () => {
  const models = [model("atlas-5-1", "Atlas 5.1 (Max)"), model("atlas-5-1-low", "Atlas 5.1 (Low)")];
  /** @param {string} version */
  const read = (version) => ({ boards: [required(parseValsAiIndex(VALS_AI_BOARDS[0], page(version), detail))] });
  assert.equal(matchValsAiModels(models, read("2.3"))["acme_atlas-5.1"].slug, "atlas-5-1");
  assert.equal(mergeValsAiScores(models, read("2.3")).models[0].evaluations.vals_index_v2, 0.7);
  assert.equal(mergeValsAiScores(models, read("3")).matched, 0);
});
