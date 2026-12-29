import type { LLMModel, ModelCreator, Pricing } from "@/lib/api";
import type { AaArenaId } from "@/lib/aa-arenas-data";
import { catalogRunInfo, type CatalogRunInfo } from "@/lib/benchmark-run-catalog";
import type { LeaderboardData } from "@/lib/leaderboard-data";
import { comparableName, mergeIdentityMetadata } from "@/lib/model-identity";
import { createEmptyEvaluations, outputModalities } from "@/lib/model-metrics";
import {
  getCanonicalCreatorSlug,
  getCreatorDisplayName,
} from "@/lib/provider-map";
import { huggingFaceRepoIdFromUrl, isUpstreamModelSlug, isUpstreamName } from "./upstream-ids";

type AAMediaKind =
  | "text_to_image"
  | "image_editing"
  | "text_to_video"
  | "image_to_video"
  | "text_to_speech"
  | "speech_to_text"
  | "speech_to_speech"
  | AaArenaId;

type AAFetcher = (freeEndpoint: string, proEndpoint: string) => Promise<AAMediaRow[]>;

interface AAMediaCreator {
  id?: string;
  name?: string;
  slug?: string;
}

interface AAMediaRow {
  id?: string;
  name?: string;
  slug?: string;
  model_creator?: AAMediaCreator;
  elo?: number;
  rank?: number;
  ci_95?: number | null;
  samples?: number;
  appearances?: number;
  release_date?: string | null;
  open_weights_url?: string | null;
  /** Speech to Text: AA-WER Index, the share of words transcribed wrongly (0–1). */
  aa_wer_index?: number | null;
  /** Speech to Speech: Big Bench Audio, Full Duplex Bench and τ-Voice, each 0–1. */
  bba_score?: number | null;
  fdb_score?: number | null;
  tau_voice_score?: number | null;
}

/** Scores of the endpoints that publish measurements instead of an arena Elo. */
const SCORE_FIELDS: Partial<Record<AAMediaKind, ReadonlyArray<[field: keyof AAMediaRow, metric: string]>>> = {
  speech_to_text: [["aa_wer_index", "wer"]],
  speech_to_speech: [
    ["bba_score", "bba"],
    ["fdb_score", "fdb"],
    ["tau_voice_score", "tau_voice"],
  ],
};

const MEDIA_ENDPOINTS: Array<{
  freeEndpoint: string;
  proEndpoint: string;
  kind: AAMediaKind;
}> = [
  {
    freeEndpoint: "/media/text-to-image/models/free",
    proEndpoint: "/media/text-to-image/models",
    kind: "text_to_image",
  },
  {
    freeEndpoint: "/media/image-editing/models/free",
    proEndpoint: "/media/image-editing/models",
    kind: "image_editing",
  },
  {
    freeEndpoint: "/media/text-to-video/models/free",
    proEndpoint: "/media/text-to-video/models",
    kind: "text_to_video",
  },
  {
    freeEndpoint: "/media/image-to-video/models/free",
    proEndpoint: "/media/image-to-video/models",
    kind: "image_to_video",
  },
  {
    freeEndpoint: "/media/text-to-speech/models/free",
    proEndpoint: "/media/text-to-speech/models",
    kind: "text_to_speech",
  },
  {
    freeEndpoint: "/media/speech-to-text/models/free",
    proEndpoint: "/media/speech-to-text/models",
    kind: "speech_to_text",
  },
  {
    freeEndpoint: "/media/speech-to-speech/models/free",
    proEndpoint: "/media/speech-to-speech/models",
    kind: "speech_to_speech",
  },
];

/** Marks a row whose slug BenchSift derived from its name: the source gave none. */
const DERIVED_ID_PREFIX = "aa-media:derived:";

const EMPTY_PRICING: Pricing = {
  price_1m_blended_3_to_1: null,
  price_1m_input_tokens: null,
  price_1m_output_tokens: null,
  price_1m_cache_hit_tokens: null,
  price_1m_blended_7_2_1: null,
};

function metricKey(kind: AAMediaKind, metric: string): string {
  return `artificial_analysis_media_${kind}_${metric}`;
}

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function isUuidLike(value: string | undefined): boolean {
  return Boolean(value && /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(value));
}

function creatorFromRow(row: AAMediaRow): ModelCreator {
  const name = row.model_creator?.name?.trim() || "Unknown";
  const rawSlug =
    row.model_creator?.slug ||
    (!isUuidLike(row.model_creator?.id) ? row.model_creator?.id : undefined) ||
    slugify(name) ||
    row.slug?.split(/[-_]/)[0] ||
    "unknown";
  const slug = getCanonicalCreatorSlug(slugify(rawSlug) || "unknown");
  return {
    id: row.model_creator?.id || slug,
    name: getCreatorDisplayName(slug, name),
    slug,
  };
}

function normaliseReleaseDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  if (/^\d{4}-\d{2}$/.test(trimmed)) return `${trimmed}-01`;
  if (/^\d{4}$/.test(trimmed)) return `${trimmed}-01-01`;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

function mediaCapabilities(kind: AAMediaKind): Partial<LLMModel> {
  if (kind === "text_to_image") {
    return {
      input_modality_text: true,
      output_modality_image: true,
      openrouter_input_modalities: ["text"],
      openrouter_output_modalities: ["image"],
    };
  }
  if (kind === "image_editing") {
    return {
      input_modality_text: true,
      input_modality_image: true,
      output_modality_image: true,
      openrouter_input_modalities: ["text", "image"],
      openrouter_output_modalities: ["image"],
    };
  }
  if (kind === "text_to_video") {
    return {
      input_modality_text: true,
      output_modality_video: true,
      openrouter_input_modalities: ["text"],
      openrouter_output_modalities: ["video"],
    };
  }
  if (kind === "image_to_video") {
    return {
      input_modality_image: true,
      output_modality_video: true,
      openrouter_input_modalities: ["image"],
      openrouter_output_modalities: ["video"],
    };
  }
  if (kind === "video_editing") {
    return {
      input_modality_text: true,
      input_modality_video: true,
      output_modality_video: true,
      openrouter_input_modalities: ["text", "video"],
      openrouter_output_modalities: ["video"],
    };
  }
  if (kind === "music_vocals" || kind === "music_instrumental") {
    return {
      input_modality_text: true,
      openrouter_input_modalities: ["text"],
      openrouter_output_modalities: ["music"],
    };
  }
  if (kind === "speech_to_text") {
    return {
      input_modality_speech: true,
      openrouter_input_modalities: ["audio"],
      openrouter_output_modalities: ["transcription"],
    };
  }
  if (kind === "speech_to_speech") {
    return {
      input_modality_speech: true,
      output_modality_speech: true,
      openrouter_input_modalities: ["audio"],
      openrouter_output_modalities: ["speech"],
    };
  }
  return {
    input_modality_text: true,
    output_modality_speech: true,
    openrouter_input_modalities: ["text"],
    openrouter_output_modalities: ["speech"],
  };
}

function finiteScore(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/**
 * The Speech to Text endpoint names a model with its creator after a comma
 * ("Whisper Large v3, OpenAI"); the creator already has its own field.
 */
function modelName(row: AAMediaRow): string {
  const name = row.name?.trim() ?? "";
  const creator = row.model_creator?.name?.trim();
  if (!creator) return name;
  const suffix = `, ${creator}`;
  return name.toLocaleLowerCase().endsWith(suffix.toLocaleLowerCase())
    ? name.slice(0, -suffix.length).trim()
    : name;
}

function mediaEvaluations(row: AAMediaRow, kind: AAMediaKind) {
  const evaluations = createEmptyEvaluations();
  if (typeof row.elo === "number") {
    evaluations[metricKey(kind, "elo")] = row.elo;
  }
  if (typeof row.rank === "number") {
    evaluations[metricKey(kind, "rank")] = row.rank;
  }
  const samples = row.samples ?? row.appearances;
  if (typeof samples === "number") {
    evaluations[metricKey(kind, "appearances")] = samples;
  }
  for (const [field, metric] of SCORE_FIELDS[kind] ?? []) {
    const score = finiteScore(row[field]);
    if (score !== null) evaluations[metricKey(kind, metric)] = score;
  }
  return evaluations;
}

function mediaModelFromRow(row: AAMediaRow, kind: AAMediaKind): LLMModel | null {
  const name = modelName(row);
  if (!name) return null;
  const scores = SCORE_FIELDS[kind];
  // A score endpoint also lists models it has not measured yet: without a
  // score the row says nothing the catalogue can show.
  if (scores && !scores.some(([field]) => finiteScore(row[field]) !== null)) return null;
  const slug = row.slug?.trim() || slugify(name);
  if (!isUpstreamModelSlug(slug) || !isUpstreamName(name)) return null;
  const creator = creatorFromRow(row);
  const openWeightsUrl = row.open_weights_url?.trim();
  return {
    id: row.slug ? row.id || `aa-media:${kind}:${slug}` : `${DERIVED_ID_PREFIX}${kind}:${slug}`,
    name,
    slug,
    release_date: normaliseReleaseDate(row.release_date),
    model_creator: creator,
    evaluations: mediaEvaluations(row, kind),
    pricing: { ...EMPTY_PRICING },
    median_output_tokens_per_second: null,
    median_time_to_first_token_seconds: null,
    median_time_to_first_answer_token: null,
    ...(openWeightsUrl
      ? {
          is_open_weights: true,
          ...(huggingFaceRepoIdFromUrl(openWeightsUrl)
            ? {
                huggingface_url: openWeightsUrl,
                huggingface_source: "artificial-analysis",
              }
            : {}),
        }
      : {}),
    ...mediaCapabilities(kind),
  };
}

function mergeModalities(a: string[] | undefined, b: string[] | undefined): string[] | undefined {
  const values = [...(a ?? []), ...(b ?? [])];
  if (values.length === 0) return undefined;
  return [...new Set(values)];
}

/** `base`, with the values of `patch` wherever it has none: null and undefined are gaps. */
function fillGaps<T extends object>(base: T, patch: T): T {
  const filled = { ...base };
  for (const key of Object.keys(patch) as Array<keyof T>) {
    if (patch[key] != null && filled[key] == null) filled[key] = patch[key];
  }
  return filled;
}

/**
 * One model seen twice. `base` keeps its identity and whatever it measured;
 * `patch` brings its own measurements and fills what `base` lacks. Its slug
 * stays an alias, so an address that led to it still reaches the model.
 */
function mergeModel(base: LLMModel, patch: LLMModel): LLMModel {
  const measured = Object.fromEntries(
    Object.entries(patch.evaluations).filter(([, value]) => value != null),
  );
  const merged: LLMModel = {
    ...fillGaps(base, patch),
    model_creator:
      base.model_creator.name === "Unknown" ? patch.model_creator : base.model_creator,
    evaluations: {
      ...base.evaluations,
      ...measured,
    },
    pricing: fillGaps(base.pricing, patch.pricing),
    openrouter_input_modalities:
      mergeModalities(base.openrouter_input_modalities, patch.openrouter_input_modalities),
    openrouter_output_modalities:
      mergeModalities(base.openrouter_output_modalities, patch.openrouter_output_modalities),
  };
  return patch.slug === base.slug ? merged : mergeIdentityMetadata(merged, patch);
}

/**
 * One creator and one name, however a source writes them: OpenRouter puts the
 * creator before a colon ("Microsoft AI: MAI-Transcribe 2"), Artificial
 * Analysis sometimes before the name ("Mistral Voxtral 3 TTS"), and sources
 * differ on case, hyphens and spaces ("MAI-Transcribe-2").
 */
function mediaIdentityKey(model: LLMModel): string {
  const creator = getCanonicalCreatorSlug(model.model_creator.slug);
  let name = model.name.trim();
  const colon = name.indexOf(": ");
  if (colon > 0 && getCanonicalCreatorSlug(slugify(name.slice(0, colon))) === creator) {
    name = name.slice(colon + 2);
  }
  return `${creator}:${comparableName(name, model.model_creator.name)}`;
}

function canonicalMediaSlugScore(model: LLMModel): number {
  const expected = slugify(model.name);
  if (model.slug === expected) return 0;
  if (model.slug.endsWith(expected)) return 1;
  return 2 + model.slug.length / 1_000;
}

const MEDIA_OUTPUTS = ["image", "video", "speech", "audio", "music", "transcription"];

function isAAMediaModel(model: LLMModel): boolean {
  if (Object.entries(model.evaluations).some(
    ([key, value]) => key.startsWith("artificial_analysis_media_") && value != null,
  )) return true;
  const output = outputModalities(model);
  return !output.has("text") && MEDIA_OUTPUTS.some((modality) => output.has(modality));
}

/**
 * Merges split AA media rows during both live ingestion and historical-cache
 * reads. Non-media rows are deliberately left untouched.
 */
export function mergeAAMediaDuplicateModels(models: LLMModel[]): LLMModel[] {
  const grouped = new Map<string, number>();
  const merged: LLMModel[] = [];
  for (const model of models) {
    if (!isAAMediaModel(model)) {
      merged.push(model);
      continue;
    }

    const key = mediaIdentityKey(model);
    const existingIndex = grouped.get(key);
    if (existingIndex === undefined) {
      grouped.set(key, merged.length);
      merged.push(model);
      continue;
    }

    const existing = merged[existingIndex];
    const modelIsCanonical =
      canonicalMediaSlugScore(model) < canonicalMediaSlugScore(existing);
    merged[existingIndex] =
      modelIsCanonical
        ? mergeModel(model, existing)
        : mergeModel(existing, model);
  }
  return merged;
}

export function mergeAAMediaModels(
  models: LLMModel[],
  mediaModels: LLMModel[],
): LLMModel[] {
  if (mediaModels.length === 0) return models;

  const bySlug = new Map<string, LLMModel>();
  for (const model of models) bySlug.set(model.slug, model);

  for (const row of mergeAAMediaDuplicateModels(mediaModels)) {
    let mediaModel = row;
    let existing = bySlug.get(mediaModel.slug);
    // A slug derived from a name can be the slug of another model, such as a
    // reasoning variant: only the same creator and name make it the same
    // model. Otherwise the row takes a slug of its own, named after its board.
    if (
      existing &&
      mediaModel.id.startsWith(DERIVED_ID_PREFIX) &&
      mediaIdentityKey(existing) !== mediaIdentityKey(mediaModel)
    ) {
      const board = mediaModel.id.slice(DERIVED_ID_PREFIX.length).split(":")[0].replace(/_/g, "-");
      mediaModel = { ...mediaModel, slug: `${mediaModel.slug}-${board}` };
      existing = bySlug.get(mediaModel.slug);
    }
    bySlug.set(
      mediaModel.slug,
      existing ? mergeModel(existing, mediaModel) : mediaModel,
    );
  }

  return [...bySlug.values()];
}

/** The catalogue's media models by creator and name; one two models share names neither. */
function mediaModelsByIdentity(models: readonly LLMModel[]): Map<string, LLMModel | null> {
  const byIdentity = new Map<string, LLMModel | null>();
  for (const model of models) {
    if (!isAAMediaModel(model)) continue;
    const key = mediaIdentityKey(model);
    byIdentity.set(key, byIdentity.has(key) ? null : model);
  }
  return byIdentity;
}

function arenaModels(data: LeaderboardData): Array<{ rowId: string; model: LLMModel }> {
  return data.boards.flatMap((board) => board.rows.flatMap((row) => {
    const model = mediaModelFromRow({
      name: row.name,
      model_creator: { name: row.organisation ?? undefined },
      elo: row.score,
      rank: row.rank ?? undefined,
      appearances: row.values.votes ?? undefined,
      release_date: row.values.released == null ? null : new Date(row.values.released).toISOString().slice(0, 10),
      open_weights_url: row.url,
    }, board.id as AaArenaId);
    return model ? [{ rowId: row.id, model }] : [];
  }));
}

/**
 * Brings the arenas read from their pages into the catalogue. Their rows carry
 * no slug: a model already listed takes the measurements and keeps its own
 * slug, another one is added.
 */
export function mergeAAArenaModels(models: LLMModel[], data: LeaderboardData): LLMModel[] {
  const byIdentity = mediaModelsByIdentity(models);
  const patched = new Map<LLMModel, LLMModel>();
  const added: LLMModel[] = [];
  for (const { model } of arenaModels(data)) {
    const existing = byIdentity.get(mediaIdentityKey(model));
    if (existing) patched.set(existing, mergeModel(patched.get(existing) ?? existing, { ...model, slug: existing.slug }));
    else if (existing === undefined) added.push(model);
  }
  return mergeAAMediaModels(models.map((model) => patched.get(model) ?? model), added);
}

/** Ties the rows of the arenas to the catalogue by creator and name. */
export function matchAAArenaModels(models: readonly LLMModel[], data: LeaderboardData): Record<string, CatalogRunInfo> {
  const byIdentity = mediaModelsByIdentity(models);
  return Object.fromEntries(arenaModels(data).flatMap(({ rowId, model }) => {
    const existing = byIdentity.get(mediaIdentityKey(model));
    return existing ? [[rowId, catalogRunInfo(existing)]] : [];
  }));
}

export async function fetchAAMediaModels(fetcher: AAFetcher): Promise<LLMModel[]> {
  const responses = await Promise.allSettled(
    MEDIA_ENDPOINTS.map(async ({ freeEndpoint, proEndpoint, kind }) => {
      const rows = await fetcher(freeEndpoint, proEndpoint);
      return rows
        .map((row) => mediaModelFromRow(row, kind))
        .filter((model): model is LLMModel => model !== null);
    }),
  );

  const merged: LLMModel[] = [];
  for (const response of responses) {
    if (response.status === "fulfilled") {
      merged.push(...response.value);
    }
  }
  return mergeAAMediaModels([], merged);
}
