import { searchQuery } from "./view-search";
import { catalogSlug } from "./catalog-slug";
import { cellText } from "./html-text";
import { htmlElements } from "./html-elements";

/** The leaderboard page this parser reads, and the page credited as the source. */
export const CURSORBENCH_SOURCE_URL = "https://cursor.com/cursorbench";

/*
 * Cursor's CodeBench leaderboard (formerly CursorBench), read from the server-rendered table of
 * https://cursor.com/cursorbench. Cursor names each row by model and
 * reasoning level ("Gemini 4 Neon Extra High") and publishes the score, the
 * average cost, tokens and agent steps per task. The page's own heading
 * names the version ("CodeBench 4.1").
 */

const EFFORT_SUFFIXES = [
  ["Extra High", "xhigh"],
  ["Max", "max"],
  ["High", "high"],
  ["Medium", "medium"],
  ["Low", "low"],
  ["Minimal", "minimal"],
] as const;
export type CursorBenchEffort = (typeof EFFORT_SUFFIXES)[number][1];

/** Cursor drops the brand of Anthropic's families ("Opus 5.5"); the catalogue keeps it. */
const CLAUDE_FAMILIES = /^(?:fable|opus|sonnet|haiku)\b/i;

/** Gemini 4's sizes, which Cursor also writes without their generation ("Gemini Neon High"). */
const GEMINI_4_SIZES = /^gemini (?=(?:neon|carbon|hydrogen|argon)\b)/i;

/** A run with reasoning turned off, a setting the catalogue lists under no effort. */
const NO_REASONING = / none$/i;

export interface CursorBenchRow {
  /** Cursor's row name, unique within the table, e.g. "Gemini 4 Neon Extra High". */
  id: string;
  /** Model part of the name, e.g. "Gemini 4 Neon". */
  model: string;
  effort: CursorBenchEffort | null;
  /** Share of tasks solved, 0–1. */
  score: number;
  cost_per_task_usd: number | null;
  tokens_per_task: number | null;
  steps_per_task: number | null;
}

export interface CursorBenchData {
  rows: CursorBenchRow[];
  /** Version the source page names, e.g. "4.1". */
  version: string | null;
  /** When BenchSift retrieved this snapshot from the source (ISO 8601). */
  fetched_at?: string;
}

export type CursorBenchSort = "score" | "cost";

/** What the chart sets the score against; cost is the default, as on Cursor's page. */
export type CursorBenchAxis = "cost" | "tokens" | "steps";

export interface CursorBenchSearch {
  q?: string;
  sort?: Exclude<CursorBenchSort, "score">;
  x?: Exclude<CursorBenchAxis, "cost">;
}

const MAX_NAME_LENGTH = 120;

/** The benchmark under its current name or its former one, with its version when given. */
const BENCHMARK_NAME = /\b(?:Code|Cursor)Bench\b(?:\s*(\d+(?:\.\d+){0,2})\b)?/i;

function number(text: string, pattern: RegExp): number | null {
  const match = text.match(pattern);
  if (!match) return null;
  const value = Number(match[1].replace(/,/g, ""));
  return Number.isFinite(value) && value >= 0 ? value : null;
}

/** Splits "Gemini 4 Neon Extra High" into the model and its reasoning level. */
export function splitCursorBenchName(name: string): { model: string; effort: CursorBenchEffort | null } {
  for (const [suffix, effort] of EFFORT_SUFFIXES) {
    if (name.length > suffix.length + 1 && name.toLowerCase().endsWith(` ${suffix.toLowerCase()}`)) {
      return { model: name.slice(0, -suffix.length - 1).trim(), effort };
    }
  }
  return { model: name, effort: null };
}

/** Catalogue slugs of the model a row names, most specific first. */
export function cursorBenchFamilyCandidates(row: Pick<CursorBenchRow, "model">): string[] {
  const base = catalogSlug(row.model.replace(NO_REASONING, "").replace(GEMINI_4_SIZES, "Gemini 4 "));
  return CLAUDE_FAMILIES.test(row.model) ? [`claude-${base}`, base] : [base];
}

/** Catalogue slugs the configuration a row ran may have: none when it ran without reasoning. */
export function cursorBenchSlugCandidates(row: Pick<CursorBenchRow, "model">): string[] {
  return NO_REASONING.test(row.model) ? [] : cursorBenchFamilyCandidates(row);
}

/**
 * Parses the first leaderboard table of the page. A row needs a name and a
 * score in [0, 100] %; a measured zero is kept, an unreadable figure is null.
 * Duplicate names keep their first occurrence; rows are ordered by score,
 * ties in source order.
 */
export function parseCursorBench(html: string): CursorBenchData {
  // The heading names the current version; the page also lists older ones in its changelog.
  const heading = htmlElements(html, "h1", 20).map(({ inner }) => cellText(inner)).find((text) => BENCHMARK_NAME.test(text));
  const version = heading?.match(BENCHMARK_NAME)?.[1] ?? null;
  const table = htmlElements(html, "table", 1)[0]?.inner;
  const body = table === undefined ? undefined : htmlElements(table, "tbody", 1)[0]?.inner;
  if (!body) return { rows: [], version };
  const seen = new Set<string>();
  const rows = htmlElements(body, "tr").flatMap(({ inner: tr }): CursorBenchRow[] => {
    const cells = htmlElements(tr, "td", 40).map(({ inner: cell }) => cellText(cell));
    if (cells.length < 3) return [];
    const [, name, scoreText, costText, tokensText, stepsText] = cells;
    if (!name || name.length > MAX_NAME_LENGTH || seen.has(name)) return [];
    const percent = number(scoreText, /^(\d+(?:\.\d+)?)\s*%$/);
    if (percent === null || percent > 100) return [];
    seen.add(name);
    return [{
      id: name,
      ...splitCursorBenchName(name),
      score: percent / 100,
      cost_per_task_usd: number(costText ?? "", /^\$\s*([\d,]+(?:\.\d+)?)$/),
      tokens_per_task: number(tokensText ?? "", /^([\d,]+)$/),
      steps_per_task: number(stepsText ?? "", /^([\d,]+)$/),
    }];
  });
  return {
    version,
    rows: rows
      .map((row, index) => ({ row, index }))
      .sort((a, b) => b.row.score - a.row.score || a.index - b.index)
      .map(({ row }) => row),
  };
}

/**
 * Filters and orders rows for display. `searchText` adds text to match, such
 * as a catalogue name; a missing cost sorts last.
 */
export function selectCursorBenchRows(
  rows: readonly CursorBenchRow[],
  options: { query: string; sort: CursorBenchSort; searchText?: (row: CursorBenchRow) => string },
): CursorBenchRow[] {
  const query = options.query.trim().toLowerCase();
  const selected = query
    ? rows.filter((row) => [row.id, options.searchText?.(row)].some((value) => value?.toLowerCase().includes(query)))
    : [...rows];
  if (options.sort === "cost") {
    return selected
      .map((row, index) => ({ row, index }))
      .sort((a, b) => (a.row.cost_per_task_usd ?? Number.POSITIVE_INFINITY) - (b.row.cost_per_task_usd ?? Number.POSITIVE_INFINITY) || a.index - b.index)
      .map(({ row }) => row);
  }
  return selected;
}

/** URL state of the page; default values are omitted. */
export function parseCursorBenchSearch(raw: Record<string, unknown>): CursorBenchSearch {
  const q = searchQuery(raw.q) ?? "";
  return {
    ...(q ? { q } : {}),
    ...(raw.sort === "cost" ? { sort: "cost" as const } : {}),
    ...(raw.x === "tokens" || raw.x === "steps" ? { x: raw.x } : {}),
  };
}
