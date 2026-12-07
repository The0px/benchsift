import type { LLMModel } from "./model-types";
import type { ReasoningEffort } from "./model-reasoning";
import { catalogRunInfo, matchCatalogRun, matchCatalogRuns, type CatalogRunInfo } from "./benchmark-run-catalog";
import type { LeaderboardData } from "./leaderboard-data";

const EFFORTS: ReadonlySet<string> = new Set<ReasoningEffort>(["minimal", "low", "medium", "high", "xhigh", "max"]);

/**
 * Reads a display name as a catalogue slug and a reasoning effort: "Model 5
 * (High)" is `model-5` at high effort. Brackets that say anything else name
 * another way of running the model (a thinking budget, a preview date) and
 * match nothing, rather than lending that run the identity of the plain model.
 */
export function runFromName(name: string): { candidates: string[]; effort: ReasoningEffort | null } {
  const bracket = /\s*\(([^()]+)\)\s*$/.exec(name);
  const tag = bracket?.[1].trim().toLowerCase() ?? null;
  const effort = tag !== null && EFFORTS.has(tag) ? (tag as ReasoningEffort) : null;
  if (tag !== null && !effort) return { candidates: [], effort: null };
  const slug = (bracket ? name.slice(0, bracket.index) : name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return { candidates: slug ? [slug] : [], effort };
}

/**
 * Ties the rows of every board to catalogue models by their name, keyed by the
 * row's id, for their name, logo and link.
 */
export function matchLeaderboardNames(models: LLMModel[], data: LeaderboardData): Record<string, CatalogRunInfo> {
  return matchCatalogRuns(models, data.boards.flatMap((board) => board.rows), (row) => ({ id: row.id, ...runFromName(row.name) }));
}

/**
 * Writes the scores of the boards named in `keys` to the catalogue models
 * their rows name, under the evaluation key given for each board. A model
 * several rows land on keeps the row that ran its own configuration, then the
 * best score: a family listed once shows its best published run.
 */
export function mergeLeaderboardScores(
  models: LLMModel[],
  data: LeaderboardData,
  keys: Readonly<Record<string, string>>,
): { models: LLMModel[]; matched: number } {
  const bySlug = new Map(models.map((model) => [model.slug, model]));
  const scores = new Map<LLMModel, Record<string, { score: number; exact: boolean }>>();
  for (const board of data.boards) {
    const key = Object.hasOwn(keys, board.id) ? keys[board.id] : null;
    if (!key) continue;
    for (const row of board.rows) {
      const match = matchCatalogRun(models, bySlug, runFromName(row.name));
      if (!match) continue;
      const entry = scores.get(match.model) ?? {};
      const previous = entry[key];
      if (!previous || (match.exact && !previous.exact) || (match.exact === previous.exact && row.score > previous.score)) {
        entry[key] = { score: row.score, exact: match.exact };
      }
      scores.set(match.model, entry);
    }
  }
  return {
    matched: scores.size,
    models: models.map((model) => {
      const entry = scores.get(model);
      if (!entry) return model;
      const evaluations = { ...model.evaluations };
      for (const [key, { score }] of Object.entries(entry)) evaluations[key] = score;
      return { ...model, evaluations };
    }),
  };
}

/**
 * Ties rows whose id is a Hugging Face repository to the one catalogue model
 * published there, whatever the case. A repository several catalogue models
 * share matches nothing: it would name one of them at random.
 */
export function matchLeaderboardRepositories(models: LLMModel[], data: LeaderboardData): Record<string, CatalogRunInfo> {
  const byRepository = new Map<string, LLMModel | null>();
  for (const model of models) {
    const repository = model.huggingface_id?.trim().toLowerCase();
    if (repository) byRepository.set(repository, byRepository.has(repository) ? null : model);
  }
  const matches: Record<string, CatalogRunInfo> = {};
  for (const board of data.boards) {
    for (const row of board.rows) {
      const model = byRepository.get(row.id.toLowerCase());
      if (model && !(row.id in matches)) matches[row.id] = catalogRunInfo(model);
    }
  }
  return matches;
}
