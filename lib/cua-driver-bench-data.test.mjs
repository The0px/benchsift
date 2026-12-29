import assert from "node:assert/strict";
import test from "node:test";
import {
  cuaDrivers,
  cuaTaskTally,
  parseCuaDriverBench,
  parseCuaDriverBenchSearch,
  rankCuaConfigurations,
  selectCuaConfigurations,
  selectCuaSystem,
} from "./cua-driver-bench-data.ts";

const trial = (extra = {}) => ({
  os: "macOS", driver: "cua-driver", driver_version: "0.47.10", model: "Claude Opus 5.5", task: "IR-02", title: "Banner",
  condition: "foreground", run: 1n, passed: true, task_done: true, gui_only: true, user_undisturbed: null, seconds: 20, model_calls: 7, cost_usd: 0.2, ...extra,
});

test("Trials are grouped by system, model and driver, with their cost, time and disturbances", () => {
  const data = parseCuaDriverBench([
    trial(),
    trial({ run: 2n, passed: false, cost_usd: 0.4, seconds: 60 }),
    trial({ condition: "background", passed: false, user_undisturbed: false, cost_usd: 0.6, seconds: 30 }),
    trial({ condition: "background", run: 2n, user_undisturbed: true, cost_usd: null, seconds: null }),
    trial({ os: "Linux" }),
  ]);
  assert.deepEqual(data.systems.map((system) => system.id), ["macos", "linux"]);
  const [row] = data.systems[0].configurations;
  assert.ok(row.foreground && row.cost_per_trial_usd != null);
  assert.deepEqual([row.foreground.passed, row.foreground.trials, row.foreground.rate], [1, 2, 0.5]);
  assert.equal(row.disturbed, 0.5);
  assert.ok(Math.abs(row.cost_per_trial_usd - 0.4) < 1e-9);
  assert.equal(row.seconds_per_trial, 30);
  assert.equal(data.trials, 5);
  // Le résultat passe par le cache JSON : aucun entier 64 bits ne doit y rester.
  assert.doesNotThrow(() => JSON.stringify(data));
});

test("The rate averages tasks, so a task with a missing trial weighs as much as the others", () => {
  const [system] = parseCuaDriverBench([trial(), trial({ task: "MB-09", passed: false }), trial({ task: "MB-09", run: 2n, passed: false })]).systems;
  assert.equal(system.configurations[0].foreground?.rate, 0.5);
});

test("Rows without an identity, a known task, a situation or a grade are skipped, and a repeated trial counts once", () => {
  const data = parseCuaDriverBench([trial(), trial(), null, trial({ model: null }), trial({ task: "XX-01" }), trial({ condition: "other" }), trial({ passed: null, run: 3n })]);
  assert.equal(data.trials, 1);
  assert.deepEqual(parseCuaDriverBench([]).systems, []);
});

test("Equal rates share a rank, ordered by the other situation; an untested situation has none", () => {
  const [system] = parseCuaDriverBench([
    trial({ model: "A" }),
    trial({ model: "B" }),
    trial({ model: "B", condition: "background", user_undisturbed: true }),
    trial({ model: "C", passed: false, cost_usd: 0.01, driver: "Aside" }),
  ]).systems;
  assert.deepEqual(rankCuaConfigurations(system, "foreground").map((row) => [row.model, row.rank]), [["B", 1], ["A", 1], ["C", 3]]);
  const background = rankCuaConfigurations(system, "background");
  assert.deepEqual(background.map((row) => row.rank), [1, null, null]);
  assert.equal(background[1].background, null);

  const ranked = rankCuaConfigurations(system, "foreground");
  assert.deepEqual(selectCuaConfigurations(ranked, { query: "", driver: undefined, sort: "cost" }).map((row) => [row.model, row.rank])[0], ["C", 3]);
  assert.deepEqual(selectCuaConfigurations(ranked, { query: "", driver: "Aside", sort: "foreground" }).map((row) => row.rank), [3]);
  assert.deepEqual(cuaDrivers(system), ["Aside", "cua-driver"]);
  assert.deepEqual(cuaTaskTally(system.configurations, "IR-02", "foreground"), { passed: 2, trials: 3 });
  assert.equal(cuaTaskTally(system.configurations, "MB-10", "background"), null);
});

test("The URL keeps only what differs from the default view", () => {
  assert.deepEqual(parseCuaDriverBenchSearch({ os: "macos", sort: "foreground", q: " " }), {});
  assert.deepEqual(parseCuaDriverBenchSearch({ os: "linux", driver: "agent-desktop", sort: "cost", q: "gpt" }), { os: "linux", driver: "agent-desktop", sort: "cost", q: "gpt" });
  assert.deepEqual(parseCuaDriverBenchSearch({ os: "../x", sort: "nope" }), {});
  assert.equal(selectCuaSystem(parseCuaDriverBench([trial()]), "unknown")?.id, "macos");
});
