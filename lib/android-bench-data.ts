import { catalogSlug } from "./catalog-slug";
import { cellText } from "./html-text";
import type { ReasoningEffort } from "./model-reasoning";
import { getCanonicalCreatorSlug, resolveCreatorFromModelSlug } from "./provider-map";

/*
 * Google's Android Bench, read from the server-rendered tables of
 * https://developer.android.com/bench. Two tabs: the current long-horizon
 * tasks (version 2.0, each model run in its own coding agent, with pass rate,
 * confidence interval, completion rate, latency and cost per full run) and the
 * earlier 1.0 task set (score, interval, latency and cost). The page heading
 * names the version ("Android Bench 2.0").
 */

export const ANDROID_BENCH_SOURCE_URL = "https://developer.android.com/bench";

export type AndroidBenchView = "long_horizon" | "v1";

export interface AndroidBenchRow {
  /** Unique within its table: model, reasoning level and agent. */
  id: string;
  /** Google's model name without the reasoning level, e.g. "Claude Fable 5.2". */
  model: string;
  /** Reasoning level Google names, e.g. "max"; null when it says "default" or none. */
  effort: ReasoningEffort | null;
  /** Coding agent that ran the model, e.g. "claude-code"; null on the 1.0 tasks. */
  agent: string | null;
  /** Lab of the icon Google shows, e.g. "anthropic". */
  lab: string | null;
  /** Canonical creator slug, for the logo. */
  creator_slug: string | null;
  open_weights: boolean | null;
  /** Pass rate (long-horizon) or score (1.0), 0–100. */
  score: number;
  /** Bounds of Google's confidence interval, 0–100. */
  ci_low: number | null;
  ci_high: number | null;
  /** How close runs got to a complete solution, 0–100; long-horizon only. */
  completion_rate: number | null;
  /** Average time to solve the task set, in hours. */
  latency_hours: number | null;
  /** Average cost of one full benchmark run, in USD. */
  cost_per_run_usd: number | null;
  /** Lowercase slug of Google's model id, e.g. "gpt-6-1-sol", when it publishes one. */
  source_slug: string | null;
}

export interface AndroidBenchTable {
  rows: AndroidBenchRow[];
  /** Tasks in the set, from the column hint ("percentage of 30 tasks"). */
  tasks: number | null;
}

export interface AndroidBenchData {
  /** Version the heading names, e.g. "2.0". */
  version: string | null;
  long_horizon: AndroidBenchTable;
  v1: AndroidBenchTable;
  /** When BenchSift retrieved this snapshot from the source (ISO 8601). */
  fetched_at?: string;
}

export type AndroidBenchSort = "score" | "cost";

export interface AndroidBenchSearch {
  q?: string;
  view?: "v1";
  sort?: "cost";
  open?: true;
}

export const EMPTY_ANDROID_BENCH: AndroidBenchData = {
  version: null,
  long_horizon: { rows: [], tasks: null },
  v1: { rows: [], tasks: null },
};

const EFFORTS = new Set<ReasoningEffort>(["minimal", "low", "medium", "high", "xhigh", "max"]);
const MAX_NAME_LENGTH = 120;
const MAX_QUERY_LENGTH = 80;
const AGENT_PATTERN = /^[a-z0-9][a-z0-9._-]{0,39}$/;
const LAB_PATTERN = /\/bench\/icons\/([a-z0-9-]{1,40}?)(?:_dt)?\.png/;

function number(text: string | undefined, pattern: RegExp): number | null {
  const match = text?.match(pattern);
  if (!match) return null;
  const value = Number(match[1].replace(/,/g, ""));
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function percent(text: string | undefined): number | null {
  const value = number(text, /^(\d+(?:\.\d+)?)$/);
  return value !== null && value <= 100 ? value : null;
}

/** "24.0 — 54.7" into its bounds, or nulls. */
function interval(text: string | undefined): [number | null, number | null] {
  const match = text?.match(/^(\d+(?:\.\d+)?)\s*[—–-]\s*(\d+(?:\.\d+)?)$/);
  if (!match) return [null, null];
  const [low, high] = [Number(match[1]), Number(match[2])];
  return low <= high && high <= 100 ? [low, high] : [null, null];
}

/** Splits "Claude Fable 5.2 (max)" into the model and its reasoning level. */
export function splitAndroidBenchName(name: string): { model: string; effort: ReasoningEffort | null } {
  const match = name.match(/^(.*\S)\s*\(([a-z]+)\)$/i);
  if (!match) return { model: name, effort: null };
  const effort = match[2].toLowerCase();
  return { model: match[1], effort: EFFORTS.has(effort as ReasoningEffort) ? (effort as ReasoningEffort) : null };
}

/** Catalogue slugs a row may correspond to, most specific first. */
export function androidBenchSlugCandidates(row: Pick<AndroidBenchRow, "model" | "source_slug">): string[] {
  return [...new Set([catalogSlug(row.model), row.source_slug].filter((slug): slug is string => Boolean(slug)))];
}

function parseRow(tr: string, longHorizon: boolean): AndroidBenchRow | null {
  const cells = [...tr.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(([, cell]) => cell);
  const [modelCell, scoreCell, intervalCell, ...rest] = cells;
  if (!modelCell || !scoreCell) return null;
  const nameHtml = modelCell.match(/class="android-bench-score-model-name"[^>]*>([\s\S]*?)<\/span>\s*<br/i)?.[1];
  const name = cellText(nameHtml ?? modelCell);
  if (!name || name.length > MAX_NAME_LENGTH) return null;
  const score = percent(cellText(scoreCell.match(/class="android-bench-score-value"[^>]*>([\s\S]*?)<\/b>/i)?.[1] ?? ""));
  if (score === null) return null;
  const { model, effort } = splitAndroidBenchName(name);
  const agentText = cellText(modelCell.match(/class="android-bench-score-agent"[^>]*>([\s\S]*?)<\/span>/i)?.[1] ?? "");
  const agent = longHorizon && AGENT_PATTERN.test(agentText) ? agentText : null;
  const weights = modelCell.match(/weight___(open|closed)/)?.[1];
  const lab = modelCell.match(LAB_PATTERN)?.[1] ?? null;
  const sourceId = modelCell.match(/android-bench-score-model-dialog-([a-z0-9./_-]{1,160})"/i)?.[1];
  const source_slug = sourceId ? catalogSlug(sourceId.split("/").pop() ?? "") || null : null;
  const [ci_low, ci_high] = interval(cellText(intervalCell ?? ""));
  const [completionCell, latencyCell, costCell] = longHorizon ? rest : [undefined, ...rest];
  const completion = completionCell
    ? percent(cellText(completionCell.match(/class="android-bench-score-value"[^>]*>([\s\S]*?)<\/b>/i)?.[1] ?? completionCell))
    : null;
  const creatorHint = lab ? getCanonicalCreatorSlug(lab === "gemini" ? "google" : lab) : "";
  return {
    id: catalogSlug([model, effort, agent].filter(Boolean).join(" ")),
    model,
    effort,
    agent,
    lab,
    creator_slug: resolveCreatorFromModelSlug(catalogSlug(model), creatorHint) || null,
    open_weights: weights ? weights === "open" : null,
    score,
    ci_low,
    ci_high,
    completion_rate: completion,
    latency_hours: number(cellText(latencyCell ?? ""), /^(\d+(?:\.\d+)?)$/),
    cost_per_run_usd: number(cellText(costCell ?? ""), /^\$\s*([\d,]+(?:\.\d+)?)$/),
    source_slug,
  };
}

function parseTable(section: string, longHorizon: boolean): AndroidBenchTable {
  const seen = new Set<string>();
  const rows = [...section.matchAll(/<tr class="android-bench-score-table-row">([\s\S]*?)<\/tr>/gi)].flatMap(([, tr]) => {
    const row = parseRow(tr, longHorizon);
    if (!row || !row.id || seen.has(row.id)) return [];
    seen.add(row.id);
    return [row];
  });
  const tasks = number(section.match(/percentage of (\d{1,4}) tasks/i)?.[0], /(\d+)/);
  return {
    tasks,
    rows: rows
      .map((row, index) => ({ row, index }))
      .sort((a, b) => b.row.score - a.row.score || a.index - b.index)
      .map(({ row }) => row),
  };
}

/**
 * Parses both leaderboards. A row needs a name and a score in [0, 100]; a
 * measured zero is kept and an unreadable figure is null. Duplicates keep
 * their first occurrence; rows are ordered by score, ties in source order.
 */
export function parseAndroidBench(html: string): AndroidBenchData {
  const version = html.match(/Android Bench (\d{1,2}(?:\.\d{1,2})?)/)?.[1] ?? null;
  // The source adds attributes to this tag from one release to the next.
  const tabs = html.match(/<devsite-selector\b[^>]*\bclass="android-bench-benchmark-tabs"[^>]*>([\s\S]*?)<\/devsite-selector>/i)?.[1] ?? "";
  const data: AndroidBenchData = { version, long_horizon: { rows: [], tasks: null }, v1: { rows: [], tasks: null } };
  for (const section of tabs.split(/<section\b/i).slice(1)) {
    const heading = section.match(/<h3\b[^>]*\bid="([a-z0-9-]{1,80})"/i)?.[1] ?? "";
    if (/long-horizon/.test(heading)) data.long_horizon = parseTable(section, true);
    else if (/^1-0/.test(heading) || /1\.0 task/i.test(cellText(section.slice(0, 600)))) data.v1 = parseTable(section, false);
  }
  return data;
}

/**
 * Filters and orders rows for display, keeping the score order unless sorted
 * by cost. `searchText` adds text to match, such as a catalogue name; a
 * missing cost sorts last.
 */
export function selectAndroidBenchRows(
  rows: readonly AndroidBenchRow[],
  options: { query: string; sort: AndroidBenchSort; openWeights: boolean; searchText?: (row: AndroidBenchRow) => string },
): AndroidBenchRow[] {
  const query = options.query.trim().toLowerCase();
  const selected = rows.filter(
    (row) =>
      (!options.openWeights || row.open_weights === true) &&
      (!query || [row.model, row.agent, row.lab, options.searchText?.(row)].some((value) => value?.toLowerCase().includes(query))),
  );
  if (options.sort !== "cost") return selected;
  return selected
    .map((row, index) => ({ row, index }))
    .sort((a, b) => (a.row.cost_per_run_usd ?? Number.POSITIVE_INFINITY) - (b.row.cost_per_run_usd ?? Number.POSITIVE_INFINITY) || a.index - b.index)
    .map(({ row }) => row);
}

/** URL state of the page; default values are omitted. */
export function parseAndroidBenchSearch(raw: Record<string, unknown>): AndroidBenchSearch {
  const q = typeof raw.q === "string" ? raw.q.trim().slice(0, MAX_QUERY_LENGTH) : "";
  return {
    ...(q ? { q } : {}),
    ...(raw.view === "v1" ? { view: "v1" as const } : {}),
    ...(raw.sort === "cost" ? { sort: "cost" as const } : {}),
    ...(raw.open === true || raw.open === "1" || raw.open === 1 ? { open: true as const } : {}),
  };
}
