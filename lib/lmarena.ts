import "@tanstack/react-start/server-only";

import { fetchWithRetry } from "./fetch-with-retry";
import { cached } from "@/lib/revalidate-cache";
import { EMPTY_LEADERBOARD, type Board, type LeaderboardData } from "./leaderboard-data";
import { LMARENA_BOARDS, LMARENA_PAGE_SIZE, lmArenaPageUrl, lmArenaTotal, parseLmArenaBoard } from "./lmarena-data";

// The dataset viewer answers in about a second or hangs, often and at random: a new attempt is quicker than a long wait.
const FETCH_TIMEOUT_MS = 3_500;
/** Rounds of three attempts a page gets. */
const FETCH_ROUNDS = 2;
const CACHE_SECONDS = 21_600; // 6h
/** The text arena lists about 430 models; past this the payload is not the ranking we know. */
const MAX_PAGES = 8;

async function fetchPage(board: (typeof LMARENA_BOARDS)[number], offset: number): Promise<unknown> {
  for (let round = 1; round <= FETCH_ROUNDS; round++) {
    try {
      const res = await fetchWithRetry(
        lmArenaPageUrl(board, offset),
        { headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0 (compatible; BenchSift/1.0; +https://benchsift.nxtaigen.com)" } },
        { timeoutMs: FETCH_TIMEOUT_MS, maxAttempts: 3 },
      );
      if (res.ok) return await res.json();
    } catch {
      // Hung through every attempt: the next round tries again.
    }
  }
  throw new Error("LMArena source unavailable");
}

/** Every page of one arena, or null: a truncated ranking would misstate who is listed. */
async function fetchBoard(board: (typeof LMARENA_BOARDS)[number]): Promise<Board | null> {
  try {
    const first = await fetchPage(board, 0);
    const pageCount = Math.ceil(lmArenaTotal(first) / LMARENA_PAGE_SIZE);
    if (pageCount > MAX_PAGES) return null;
    const rest = await Promise.all(Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) => fetchPage(board, (index + 1) * LMARENA_PAGE_SIZE)));
    return parseLmArenaBoard(board, [first, ...rest]);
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
