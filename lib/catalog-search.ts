import { searchQuery } from "./view-search";
import type { NormalRankingKey, WeightAccessFilter } from "@/lib/model-grid-logic";
import { own } from "@/lib/own";

/**
 * Catalogue state kept in the URL so a filtered view can be shared or
 * revisited. Defaults are omitted to keep links short; unknown values are
 * dropped rather than trusted, so links from the former full table open the
 * ranking.
 */
export interface CatalogSearch {
  q?: string;
  rank?: Exclude<NormalRankingKey, "intelligence">;
  provider?: string;
  weights?: Exclude<WeightAccessFilter, "all">;
}

const RANKS = [
  "coding", "math", "speed", "price_asc", "cyber", "computer_use", "computer_use_osworld", "computer_use_osworld2", "special",
  "image", "image_editing", "video", "image_to_video",
  "tts", "stt", "voice", "voice_dynamics", "voice_agent",
] as const;
/** Links shared when the table sorted by price. */
const LEGACY_RANKS: Record<string, (typeof RANKS)[number]> = { price: "price_asc", price_asc: "price_asc", speed: "speed", coding: "coding", math: "math", cyber: "cyber" };
const WEIGHTS = ["open", "closed"] as const;
const PROVIDER_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : undefined;
}

export function parseCatalogSearch(raw: Record<string, unknown>): CatalogSearch {
  const q = searchQuery(raw.q) ?? "";
  const provider = typeof raw.provider === "string" && PROVIDER_PATTERN.test(raw.provider) ? raw.provider : undefined;
  const legacy = typeof raw.sort === "string" ? own(LEGACY_RANKS, raw.sort) : undefined;
  const search: CatalogSearch = {
    q: q || undefined,
    rank: oneOf(raw.rank, RANKS) ?? legacy,
    provider,
    weights: oneOf(raw.weights, WEIGHTS),
  };
  return Object.fromEntries(Object.entries(search).filter(([, value]) => value !== undefined)) as CatalogSearch;
}

export interface CatalogState {
  query: string;
  ranking: NormalRankingKey;
  provider: string;
  weights: WeightAccessFilter;
}

export function catalogStateFromSearch(search: CatalogSearch): CatalogState {
  return {
    query: search.q ?? "",
    ranking: search.rank ?? "intelligence",
    provider: search.provider ?? "all",
    weights: search.weights ?? "all",
  };
}

export function searchFromCatalogState(state: CatalogState): CatalogSearch {
  return parseCatalogSearch({
    q: state.query,
    rank: state.ranking,
    provider: state.provider === "all" ? undefined : state.provider,
    weights: state.weights,
  });
}

export function sameCatalogSearch(a: CatalogSearch, b: CatalogSearch): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof CatalogSearch>;
  return [...keys].every((key) => a[key] === b[key]);
}
