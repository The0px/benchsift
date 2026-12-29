import type { LLMModel } from "./model-types";
import type { LeaderboardData } from "./leaderboard-data";
import type { OpenAsrData, OpenAsrView } from "./open-asr-data";
import { OPEN_TTS_MAIN_BOARD } from "./open-tts-data";
import type { DecisionIndexRow } from "./decision-index-data";
import { matchDecisionIndexModels } from "./decision-index-catalog";
import { catalogRunInfo, type CatalogRunInfo } from "./benchmark-run-catalog";
import { createEmptyEvaluations } from "./model-metrics";
import { getCanonicalCreatorSlug, getCreatorDisplayName } from "./provider-map";

/*
 * Models the catalogue knows only through a leaderboard that ranks a kind of
 * model its other sources barely list: embedding models on MTEB, speech
 * recognition on the Open ASR Leaderboard, speech synthesis on the Open TTS
 * Leaderboard, decision models on the Artificial
 * Analysis Decision Index. A row becomes a catalogue model
 * with what its source states and nothing else: a name, the organisation its
 * id starts with, its repository, the figures of its row. On a model the
 * catalogue already has, the leaderboard writes its own scores and no other
 * field.
 */

/** MTEB's mean over the tasks of each benchmark read, a 0–1 fraction, by board id. */
export const MTEB_EVALUATION_KEYS = {
  multilingual: "mteb_multilingual",
  english: "mteb_english",
  retrieval: "mteb_retrieval_english",
} as const;

/** Open ASR's average word error rate of each table, stored as a 0–1 fraction: lower is better. */
const OPEN_ASR_EVALUATION_KEYS: Record<OpenAsrView, string> = {
  english: "open_asr_english_wer",
  multilingual: "open_asr_multilingual_wer",
  longform: "open_asr_longform_wer",
};

/** Open TTS's error rate in English with the model's own voice, a 0–1 fraction: lower is better. */
const OPEN_TTS_EVALUATION_KEY = "open_tts_english_wer";

/** A leaderboard row read as a model. */
interface LeaderboardEntry {
  source: "mteb" | "open-asr" | "open-tts" | "decision-index";
  /** The model as the source names it, "organisation/name": unique within the source. */
  ref: string;
  name: string;
  organisation: string;
  /** Its Hugging Face repository, when the source says its weights are there. */
  repository: string | null;
  /** Evaluation key to score. */
  scores: Record<string, number>;
  /** What the row states of the model besides its scores. */
  facts: Partial<LLMModel>;
}

const REF = /^([\w.-]{1,96})\/([\w.-]{1,96})$/;
const SLUG = /^[a-z0-9][a-z0-9._-]{1,119}$/;

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9._]+/g, "-").replace(/^[-._]+|[-._]+$/g, "");
}

/** The repository a link leads to when it is the model's own page on Hugging Face. */
function repositoryOf(ref: string, url: string | null): string | null {
  if (!url) return null;
  try {
    const { hostname, pathname } = new URL(url);
    return hostname === "huggingface.co" && pathname.replace(/\/+$/, "").toLowerCase() === `/${ref.toLowerCase()}` ? ref : null;
  } catch {
    return null;
  }
}

/**
 * The models of the MTEB boards: one per name, with its mean on every board
 * that ranks it. A name without an organisation names no creator and is left
 * out.
 */
export function mtebEntries(data: LeaderboardData): LeaderboardEntry[] {
  const entries = new Map<string, LeaderboardEntry>();
  for (const board of data.boards) {
    const key = Object.hasOwn(MTEB_EVALUATION_KEYS, board.id) ? MTEB_EVALUATION_KEYS[board.id as keyof typeof MTEB_EVALUATION_KEYS] : null;
    if (!key) continue;
    for (const row of board.rows) {
      const ref = REF.exec(row.id);
      if (!ref) continue;
      const entry = entries.get(row.id) ?? {
        source: "mteb" as const,
        ref: row.id,
        name: ref[2],
        organisation: ref[1],
        repository: repositoryOf(row.id, row.url),
        scores: {},
        facts: {
          input_modality_text: true,
          openrouter_input_modalities: ["text"],
          openrouter_output_modalities: ["embeddings"],
          ...(row.values.parameters != null ? { total_parameters_b: row.values.parameters } : {}),
          ...(row.values.tokens != null ? { context_window_tokens: row.values.tokens } : {}),
        },
      };
      entry.scores[key] = row.score;
      entries.set(row.id, entry);
    }
  }
  return [...entries.values()];
}

/**
 * The models of the Open ASR tables. A row with a note in brackets is another
 * way of running a model, an ensemble combines several, and an unranked row
 * has no average: none of them is the model's own result.
 */
export function openAsrEntries(data: OpenAsrData): LeaderboardEntry[] {
  const entries = new Map<string, LeaderboardEntry>();
  for (const [view, key] of Object.entries(OPEN_ASR_EVALUATION_KEYS) as Array<[OpenAsrView, string]>) {
    for (const row of data.tables[view]?.rows ?? []) {
      const ref = REF.exec(row.model);
      if (!ref || row.note !== null || row.ensemble || row.average === null || row.average < 0 || row.average > 100) continue;
      const entry = entries.get(row.model) ?? {
        source: "open-asr" as const,
        ref: row.model,
        name: ref[2],
        organisation: ref[1],
        repository: row.open_weights ? repositoryOf(row.model, row.url) : null,
        scores: {},
        facts: {
          is_open_weights: row.open_weights,
          input_modality_speech: true,
          openrouter_input_modalities: ["audio"],
          openrouter_output_modalities: ["transcription"],
        },
      };
      // A percentage with two decimals: dividing leaves a binary tail that is not the source's.
      entry.scores[key] = Math.round(row.average * 1e4) / 1e6;
      entries.set(row.model, entry);
    }
  }
  return [...entries.values()];
}

/**
 * The models of the Open TTS boards, whatever the language they speak. A name
 * with a bracket is one voice, checkpoint or engine of a model, not the model
 * itself. The boards of delays name no model the others lack but engines.
 */
export function openTtsEntries(data: LeaderboardData): LeaderboardEntry[] {
  const entries = new Map<string, LeaderboardEntry>();
  for (const board of data.boards) {
    if (board.group === "streaming") continue;
    for (const row of board.rows) {
      const ref = REF.exec(row.id);
      if (!ref) continue;
      const entry = entries.get(row.id) ?? {
        source: "open-tts" as const,
        ref: row.id,
        name: ref[2],
        organisation: ref[1],
        repository: repositoryOf(row.id, row.url),
        scores: {},
        facts: {
          input_modality_text: true,
          openrouter_input_modalities: ["text"],
          openrouter_output_modalities: ["speech"],
          ...(row.values.parameters != null ? { total_parameters_b: row.values.parameters } : {}),
        },
      };
      if (board.id === OPEN_TTS_MAIN_BOARD) entry.scores[OPEN_TTS_EVALUATION_KEY] = row.score;
      entries.set(row.id, entry);
    }
  }
  return [...entries.values()];
}

/**
 * The decision models of the Decision Index the catalogue does not list yet,
 * one per model however many hosts were measured. They carry no score: their
 * page reads the index itself. The language models of the index already come
 * from Artificial Analysis.
 */
export function decisionEntries(rows: readonly DecisionIndexRow[], models: LLMModel[]): LeaderboardEntry[] {
  const known = matchDecisionIndexModels(models, rows);
  const entries = new Map<string, LeaderboardEntry>();
  for (const row of rows) {
    if (row.kind !== "decision" || known[row.id] || !row.creator_slug || !row.creator_name || entries.has(row.model_slug)) continue;
    entries.set(row.model_slug, {
      source: "decision-index",
      ref: `${row.creator_slug}/${row.model_slug}`,
      name: row.name,
      organisation: row.creator_name,
      repository: null,
      scores: {},
      facts: {
        // The index names the model by this slug, which its display name does not always give.
        alias_slugs: [row.model_slug],
        input_modality_text: true,
        openrouter_input_modalities: ["text"],
        openrouter_output_modalities: ["decisions"],
      },
    });
  }
  return [...entries.values()];
}

/**
 * Hands the previous catalogue's decision models added from the index over to
 * the model another source now lists: history then joins them, and the address
 * they had stays an alias instead of a second page.
 */
export function handOverDecisionModels(previous: LLMModel[], fresh: LLMModel[]): LLMModel[] {
  const prefix = "decision-index:";
  const rows = previous.flatMap((model) =>
    model.id.startsWith(prefix) ? [{ id: model.id, model_slug: model.id.slice(model.id.indexOf("/") + 1) }] : []);
  if (!rows.length) return previous;
  const matches = matchDecisionIndexModels(fresh, rows);
  const freshIds = new Map(fresh.map((model) => [model.slug, model.id]));
  return previous.map((model) => {
    const slug = matches[model.id]?.slug;
    const id = slug && freshIds.get(slug);
    if (!id || id === model.id) return model;
    return { ...model, id, slug, alias_slugs: [...new Set([model.slug, ...(model.alias_slugs ?? [])])].filter((alias) => alias !== slug) };
  });
}

/**
 * Does the same for the models MTEB, Open ASR and Open TTS added: once another
 * source lists one, its row takes that model's id and its address stays an alias.
 */
export function handOverLeaderboardModels(previous: LLMModel[], fresh: LLMModel[]): LLMModel[] {
  const sourceOf = (model: LLMModel) => HANDED_OVER.find((source) => model.id.startsWith(`${source}:`));
  if (!previous.some(sourceOf)) return previous;
  const find = catalogueIndex(fresh);
  return previous.map((model) => {
    const source = sourceOf(model);
    if (!source) return model;
    const match = find({
      source,
      ref: model.id.slice(source.length + 1),
      name: model.name,
      organisation: model.model_creator.slug,
      repository: model.huggingface_id ?? null,
    });
    if (!match || match.id === model.id) return model;
    return { ...model, id: match.id, slug: match.slug, alias_slugs: [...new Set([model.slug, ...(model.alias_slugs ?? [])])].filter((alias) => alias !== match.slug) };
  });
}

const HANDED_OVER = ["mteb", "open-asr", "open-tts"] as const;

const entryId = (entry: Pick<LeaderboardEntry, "source" | "ref">) => `${entry.source}:${entry.ref}`;
const creatorSlug = (organisation: string) => getCanonicalCreatorSlug(slugify(organisation).replace(/[._]/g, "-") || "unknown");

/**
 * One creator and one name, however a source writes them: case, hyphens, dots
 * and spaces apart, and without the creator OpenRouter puts before a colon
 * ("OpenAI: Text Embedding 3 Large").
 */
function identityKey(creator: string, name: string): string {
  const canonical = getCanonicalCreatorSlug(creator);
  const colon = name.indexOf(": ");
  const own = colon > 0 && creatorSlug(name.slice(0, colon)) === canonical ? name.slice(colon + 2) : name;
  return `${canonical}:${own.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()}`;
}

/**
 * Finds the catalogue model a leaderboard names: the one the leaderboard
 * itself added, else the only one published at its repository, else the only
 * one of that creator under that name. Two models answering to the same
 * repository or name give none, rather than one of them at random.
 */
function catalogueIndex(models: readonly LLMModel[]): (entry: Pick<LeaderboardEntry, "source" | "ref" | "name" | "organisation" | "repository">) => LLMModel | null {
  const byId = new Map<string, LLMModel>();
  const byRepository = new Map<string, LLMModel | null>();
  const byIdentity = new Map<string, LLMModel | null>();
  const once = (map: Map<string, LLMModel | null>, key: string, model: LLMModel) => map.set(key, map.has(key) ? null : model);
  for (const model of models) {
    byId.set(model.id, model);
    const repository = model.huggingface_id?.trim().toLowerCase();
    if (repository) once(byRepository, repository, model);
    once(byIdentity, identityKey(model.model_creator.slug, model.name), model);
  }
  return (entry) => {
    const own = byId.get(entryId(entry));
    if (own) return own;
    const repository = (entry.repository ?? entry.ref).toLowerCase();
    if (byRepository.has(repository)) return byRepository.get(repository) ?? null;
    return byIdentity.get(identityKey(creatorSlug(entry.organisation), entry.name)) ?? null;
  };
}

function entryModel(entry: LeaderboardEntry, slug: string, known: LLMModel["model_creator"] | undefined): LLMModel {
  const creator = creatorSlug(entry.organisation);
  return {
    id: entryId(entry),
    name: entry.name,
    slug,
    release_date: null,
    // A creator the catalogue already lists keeps the name it has there: a
    // repository owner is written "microsoft", the company "Microsoft".
    model_creator: known ?? { id: creator, name: getCreatorDisplayName(creator, entry.organisation), slug: creator },
    evaluations: { ...createEmptyEvaluations(), ...entry.scores },
    pricing: { price_1m_blended_3_to_1: null, price_1m_input_tokens: null, price_1m_output_tokens: null },
    median_output_tokens_per_second: null,
    median_time_to_first_token_seconds: null,
    median_time_to_first_answer_token: null,
    ...(entry.repository
      ? { huggingface_id: entry.repository, huggingface_url: `https://huggingface.co/${entry.repository}`, huggingface_source: entry.source }
      : {}),
    ...entry.facts,
  };
}

/**
 * Brings the leaderboards' models into the catalogue. A model already there
 * takes the scores and keeps every other field; another one is added under a
 * slug made from its name, or from its creator and name when that slug is
 * another model's. A row whose name gives no usable slug is skipped.
 */
export function mergeLeaderboardModels(
  models: LLMModel[],
  entries: readonly LeaderboardEntry[],
): { models: LLMModel[]; added: number; matched: number } {
  const find = catalogueIndex(models);
  const taken = new Set(models.flatMap((model) => [model.slug, ...(model.alias_slugs ?? [])]));
  const creators = new Map<string, LLMModel["model_creator"]>();
  for (const { model_creator } of models) {
    const slug = getCanonicalCreatorSlug(model_creator.slug);
    if (!creators.has(slug)) creators.set(slug, model_creator);
  }
  const scores = new Map<LLMModel, Record<string, number>>();
  const additions = new Map<string, LLMModel>();
  for (const entry of entries) {
    const existing = find(entry);
    if (existing) {
      scores.set(existing, { ...scores.get(existing), ...entry.scores });
      continue;
    }
    // Two leaderboards can name the same new model: the second adds its scores to the first.
    const key = identityKey(creatorSlug(entry.organisation), entry.name);
    const pending = additions.get(key);
    if (pending) {
      additions.set(key, { ...pending, evaluations: { ...pending.evaluations, ...entry.scores } });
      continue;
    }
    const base = slugify(entry.name);
    const slug = [base, `${creatorSlug(entry.organisation)}-${base}`].find((candidate) => SLUG.test(candidate) && !taken.has(candidate));
    if (!slug) continue;
    taken.add(slug);
    additions.set(key, entryModel(entry, slug, creators.get(creatorSlug(entry.organisation))));
  }
  return {
    added: additions.size,
    matched: scores.size,
    models: [
      ...models.map((model) => {
        const own = scores.get(model);
        return own ? { ...model, evaluations: { ...model.evaluations, ...own } } : model;
      }),
      ...additions.values(),
    ],
  };
}

/**
 * Ties leaderboard rows to their catalogue model, keyed by the row's id, for
 * its name, logo and link. `refOf` gives the model a row names when its id
 * says more, such as a note in brackets: such a row leads to the model's page
 * like the others.
 */
function matchLeaderboardEntries<Row extends { id: string; url: string | null }>(
  models: readonly LLMModel[],
  source: LeaderboardEntry["source"],
  rows: readonly Row[],
  refOf: (row: Row) => string = (row) => row.id,
): Record<string, CatalogRunInfo> {
  const find = catalogueIndex(models);
  const matches: Record<string, CatalogRunInfo> = {};
  for (const row of rows) {
    if (row.id in matches) continue;
    const ref = REF.exec(refOf(row));
    if (!ref) continue;
    const model = find({ source, ref: ref[0], name: ref[2], organisation: ref[1], repository: repositoryOf(ref[0], row.url) });
    if (model) matches[row.id] = catalogRunInfo(model);
  }
  return matches;
}

/** The MTEB page's rows, tied to the catalogue. */
export function matchMtebModels(models: readonly LLMModel[], data: LeaderboardData): Record<string, CatalogRunInfo> {
  return matchLeaderboardEntries(models, "mteb", data.boards.flatMap((board) => board.rows));
}

/** The Open TTS page's rows, tied to the catalogue by the repository each names, whatever its bracket. */
export function matchOpenTtsModels(models: readonly LLMModel[], data: LeaderboardData): Record<string, CatalogRunInfo> {
  return matchLeaderboardEntries(models, "open-tts", data.boards.flatMap((board) => board.rows), (row) => row.id.replace(/ \([^()]*\)$/, ""));
}

/** The Open ASR page's rows, tied to the catalogue by the model each names, whatever its note. */
export function matchOpenAsrModels(models: readonly LLMModel[], tables: OpenAsrData["tables"]): Record<string, CatalogRunInfo> {
  return matchLeaderboardEntries(models, "open-asr", Object.values(tables).flatMap((table) => table.rows), (row) => row.model);
}
