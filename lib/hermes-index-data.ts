import { findFlightElementProps, parseFlightRecords } from "./aa-flight";
import { getCanonicalCreatorSlug } from "./provider-map";

/*
 * Nous Research's Hermes Index, read from the `models` prop of the
 * `portal.nousresearch.com/bench` RSC payload. Every run uses the Hermes Agent
 * harness; Nous publishes, per model, a score (0–100) and an average cost per
 * task on four suites, and defines the index as their mean.
 */

export const HERMES_INDEX_SOURCE_URL = "https://portal.nousresearch.com/bench";

/** Suites in the order Nous lists them. */
export const HERMES_SUITES = ["hermes_bench", "terminalbench_4", "terminalbench_science", "skillsbench"] as const;

export type HermesSuite = (typeof HERMES_SUITES)[number];

const SOURCE_SUITES: Record<HermesSuite, string> = {
  hermes_bench: "eval",
  terminalbench_4: "tb4",
  terminalbench_science: "tbSci",
  skillsbench: "skills",
};

export interface HermesSuiteResult {
  /** The score that counts, 0–100: the clean SkillsBench score when Nous publishes one. */
  score: number;
  /** Raw SkillsBench score, set only when a clean score replaces it. */
  raw_score: number | null;
  cost_per_task_usd: number | null;
  /** Nous marks the cost as provisional: a partial run or an estimate. */
  cost_provisional: boolean;
}

export interface HermesIndexRow {
  /** Nous's model id, also the catalogue join key. */
  id: string;
  name: string;
  lab: string | null;
  /** Canonical creator slug derived from the lab, for its logo. */
  creator_slug: string | null;
  open_weights: boolean;
  suites: Record<HermesSuite, HermesSuiteResult | null>;
  /** Mean of the four suite scores; null unless all four are published. */
  index: number | null;
  /** Mean of the four suite costs; null unless all four are published. */
  cost_per_task_usd: number | null;
  cost_provisional: boolean;
}

export interface HermesIndexData {
  rows: HermesIndexRow[];
  /** When BenchSift retrieved this snapshot from the source (ISO 8601). */
  fetched_at?: string;
}

export type HermesIndexSort = "index" | "cost";

export interface HermesIndexSearch {
  q?: string;
  sort?: "cost";
  /** Open-weights models only. */
  open?: true;
}

const ID_PATTERN = /^[a-z0-9][a-z0-9._-]{0,119}$/;
const MAX_NAME_LENGTH = 120;
const MAX_QUERY_LENGTH = 80;

type Props = Record<string, unknown>;

function isProps(value: unknown): value is Props {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function percent(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
}

function amount(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

function suiteResult(raw: unknown): HermesSuiteResult | null {
  if (!isProps(raw)) return null;
  const score = percent(raw.score);
  if (score === null) return null;
  const clean = percent(raw.clean);
  return {
    score: clean ?? score,
    raw_score: clean === null ? null : score,
    cost_per_task_usd: amount(raw.cost),
    cost_provisional: raw.costProvisional === true,
  };
}

function creatorSlug(name: string | null): string | null {
  const slug = name?.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return slug ? getCanonicalCreatorSlug(slug) : null;
}

function mean(values: readonly (number | null)[]): number | null {
  if (values.some((value) => value === null)) return null;
  return (values as number[]).reduce((sum, value) => sum + value, 0) / values.length;
}

/**
 * Parses the leaderboard. A row needs a valid id, a name and at least one
 * suite score; a measured zero is kept. Duplicates keep their first
 * occurrence and rows are ordered by index, rows without one last, ties in
 * source order.
 */
export function parseHermesIndex(payload: string): HermesIndexRow[] {
  const [props] = findFlightElementProps(
    parseFlightRecords(payload),
    (props) => Array.isArray(props.models) && props.models.some((model) => isProps(model) && isProps(model.results)),
  );
  if (!props) return [];
  const seen = new Set<string>();
  const rows = (props.models as unknown[]).flatMap((model): HermesIndexRow[] => {
    if (!isProps(model) || !isProps(model.results)) return [];
    const id = text(model.id);
    const name = text(model.name);
    if (!id || !ID_PATTERN.test(id) || !name || name.length > MAX_NAME_LENGTH || seen.has(id)) return [];
    const results = model.results;
    const suites = Object.fromEntries(
      HERMES_SUITES.map((suite) => [suite, suiteResult(results[SOURCE_SUITES[suite]])]),
    ) as Record<HermesSuite, HermesSuiteResult | null>;
    const published = HERMES_SUITES.map((suite) => suites[suite]);
    if (published.every((result) => result === null)) return [];
    seen.add(id);
    const lab = text(model.lab);
    return [{
      id,
      name,
      lab,
      creator_slug: creatorSlug(lab),
      open_weights: model.openWeights === true,
      suites,
      index: mean(published.map((result) => result?.score ?? null)),
      cost_per_task_usd: mean(published.map((result) => result?.cost_per_task_usd ?? null)),
      cost_provisional: published.some((result) => result?.cost_provisional),
    }];
  });
  return rows
    .map((row, position) => ({ row, position }))
    .sort((a, b) => (b.row.index ?? -1) - (a.row.index ?? -1) || a.position - b.position)
    .map(({ row }) => row);
}

/**
 * Filters and orders rows for display, keeping the index order unless sorted
 * by cost. `searchText` adds text to match, such as a catalogue name; a
 * missing cost sorts last.
 */
export function selectHermesIndexRows(
  rows: readonly HermesIndexRow[],
  options: { query: string; sort: HermesIndexSort; openWeights: boolean; searchText?: (row: HermesIndexRow) => string },
): HermesIndexRow[] {
  const query = options.query.trim().toLowerCase();
  const selected = rows.filter(
    (row) =>
      (!options.openWeights || row.open_weights) &&
      (!query || [row.name, row.lab, options.searchText?.(row)].some((value) => value?.toLowerCase().includes(query))),
  );
  if (options.sort !== "cost") return selected;
  return selected
    .map((row, index) => ({ row, index }))
    .sort((a, b) => (a.row.cost_per_task_usd ?? Number.POSITIVE_INFINITY) - (b.row.cost_per_task_usd ?? Number.POSITIVE_INFINITY) || a.index - b.index)
    .map(({ row }) => row);
}

/** URL state of the page; default values are omitted. */
export function parseHermesIndexSearch(raw: Record<string, unknown>): HermesIndexSearch {
  const q = typeof raw.q === "string" ? raw.q.trim().slice(0, MAX_QUERY_LENGTH) : "";
  return {
    ...(q ? { q } : {}),
    ...(raw.sort === "cost" ? { sort: "cost" as const } : {}),
    ...(raw.open === true || raw.open === "1" || raw.open === 1 ? { open: true as const } : {}),
  };
}
