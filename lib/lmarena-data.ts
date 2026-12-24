import { formatNumber } from "./format";
import {
  barWithinBoard,
  finite,
  isoDate,
  record,
  text,
  uniqueRows,
  type Board,
  type BoardRow,
  type LeaderboardSpec,
} from "./leaderboard-data";

/*
 * Arena (LMArena) publishes its leaderboards as a Hugging Face dataset, one
 * configuration per arena. Each row is a model's rating from blind pairwise
 * votes, with its confidence interval and the number of votes behind it.
 */

export const LMARENA_SOURCE_URL = "https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset";

/** The arenas read, in display order: those rated from votes on one common scale. */
export const LMARENA_BOARDS = [
  "text",
  "vision",
  "webdev",
  "search",
  "document",
  "text_to_image",
  "image_edit",
  "text_to_video",
  "image_to_video",
  "video_edit",
] as const;

/** The arenas whose rating the catalogue stores, by board id, for the model pages and the home rankings. */
export const LMARENA_EVALUATION_KEYS = {
  text: "lmarena_text",
  webdev: "lmarena_webdev",
  text_to_image: "lmarena_text_to_image",
  text_to_video: "lmarena_text_to_video",
} as const;

export const LMARENA_PAGE_SIZE = 100;

/** One page of an arena's overall ranking, from the dataset viewer's API. */
export function lmArenaPageUrl(board: (typeof LMARENA_BOARDS)[number], offset: number): string {
  const params = new URLSearchParams({
    dataset: "lmarena-ai/leaderboard-dataset",
    config: board,
    split: "latest",
    where: `"category"='overall'`,
    offset: String(offset),
    length: String(LMARENA_PAGE_SIZE),
  });
  return `https://datasets-server.huggingface.co/filter?${params}`;
}

/** Rows the API says the ranking holds, to know when every page is read. */
export function lmArenaTotal(page: unknown): number {
  const total = finite(record(page)?.num_rows_total);
  return total !== null && total > 0 ? Math.floor(total) : 0;
}

/**
 * Reads the pages of one arena. A row needs a name, a rating and a rank, and
 * belongs to the overall category: the per-topic ratings are other rankings.
 */
export function parseLmArenaBoard(id: string, pages: readonly unknown[]): Board | null {
  const rows: BoardRow[] = [];
  let updated: string | null = null;
  for (const page of pages) {
    const entries = record(page)?.rows;
    if (!Array.isArray(entries)) continue;
    for (const entry of entries) {
      const raw = record(record(entry)?.row);
      const name = text(raw?.model_name);
      const rating = finite(raw?.rating);
      const rank = finite(raw?.rank);
      if (!raw || !name || rating === null || rank === null || rank < 1 || raw.category !== "overall") continue;
      const low = finite(raw.rating_lower);
      const high = finite(raw.rating_upper);
      const votes = finite(raw.vote_count);
      const date = isoDate(raw.leaderboard_publish_date);
      if (date && (!updated || date > updated)) updated = date;
      rows.push({
        id: name,
        name,
        organisation: text(raw.organization),
        rank: Math.floor(rank),
        score: rating,
        interval: low !== null && high !== null && low <= rating && rating <= high ? [low, high] : null,
        cost_usd: null,
        values: { votes: votes !== null && votes >= 0 ? votes : null },
        note: text(raw.license),
        url: null,
      });
    }
  }
  if (!rows.length) return null;
  return { id, rows: uniqueRows(rows).sort((a, b) => a.rank - b.rank), updated_at: updated };
}

export const LMARENA_SPEC: LeaderboardSpec = {
  formatScore: (score, lang) => formatNumber(score, lang, 0),
  bar: barWithinBoard,
  columns: [{ key: "votes", format: (value, lang) => formatNumber(value, lang, 0) }],
};
