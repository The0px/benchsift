import assert from "node:assert/strict";
import { required } from "./test-fixtures.ts";
import test from "node:test";

import {
  HARNESS_ALL,
  harnessEfforts,
  parseHarnessLeaderboard,
  parseHarnessLeaderboardSearch,
  selectHarnessRows,
  selectHarnessView,
} from "./harness-leaderboard-data.ts";

/** @param {number} macro @param {number | null} rank */
const result = (macro, rank, extra = {}) => ({
  macro,
  rank,
  group: rank === 1 ? 1 : 2,
  ci: [macro - 0.02, macro + 0.02],
  cost_per_trial: 0.4,
  tokens_per_trial: 9_000_000,
  agent_s_per_trial: 1500,
  pass_all3: 0.3,
  pass_any3: 0.6,
  benchmarks: {
    "terminal-bench-2.1": { rate: 0.52, ci: [0.48, 0.56], n_tasks: 696 },
    "deep-swe": { rate: 0.4, ci: [0.37, 0.43], n_tasks: 888 },
    featurebench: { rate: 0.9 },
  },
  ...extra,
});

/** @param {Record<string, ReturnType<typeof result>>} harnesses @param {string[]} ranking */
const table = (harnesses, ranking) => ({ harnesses, ranking });

const PAYLOAD = {
  generated_at: "2026-12-07T16:17:11Z",
  version: "0.1.16",
  config: {
    harnesses: {
      "copilot-cli": { display: "Copilot CLI", vendor: "GitHub", version: "1.0.109", lens: "https://example.hf.space/#/h/copilot-cli" },
      hermes: { display: "Hermes Agent", vendor: "Nous Research", version: "v0.22.1", lens: "javascript:alert(1)" },
      openclaw: { display: "OpenClaw", vendor: "OpenClaw", version: "2026.11.1" },
      ghost: { display: "Ghost" },
      nameless: { vendor: "Nobody" },
    },
    benchmarks: {
      "terminal-bench-2.1": { display: "Terminal-Bench 2.1", url: "https://github.com/harbor-framework/terminal-bench-2-1" },
      "deep-swe": { display: "DeepSWE v1.1", url: "http://deepswe.example" },
    },
    models: {
      "zai-org/GLM-5.3-Flash": { display: "GLM-5.3-Flash", org: "Z.ai" },
      "never/Measured": { display: "Never measured", org: "Nobody" },
    },
  },
  leaderboard: {
    [HARNESS_ALL]: {
      stages: {
        full: {
          efforts: {
            [HARNESS_ALL]: table(
              {
                "copilot-cli": result(0.5316, 1),
                hermes: result(0.4992, 7, { cost_per_trial: 0.25 }),
                openclaw: result(0.4636, 13, { cost_per_trial: null, tokens_per_trial: "many", ci: [0.6, 0.4] }),
                ghost: result(1.4, 14),
                nameless: result(0.3, 15),
                unranked: result(0.3, null),
              },
              ["copilot-cli", "hermes", "openclaw", "ghost", "nameless", "unranked", "hermes", "<img src=x>"],
            ),
          },
        },
        pilot: { efforts: { [HARNESS_ALL]: table({ "copilot-cli": result(0.99, 1) }, ["copilot-cli"]) } },
      },
    },
    "zai-org/GLM-5.3-Flash": {
      stages: {
        full: {
          efforts: {
            low: table({ hermes: result(0.6, 1), openclaw: result(0.59, 1) }, ["hermes", "openclaw"]),
            [HARNESS_ALL]: table({ openclaw: result(0.61, 1), hermes: result(0.6, 1) }, ["openclaw", "hermes"]),
            "Not An Effort": table({ hermes: result(0.6, 1) }, ["hermes"]),
          },
        },
      },
    },
    "unknown/Model": { stages: { full: { efforts: { high: table({ hermes: result(0.6, 1) }, ["hermes"]) } } } },
    "<script>": { stages: { full: { efforts: { high: table({ hermes: result(0.6, 1) }, ["hermes"]) } } } },
  },
};

test("a harness row needs a name, a rate in [0, 1] and the source's rank; missing figures stay null", () => {
  const data = parseHarnessLeaderboard(PAYLOAD);
  assert.equal(data.version, "0.1.16");
  assert.equal(data.generated_at, "2026-12-07T16:17:11Z");
  const all = selectHarnessView(data, {});
  assert.ok(all != null);
  assert.deepEqual(all.rows.map((row) => [row.id, row.rank]), [["copilot-cli", 1], ["hermes", 7], ["openclaw", 13]]);

  const [copilot, hermes, openclaw] = all.rows;
  assert.deepEqual(
    { name: copilot.name, vendor: copilot.vendor, version: copilot.version, rate: copilot.rate, group: copilot.group, runs_url: copilot.runs_url },
    { name: "Copilot CLI", vendor: "GitHub", version: "1.0.109", rate: 0.5316, group: 1, runs_url: "https://example.hf.space/#/h/copilot-cli" },
  );
  assert.ok(copilot.ci != null);
  assert.deepEqual(copilot.ci.map((value) => Number(value.toFixed(4))), [0.5116, 0.5516]);
  assert.equal(copilot.seconds_per_trial, 1500);
  // Only a benchmark the source scores is kept.
  assert.deepEqual(Object.keys(copilot.benchmarks), ["terminal-bench-2.1", "deep-swe"]);
  assert.deepEqual(copilot.benchmarks["deep-swe"], { rate: 0.4, ci: [0.37, 0.43], tasks: 888 });
  // A link that is not https is not a link.
  assert.equal(hermes.runs_url, null);
  assert.equal(openclaw.cost_per_trial_usd, null);
  assert.equal(openclaw.tokens_per_trial, null);
  assert.equal(openclaw.ci, null);
  assert.equal(openclaw.pass_all3, 0.3);
});

test("views are the published stage of the models the source lists; a restarting source yields none", () => {
  const data = parseHarnessLeaderboard(PAYLOAD);
  assert.deepEqual(data.views.map((view) => `${view.model}|${view.effort}`), [`${HARNESS_ALL}|${HARNESS_ALL}`, "zai-org/GLM-5.3-Flash|low", `zai-org/GLM-5.3-Flash|${HARNESS_ALL}`]);
  assert.deepEqual(data.models, [{ id: "zai-org/GLM-5.3-Flash", name: "GLM-5.3-Flash", org: "Z.ai" }]);
  assert.deepEqual(data.benchmarks, [
    { id: "terminal-bench-2.1", name: "Terminal-Bench 2.1", url: "https://github.com/harbor-framework/terminal-bench-2-1" },
    { id: "deep-swe", name: "DeepSWE v1.1", url: null },
  ]);
  assert.deepEqual(harnessEfforts(data, "zai-org/GLM-5.3-Flash"), [HARNESS_ALL, "low"]);

  for (const payload of [null, "x", {}, { generated_at: null }, { ...PAYLOAD, generated_at: null }, { ...PAYLOAD, generated_at: "soon" }, { ...PAYLOAD, leaderboard: [] }]) {
    assert.deepEqual(parseHarnessLeaderboard(payload).views, []);
  }
});

test("a view is chosen by model and effort, falling back to the aggregates", () => {
  const data = parseHarnessLeaderboard(PAYLOAD);
  assert.deepEqual(required(selectHarnessView(data, { model: "zai-org/GLM-5.3-Flash", effort: "low" })).rows.map((row) => row.id), ["hermes", "openclaw"]);
  assert.deepEqual(required(selectHarnessView(data, { model: "zai-org/GLM-5.3-Flash" })).rows.map((row) => row.id), ["openclaw", "hermes"]);
  assert.equal(required(selectHarnessView(data, { model: "zai-org/GLM-5.3-Flash", effort: "max" })).effort, HARNESS_ALL);
  assert.equal(required(selectHarnessView(data, { model: "unknown/Model", effort: "low" })).model, HARNESS_ALL);
  assert.equal(selectHarnessView(parseHarnessLeaderboard({}), {}), null);
});

test("search and the cost order keep the source's ranks; a missing cost sorts last", () => {
  const { rows } = required(selectHarnessView(parseHarnessLeaderboard(PAYLOAD), {}));
  assert.deepEqual(selectHarnessRows(rows, { query: "nous", sort: "rank" }).map((row) => [row.id, row.rank]), [["hermes", 7]]);
  assert.deepEqual(selectHarnessRows(rows, { query: " CLAW ", sort: "rank" }).map((row) => row.rank), [13]);
  assert.deepEqual(selectHarnessRows(rows, { query: "", sort: "cost" }).map((row) => row.id), ["hermes", "copilot-cli", "openclaw"]);
});

test("the URL keeps only a valid model, effort, sort and query; defaults are omitted", () => {
  assert.deepEqual(parseHarnessLeaderboardSearch({ sort: "rank", q: "  ", model: "_all", effort: "_all" }), {});
  assert.deepEqual(parseHarnessLeaderboardSearch({ sort: "cost", q: " claw ", model: "zai-org/GLM-5.3-Flash", effort: "low" }), {
    q: "claw",
    model: "zai-org/GLM-5.3-Flash",
    effort: "low",
    sort: "cost",
  });
  assert.deepEqual(parseHarnessLeaderboardSearch({ model: "../etc/passwd", effort: "<b>", q: 4 }), {});
  assert.equal(required(parseHarnessLeaderboardSearch({ q: "x".repeat(200) }).q).length, 80);
});
