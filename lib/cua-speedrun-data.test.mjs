import assert from "node:assert/strict";
import test from "node:test";
import { CUA_SPEEDRUN_BOARDS, parseCuaSpeedrun } from "./cua-speedrun-data.ts";

let id = 0;
const run = (over = {}) => ({ entry_id: ++id, model: "Atlas 5", effort: "high", variant: "", performance: 0.8, time_per_task_sec: 90, cost_usd: 0.5, steps_per_task: 7, ablation: false, provisional: false, reference: false, ...over });
/** @param {unknown[]} rows */
const page = (rows) => `<p></p><script type="application/json" data-provider-prefixes>[]</script><script type="application/json" data-results-data>${JSON.stringify(rows)}</script>`;
const [board] = CUA_SPEEDRUN_BOARDS;

test("cua-speedrun: ranks by score and keeps the agent and the unusual settings as a note", () => {
  const result = parseCuaSpeedrun(board, page([
    run(), run({ performance: 0.9, variant: "Codex", cost_usd: null }), run({ performance: 0.8, effort: "thinking_off" }), run({ performance: 0.7, effort: "fastest", variant: "App" }), run({ performance: 0, effort: "default" }),
  ]));
  assert.ok(result);
  const { rows } = result;
  assert.deepEqual(rows.map((row) => [row.rank, row.name, row.note, row.cost_usd]), [
    [1, "Atlas 5 (high)", "Codex", null], [2, "Atlas 5 (high)", null, 0.5], [2, "Atlas 5", "thinking_off", 0.5], [4, "Atlas 5", "App · fastest", 0.5], [5, "Atlas 5", null, 0.5],
  ]);
  assert.deepEqual(rows[0].values, { duration: 90, steps: 7 });
});

test("cua-speedrun: ablations, provisional rows and rows without a score are left out", () => {
  assert.equal(parseCuaSpeedrun(board, page([run({ ablation: true }), run({ provisional: true }), run({ reference: true }), run({ performance: null }), run({ performance: 1.2 }), run({ entry_id: null }), run({ model: null })])), null);
  assert.equal(parseCuaSpeedrun(board, "<html></html>"), null);
  assert.equal(parseCuaSpeedrun(board, page([]).replace(/data-results-data>\[\]/, "data-results-data>{oops")), null);
});

test("cua-speedrun: a Fast I/O run keeps its place by score but takes no rank", () => {
  const result = parseCuaSpeedrun(board, page([
    run({ performance: 0.95, variant: "Fast I/O" }), run({ performance: 0.9 }), run({ performance: 0.85, variant: "Fast I/O", effort: "thinking_off" }), run({ performance: 0.6 }),
  ]));
  assert.ok(result);
  assert.deepEqual(result.rows.map((row) => [row.rank, row.score]), [[null, 0.95], [1, 0.9], [null, 0.85], [2, 0.6]]);
});
