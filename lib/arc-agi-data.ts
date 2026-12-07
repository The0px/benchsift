import { formatPercent } from "./format";
import { finite, rankByScore, record, text, uniqueRows, type Board, type BoardRow, type LeaderboardData, type LeaderboardSpec } from "./leaderboard-data";

/*
 * The ARC Prize Foundation publishes the results behind its leaderboard as
 * three JSON files: the evaluations, the systems evaluated and the datasets.
 * A row is one system at one reasoning setting, with its score on a
 * semi-private evaluation set and what a task cost.
 */

export const ARC_AGI_SOURCE_URL = "https://arcprize.org/leaderboard";
export const ARC_AGI_EVALUATIONS_URL = "https://arcprize.org/media/data/evaluations.json";
export const ARC_AGI_MODELS_URL = "https://arcprize.org/media/data/models.json";

/** The semi-private sets the foundation ranks on, newest task format first, by board id. */
const DATASETS: ReadonlyArray<readonly [board: string, dataset: string]> = [
  ["arc-agi-2", "v2_Semi_Private"],
  ["arc-agi-3", "v3_Semi_Private"],
  ["arc-agi-1", "v1_Semi_Private"],
];

/** The set whose score the catalogue stores, by board id: the generation models are run on today, with a cost. */
export const ARC_AGI_EVALUATION_KEYS = { "arc-agi-2": "arc_agi_2" } as const;

const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/;

/**
 * Joins the evaluations to the systems they name. Left out: results the
 * source hides, those it does not rank (competition entries scored on another
 * set), human panels, and a system the list of systems does not describe.
 */
export function parseArcAgi(evaluations: unknown, models: unknown): LeaderboardData {
  if (!Array.isArray(evaluations) || !Array.isArray(models)) return { boards: [] };
  const systems = new Map<string, { name: string; provider: string | null; type: string | null }>();
  for (const raw of models) {
    const model = record(raw);
    const id = typeof model?.id === "string" && ID_PATTERN.test(model.id) ? model.id : null;
    const name = text(model?.displayName);
    const provider = text(model?.providerId);
    if (!model || !id || !name || model.rankingEligible === false || provider === "Human") continue;
    systems.set(id, { name, provider, type: text(model.modelType) });
  }

  const boards: Board[] = [];
  for (const [board, dataset] of DATASETS) {
    const rows: Array<Omit<BoardRow, "rank">> = [];
    for (const raw of evaluations) {
      const evaluation = record(raw);
      const system = typeof evaluation?.modelId === "string" ? systems.get(evaluation.modelId) : undefined;
      const score = finite(evaluation?.score);
      if (!evaluation || !system || evaluation.datasetId !== dataset || evaluation.display !== true || score === null || score < 0 || score > 1) continue;
      const cost = finite(evaluation.costPerTask);
      rows.push({
        id: evaluation.modelId as string,
        name: system.name,
        organisation: system.provider,
        score,
        interval: null,
        cost_usd: cost !== null && cost >= 0 ? cost : null,
        values: {},
        note: system.type,
        url: typeof evaluation.resultsUrl === "string" && /^\/results\/[A-Za-z0-9._-]+$/.test(evaluation.resultsUrl) ? `https://arcprize.org${evaluation.resultsUrl}` : null,
      });
    }
    if (rows.length) boards.push({ id: board, rows: rankByScore(uniqueRows(rows)), updated_at: null });
  }
  return { boards };
}

export const ARC_AGI_SPEC: LeaderboardSpec = {
  formatScore: (score, lang) => formatPercent(score, lang),
  bar: (score) => score,
  columns: [],
};
