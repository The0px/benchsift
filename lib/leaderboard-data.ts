import { searchQuery } from "./view-search";
import type { DisplayLang } from "./format";

/*
 * What the leaderboards published as plain ranked tables have in common
 * (LMArena, MTEB, ARC-AGI, MathArena, Terminal-Bench and others): one or several boards, each a list of
 * rows the source ranks by one score. Each benchmark supplies its own parser;
 * the selection, the URL state and the view are shared.
 */

export interface BoardRow {
  /** The source's own name for the entry, unique within its board. */
  id: string;
  name: string;
  organisation: string | null;
  /** The source's rank, or its order by score when it publishes none; null for a row the source lists without ranking it. */
  rank: number | null;
  /** In the source's unit. */
  score: number;
  /** Confidence interval, in the unit of the score. */
  interval: [number, number] | null;
  cost_usd: number | null;
  /** The source's other figures, by column key. */
  values: Record<string, number | null>;
  /** A short fact the source states about the entry: its licence, its kind. */
  note: string | null;
  url: string | null;
}

export interface Board {
  id: string;
  /** What the board belongs to when the source has many, e.g. one per language of each kind of voice; its id starts with it. */
  group?: string;
  /** The source's own name for it, version included, when it says more than the page's title. */
  title?: string | null;
  rows: BoardRow[];
  /** When the source dated this board, ISO 8601. */
  updated_at: string | null;
}

export interface LeaderboardData {
  boards: Board[];
  fetched_at?: string;
}

export const EMPTY_LEADERBOARD: LeaderboardData = { boards: [] };

type LeaderboardSort = "rank" | "cost";

export interface LeaderboardSearch {
  board?: string;
  q?: string;
  sort?: "cost";
}

/** How a page reads the figures of its source. */
export interface LeaderboardSpec {
  /** `board` is given where a page shows one; without it, the score is read as one of the first board. */
  formatScore: (score: number, lang: DisplayLang, board?: Board) => string;
  /** Where a score stands on its bar, between 0 and 1. */
  bar: (score: number, board: Board) => number;
  /** The other figures a row carries, in display order. */
  columns: ReadonlyArray<{ key: string; format: (value: number, lang: DisplayLang) => string }>;
  /** What a cost pays for: one task unless the source gives the cost of the whole run. */
  costUnit?: "perTask" | "perRun";
  /** The source ranks by something else than the score shown: its first row leads, whatever the scores. */
  sourceOrder?: true;
}

export type Json = Record<string, unknown>;

const MAX_NAME_LENGTH = 120;
export const BOARD_ID_PATTERN = /^[a-z0-9][a-z0-9_-]{0,63}$/;

export function record(value: unknown): Json | null {
  return value != null && typeof value === "object" && !Array.isArray(value) ? (value as Json) : null;
}

export function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  return cleaned && cleaned.length <= MAX_NAME_LENGTH ? cleaned : null;
}

export function finite(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function httpsUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 300) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function isoDate(value: unknown): string | null {
  return typeof value === "string" && value.length <= 40 && Number.isFinite(Date.parse(value)) ? value : null;
}

/**
 * Orders rows by score and numbers them for a source that publishes no rank:
 * equal scores share a rank and the next one skips, as in a competition.
 */
export function rankByScore<Row extends { score: number }>(rows: readonly Row[]): Array<Row & { rank: number }> {
  const ordered = [...rows].sort((a, b) => b.score - a.score);
  let rank = 0;
  return ordered.map((row, index) => {
    if (index === 0 || row.score !== ordered[index - 1].score) rank = index + 1;
    return { ...row, rank };
  });
}

/** Rank order; a row the source does not rank comes after those it does. */
export function byRank(a: { rank: number | null }, b: { rank: number | null }): number {
  if (a.rank === null || b.rank === null) return a.rank === b.rank ? 0 : a.rank === null ? 1 : -1;
  return a.rank - b.rank;
}

/** Keeps the first row of each id: a source that repeats one would break the list's keys. */
export function uniqueRows<Row extends { id: string }>(rows: readonly Row[]): Row[] {
  const seen = new Set<string>();
  return rows.filter((row) => !seen.has(row.id) && seen.add(row.id));
}

/** The board a URL asks for; an unknown one falls back to the first. */
export function selectBoard(data: LeaderboardData, id: string | undefined): Board | null {
  return data.boards.find((board) => board.id === id) ?? data.boards[0] ?? null;
}

/** The board of another group a visitor lands on: the one that matches theirs (same language), else the group's first. */
export function boardInGroup(boards: readonly Board[], current: Board, group: string): Board | null {
  const twin = current.group ? group + current.id.slice(current.group.length) : null;
  return boards.find((board) => board.id === twin) ?? boards.find((board) => board.group === group) ?? null;
}

/** Filters and orders rows for display; ranks stay the source's. A missing cost sorts last. */
export function selectBoardRows(rows: readonly BoardRow[], options: { query: string; sort: LeaderboardSort; names?: Record<string, string> }): BoardRow[] {
  const query = options.query.trim().toLowerCase();
  const selected = query
    ? rows.filter((row) => [row.id, row.name, row.organisation, row.note, options.names?.[row.id]].some((value) => value?.toLowerCase().includes(query)))
    : [...rows];
  if (options.sort !== "cost") return selected;
  return selected
    .map((row, index) => ({ row, index }))
    .sort((a, b) => (a.row.cost_usd ?? Number.POSITIVE_INFINITY) - (b.row.cost_usd ?? Number.POSITIVE_INFINITY) || a.index - b.index)
    .map(({ row }) => row);
}

/** URL state of a leaderboard page; default values are omitted. */
export function parseLeaderboardSearch(raw: Record<string, unknown>): LeaderboardSearch {
  const q = searchQuery(raw.q) ?? "";
  const board = typeof raw.board === "string" && BOARD_ID_PATTERN.test(raw.board) ? raw.board : null;
  return {
    ...(board ? { board } : {}),
    ...(q ? { q } : {}),
    ...(raw.sort === "cost" ? { sort: "cost" as const } : {}),
  };
}

/** A score read against the board's own lowest and highest, for ratings with no fixed scale. */
export function barWithinBoard(score: number, board: Board): number {
  const scores = board.rows.map((row) => row.score);
  const low = Math.min(...scores);
  const high = Math.max(...scores);
  return high > low ? (score - low) / (high - low) : 1;
}
