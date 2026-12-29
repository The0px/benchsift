import { findFlightElementProps, parseFlightRecords, resolveFlightReferences } from "./aa-flight";
import { formatDate, formatMoney, formatNumber } from "./format";
import { byRank, barWithinBoard, finite, httpsUrl, record, text, uniqueRows, type Board, type BoardRow, type LeaderboardSpec } from "./leaderboard-data";

/*
 * Artificial Analysis arenas its API does not publish: music with vocals,
 * instrumental music and video editing. Each page sends one row per model with
 * its Elo from blind votes. Images, video generation and speech come from the
 * API and are ranked on the home page.
 */

export const AA_ARENAS_SOURCE_URL = "https://artificialanalysis.ai/music/leaderboard/vocals";

/** The arenas read, in display order, by board id. */
export const AA_ARENA_PAGES = {
  music_vocals: "https://artificialanalysis.ai/music/leaderboard/vocals",
  music_instrumental: "https://artificialanalysis.ai/music/leaderboard/instrumental",
  video_editing: "https://artificialanalysis.ai/video/leaderboard/video-editing",
} as const;

export type AaArenaId = keyof typeof AA_ARENA_PAGES;

/**
 * The rows of a page: music sends them as they are; video editing sends a map
 * by kind of edit, written as a `$Q` reference to its entries, where the
 * entry without a name covers them all.
 */
function sourceRows(records: ReadonlyMap<string, unknown>): { title: string | null; rows: unknown[] } | null {
  const [props] = findFlightElementProps(records, (props) => Array.isArray(props.initialData) || typeof props.withAudioData === "string");
  if (!props) return null;
  const title = text(props.title);
  if (Array.isArray(props.initialData)) return { title, rows: props.initialData };
  const id = /^\$Q([a-f0-9]+)$/.exec(props.withAudioData as string)?.[1];
  const entries = id ? records.get(id) : null;
  const overall = Array.isArray(entries) ? entries.find((entry) => Array.isArray(entry) && entry[0] === null)?.[1] : null;
  return Array.isArray(overall) ? { title, rows: overall } : null;
}

/** Reads one arena. A row needs an id, a name, a rank and an Elo. */
export function parseAaArena(arena: AaArenaId, payload: string): Board | null {
  const records = parseFlightRecords(payload);
  const source = sourceRows(records);
  if (!source) return null;
  const rows = source.rows.flatMap((raw): BoardRow[] => {
    let values: ReturnType<typeof record>;
    try {
      values = record(resolveFlightReferences(record(raw)?.values, records));
    } catch {
      return [];
    }
    const id = text(values?.id);
    const name = text(values?.name);
    const elo = finite(values?.elo);
    const position = finite(values?.rank);
    const rank = finite(values?.storedRank) ?? (position === null ? null : position + 1);
    if (!id || !name || elo === null || elo <= 0 || rank === null || rank < 1) return [];
    const low = finite(values?.ciLower);
    const high = finite(values?.ciUpper);
    const released = typeof values?.releaseDate === "string" ? Date.parse(values.releaseDate) : Number.NaN;
    return [{
      id,
      name,
      organisation: text(record(values?.creator)?.name),
      rank,
      score: elo,
      interval: low !== null && high !== null ? [low, high] : null,
      cost_usd: null,
      values: {
        votes: finite(values?.appearances),
        price: finite(values?.pricePerMinute),
        released: Number.isFinite(released) ? released : null,
      },
      note: null,
      url: httpsUrl(values?.openWeightsUrl),
    }];
  });
  if (!rows.length) return null;
  return { id: arena, title: source.title, rows: uniqueRows(rows).sort((a, b) => byRank(a, b) || b.score - a.score), updated_at: null };
}

export const AA_ARENAS_SPEC: LeaderboardSpec = {
  formatScore: (score, lang) => formatNumber(score, lang, 0),
  bar: barWithinBoard,
  columns: [
    { key: "votes", format: (value, lang) => formatNumber(value, lang, 0) },
    { key: "price", format: formatMoney },
    { key: "released", format: (value, lang) => formatDate(new Date(value).toISOString(), lang) },
  ],
};
