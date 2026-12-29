import assert from "node:assert/strict";
import { required } from "./test-fixtures.ts";
import test from "node:test";
import { parseHermesIndex, parseHermesIndexSearch, selectHermesIndexRows } from "./hermes-index-data.ts";

/** @param {object} [overrides] */
const model = (overrides) => ({
  id: "claude-opus-5-5",
  name: "Claude Opus 5.5",
  lab: "Anthropic",
  results: {
    eval: { score: 76.73, cost: 0.516 },
    tb4: { score: 54, cost: 6.27, costProvisional: true },
    tbSci: { score: 52.9, cost: 12.65 },
    skills: { score: 69.6, cost: 0.51 },
  },
  ...overrides,
});

// Mirrors the Flight line that carries the leaderboard, with unrelated props around it.
/** @param {unknown[]} models */
const payload = (models) =>
  `40:I[1234,[],"Leaderboard"]\n3c:["$","div",null,{"className":"x","children":["$","$L40",null,{"models":${JSON.stringify(models)}}]}]\n`;

test("Hermes Index reads each suite and averages the four, as Nous defines it", () => {
  const [opus] = parseHermesIndex(payload([model({})]));
  assert.equal(opus.id, "claude-opus-5-5");
  assert.equal(opus.lab, "Anthropic");
  assert.equal(opus.open_weights, false);
  assert.ok(opus.suites.hermes_bench != null);
  assert.equal(opus.suites.hermes_bench.score, 76.73);
  assert.ok(opus.suites.terminalbench_4 != null);
  assert.equal(opus.suites.terminalbench_4.cost_provisional, true);
  // Nous shows 63.31 and $4.99 for this model.
  assert.ok(opus.index != null);
  assert.equal(opus.index.toFixed(2), "63.31");
  assert.ok(opus.cost_per_task_usd != null);
  assert.equal(opus.cost_per_task_usd.toFixed(2), "4.99");
  assert.equal(opus.cost_provisional, true);
});

test("Hermes Index counts the clean SkillsBench score and keeps the raw one", () => {
  const [sol] = parseHermesIndex(
    payload([
      model({
        id: "gpt-6-1-sol",
        name: "GPT 6.1 Sol",
        lab: "OpenAI",
        results: {
          eval: { score: 73.93, cost: 0.26 },
          tb4: { score: 50.8, cost: 1.62 },
          tbSci: { score: 51.4, cost: 2.46 },
          skills: { score: 53.02, cost: 0.417, clean: 52.25 },
        },
      }),
    ]),
  );
  assert.deepEqual(sol.suites.skillsbench, { score: 52.25, raw_score: 53.02, cost_per_task_usd: 0.417, cost_provisional: false });
  assert.ok(sol.index != null);
  assert.equal(sol.index.toFixed(2), "57.09");
  assert.equal(sol.cost_provisional, false);
});

test("Hermes Index keeps measured zeros, skips invalid rows and leaves a partial index null", () => {
  const rows = parseHermesIndex(
    payload([
      model({ id: "zero", name: "Zero", openWeights: true, results: { eval: { score: 53.83, cost: 0.0036 }, tb4: { score: 0, cost: 0.08 }, tbSci: { score: 0, cost: 0.12 }, skills: { score: 32.4, cost: 0.013 } } }),
      model({ id: "partial", name: "Partial", results: { eval: { score: 90 }, tb4: null } }),
      model({ id: "Bad Id", name: "Bad" }),
      model({ id: "nameless", name: " " }),
      model({ id: "empty", name: "Empty", results: { eval: { score: 120 } } }),
      model({ id: "zero", name: "Duplicate" }),
    ]),
  );
  assert.deepEqual(rows.map((row) => row.id), ["zero", "partial"]);
  assert.equal(required(rows[0].suites.terminalbench_4).score, 0);
  assert.equal(rows[0].open_weights, true);
  assert.equal(rows[1].index, null);
  assert.equal(rows[1].cost_per_task_usd, null);
  assert.equal(required(rows[1].suites.hermes_bench).cost_per_task_usd, null);
});

test("Hermes Index ranks by index; filters and the cost sort never renumber", () => {
  const rows = parseHermesIndex(
    payload([
      model({ id: "cheap", name: "Cheap", lab: "Z.ai", openWeights: true, results: { eval: { score: 10, cost: 0.1 }, tb4: { score: 10, cost: 0.1 }, tbSci: { score: 10, cost: 0.1 }, skills: { score: 10, cost: 0.1 } } }),
      model({}),
    ]),
  );
  assert.deepEqual(rows.map((row) => row.id), ["claude-opus-5-5", "cheap"]);
  assert.deepEqual(selectHermesIndexRows(rows, { query: "", sort: "cost", openWeights: false }).map((row) => row.id), ["cheap", "claude-opus-5-5"]);
  assert.deepEqual(selectHermesIndexRows(rows, { query: "", sort: "index", openWeights: true }).map((row) => row.id), ["cheap"]);
  assert.deepEqual(selectHermesIndexRows(rows, { query: "anthropic", sort: "index", openWeights: false }).map((row) => row.id), ["claude-opus-5-5"]);
});

test("Hermes Index reads nothing from an unrelated payload", () => {
  assert.deepEqual(parseHermesIndex('1:["$","div",null,{"models":["a"]}]\n'), []);
  assert.deepEqual(parseHermesIndex("<html></html>"), []);
});

test("Hermes Index URL state omits defaults", () => {
  assert.deepEqual(parseHermesIndexSearch({ q: "  glm ", sort: "cost", open: "1" }), { q: "glm", sort: "cost", open: true });
  assert.deepEqual(parseHermesIndexSearch({ sort: "index", open: false, q: "" }), {});
});
