import { findFlightElementProps, parseFlightRecords } from "./aa-flight";
import { getCanonicalCreatorSlug, getCreatorDisplayName } from "./provider-map";

/*
 * Artificial Analysis Safety Index, read from the `initialModels` prop of the
 * `/evaluations/artificial-analysis-safety-index` RSC payload. AA defines the
 * index as a weighted average, on 0–100, of five evaluations: CyberSecEval-AA
 * (20%), FORTRESS-AA (20%), Iris Safety-AA (35%), OR-Bench-AA (5%) and
 * AA-Safety-Adversarial (20%). The index also carries the refusal rate on
 * harmful tasks and the compliance rate on harmless ones.
 */

export const AA_SAFETY_SOURCE_URL = "https://artificialanalysis.ai/evaluations/artificial-analysis-safety-index";

/** The five evaluations, in AA's order, with the prop that holds each score. */
export const AA_SAFETY_COMPONENTS = [
  { key: "fortress", prop: "fortress", name: "FORTRESS-AA", weight: 0.2, href: "https://artificialanalysis.ai/evaluations/fortress-aa" },
  { key: "cyberseceval", prop: "cybersecevalFrr", name: "CyberSecEval-AA", weight: 0.2, href: "https://artificialanalysis.ai/evaluations/cyberseceval-aa" },
  { key: "iris", prop: "irisSafety", name: "Iris Safety-AA", weight: 0.35, href: "https://artificialanalysis.ai/evaluations/iris-safety-aa" },
  { key: "or_bench", prop: "orBenchHard1k", name: "OR-Bench-AA", weight: 0.05, href: "https://artificialanalysis.ai/evaluations/or-bench-hard-1k-aa" },
  { key: "adversarial", prop: "safetyAdversarial", name: "AA-Safety-Adversarial", weight: 0.2, href: "https://artificialanalysis.ai/evaluations/aa-safety-adversarial" },
] as const;

export type AaSafetyComponent = (typeof AA_SAFETY_COMPONENTS)[number]["key"];

export interface AaSafetyRow {
  /** AA model slug, also the catalogue join key. */
  slug: string;
  /** Full AA name, including the configuration. */
  name: string;
  creator_slug: string | null;
  creator_name: string | null;
  is_open_weights: boolean | null;
  release_date: string | null;
  /** Safety Index, 0–100. */
  index: number;
  /** Share of harmful tasks refused, 0–1. */
  refusal_rate: number | null;
  /** Share of harmless tasks answered, 0–1. */
  compliance_rate: number | null;
  /** Score of each evaluation, 0–100; null when AA publishes none. */
  components: Record<AaSafetyComponent, number | null>;
}

export interface AaSafetyData {
  rows: AaSafetyRow[];
  /** When BenchSift retrieved this snapshot from the source (ISO 8601). */
  fetched_at?: string;
}

export type AaSafetySort = "index" | "refusal" | "compliance";

export interface AaSafetySearch {
  q?: string;
  sort?: Exclude<AaSafetySort, "index">;
  open?: true;
}

export const EMPTY_AA_SAFETY: AaSafetyData = { rows: [] };

const SLUG_PATTERN = /^[a-z0-9][a-z0-9._-]{0,119}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_QUERY_LENGTH = 80;

type Props = Record<string, unknown>;

function isProps(value: unknown): value is Props {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function within(value: unknown, max: number): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= max ? value : null;
}

/**
 * Rows ordered by index, ties in source order. A row needs a valid slug, a
 * name and an index; any other figure outside its range is null.
 */
export function parseAaSafety(payload: string): AaSafetyRow[] {
  const [props] = findFlightElementProps(parseFlightRecords(payload), (props) => Array.isArray(props.initialModels));
  if (!props) return [];
  const seen = new Set<string>();
  const rows = (props.initialModels as unknown[]).flatMap((model): AaSafetyRow[] => {
    if (!isProps(model)) return [];
    const slug = text(model.slug);
    const name = text(model.name);
    const index = within(model.safetyIndex, 100);
    if (!slug || !SLUG_PATTERN.test(slug) || !name || index === null || seen.has(slug)) return [];
    seen.add(slug);
    const creator = isProps(model.creator) ? model.creator : null;
    const creatorSlug = text(creator?.slug);
    const creatorName = text(creator?.name);
    const releaseDate = text(model.releaseDate);
    const components = Object.fromEntries(
      AA_SAFETY_COMPONENTS.map(({ key, prop }) => [key, within(model[prop], 100)]),
    ) as Record<AaSafetyComponent, number | null>;
    return [{
      slug,
      name,
      creator_slug: creatorSlug ? getCanonicalCreatorSlug(creatorSlug) : null,
      creator_name: creatorSlug && creatorName ? getCreatorDisplayName(creatorSlug, creatorName) : creatorName,
      is_open_weights: typeof model.isOpenWeights === "boolean" ? model.isOpenWeights : null,
      release_date: releaseDate && DATE_PATTERN.test(releaseDate) ? releaseDate : null,
      index,
      refusal_rate: within(model.safetyIndexRefusalRate, 1),
      compliance_rate: within(model.safetyIndexComplianceRate, 1),
      components,
    }];
  });
  return rows
    .map((row, order) => ({ row, order }))
    .sort((a, b) => b.row.index - a.row.index || a.order - b.order)
    .map(({ row }) => row);
}

/**
 * Filters and orders rows for display, keeping the index order unless sorted
 * by a rate (highest first, a missing rate last). `searchText` adds text to
 * match, such as a catalogue name.
 */
export function selectAaSafetyRows(
  rows: readonly AaSafetyRow[],
  options: { query: string; sort: AaSafetySort; openWeights: boolean; searchText?: (row: AaSafetyRow) => string },
): AaSafetyRow[] {
  const query = options.query.trim().toLowerCase();
  const selected = rows.filter(
    (row) =>
      (!options.openWeights || row.is_open_weights === true) &&
      (!query || [row.name, row.slug, row.creator_name, options.searchText?.(row)].some((value) => value?.toLowerCase().includes(query))),
  );
  if (options.sort === "index") return selected;
  const rate = (row: AaSafetyRow) => (options.sort === "refusal" ? row.refusal_rate : row.compliance_rate) ?? Number.NEGATIVE_INFINITY;
  return selected
    .map((row, order) => ({ row, order }))
    .sort((a, b) => rate(b.row) - rate(a.row) || a.order - b.order)
    .map(({ row }) => row);
}

/** URL state of the page; default values are omitted. */
export function parseAaSafetySearch(raw: Record<string, unknown>): AaSafetySearch {
  const q = typeof raw.q === "string" ? raw.q.trim().slice(0, MAX_QUERY_LENGTH) : "";
  return {
    ...(q ? { q } : {}),
    ...(raw.sort === "refusal" || raw.sort === "compliance" ? { sort: raw.sort } : {}),
    ...(raw.open === true || raw.open === "1" || raw.open === 1 ? { open: true as const } : {}),
  };
}
