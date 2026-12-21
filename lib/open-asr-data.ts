import { catalogSlug } from "./catalog-slug";
import { cellText } from "./html-text";

/*
 * The Hugging Face Open ASR Leaderboard (speech to text), read from the
 * Gradio configuration its Space serves: the result datasets behind it are
 * private. Three of its tables are kept: English short-form, multilingual and
 * long-form. Each row is a model named by its Hugging Face style id
 * ("org/name"), with the average error rate the leaderboard ranks it by, its
 * speed factor (RTFx) and one error rate per dataset or language. Error rates
 * are percentages as published: 4.47 means 4.47 %, lower is better.
 */

export const OPEN_ASR_SOURCE_URL = "https://huggingface.co/spaces/hf-audio/open_asr_leaderboard";

/** `elem_id` of each table in the Space's configuration. */
const TABLE_IDS = {
  english: "leaderboard-table",
  multilingual: "multilingual-table",
  longform: "longform-table",
} as const;

export type OpenAsrView = keyof typeof TABLE_IDS;
export const OPEN_ASR_VIEWS = Object.keys(TABLE_IDS) as OpenAsrView[];

/** A dataset (English, long-form) or a language (multilingual) the table breaks the average down by. */
export interface OpenAsrColumn {
  /** Slug of the source's header, e.g. "ami-cleaned", "french". */
  key: string;
  /** The source's header without its emoji, e.g. "AMI-Cleaned", "French". */
  label: string;
}

export interface OpenAsrRow {
  /** The source's model cell, unique within its table: "org/name", sometimes with a note in brackets. */
  id: string;
  /** The "org/name" part, a Hugging Face repository id when the weights are open. */
  model: string;
  /** What the source adds in brackets, e.g. the decoding library; null when it adds nothing. */
  note: string | null;
  /** The page the source links the model to; null unless it is an https address. */
  url: string | null;
  open_weights: boolean;
  /** The source marks it as combining several models. */
  ensemble: boolean;
  /** The source's rank; null for a row it leaves unranked. */
  rank: number | null;
  /** Average error rate over the table's default datasets or languages, in %; null when unranked. */
  average: number | null;
  /** Inverse real-time factor: seconds of audio transcribed per second of compute. Higher is faster. */
  rtfx: number | null;
  /** Share of annotated entities recovered on VoiceCodeBench, in %; higher is better. English table only. */
  entity_match: number | null;
  /** Languages with a result out of those averaged; multilingual table only. */
  coverage: { covered: number; total: number } | null;
  /** Error rate per column of the table, in %, in the order of its `columns`. */
  scores: Array<number | null>;
}

export interface OpenAsrTable {
  columns: OpenAsrColumn[];
  rows: OpenAsrRow[];
}

export interface OpenAsrData {
  /** Semantic version the leaderboard states, e.g. "1.18.1". */
  version: string | null;
  /** Day the leaderboard says it was last updated, e.g. "2026-12-07". */
  updated_on: string | null;
  tables: Record<OpenAsrView, OpenAsrTable>;
  /** When BenchSift retrieved this snapshot from the source (ISO 8601). */
  fetched_at?: string;
}

export interface OpenAsrSearch {
  q?: string;
  view?: Exclude<OpenAsrView, "english">;
  /** "rtfx", "entity-match" or the key of a column; the average is the default. */
  sort?: string;
  open?: true;
}

/** What a table is ordered by, once a URL's `sort` is read against its columns. */
export type OpenAsrSort =
  | { by: "average" }
  | { by: "rtfx" }
  | { by: "entity-match" }
  | { by: "column"; index: number };

export const EMPTY_OPEN_ASR: OpenAsrData = {
  version: null,
  updated_on: null,
  tables: { english: { columns: [], rows: [] }, multilingual: { columns: [], rows: [] }, longform: { columns: [], rows: [] } },
};

const MAX_ID_LENGTH = 140;
const MAX_URL_LENGTH = 500;
const MAX_QUERY_LENGTH = 80;
const MAX_COLUMNS = 40;
const ID_PATTERN = /^([\w.-]+\/[\w.-]+)(?: \(([^()]{1,80})\))?$/;
const SORT_PATTERN = /^[a-z0-9][a-z0-9-]{0,47}$/;
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
/**
 * Columns the Space can show that are not error rates. They are off by
 * default today; should one be switched on, it must not be read as a dataset.
 */
const NOT_A_SCORE = /^(?:(?:average )?rank\b.*|license|size \(b\)|checkpoint size \(gb\)|# languages|encoder|decoder|training data disclosure)$/;

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);

/** A header without its arrows, flags and other pictograms: "Average WER ⬇️" reads "Average WER". */
function headerText(header: unknown): string {
  return typeof header === "string" ? cellText(header).replace(/[^\p{L}\p{N}\s()./#+-]/gu, " ").replace(/\s+/g, " ").trim() : "";
}

/** A published figure: a finite number that is not negative. "NA", "—" and an empty cell are null. */
function figure(cell: unknown): number | null {
  const value = typeof cell === "number" ? cell : typeof cell === "string" && /^\d+(?:\.\d+)?$/.test(cell.trim()) ? Number(cell) : Number.NaN;
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function httpsUrl(href: string): string | null {
  if (href.length > MAX_URL_LENGTH) return null;
  try {
    const url = new URL(href);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * Reads the source's model cell, a link followed by badges: the id it shows,
 * the address it links to and what its badges say. The markup itself is never
 * kept. Null when the cell names no "org/name" model.
 */
export function parseOpenAsrModel(cell: unknown): Pick<OpenAsrRow, "id" | "model" | "note" | "url" | "open_weights" | "ensemble"> | null {
  if (typeof cell !== "string" || cell.length > 4_000) return null;
  const link = cell.match(/<a\b([^>]*)>([\s\S]*?)<\/a>/i);
  const id = cellText(link ? link[2] : cell.split(/<span\b/i)[0]);
  const named = id.length <= MAX_ID_LENGTH ? id.match(ID_PATTERN) : null;
  if (!named) return null;
  const href = link?.[1].match(/\bhref\s*=\s*"([^"]*)"/i)?.[1];
  // Badges follow the link; each says what it is in its `title`.
  const badges = [...cell.slice(link ? (link.index ?? 0) + link[0].length : 0).matchAll(/\btitle\s*=\s*"([^"]*)"/gi)].map(([, title]) => cellText(title).toLowerCase());
  return {
    id,
    model: named[1],
    note: named[2]?.trim() || null,
    url: href ? httpsUrl(cellText(href)) : null,
    open_weights: badges.includes("open weights"),
    ensemble: badges.some((title) => title.startsWith("ensemble")),
  };
}

/** Lowest first, a missing value last. */
function ascending(a: number | null, b: number | null): number {
  return a === b ? 0 : (a ?? Number.POSITIVE_INFINITY) - (b ?? Number.POSITIVE_INFINITY);
}

function parseTable(value: unknown): OpenAsrTable {
  const headers = isObject(value) && Array.isArray(value.headers) ? value.headers.map(headerText) : [];
  const data = isObject(value) && Array.isArray(value.data) ? value.data : [];
  // Columns are found by what their header says, so one the source adds, moves or drops is followed.
  const lower = headers.map((header) => header.toLowerCase());
  const at = (pattern: RegExp) => lower.findIndex((header) => pattern.test(header));
  const lead = { rank: at(/^rank$/), model: at(/^model$/), average: at(/^average\b(?! rank\b)/), rtfx: at(/^rtfx$/), entity: at(/\bentity match$/), coverage: at(/^coverage$/) };
  if (lead.model < 0) return { columns: [], rows: [] };
  const taken = new Set(Object.values(lead));
  const keys = new Set<string>(["rtfx", "entity-match"]);
  const breakdown = headers.flatMap((label, index) => {
    const key = catalogSlug(label);
    if (taken.has(index) || !key || !SORT_PATTERN.test(key) || keys.has(key) || NOT_A_SCORE.test(lower[index])) return [];
    keys.add(key);
    return [{ index, column: { key, label } }];
  }).slice(0, MAX_COLUMNS);

  const seen = new Set<string>();
  const rows = data.flatMap((cells): OpenAsrRow[] => {
    if (!Array.isArray(cells)) return [];
    const model = parseOpenAsrModel(cells[lead.model]);
    if (!model || seen.has(model.id.toLowerCase())) return [];
    const rank = figure(cells[lead.rank]);
    const coverage = typeof cells[lead.coverage] === "string" ? (cells[lead.coverage] as string).match(/^(\d{1,3})\s*\/\s*(\d{1,3})$/) : null;
    const row: OpenAsrRow = {
      ...model,
      rank: rank !== null && Number.isInteger(rank) && rank > 0 ? rank : null,
      average: figure(cells[lead.average]),
      rtfx: figure(cells[lead.rtfx]),
      entity_match: figure(cells[lead.entity]),
      coverage: coverage && Number(coverage[1]) <= Number(coverage[2]) ? { covered: Number(coverage[1]), total: Number(coverage[2]) } : null,
      scores: breakdown.map(({ index }) => figure(cells[index])),
    };
    // A row is a result: without a single figure it is only a name.
    if (row.average === null && row.rtfx === null && row.entity_match === null && row.scores.every((score) => score === null)) return [];
    seen.add(model.id.toLowerCase());
    return [row];
  });

  // A column no kept row has a figure in is not a dataset of this table.
  const filled = breakdown.map((_, column) => rows.some((row) => row.scores[column] !== null));
  return {
    columns: breakdown.flatMap(({ column }, index) => (filled[index] ? [column] : [])),
    rows: rows
      .map((row, index) => ({ row: { ...row, scores: row.scores.filter((_, column) => filled[column]) }, index }))
      // The source's order: its rank, which is not always that of the average, the unranked after, each group as published.
      .sort((a, b) => ascending(a.row.rank, b.row.rank) || ascending(a.row.average, b.row.average) || a.index - b.index)
      .map(({ row }) => row),
  };
}

/** "Last updated on 7 December 2026 (v1.18.1)", or the entry the version menu lists first. */
function parseVersion(components: Json[]): Pick<OpenAsrData, "version" | "updated_on"> {
  const isoDay = (year: string, month: number, day: string) =>
    month >= 1 && month <= 12 && Number(day) >= 1 && Number(day) <= 31 ? `${year}-${String(month).padStart(2, "0")}-${day.padStart(2, "0")}` : null;
  for (const { type, props } of components) {
    if (type !== "html" || !isObject(props) || typeof props.value !== "string") continue;
    const stated = cellText(props.value).match(/last updated on\s+(\d{1,2})\s+([a-z]+)\s+(\d{4})\s*\(v(\d+(?:\.\d+){1,2})\)/i);
    if (stated) return { version: stated[4], updated_on: isoDay(stated[3], MONTHS.indexOf(stated[2].toLowerCase()) + 1, stated[1]) };
  }
  for (const { type, props } of components) {
    if (type !== "dropdown" || !isObject(props) || props.label !== "Version" || !Array.isArray(props.choices)) continue;
    for (const choice of props.choices) {
      const listed = Array.isArray(choice) && typeof choice[0] === "string" ? choice[0].match(/^\(v(\d+(?:\.\d+){1,2})\s*·\s*(\d{2})-(\d{2})-(\d{4})\)/) : null;
      if (listed) return { version: listed[1], updated_on: isoDay(listed[4], Number(listed[3]), listed[2]) };
    }
  }
  return { version: null, updated_on: null };
}

/**
 * Parses the Space's Gradio configuration. A row needs an "org/name" id and
 * at least one figure; a measured zero is kept, an unreadable cell is null.
 * A table the configuration no longer carries comes back empty.
 */
export function parseOpenAsr(config: unknown): OpenAsrData {
  const components = isObject(config) && Array.isArray(config.components) ? config.components.filter(isObject) : [];
  const table = (view: OpenAsrView) => {
    const found = components.find(({ type, props }) => type === "dataframe" && isObject(props) && props.elem_id === TABLE_IDS[view]);
    return parseTable(isObject(found?.props) ? found.props.value : null);
  };
  return { ...parseVersion(components), tables: { english: table("english"), multilingual: table("multilingual"), longform: table("longform") } };
}

/** Reads a URL's `sort` against a table: one it cannot honour falls back to the average. */
export function resolveOpenAsrSort(table: OpenAsrTable, sort: string | undefined): OpenAsrSort {
  if (sort === "rtfx" && table.rows.some((row) => row.rtfx !== null)) return { by: "rtfx" };
  if (sort === "entity-match" && table.rows.some((row) => row.entity_match !== null)) return { by: "entity-match" };
  const index = table.columns.findIndex((column) => column.key === sort);
  return index >= 0 ? { by: "column", index } : { by: "average" };
}

/**
 * Filters and orders rows for display. `searchText` adds text to match, such
 * as a catalogue name. Error rates sort lowest first, RTFx and entity match
 * highest first; a missing value sorts last, ties keep the source's order.
 */
export function selectOpenAsrRows(
  rows: readonly OpenAsrRow[],
  options: { query: string; sort: OpenAsrSort; openWeights: boolean; searchText?: (row: OpenAsrRow) => string },
): OpenAsrRow[] {
  const query = options.query.trim().toLowerCase();
  const selected = rows.filter(
    (row) => (!options.openWeights || row.open_weights) && (!query || [row.id, options.searchText?.(row)].some((value) => value?.toLowerCase().includes(query))),
  );
  const { sort } = options;
  if (sort.by === "average") return selected;
  const value = (row: OpenAsrRow) => (sort.by === "rtfx" ? row.rtfx : sort.by === "entity-match" ? row.entity_match : row.scores[sort.index] ?? null);
  const direction = sort.by === "column" ? 1 : -1;
  return selected
    .map((row, index) => ({ row, index, value: value(row) }))
    .sort((a, b) => (a.value === null ? (b.value === null ? 0 : 1) : b.value === null ? -1 : direction * (a.value - b.value)) || a.index - b.index)
    .map(({ row }) => row);
}

/** URL state of the page; default values are omitted. */
export function parseOpenAsrSearch(raw: Record<string, unknown>): OpenAsrSearch {
  const q = typeof raw.q === "string" ? raw.q.trim().slice(0, MAX_QUERY_LENGTH) : "";
  return {
    ...(q ? { q } : {}),
    ...(raw.view === "multilingual" || raw.view === "longform" ? { view: raw.view } : {}),
    ...(typeof raw.sort === "string" && raw.sort !== "average" && SORT_PATTERN.test(raw.sort) ? { sort: raw.sort } : {}),
    ...(raw.open === true || raw.open === "1" || raw.open === 1 ? { open: true as const } : {}),
  };
}
