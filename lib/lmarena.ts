import "@tanstack/react-start/server-only";

import { fetchWithRetry } from "./fetch-with-retry";
import { cached } from "@/lib/revalidate-cache";
import { EMPTY_LEADERBOARD, type Board, type LeaderboardData } from "./leaderboard-data";
import { LMARENA_BOARDS, LMARENA_PAGE_SIZE, lmArenaPageUrl, lmArenaTotal, parseLmArenaBoard } from "./lmarena-data";

// The dataset viewer wakes an arena's index on the first request, which can take a while.
const FETCH_TIMEOUT_MS = 20_000;
const CACHE_SECONDS = 21_600; // 6h
/** The text arena lists about 430 models; past this the payload is not the ranking we know. */
const MAX_PAGES = 8;

async function fetchPage(board: (typeof LMARENA_BOARDS)[number], offset: number): Promise<unknown> {
  const res = await fetchWithRetry(
    lmArenaPageUrl(board, offset),
    { headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0 (compatible; BenchSift/1.0; +https://benchsift.nxtaigen.com)" } },
    { timeoutMs: FETCH_TIMEOUT_MS, maxAttempts: 3 },
  );
  if (!res.ok) throw new Error("LMArena source unavailable");
  return res.json();
}

/** Every page of one arena, or null: a truncated ranking would misstate who is listed. */
async function fetchBoard(board: (typeof LMARENA_BOARDS)[number]): Promise<Board | null> {
  try {
    const pages = [await fetchPage(board, 0)];
    const total = Math.min(lmArenaTotal(pages[0]), MAX_PAGES * LMARENA_PAGE_SIZE);
    for (let offset = LMARENA_PAGE_SIZE; offset < total; offset += LMARENA_PAGE_SIZE) pages.push(await fetchPage(board, offset));
    return parseLmArenaBoard(board, pages);
  } catch {
    return null;
  }
}

const getLmArenaCached = cached(
  async (): Promise<LeaderboardData> => {
    const boards = (await Promise.all(LMARENA_BOARDS.map(fetchBoard))).filter((board): board is Board => board !== null);
    // The text arena is the page's default view: without it, wait for the next attempt.
    if (boards[0]?.id !== LMARENA_BOARDS[0]) throw new Error("LMArena source unavailable");
    return { boards, fetched_at: new Date().toISOString() };
  },
  ["lmarena-data"],
  { revalidate: CACHE_SECONDS, serveStale: true, label: "LMArena" },
);

let retryAt = 0;
/** Never throws: an unavailable source yields no board, retried after 30 s. */
export async function getLmArenaData(): Promise<LeaderboardData> {
  if (Date.now() < retryAt) return EMPTY_LEADERBOARD;
  try {
    return await getLmArenaCached();
  } catch {
    retryAt = Date.now() + 30_000;
    return EMPTY_LEADERBOARD;
  }
}
