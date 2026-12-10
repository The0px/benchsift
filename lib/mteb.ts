import "@tanstack/react-start/server-only";

import { fetchWithRetry } from "./fetch-with-retry";
import { cached } from "@/lib/revalidate-cache";
import { EMPTY_LEADERBOARD, type Board, type LeaderboardData } from "./leaderboard-data";
import { MTEB_BOARDS, mtebScoresUrl, parseMtebBoard } from "./mteb-data";

// A benchmark weighs about 2 MB and a sleeping Space takes a while to answer.
const FETCH_TIMEOUT_MS = 25_000;
const CACHE_SECONDS = 21_600; // 6h

async function fetchBoard([id, benchmark]: (typeof MTEB_BOARDS)[number]): Promise<Board | null> {
  try {
    const res = await fetchWithRetry(
      mtebScoresUrl(benchmark),
      { headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0 (compatible; BenchSift/1.0; +https://benchsift.nxtaigen.com)" } },
      { timeoutMs: FETCH_TIMEOUT_MS, maxAttempts: 2 },
    );
    return res.ok ? parseMtebBoard(id, benchmark, await res.json()) : null;
  } catch {
    return null;
  }
}

const getMtebCached = cached(
  async (): Promise<LeaderboardData> => {
    const boards = (await Promise.all(MTEB_BOARDS.map(fetchBoard))).filter((board): board is Board => board !== null);
    // The multilingual benchmark is the page's default view: without it, wait for the next attempt.
    if (boards[0]?.id !== MTEB_BOARDS[0][0]) throw new Error("MTEB source unavailable");
    return { boards, fetched_at: new Date().toISOString() };
  },
  ["mteb-data"],
  { revalidate: CACHE_SECONDS, serveStale: true, label: "MTEB" },
);

let retryAt = 0;
/** Never throws: an unavailable source yields no board, retried after 30 s. */
export async function getMtebData(): Promise<LeaderboardData> {
  if (Date.now() < retryAt) return EMPTY_LEADERBOARD;
  try {
    return await getMtebCached();
  } catch {
    retryAt = Date.now() + 30_000;
    return EMPTY_LEADERBOARD;
  }
}
