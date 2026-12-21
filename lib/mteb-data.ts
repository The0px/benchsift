import { formatNumber, formatParameters } from "./format";
import { finite, httpsUrl, rankByScore, record, text, uniqueRows, type Board, type BoardRow, type LeaderboardSpec } from "./leaderboard-data";

/*
 * The MTEB leaderboard serves each of its benchmarks as one JSON document:
 * a row per embedding model with its rank, its mean over the tasks and the
 * score of every task.
 */

export const MTEB_SOURCE_URL = "https://huggingface.co/spaces/mteb/leaderboard";

/** The benchmarks read, by board id, under the names the leaderboard's API knows them by. */
export const MTEB_BOARDS = [
  ["multilingual", "MTEB(Multilingual, v2)"],
  ["english", "MTEB(eng, v2)"],
  ["retrieval", "RTEB(eng, v1)"],
] as const;

export function mtebScoresUrl(benchmark: string): string {
  return `https://mteb-leaderboard-backend.hf.space/v1/benchmarks/${encodeURIComponent(benchmark)}/scores`;
}

/** A positive figure, or null: the source writes a missing size as null. */
function positive(value: unknown): number | null {
  const number = finite(value);
  return number !== null && number > 0 ? number : null;
}

/**
 * Reads one benchmark. A row needs a model name and a mean over the tasks: the
 * leaderboard gives none to a model that has not run them all, and such a
 * model is left out rather than shown with a partial average. Rows are
 * ordered by that mean. The source's own rank is a Borda count over every
 * model it lists, the left-out ones included: it would number these rows with
 * gaps and out of step with the score shown, so it is not carried over.
 */
export function parseMtebBoard(id: string, benchmark: string, payload: unknown): Board | null {
  const root = record(payload);
  if (!root || root.benchmarkName !== benchmark || !Array.isArray(root.rows)) return null;
  const rows: Array<Omit<BoardRow, "rank">> = [];
  for (const raw of root.rows) {
    const entry = record(raw);
    const model = record(entry?.model);
    const name = text(model?.name);
    const mean = finite(entry?.meanTask);
    if (!entry || !model || !name || mean === null || mean < 0 || mean > 1) continue;
    const slash = name.indexOf("/");
    const byType = finite(entry.meanTaskType);
    rows.push({
      id: name,
      name: slash > 0 ? name.slice(slash + 1) : name,
      organisation: slash > 0 ? name.slice(0, slash) : null,
      score: mean,
      interval: null,
      cost_usd: null,
      values: {
        byType: byType !== null && byType >= 0 && byType <= 1 ? byType : null,
        parameters: positive(model.totalParamsB),
        dimensions: positive(model.embeddingDim),
        tokens: positive(model.maxTokens),
      },
      note: null,
      url: httpsUrl(model.url),
    });
  }
  if (!rows.length) return null;
  return { id, rows: rankByScore(uniqueRows(rows)), updated_at: null };
}

/** The leaderboard prints its means out of 100, with two decimals. */
const outOfHundred = (value: number, lang: Parameters<LeaderboardSpec["formatScore"]>[1]) => formatNumber(value * 100, lang, 2);

export const MTEB_SPEC: LeaderboardSpec = {
  formatScore: outOfHundred,
  bar: (score) => score,
  columns: [
    { key: "byType", format: outOfHundred },
    { key: "parameters", format: (value, lang) => formatParameters(value, lang) },
    { key: "dimensions", format: (value, lang) => formatNumber(value, lang, 0) },
    { key: "tokens", format: (value, lang) => formatNumber(value, lang, 0) },
  ],
};
