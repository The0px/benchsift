import "@tanstack/react-start/server-only";

import { fetchWithRetry } from "./fetch-with-retry";
import { cached } from "@/lib/revalidate-cache";
import {
  EMPTY_HARNESS_LEADERBOARD,
  HARNESS_LEADERBOARD_API_URL,
  parseHarnessLeaderboard,
  type HarnessLeaderboardData,
} from "./harness-leaderboard-data";
export type { HarnessLeaderboardData, HarnessRow, HarnessView } from "./harness-leaderboard-data";

// The index weighs about 1 MB and a sleeping Space takes a while to answer.
const FETCH_TIMEOUT_MS = 15_000;
const CACHE_SECONDS = 21_600; // 6h

const getHarnessLeaderboardCached = cached(
  async (): Promise<HarnessLeaderboardData> => {
    const res = await fetchWithRetry(
      HARNESS_LEADERBOARD_API_URL,
      { headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0 (compatible; BenchSift/1.0; +https://benchsift.nxtaigen.com)" } },
      { timeoutMs: FETCH_TIMEOUT_MS, maxAttempts: 2 },
    );
    if (!res.ok) throw new Error("Harness Leaderboard source unavailable");
    const data = parseHarnessLeaderboard(await res.json());
    if (!data.views.length) throw new Error("Harness Leaderboard source unavailable");
    return { ...data, fetched_at: new Date().toISOString() };
  },
  ["harness-leaderboard-data"],
  { revalidate: CACHE_SECONDS, serveStale: true, label: "Harness Leaderboard" },
);

let retryAt = 0;
/** Never throws: an unavailable source yields no view, retried after 30 s. */
export async function getHarnessLeaderboardData(): Promise<HarnessLeaderboardData> {
  if (Date.now() < retryAt) return EMPTY_HARNESS_LEADERBOARD;
  try {
    return await getHarnessLeaderboardCached();
  } catch {
    retryAt = Date.now() + 30_000;
    return EMPTY_HARNESS_LEADERBOARD;
  }
}
