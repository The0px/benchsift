import { findFlightElementProps, parseFlightRecords } from "./aa-flight";
import { getCanonicalCreatorSlug, getCreatorDisplayName } from "./provider-map";

/*
 * Artificial Analysis Openness Index, read from the
 * `/evaluations/artificial-analysis-openness-index` RSC payload. AA scores how
 * open a model is on 18 points, shown on 0–100: availability (6 points: API,
 * open weights, licence) and transparency (12 points: methodology 6, and data
 * 6, the pre- and post-training data each scored on access and licence, 0–3,
 * then averaged per phase). The leaderboard element's `models` prop lists
 * every rated model by AA id; the chart's `initialModels` adds the slug,
 * creator slug and open-weights flag of the models it charts, joined by id.
 */

export const OPENNESS_SOURCE_URL = "https://artificialanalysis.ai/evaluations/artificial-analysis-openness-index";

/** Points AA gives each part, out of 18 in all. */
export const OPENNESS_POINTS = { availability: 6, transparency: 12, data: 3 } as const;

export interface OpennessData {
  rows: OpennessRow[];
  /** When BenchSift retrieved this snapshot from the source (ISO 8601). */
  fetched_at?: string;
}

/** One phase of training data: access to it and the licence it is under, each 0–3. */
export interface OpennessDataScore {
  access: number | null;
  license: number | null;
}

export interface OpennessRow {
  /** AA model id, the catalogue join key. */
  id: string;
  /** AA model slug, when the chart publishes it. */
  slug: string | null;
  name: string;
  creator_slug: string | null;
  creator_name: string | null;
  is_open_weights: boolean | null;
  /** Openness Index, 0–100. */
  index: number;
  intelligence_index: number | null;
  /** 0–6. */
  availability: number | null;
  /** 0–12. */
  transparency: number | null;
  pretraining: OpennessDataScore;
  posttraining: OpennessDataScore;
}

export type OpennessSort = "index" | "transparency" | "intelligence";

export interface OpennessSearch {
  q?: string;
  sort?: Exclude<OpennessSort, "index">;
}

export const EMPTY_OPENNESS: OpennessData = { rows: [] };

const ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;
const SLUG_PATTERN = /^[a-z0-9][a-z0-9._-]{0,119}$/;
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

function logoSlug(value: unknown): string | null {
  const slug = /^\/img\/logos\/([a-z0-9][a-z0-9-]{0,63})\.(?:svg|png|webp)$/.exec(text(value) ?? "")?.[1];
  return slug ?? null;
}

/** What the chart adds about the models it shows, by AA id. */
function chartedById(records: ReadonlyMap<string, unknown>): Map<string, Props> {
  const byId = new Map<string, Props>();
  for (const props of findFlightElementProps(records, (props) => Array.isArray(props.initialModels))) {
    for (const model of props.initialModels as unknown[]) {
      const id = isProps(model) ? text(model.id) : null;
      if (id && isProps(model) && !byId.has(id)) byId.set(id, model);
    }
  }
  return byId;
}

/**
 * Rows ordered by index, ties in source order. A row needs a valid AA id, a
 * name and an index; any other figure outside its range is null.
 */
export function parseOpenness(payload: string): OpennessRow[] {
  const records = parseFlightRecords(payload);
  const [board] = findFlightElementProps(
    records,
    (props) => Array.isArray(props.models) && props.models.some((model) => isProps(model) && "opennessIndex" in model),
  );
  if (!board) return [];
  const charted = chartedById(records);
  const seen = new Set<string>();
  const rows = (board.models as unknown[]).flatMap((model): OpennessRow[] => {
    if (!isProps(model)) return [];
    const id = text(model.id);
    const name = text(model.name);
    const index = within(model.opennessIndex, 100);
    if (!id || !ID_PATTERN.test(id) || !name || index === null || seen.has(id)) return [];
    seen.add(id);
    const chart = charted.get(id);
    const slug = text(chart?.slug);
    const creator = isProps(model.creator) ? model.creator : isProps(chart?.creator) ? chart.creator : null;
    // The full list names a creator without its slug; its logo's file is named after it (`/img/logos/nvidia.svg`).
    const creatorSlug = text(isProps(chart?.creator) ? chart.creator.slug : null) ?? text(creator?.slug) ?? logoSlug(creator?.logo);
    const creatorName = text(creator?.name);
    return [{
      id,
      slug: slug && SLUG_PATTERN.test(slug) ? slug : null,
      name,
      creator_slug: creatorSlug ? getCanonicalCreatorSlug(creatorSlug) : null,
      creator_name: creatorSlug && creatorName ? getCreatorDisplayName(creatorSlug, creatorName) : creatorName,
      is_open_weights: typeof chart?.isOpenWeights === "boolean" ? chart.isOpenWeights : null,
      index,
      intelligence_index: within(model.intelligenceIndex, 100),
      availability: within(model.modelAvailability, OPENNESS_POINTS.availability),
      transparency: within(model.modelTransparency, OPENNESS_POINTS.transparency),
      pretraining: { access: within(model.dataPretrainAccess, OPENNESS_POINTS.data), license: within(model.dataPretrainLicense, OPENNESS_POINTS.data) },
      posttraining: { access: within(model.dataPosttrainAccess, OPENNESS_POINTS.data), license: within(model.dataPosttrainLicense, OPENNESS_POINTS.data) },
    }];
  });
  return rows
    .map((row, order) => ({ row, order }))
    .sort((a, b) => b.row.index - a.row.index || a.order - b.order)
    .map(({ row }) => row);
}

/**
 * Filters and orders rows for display, keeping the index order unless sorted
 * by transparency or intelligence (highest first, a missing value last).
 * `searchText` adds text to match, such as a catalogue name.
 */
export function selectOpennessRows(
  rows: readonly OpennessRow[],
  options: { query: string; sort: OpennessSort; searchText?: (row: OpennessRow) => string },
): OpennessRow[] {
  const query = options.query.trim().toLowerCase();
  const selected = rows.filter(
    (row) => !query || [row.name, row.slug, row.creator_name, options.searchText?.(row)].some((value) => value?.toLowerCase().includes(query)),
  );
  if (options.sort === "index") return selected;
  const value = (row: OpennessRow) => (options.sort === "transparency" ? row.transparency : row.intelligence_index) ?? Number.NEGATIVE_INFINITY;
  return selected
    .map((row, order) => ({ row, order }))
    .sort((a, b) => value(b.row) - value(a.row) || a.order - b.order)
    .map(({ row }) => row);
}

/** URL state of the page; default values are omitted. */
export function parseOpennessSearch(raw: Record<string, unknown>): OpennessSearch {
  const q = typeof raw.q === "string" ? raw.q.trim().slice(0, MAX_QUERY_LENGTH) : "";
  return {
    ...(q ? { q } : {}),
    ...(raw.sort === "transparency" || raw.sort === "intelligence" ? { sort: raw.sort } : {}),
  };
}
