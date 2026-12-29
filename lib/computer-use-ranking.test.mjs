import assert from "node:assert/strict";
import test from "node:test";
import { required, testModel } from "./test-fixtures.ts";
import { computerUseScores } from "./computer-use-ranking.ts";
import { buildHomeCatalogData } from "./home-catalog.ts";
import { hasNormalRankingValue, normalRankingValue, rankingKind, rankingTab } from "./model-grid-logic.ts";
import { benchSiftScores } from "./benchsift-score.ts";

/** @param {string} slug @param {string} name */
const model = (slug, name) => testModel({ slug, name, model_creator: { name: "Acme", slug: "acme" } });
const models = [model("atlas-5", "Atlas 5 (Max)"), model("atlas-5-low", "Atlas 5 (Low)"), model("muse-nova", "Muse Nova"), model("other", "Other")];
/** @param {string} name @param {string} driver @param {number | null} rate */
const configuration = (name, driver, rate) => ({ id: `${name}-${driver}`, model: name, driver, driver_version: "1", foreground: rate === null ? null : { passed: 1, trials: 1, rate, tasks: {} }, background: null, disturbed: null, cost_per_trial_usd: null, seconds_per_trial: null });
/** @param {string} id @param {string} name @param {number} score @param {string | null} [note] */
const row = (id, name, score, note = null) => ({ id, name, organisation: null, rank: 1, score, interval: null, cost_usd: null, values: {}, note, url: null });
const sources = {
  cuaDriverBench: { tasks: [], trials: 0, systems: [
    { id: "macos", name: "macOS", configurations: [configuration("Atlas 5", "cua-driver", 0.99)] },
    { id: "linux", name: "Linux", configurations: [configuration("Atlas 5", "cua-driver", 0.7), configuration("Atlas 5", "agent-desktop", 0.95), configuration("Muse Nova", "cua-driver", null)] },
  ] },
  cuaSpeedrun: { boards: [
    { id: "osworld", updated_at: null, rows: [row("a", "Atlas 5 (low)", 0.9), row("b", "Atlas 5 (max)", 0.8), row("c", "Atlas 5 (max)", 0.97, "Fast I/O"), row("g", "Atlas 5", 0.98, "Fast I/O · thinking_off"), row("d", "Meta Muse Nova (high)", 0.6), row("e", "Unlisted", 0.9)] },
    { id: "osworld2", updated_at: null, rows: [row("f", "Atlas 5 (low)", 0.3)] },
  ] },
};

test("Computer use: one fixed setup of Cua Driver Bench, and the family's best cua-speedrun run", () => {
  const scores = computerUseScores(models, sources);
  assert.deepEqual(Object.fromEntries(scores), {
    "atlas-5": { computer_use: 0.7, computer_use_osworld: 0.9, computer_use_osworld2: 0.3 },
    "muse-nova": { computer_use_osworld: 0.6 },
  });
});

test("Computer use: the home row carries the scores, the catalogue's evaluations and score do not", () => {
  const home = buildHomeCatalogData(models, computerUseScores(models, sources));
  const atlas = required(home.models.find((entry) => entry.slug === "atlas-5"));
  assert.equal(normalRankingValue(atlas, "computer_use"), 0.7);
  assert.equal(hasNormalRankingValue(required(home.models.find((entry) => entry.slug === "muse-nova")), "computer_use"), false);
  assert.deepEqual(atlas.evaluations, {});
  assert.equal(benchSiftScores(models).size, 0);
  assert.equal(rankingTab("computer_use_osworld2"), "computer_use");
  assert.equal(rankingKind("computer_use_osworld2"), "text");
});
