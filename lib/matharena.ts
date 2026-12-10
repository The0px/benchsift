import "@tanstack/react-start/server-only";

import { fetchWithRetry } from "./fetch-with-retry";
import { cached } from "@/lib/revalidate-cache";
import { EMPTY_LEADERBOARD, type LeaderboardData } from "./leaderboard-data";
import { MATHARENA_SOURCE_URL, parseMathArena } from "./matharena-data";

const FETCH_TIMEOUT_MS = 15_000;
const CACHE_SECONDS = 21_600; // 6h

const getMathArenaCached = cached(
  async (): Promise<LeaderboardData> => {
    const res = await fetchWithRetry(
      MATHARENA_SOURCE_URL,
      { headers: { Accept: "text/html", "User-Agent": "Mozilla/5.0 (compatible; BenchSift/1.0; +https://benchsift.nxtaigen.com)" } },
      { timeoutMs: FETCH_TIMEOUT_MS, maxAttempts: 2 },
    );
    if (!res.ok) throw new Error("MathArena source unavailable");
    const data = parseMathArena(await res.text());
    if (!data.boards.length) throw new Error("MathArena source unavailable");
    return { ...data, fetched_at: new Date().toISOString() };
  },
  ["matharena-data"],
  { revalidate: CACHE_SECONDS, serveStale: true, label: "MathArena" },
);

let retryAt = 0;
/** Never throws: an unavailable source yields no board, retried after 30 s. */
export async function getMathArenaData(): Promise<LeaderboardData> {
  if (Date.now() < retryAt) return EMPTY_LEADERBOARD;
  try {
    return await getMathArenaCached();
  } catch {
    retryAt = Date.now() + 30_000;
    return EMPTY_LEADERBOARD;
  }
}
