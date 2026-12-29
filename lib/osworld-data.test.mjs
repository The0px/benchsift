import assert from "node:assert/strict";
import test from "node:test";
import { parseOsworld } from "./osworld-data.ts";

const run = (over = {}) => ({ model: "Atlas 5", modelFamily: "Atlas", reasoning: "max", toolSetting: "batch tool", stepBudget: 500, releaseVersion: "v2.1", datasetScope: "full", modelType: "e2e", binaryAccuracy: 40, partialScore: 70, estimatedCostUsd: null, official: true, ...over });
/** @param {unknown[]} results */
const file = (results) => ({ releaseVersions: ["v2026.06.24", "v2026.08.08", "v2.1"], defaultResultReleaseVersion: "v2026.06.24", defaultResultDatasetScope: "full", datasetSize: 100, updatedAt: "2026-12-23", results });

test("OSWorld: each task version ranks apart, newest first", () => {
  const boards = parseOsworld(file([
    run(), run({ reasoning: "low", binaryAccuracy: 20 }),
    run({ releaseVersion: undefined, datasetScope: undefined, toolSetting: "standard", estimatedCostUsd: 250, binaryAccuracy: 10 }),
    run({ releaseVersion: "v2026.08.08", binaryAccuracy: 30, official: false, reasoning: "adaptive" }),
  ]));
  assert.deepEqual(boards.map((board) => [board.id, board.updated_at, board.rows.length]), [["v2-1", "2026-12-23", 2], ["v2026-08-08", null, 1], ["v2026-06-24", null, 1]]);
  assert.deepEqual(boards[0].rows.map((row) => [row.rank, row.name, row.score, row.values.partial, row.cost_usd, row.note]), [[1, "Atlas 5 (max)", 0.4, 0.7, null, "batch"], [2, "Atlas 5 (low)", 0.2, 0.7, null, "batch"]]);
  assert.deepEqual([boards[1].rows[0].name, boards[1].rows[0].note], ["Atlas 5", "self_reported"]);
  assert.deepEqual([boards[2].rows[0].cost_usd, boards[2].rows[0].note], [2.5, "single"]);
});

test("OSWorld: agents, subsets, shorter runs and unmeasured rows are left out", () => {
  assert.deepEqual(parseOsworld(file([
    run({ modelType: "agent" }), run({ datasetScope: "offline" }), run({ stepBudget: 300 }), run({ binaryAccuracy: null }), run({ binaryAccuracy: 140 }), run({ model: "" }), null,
  ])), []);
  assert.deepEqual(parseOsworld(null), []);
  assert.equal(parseOsworld(file([run({ binaryAccuracy: 0 })]))[0].rows[0].score, 0);
});

test("OSWorld: two runs of one model apart only by an unusual reasoning setting are both kept", () => {
  const [board] = parseOsworld(file([run({ reasoning: "none", binaryAccuracy: 20 }), run({ reasoning: "thinking", binaryAccuracy: 30 })]));
  assert.deepEqual(board.rows.map((row) => [row.name, row.score]), [["Atlas 5", 0.3], ["Atlas 5", 0.2]]);
  assert.equal(new Set(board.rows.map((row) => row.id)).size, 2);
});
