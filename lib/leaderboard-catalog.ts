import type { LLMModel } from "./model-types";
import type { ReasoningEffort } from "./model-reasoning";
import { comparableName, resolveModelSlug } from "./model-identity";
import { modelKind } from "./model-kind";
import { catalogRunInfo, matchCatalogRun, matchCatalogRuns, type CatalogRunInfo } from "./benchmark-run-catalog";
import { catalogSlug } from "./catalog-slug";
import type { BoardRow, LeaderboardData } from "./leaderboard-data";
import { VALS_AI_EVALUATION_KEYS, hasStoredValsIndex } from "./vals-ai-data";

const EFFORTS: ReadonlySet<string> = new Set<ReasoningEffort>(["minimal", "low", "medium", "high", "xhigh", "max"]);

/**
 * Reads a display name as a catalogue slug and a reasoning effort: "Model 5
 * (High)" is `model-5` at high effort. Brackets that say anything else name
 * another way of running the model (a thinking budget, a preview date): they
 * match no configuration, rather than lending that run the identity of the
 * plain model, and leave only `family`, the model the name starts with.
 */
export function runFromName(name: string): { candidates: string[]; effort: ReasoningEffort | null; family: string[] } {
  const bracket = /\s*\(([^()]+)\)\s*$/.exec(name);
  const tag = bracket?.[1].trim().toLowerCase() ?? null;
  const effort = tag !== null && EFFORTS.has(tag) ? (tag as ReasoningEffort) : null;
  const slug = (bracket ? name.slice(0, bracket.index) : name).toLowerCase().replace(/\+/g, "-plus").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const family = slug ? [slug] : [];
  return { candidates: tag !== null && !effort ? [] : family, effort, family };
}

/**
 * Ties the rows of every board to catalogue models by their name, keyed by the
 * row's id, for their name, logo and link.
 */
export function matchLeaderboardNames(models: LLMModel[], data: LeaderboardData): Record<string, CatalogRunInfo> {
  return matchCatalogRuns(models, data.boards.flatMap((board) => board.rows), (row) => ({ id: row.id, name: row.name, ...runFromName(row.name) }));
}

/**
 * Ties ARC Prize's systems to the catalogue. ARC-AGI-3 runs most models
 * through their provider's adapter and says so in the name: the row leads to
 * the model and keeps the source's words. Its score stays out of the
 * catalogue, since `mergeLeaderboardScores` reads the name as published.
 */
export function matchArcAgiModels(models: LLMModel[], data: LeaderboardData): Record<string, CatalogRunInfo> {
  return matchCatalogRuns(models, data.boards.flatMap((board) => board.rows), (row) => ({
    id: row.id, name: row.name, ...runFromName(row.name.replace(/\s+-\s+Provider Adapter\b/i, "")),
  }));
}

/**
 * Ties Terminal-Bench rows to the catalogue. The source drops "Claude" from
 * Anthropic's names, and a row without a stated effort names only a family.
 */
export function matchTerminalBenchModels(models: LLMModel[], data: LeaderboardData): Record<string, CatalogRunInfo> {
  return matchCatalogRuns(models, data.boards.flatMap((board) => board.rows), (row) => {
    const run = runFromName(row.organisation === "Anthropic" && !/^claude\b/i.test(row.name) ? `Claude ${row.name}` : row.name);
    return { id: row.id, name: row.name, ...run, candidates: run.effort ? run.candidates : [] };
  });
}

/**
 * A Vals AI row read as a catalogue run: by the slug of its page
 * ("meta_muse-wonder"), which holds the version a display name may leave out,
 * then by that name. The part before the first underscore may be a host.
 */
export function runFromValsAi(row: BoardRow): ReturnType<typeof runFromName> {
  const named = runFromName(row.name);
  const slug = catalogSlug(row.id.slice(row.id.indexOf("_") + 1));
  return { effort: named.effort, candidates: [slug, ...named.candidates], family: [slug, ...named.family] };
}

/** Ties the rows of Vals AI's indexes to the catalogue. */
export function matchValsAiModels(models: LLMModel[], data: LeaderboardData): Record<string, CatalogRunInfo> {
  return matchCatalogRuns(models, data.boards.flatMap((board) => board.rows), (row) => ({ id: row.id, name: row.name, ...runFromValsAi(row) }));
}

/** Writes the scores of Vals AI's own index to the catalogue. */
export function mergeValsAiScores(models: LLMModel[], data: LeaderboardData) {
  return mergeLeaderboardScores(models, data, hasStoredValsIndex(data) ? VALS_AI_EVALUATION_KEYS : {}, runFromValsAi);
}

/** What Artificial Analysis measured for a transcription model: its row stands for the model when two sources list it. */
const MEASURED_TRANSCRIPTION = "artificial_analysis_media_speech_to_text_wer";

/**
 * Ties the rows of a speech recognition leaderboard that names no creator to
 * the catalogue's transcription models, by name ("3.0" and "3" are one
 * version). A name two models share is tied to the one that was measured, and
 * to none when that does not settle it; any other row is matched as usual.
 */
export function matchTranscriptionNames(models: LLMModel[], data: LeaderboardData): Record<string, CatalogRunInfo> {
  const nameKey = (name: string, creator: string) => comparableName(name.replace(/(\d)\.0\b/g, "$1").replace(/^[^:]+: /, ""), creator);
  const named = new Map<string, LLMModel[]>();
  for (const model of models) {
    if (modelKind(model) !== "stt") continue;
    const key = nameKey(model.name, model.model_creator.name);
    named.set(key, [...(named.get(key) ?? []), model]);
  }
  const matches = matchLeaderboardNames(models, data);
  for (const row of data.boards.flatMap((board) => board.rows)) {
    const candidates = named.get(nameKey(row.name, "")) ?? [];
    const measured = candidates.filter((model) => model.evaluations[MEASURED_TRANSCRIPTION] != null);
    const match = candidates.length === 1 ? candidates[0] : measured.length === 1 ? measured[0] : null;
    if (match) matches[row.id] = catalogRunInfo(match);
    else if (candidates.length) delete matches[row.id];
  }
  return matches;
}

/** Ties the rows whose id is an Artificial Analysis slug to the catalogue model of that slug. */
export function matchLeaderboardSlugs(models: LLMModel[], data: LeaderboardData): Record<string, CatalogRunInfo> {
  const bySlug = new Map(models.map((model) => [model.slug, model]));
  return Object.fromEntries(data.boards.flatMap((board) => board.rows).flatMap((row) => {
    const model = bySlug.get(row.id) ?? bySlug.get(resolveModelSlug(models, row.id));
    return model ? [[row.id, catalogRunInfo(model)]] : [];
  }));
}

/** Writes the scores of boards whose row ids are Artificial Analysis slugs: the slug alone says which configuration ran. */
export function mergeSlugScores(models: LLMModel[], data: LeaderboardData, keys: Readonly<Record<string, string>>): { models: LLMModel[]; matched: number } {
  const slugs = new Set(models.map((model) => model.slug));
  const scores = new Map<string, Record<string, number>>();
  for (const board of data.boards) {
    const key = Object.hasOwn(keys, board.id) ? keys[board.id] : null;
    if (!key) continue;
    for (const row of board.rows) {
      const slug = slugs.has(row.id) ? row.id : resolveModelSlug(models, row.id);
      const entry = scores.get(slug) ?? {};
      // Un ancien nom ne remplace pas la mesure publiée sous le slug lui-même.
      if (slug === row.id || !(key in entry)) scores.set(slug, { ...entry, [key]: row.score });
    }
  }
  return {
    matched: [...scores.keys()].filter((slug) => slugs.has(slug)).length,
    models: models.map((model) => {
      const entry = scores.get(model.slug);
      return entry ? { ...model, evaluations: { ...model.evaluations, ...entry } } : model;
    }),
  };
}

/**
 * Writes the scores of the boards named in `keys` to the catalogue models
 * their rows name, under the evaluation key given for each board. A model
 * several rows land on keeps the row that ran its own configuration, then the
 * best score: a family listed once shows its best published run. `runOf` reads
 * a row whose name alone does not say which model ran.
 */
export function mergeLeaderboardScores(
  models: LLMModel[],
  data: LeaderboardData,
  keys: Readonly<Record<string, string>>,
  runOf: (row: BoardRow) => { candidates: readonly string[]; effort: ReasoningEffort | null } = (row) => runFromName(row.name),
): { models: LLMModel[]; matched: number } {
  const bySlug = new Map(models.map((model) => [model.slug, model]));
  const scores = new Map<LLMModel, Record<string, { score: number; exact: boolean }>>();
  for (const board of data.boards) {
    const key = Object.hasOwn(keys, board.id) ? keys[board.id] : null;
    if (!key) continue;
    for (const row of board.rows) {
      const match = matchCatalogRun(models, bySlug, runOf(row));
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
