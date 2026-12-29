import assert from "node:assert/strict";
import test from "node:test";
import { DEEPSWE_VERSIONS, normalizeLeaderboard } from "./deepswe-data.ts";
import { deepSweSummary, harnessLeaderboardSummary, leaderboardSummary } from "./benchmark-summaries.ts";

const PUBLISHED = "2026-12-22";
const FETCHED = "2026-12-24T08:00:00.000Z";
const spec = { formatScore: String };
/** @param {string | null} updated_at @param {string} [fetched_at] */
const ranked = (updated_at, fetched_at) => leaderboardSummary("Test", "valsAi", { boards: [{ id: "index", title: null, rows: [], updated_at }], fetched_at, catalog: {} }, spec);

test("a summary keeps the day its source published apart from the day the data was read", () => {
  const summaries = [
    ranked(PUBLISHED, FETCHED),
    harnessLeaderboardSummary({ views: [], models: [], benchmarks: [], version: null, generated_at: PUBLISHED, fetched_at: FETCHED }),
    deepSweSummary({ leaderboards: [normalizeLeaderboard(DEEPSWE_VERSIONS[0], { rows: [], generated_at: PUBLISHED })], comparison: null, fetched_at: FETCHED, catalog: {} }),
  ];
  for (const summary of summaries) {
    assert.equal(summary.updatedAt, PUBLISHED);
    assert.equal(summary.sourceDate, PUBLISHED);
    assert.equal(summary.retrievedAt, FETCHED);
  }
});

test("a date of publication never stands in for an unknown date of reading", () => {
  assert.equal(ranked(PUBLISHED, undefined).retrievedAt, null);
  assert.equal(ranked(null, FETCHED).updatedAt, FETCHED);
});
