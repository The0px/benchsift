import assert from "node:assert/strict";
import test from "node:test";

import { barWithinBoard, parseLeaderboardSearch, rankByScore, selectBoard, selectBoardRows, uniqueRows } from "./leaderboard-data.ts";
import { matchLeaderboardNames, mergeLeaderboardScores, runFromName } from "./leaderboard-catalog.ts";
import { matchMtebModels } from "./leaderboard-models.ts";
import { lmArenaTotal, parseLmArenaBoard } from "./lmarena-data.ts";
import { parseMtebBoard } from "./mteb-data.ts";
import { parseArcAgi } from "./arc-agi-data.ts";
import { parseMathArena } from "./matharena-data.ts";

const row = (id, rank, score, extra = {}) => ({ id, name: id, organisation: null, rank, score, interval: null, cost_usd: null, values: {}, note: null, url: null, ...extra });

test("ranks ties together and skips the next rank", () => {
  const ranked = rankByScore([{ id: "c", score: 0.5 }, { id: "a", score: 0.9 }, { id: "b", score: 0.9 }, { id: "d", score: 0.1 }]);
  assert.deepEqual(ranked.map((entry) => [entry.id, entry.rank]), [["a", 1], ["b", 1], ["c", 3], ["d", 4]]);
});

test("a search or the cost order never renumbers ranks", () => {
  const rows = [row("alpha", 1, 0.9, { cost_usd: 4 }), row("beta", 2, 0.8), row("gamma", 3, 0.7, { cost_usd: 1, organisation: "Acme" })];
  assert.deepEqual(selectBoardRows(rows, { query: "acme", sort: "rank" }).map((entry) => entry.rank), [3]);
  assert.deepEqual(selectBoardRows(rows, { query: "", sort: "cost" }).map((entry) => entry.id), ["gamma", "alpha", "beta"]);
  assert.deepEqual(selectBoardRows(rows, { query: "catalogue", sort: "rank", names: { beta: "Catalogue Name" } }).map((entry) => entry.id), ["beta"]);
  assert.deepEqual(uniqueRows([row("a", 1, 1), row("a", 2, 0.5)]).length, 1);
});

test("URL state omits defaults and rejects malformed boards", () => {
  assert.deepEqual(parseLeaderboardSearch({ board: "text_to_image", q: "  gpt ", sort: "cost" }), { board: "text_to_image", q: "gpt", sort: "cost" });
  assert.deepEqual(parseLeaderboardSearch({ board: "../x", q: "", sort: "rank" }), {});
  const data = { boards: [{ id: "one", rows: [row("a", 1, 10), row("b", 2, 5)], updated_at: null }] };
  assert.equal(selectBoard(data, "unknown")?.id, "one");
  assert.equal(selectBoard({ boards: [] }, undefined), null);
  assert.equal(barWithinBoard(5, data.boards[0]), 0);
  assert.equal(barWithinBoard(10, data.boards[0]), 1);
});

test("a name matches by slug and effort, and other brackets match no configuration", () => {
  assert.deepEqual(runFromName("GPT-6.2 Astra (Max)"), { candidates: ["gpt-6-2-astra"], effort: "max", family: ["gpt-6-2-astra"] });
  assert.deepEqual(runFromName("Mistral Large 3"), { candidates: ["mistral-large-3"], effort: null, family: ["mistral-large-3"] });
  assert.deepEqual(runFromName("Claude Opus 4.6 (120K, High)"), { candidates: [], effort: null, family: ["claude-opus-4-6"] });
  assert.deepEqual(runFromName("Gemini 3 Pro (preview)"), { candidates: [], effort: null, family: ["gemini-3-pro"] });
});

test("a row whose configuration the catalogue lacks links to its model's family and takes no score", () => {
  const model = (slug, name) => ({ id: slug, slug, name, model_creator: { id: "acme", slug: "acme", name: "Acme" }, evaluations: {}, pricing: {} });
  const models = [
    model("atlas-5", "Atlas 5 (Non-reasoning, High)"),
    model("atlas-5-adaptive", "Atlas 5 (Max)"),
    model("solo-2", "Solo 2"),
  ];
  const names = ["Atlas 5 (Max)", "Atlas 5", "Atlas 5 (120K, High)", "Atlas 5 (Low)", "Solo 2", "Solo 2 (Preview)", "Unknown 9"];
  const data = { boards: [{ id: "text", rows: names.map((name, index) => row(name, index + 1, 100 - index)), updated_at: null }] };
  const matches = matchLeaderboardNames(models, data);

  // The configuration the catalogue lists keeps its own page and name.
  assert.deepEqual([matches["Atlas 5 (Max)"].slug, matches["Atlas 5 (Max)"].name], ["atlas-5-adaptive", "Atlas 5 (Max)"]);
  // The others lead to the family's page under the source's own name.
  for (const name of ["Atlas 5", "Atlas 5 (120K, High)", "Atlas 5 (Low)"]) {
    assert.deepEqual([matches[name].slug, matches[name].name, matches[name].creatorSlug], ["atlas-5", name, "acme"]);
  }
  assert.equal(matches["Solo 2"].slug, "solo-2");
  assert.deepEqual([matches["Solo 2 (Preview)"].slug, matches["Solo 2 (Preview)"].name], ["solo-2", "Solo 2 (Preview)"]);
  assert.equal(matches["Unknown 9"], undefined);

  // Scores stay with the configurations that ran: a family link lends none.
  const scored = mergeLeaderboardScores(models, data, { text: "bench_score" }).models;
  assert.deepEqual(scored.map((entry) => entry.evaluations.bench_score), [undefined, 100, 96]);
});

test("a repository shared by several catalogue models matches nothing", () => {
  const model = (slug, repo) => ({ slug, name: slug, model_creator: { slug: "acme", name: "Acme" }, huggingface_id: repo });
  const data = { boards: [{ id: "b", rows: [row("Acme/One", 1, 1), row("acme/shared", 2, 0.5)], updated_at: null }] };
  const matches = matchMtebModels([model("one", "acme/one"), model("s1", "acme/shared"), model("s2", "acme/shared")], data);
  assert.deepEqual(Object.keys(matches), ["Acme/One"]);
  assert.equal(matches["Acme/One"].slug, "one");
});

test("LMArena keeps overall rows with a rating and a rank", () => {
  const entry = (extra) => ({ row: { model_name: "Model A (High)", organization: "acme", license: "Proprietary", rating: 1500.4, rating_lower: 1490, rating_upper: 1510, vote_count: 1200, rank: 1, category: "overall", leaderboard_publish_date: "2026-11-22", ...extra } });
  const page = { num_rows_total: 4, rows: [entry({ model_name: "Model B", rank: 2, rating: 1400, rating_lower: 1410, rating_upper: 1420 }), entry({}), entry({ model_name: "Topic", category: "coding" }), entry({ model_name: "No rating", rating: null }), entry({})] };
  assert.equal(lmArenaTotal(page), 4);
  const board = parseLmArenaBoard("text", [page]);
  assert.deepEqual(board.rows.map((entry) => entry.name), ["Model A (High)", "Model B"]);
  assert.deepEqual(board.rows[0].interval, [1490, 1510]);
  // An interval that does not hold its rating is the source's mistake: none is drawn.
  assert.equal(board.rows[1].interval, null);
  assert.equal(board.rows[0].values.votes, 1200);
  assert.equal(board.updated_at, "2026-11-22");
  assert.equal(parseLmArenaBoard("text", [{ error: "loading" }]), null);
});

test("MTEB leaves out models without a mean and orders by it", () => {
  const entry = (name, meanTask, extra = {}) => ({ rank: 9, model: { name, url: `https://huggingface.co/${name}`, totalParamsB: 7.5, embeddingDim: 4096, maxTokens: 32768 }, meanTask, meanTaskType: 0.6, ...extra });
  const payload = { benchmarkName: "MTEB(eng, v2)", rows: [entry("acme/small", 0.61), entry("acme/partial", null), entry("solo", 0.72), entry("acme/odd", 1.4)] };
  const board = parseMtebBoard("english", "MTEB(eng, v2)", payload);
  assert.deepEqual(board.rows.map((entry) => [entry.rank, entry.id, entry.name, entry.organisation]), [[1, "solo", "solo", null], [2, "acme/small", "small", "acme"]]);
  assert.deepEqual(board.rows[1].values, { byType: 0.6, parameters: 7.5, dimensions: 4096, tokens: 32768 });
  assert.equal(parseMtebBoard("english", "MTEB(eng, v2)", { ...payload, benchmarkName: "Other" }), null);
});

test("ARC-AGI joins evaluations to ranked systems on the semi-private sets", () => {
  const models = [
    { id: "acme-one-high", displayName: "One (High)", providerId: "Acme", modelType: "CoT" },
    { id: "kaggle-team", displayName: "Team", providerId: "ARC Prize 2026", rankingEligible: false },
    { id: "human_panel", displayName: "Human Panel", providerId: "Human" },
  ];
  const evaluation = (modelId, datasetId, score, extra = {}) => ({ modelId, datasetId, score, costPerTask: 0.5, display: true, resultsUrl: "/results/acme-one", ...extra });
  const data = parseArcAgi([
    evaluation("acme-one-high", "v2_Semi_Private", 0.4),
    evaluation("acme-one-high", "v2_Public_Eval", 0.9),
    evaluation("acme-one-high", "v1_Semi_Private", 0.8, { display: false }),
    evaluation("acme-one-high", "v3_Semi_Private", 0.2, { costPerTask: null, resultsUrl: "javascript:alert(1)" }),
    evaluation("kaggle-team", "v2_Semi_Private", 0.9),
    evaluation("human_panel", "v2_Semi_Private", 1),
    evaluation("unknown", "v2_Semi_Private", 0.5),
  ], models);
  assert.deepEqual(data.boards.map((board) => [board.id, board.rows.length]), [["arc-agi-2", 1], ["arc-agi-3", 1]]);
  assert.deepEqual({ ...data.boards[0].rows[0] }, { id: "acme-one-high", name: "One (High)", organisation: "Acme", score: 0.4, interval: null, cost_usd: 0.5, values: {}, note: "CoT", url: "https://arcprize.org/results/acme-one", rank: 1 });
  assert.equal(data.boards[1].rows[0].cost_usd, null);
  assert.equal(data.boards[1].rows[0].url, null);
  assert.deepEqual(parseArcAgi({}, []), { boards: [] });
});

test("MathArena reads ranked rows and skips those without a figure", () => {
  const tr = (href, cells) => `<tr class="model-row"\n data-href="${href}" data-model-name="x">${cells.map((cell) => `<td class="c">${cell}</td>`).join("")}</tr>`;
  const html = `<table><tbody>
    ${tr("/models/acme_one", [" 1 ", '<a href="/models/acme_one">One &amp; Only (max)</a>', "Acme", '<span> 92.9% <span class="small-ci">±3.0%</span></span>', '<span> $1,002.46 <span>±$0.11</span></span>', "2026-11-17"])}
    ${tr("/models/acme_two", ["2", "<a>Two</a>", "Acme", "<span>50.0%</span>", "<span> — </span>", "—"])}
    ${tr("/models/acme_none", [" — ", "<a>None</a>", "Acme", "<span> — </span>", "<span> — </span>", "—"])}
  </tbody></table>`;
  const [board] = parseMathArena(html).boards;
  assert.equal(board.rows.length, 2);
  const [first, second] = board.rows;
  assert.deepEqual([first.id, first.name, first.rank, first.cost_usd, first.url], ["acme_one", "One & Only (max)", 1, 1002.46, "https://matharena.ai/models/acme_one"]);
  assert.ok(Math.abs(first.score - 0.929) < 1e-9 && Math.abs(first.interval[0] - 0.899) < 1e-9 && Math.abs(first.interval[1] - 0.959) < 1e-9);
  assert.deepEqual([second.interval, second.cost_usd], [null, null]);
  assert.deepEqual(parseMathArena("<html></html>"), { boards: [] });
});

test("scores reach the catalogue under the board's key, the exact configuration first", async () => {
  const { mergeLeaderboardScores } = await import("./leaderboard-catalog.ts");
  const model = (slug, extra = {}) => ({ id: slug, slug, name: slug, model_creator: { slug: "acme", name: "Acme" }, evaluations: { gpqa: 0.5 }, pricing: {}, ...extra });
  const models = [model("atlas-5"), model("solo-2")];
  const data = {
    boards: [
      { id: "text", updated_at: null, rows: [row("Atlas 5 (High)", 1, 1500), row("Atlas 5 (Low)", 2, 1400), row("Solo 2", 3, 1300), row("Unknown 9", 4, 1200), row("Solo 2 (preview)", 5, 1900)] },
      { id: "vision", updated_at: null, rows: [row("Solo 2", 1, 1250)] },
    ],
  };
  const merged = mergeLeaderboardScores(models, data, { text: "lmarena_text" });
  assert.equal(merged.matched, 2);
  // A family listed once keeps its best run; a board without a key writes nothing.
  assert.deepEqual(merged.models[0].evaluations, { gpqa: 0.5, lmarena_text: 1500 });
  assert.deepEqual(merged.models[1].evaluations, { gpqa: 0.5, lmarena_text: 1300 });
  assert.equal(mergeLeaderboardScores(models, { boards: [] }, { text: "lmarena_text" }).models[0], models[0]);
});
