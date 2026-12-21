import { parseFlightRecords } from "./aa-flight";
import { formatPercent, formatTokens } from "./format";
import { BOARD_ID_PATTERN, finite, isoDate, record, text, uniqueRows, type Board, type BoardRow, type LeaderboardSpec } from "./leaderboard-data";

/*
 * Terminal-Bench (Stanford, Harbor, Laude Institute) sends the leaderboard of
 * its current version with its home page: a row per submission, one model at
 * one reasoning effort in one agent harness, scored on every task.
 */

export const TERMINAL_BENCH_SOURCE_URL = "https://www.tbench.ai/";

const PACKAGE = "terminal-bench/terminal-bench";
const label = (value: unknown) => text(record(value)?.label);

/** Reads the leaderboard. A row needs a model, a harness, a rank and a resolution rate; one the site does not display is left out. */
export function parseTerminalBench(payload: string): Board[] {
  for (const value of parseFlightRecords(payload).values()) {
    const source = record(value);
    const leaderboard = record(source?.leaderboard);
    if (!leaderboard || leaderboard.package !== PACKAGE || !Array.isArray(source?.rows)) continue;
    const id = typeof leaderboard.name === "string" && BOARD_ID_PATTERN.test(leaderboard.name) ? leaderboard.name : null;
    const title = text(leaderboard.title);
    if (!id || !title) continue;
    const rows = source.rows.flatMap((raw): BoardRow[] => {
      const row = record(raw);
      const metadata = record(row?.metadata);
      const metrics = record(row?.metrics);
      const rowId = text(row?.id);
      const model = label(metadata?.model_display);
      const harness = label(metadata?.agent_display);
      const rank = finite(row?.rank);
      const rate = finite(metrics?.accuracy);
      if (!rowId || !model || !harness || row?.status !== "display" || rank === null || rank < 1 || rate === null || rate < 0 || rate > 100) return [];
      const effort = text(metadata?.reasoning_effort);
      const margin = finite(metrics?.accuracy_ci95_half_width);
      const cost = finite(metrics?.total_cost_usd);
      return [{
        id: rowId,
        name: effort && effort !== "none" ? `${model} (${effort})` : model,
        organisation: label(metadata?.model_org),
        rank,
        score: rate / 100,
        interval: margin !== null && margin >= 0 ? [Math.max(0, rate - margin) / 100, Math.min(100, rate + margin) / 100] : null,
        cost_usd: cost !== null && cost >= 0 ? cost : null,
        values: { tokens: finite(metrics?.total_tokens) },
        note: harness,
        url: null,
      }];
    });
    if (rows.length) return [{ id, title, rows: uniqueRows(rows).sort((a, b) => a.rank - b.rank), updated_at: isoDate(leaderboard.updated_at) }];
  }
  return [];
}

export const TERMINAL_BENCH_SPEC: LeaderboardSpec = {
  formatScore: (score, lang) => formatPercent(score, lang),
  bar: (score) => score,
  columns: [{ key: "tokens", format: formatTokens }],
  costUnit: "perRun",
};
