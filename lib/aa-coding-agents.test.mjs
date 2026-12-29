import assert from "node:assert/strict";
import test from "node:test";
import { extractRowsFromRSC, parseCodingAgents } from "./aa-coding-agents.ts";

/** @param {string} id */
const row = (id, extra = {}) => ({
  id,
  agentName: "Test harness",
  modelName: id,
  hostModelSlug: `openai_${id}`,
  indexScore: 0.5,
  ...extra,
});
/** @param {unknown[]} rows @param {unknown[]} benchmarkRows */
const flight = (rows, benchmarkRows) =>
  `e:${JSON.stringify(["$", "div", null, { rows, benchmarkRows }])}`;

test("AA compound models retain both logos and names using the source creator metadata", () => {
  const [fusion, muse, unknown] = parseCodingAgents(
    flight(
      [],
      [
        row("fusion", {
          agentName: "Devin Fusion CLI",
          provider: "cognition",
          display: {
            agent: "Devin Fusion CLI",
            model: "GPT-6 Astra XHigh + SWE-2 Medium",
          },
        }),
        row("muse", {
          agentName: "Muse Code 1.0.2 RC",
          display: {
            agent: "Muse Code",
            model: "Muse Spark",
            creator: { agent: "Meta", model: "Meta" },
          },
        }),
        row("unknown", { display: { model: "First + Second" } }),
      ],
    ),
  );
  assert.equal(fusion.agent_creator_slug, "cognition");
  assert.deepEqual(fusion.models, [
    { name: "GPT-6 Astra XHigh", creator: "openai" },
    { name: "SWE-2 Medium", creator: "cognition" },
  ]);
  assert.equal(muse.agent_creator_slug, "meta");
  assert.equal(muse.models[0].creator, "meta");
  assert.ok(unknown.models.every((model) => model.creator === null));
});

test("AA full leaderboard resolves highlighted records and includes non-highlighted agents", () => {
  const payload = flight(
    [row("highlight")],
    ["$e:props:rows:0", row("full-only")],
  );
  assert.deepEqual(
    parseCodingAgents(payload).map((agent) => agent.id),
    ["highlight", "full-only"],
  );
});

test("AA published benchmark versions stay distinct from historical fields", () => {
  const payload = flight(
    [],
    [
      row("versioned", {
        evals: [
          {
            datasetIndexName: "deep-swe-v1.1",
            evaluationDatasetSlug: "DeepSWE v1.1",
            mean: { reward: 0 },
          },
          {
            datasetIndexName: "terminal-bench-v4",
            evaluationDatasetSlug: "Terminal-Bench 4.0",
            mean: { reward: 0.6 },
          },
        ],
        mean: { costUsd: 0, agentWallTimeSec: -5, cacheHitRate: 2 },
      }),
    ],
  );
  const [agent] = parseCodingAgents(payload);
  assert.equal(agent.coding_agent_index, 50);
  assert.equal(agent.benchmark_scores[0].value, 0);
  assert.equal(agent.benchmark_scores[1].label, "Terminal-Bench 4.0");
  assert.equal(agent.cost_per_task_usd, 0);
  assert.equal(agent.time_per_task_seconds, null);
  assert.equal(agent.cache_hit_rate, null);
});

test("AA component names follow the page, which keeps a dataset id across minor versions", () => {
  const evals = [
    { datasetIndexName: "terminal-bench-v4", evaluationDatasetSlug: "Terminal-Bench v4", mean: { reward: 0.6 } },
    { datasetIndexName: "swe-atlas-qna", evaluationDatasetSlug: "SWE-Atlas-QnA", mean: { reward: 0.4 } },
  ];
  const listed = ["$", "li", "terminal-bench-v4", { children: [["$", "span", null, { className: "font-medium", children: "Terminal-Bench 4.1" }]] }];
  const [agent] = parseCodingAgents(`${flight([], [row("named", { evals })])}\nf:${JSON.stringify([listed])}`);
  assert.deepEqual(
    agent.benchmark_scores.map(({ id, label }) => [id, label]),
    [["terminal-bench-v4", "Terminal-Bench 4.1"], ["swe-atlas-qna", "SWE-Atlas-QnA"]],
  );
});

test("AA missing, cyclic and inherited Flight references fail closed without a partial highlights fallback", () => {
  for (const ref of [
    "$f:props:rows:0",
    "$e:props:benchmarkRows:0",
    "$e:props:constructor",
  ]) {
    assert.equal(extractRowsFromRSC(flight([row("highlight")], [ref])), null);
    assert.deepEqual(parseCodingAgents(flight([row("highlight")], [ref])), []);
  }
  assert.equal(extractRowsFromRSC('{"rows":[],"benchmarkRows":[broken}'), null);
});

test("AA legacy JSON handles delimiters in labels and skips unavailable or invalid records", () => {
  const rows = [
    null,
    {},
    row("hidden", { isUnavailable: true }),
    row("valid", {
      modelName: 'Quoted "] }" model',
      indexScore: 2,
      componentScores: [
        null,
        { datasetIndexName: "deep-swe", mean: { reward: 0.4 } },
      ],
    }),
  ];
  const agents = parseCodingAgents(JSON.stringify({ rows }));
  assert.equal(agents.length, 1);
  assert.equal(agents[0].model_name, 'Quoted "] }" model');
  assert.equal(agents[0].coding_agent_index, null);
  assert.deepEqual(agents[0].benchmark_scores, [{ id: "deep-swe", label: "deep-swe", value: 0.4 }]);
});

test("AA agent and model creators and stated suffixes drive logos and efforts", () => {
  const [qwen, opus, mirror] = parseCodingAgents(
    flight(
      [],
      [
        row("qwen", {
          agentName: "Claude Code",
          provider: "alibaba_cloud",
          hostModelSlug: "alibaba_cloud_qwen3-8-max",
          display: { agent: "Claude Code", model: "Qwen3.8 Max" },
          model: { release: { slug: "qwen3-8-max", name: "Qwen3.8 Max" }, suffix: null },
          agentCreator: { slug: "anthropic" },
          modelCreators: [{ slug: "alibaba" }],
        }),
        row("opus", {
          agentName: "Claude Code",
          display: { agent: "Claude Code", model: "Claude Opus 5.5 (Max, Default Fallback)" },
          model: { release: { slug: "claude-opus-5-5", name: "Claude Opus 5.5" }, suffix: "Max, Default Fallback" },
          agentCreator: { slug: "anthropic" },
          modelCreators: [{ slug: "anthropic" }],
        }),
        row("mirror", {
          agentName: "Mirror",
          display: { agent: "Mirror", model: "Beam 1.0" },
          model: { release: { slug: "reflection-beam", name: "Beam 1.0" }, suffix: null },
          agentCreator: { slug: "reflection" },
          modelCreators: [{ slug: "reflection" }],
        }),
      ],
    ),
  );
  assert.deepEqual(qwen.models, [{ name: "Qwen3.8 Max", effort: null, creator: "alibaba" }]);
  assert.equal(qwen.model_creator_slug, "alibaba");
  assert.equal(qwen.agent_creator_slug, "anthropic");
  assert.deepEqual(opus.models, [{ name: "Claude Opus 5.5 (Default Fallback)", effort: "max", creator: "anthropic" }]);
  assert.equal(mirror.agent_creator_slug, "reflection");
  assert.equal(mirror.models[0].creator, "reflection");
});

// AA's current rows drop `hostModelSlug`: the model is the release named after the agent in `agentRelease.key`.
test("AA coding agents find the model from the release key when there is no host slug", () => {
  const [claude, invalid, none] = parseCodingAgents(flight([], [
    row("a", { hostModelSlug: undefined, agentRelease: { key: "Claude Code:claude-fable-5-2" } }),
    row("b", { hostModelSlug: undefined, agentRelease: { key: "Claude Code:../etc" } }),
    row("c", { hostModelSlug: undefined, agentRelease: null }),
  ]));
  assert.equal(claude.model_slug, "claude-fable-5-2");
  assert.equal(invalid.model_slug, "");
  assert.equal(none.model_slug, "");
});

test("AA rows with nothing measured or with fields of the wrong type never break the list", () => {
  const agents = parseCodingAgents(JSON.stringify({ rows: [
    row("unmeasured", { indexScore: null }),
    row("odd", { id: { a: 1 }, display: { model: 42 }, modelName: ["x"], releaseDate: { y: 1 } }),
  ] }));
  assert.equal(agents.length, 1);
  assert.equal(agents[0].id, "test-harness-1");
  assert.equal(agents[0].model_name, "odd");
  assert.equal(agents[0].release_date, null);
});
