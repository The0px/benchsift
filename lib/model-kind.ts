import type { LLMModel } from "./model-types";
import { hasMediaBenchmarks, hasTextBenchmarks, inputModalities, isTextOutputModel, outputModalities } from "./model-metrics";

/**
 * What a model produces, as far as its sources say: the kinds the home ranks
 * (`ModelKind` in `lib/model-grid-logic.ts`) and those it only lists. Models
 * of different kinds share no measure, so they are listed apart and never
 * compared with one another. Client-safe.
 */
export const MODEL_KINDS = ["text", "image", "video", "tts", "stt", "voice", "music", "embeddings", "rerank", "decisions", "other"] as const;
export type CatalogueModelKind = (typeof MODEL_KINDS)[number];

export function isCatalogueModelKind(value: unknown): value is CatalogueModelKind {
  return typeof value === "string" && (MODEL_KINDS as readonly string[]).includes(value);
}

export function modelKind(model: LLMModel): CatalogueModelKind {
  const output = outputModalities(model);
  // An image model that also writes a caption is an image model: one that
  // writes text and something else is told apart by what it was measured on.
  const measuredAsMedia = output.size > 1 && hasMediaBenchmarks(model) && !hasTextBenchmarks(model);
  if (output.has("text") && !measuredAsMedia) return "text";
  if (output.has("image")) return "image";
  if (output.has("video")) return "video";
  if (output.has("music")) return "music";
  if (output.has("speech") || output.has("audio")) {
    // A model that listens and answers out loud holds a conversation; one that reads text aloud does not.
    const input = inputModalities(model);
    return input.has("audio") || input.has("speech") ? "voice" : "tts";
  }
  if (output.has("transcription")) return "stt";
  if (output.has("embeddings")) return "embeddings";
  if (output.has("rerank")) return "rerank";
  if (output.has("decisions")) return "decisions";
  return isTextOutputModel(model) ? "text" : "other";
}
