import assert from "node:assert/strict";
import test from "node:test";
import { androidBenchSlugCandidates, parseAndroidBench, parseAndroidBenchSearch, selectAndroidBenchRows, splitAndroidBenchName } from "./android-bench-data.ts";

/** @typedef {{ name: string, effort?: string, agent?: string, lab?: string, weight?: string, dialog?: string }} ModelCell */

// Mirrors one row of Google's score tables, with its comments, icon and dialog id.
/** @param {ModelCell} model */
const modelCell = ({ name, effort, agent, lab = "anthropic", weight = "closed", dialog }) => `<td>
  <!-- weight___${weight} --><!-- ${agent ?? "none"} -->
  <img src="/static/images/bench/icons/${lab}.png" alt="">
  <span class="android-bench-score-model-name"${dialog ? ` data-modal-dialog-id="android-bench-score-model-dialog-${dialog}"` : ""}>${name}${effort ? ` <span class="android-bench-score-reasoning-effort">(${effort})</span>` : ""}</span><br>
  ${agent ? `<span class="android-bench-score-agent">${agent}</span>` : ""}
</td>`;
/** @param {string} text */
const value = (text) => `<td><b class="android-bench-score-value">${text}</b></td>`;
/**
 * @param {ModelCell} model
 * @param {string} score
 * @param {string} completion
 * @param {string} latency
 * @param {string} cost
 */
const v2Row = (model, score, completion, latency, cost) =>
  `<tr class="android-bench-score-table-row">${modelCell(model)}${value(score)}<td>24.0 — 54.7</td>${value(completion)}<td>${latency}</td><td>${cost}</td></tr>`;
/** @param {ModelCell} model @param {string} score @param {string} latency @param {string} cost */
const v1Row = (model, score, latency, cost) =>
  `<tr class="android-bench-score-table-row">${modelCell(model)}${value(score)}<td>87.4 &mdash; 95.7</td><td>${latency}</td><td>${cost}</td></tr>`;
/** @param {string[]} v2 @param {string[]} v1 */
const page = (v2, v1) => `<h1>Android Bench 2.0</h1>
<devsite-selector class="android-bench-benchmark-tabs">
<section><h3 id="long-horizon-task-results">Long-horizon task results</h3><table><tr><th title="Average percentage of 30 tasks">Pass rate</th></tr>${v2.join("")}</table></section>
<section><h3 id="1-0-task-results">1.0 task results</h3><table><tr><th title="Average percentage of 100 tasks">Score</th></tr>${v1.join("")}</table></section>
</devsite-selector>`;

const fable = { name: "Claude Fable 5.2", effort: "max", agent: "claude-code", dialog: "anthropic/claude-fable-5-2" };
const gpt = { name: "GPT 6.1 Sol", effort: "max", agent: "codex", lab: "openai", dialog: "openai/gpt-6.1-sol" };
const qwen = { name: "Qwen4 Max", effort: "default", agent: "qwen-coder", lab: "qwen", weight: "open", dialog: "openrouter/qwen/qwen4-max" };

test("Android Bench reads both tables, their task counts and the version", () => {
  const data = parseAndroidBench(page(
    [v2Row(gpt, "29.3", "82.8", "26.6", "$99.5"), v2Row(fable, "40.0", "87.7", "84.3", "$2,989.6"), v2Row(qwen, "0.0", "40.1", "9.9", "$26")],
    [v1Row({ name: "Claude Opus 5" }, "91.8", "13.2", "$175.4")],
  ));
  assert.equal(data.version, "2.0");
  assert.equal(data.long_horizon.tasks, 30);
  assert.equal(data.v1.tasks, 100);
  assert.deepEqual(data.long_horizon.rows.map((row) => row.id), ["claude-fable-5-2-max-claude-code", "gpt-6-1-sol-max-codex", "qwen4-max-qwen-coder"]);
  const [top, , zero] = data.long_horizon.rows;
  assert.deepEqual(
    [top.model, top.effort, top.agent, top.lab, top.creator_slug, top.open_weights, top.score, top.ci_low, top.ci_high, top.completion_rate, top.latency_hours, top.cost_per_run_usd, top.source_slug],
    ["Claude Fable 5.2", "max", "claude-code", "anthropic", "anthropic", false, 40, 24, 54.7, 87.7, 84.3, 2989.6, "claude-fable-5-2"],
  );
  // A measured zero stays a score; "default" is no reasoning level.
  assert.equal(zero.score, 0);
  assert.equal(zero.effort, null);
  assert.equal(zero.open_weights, true);
  assert.equal(zero.source_slug, "qwen4-max");
  const [opus] = data.v1.rows;
  assert.deepEqual([opus.agent, opus.completion_rate, opus.ci_low, opus.ci_high, opus.latency_hours, opus.cost_per_run_usd], [null, null, 87.4, 95.7, 13.2, 175.4]);
});

test("Android Bench reads its tables when the source adds attributes to the tabs", () => {
  // The live page writes <devsite-selector class="android-bench-benchmark-tabs" no-overflow>.
  const html = page([v2Row(fable, "40.0", "87.7", "84.3", "$2,989.6")], [v1Row({ name: "Claude Opus 5" }, "91.8", "13.2", "$175.4")])
    .replace('class="android-bench-benchmark-tabs">', 'class="android-bench-benchmark-tabs" no-overflow>');
  assert.ok(html.includes("no-overflow"));
  const data = parseAndroidBench(html);
  assert.equal(data.long_horizon.rows.length, 1);
  assert.equal(data.v1.rows.length, 1);
});

test("Android Bench skips rows without a score and keeps the first of duplicates", () => {
  const data = parseAndroidBench(page(
    [v2Row(fable, "40.0", "87.7", "1", "$1"), v2Row(fable, "12.0", "1", "1", "$1"), v2Row(gpt, "—", "1", "1", "$1"), v2Row(gpt, "140", "1", "1", "$1")],
    [],
  ));
  assert.deepEqual(data.long_horizon.rows.map((row) => row.score), [40]);
  assert.deepEqual(parseAndroidBench("<html></html>").long_horizon.rows, []);
});

test("Android Bench name, slug candidates, selection and URL state", () => {
  assert.deepEqual(splitAndroidBenchName("Gemini 4 Neon (high)"), { model: "Gemini 4 Neon", effort: "high" });
  assert.deepEqual(splitAndroidBenchName("Gemini 3.7 Flash"), { model: "Gemini 3.7 Flash", effort: null });
  assert.deepEqual(androidBenchSlugCandidates({ model: "GPT 6.1 Sol", source_slug: "gpt-6-1-sol" }), ["gpt-6-1-sol"]);
  assert.deepEqual(androidBenchSlugCandidates({ model: "Qwen4 Max", source_slug: null }), ["qwen4-max"]);
  const { rows } = parseAndroidBench(page([v2Row(fable, "40", "1", "1", "$300"), v2Row(gpt, "30", "1", "1", "$99"), v2Row(qwen, "20", "1", "1", "")], [])).long_horizon;
  assert.deepEqual(selectAndroidBenchRows(rows, { query: "", sort: "cost", openWeights: false }).map((row) => row.model), ["GPT 6.1 Sol", "Claude Fable 5.2", "Qwen4 Max"]);
  assert.deepEqual(selectAndroidBenchRows(rows, { query: "codex", sort: "score", openWeights: false }).map((row) => row.model), ["GPT 6.1 Sol"]);
  assert.deepEqual(selectAndroidBenchRows(rows, { query: "", sort: "score", openWeights: true }).map((row) => row.model), ["Qwen4 Max"]);
  assert.deepEqual(parseAndroidBenchSearch({ q: "  gpt ", view: "v1", sort: "cost", open: "1" }), { q: "gpt", view: "v1", sort: "cost", open: true });
  assert.deepEqual(parseAndroidBenchSearch({ view: "long_horizon", sort: "score", open: "0" }), {});
});
