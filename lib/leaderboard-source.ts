import "@tanstack/react-start/server-only";

import { fetchWithRetry } from "./fetch-with-retry";
import { cached } from "@/lib/revalidate-cache";
import { EMPTY_LEADERBOARD, type Board, type LeaderboardData } from "./leaderboard-data";

const FETCH_TIMEOUT_MS = 15_000;
const CACHE_SECONDS = 21_600; // 6h
const RETRY_AFTER_MS = 30_000;

/** The React Server Components payload of a Next.js page. */
export async function fetchFlightPayload(url: string): Promise<string> {
  const res = await fetchWithRetry(
    url,
    { headers: { RSC: "1", Accept: "text/x-component, */*", "User-Agent": "BenchSift/1.0 (+https://benchsift.nxtaigen.com)" } },
    { timeoutMs: FETCH_TIMEOUT_MS, maxAttempts: 2 },
  );
  if (!res.ok) throw new Error("Leaderboard source unavailable");
  return res.text();
}

/**
 * The cached reader of a ranked-table leaderboard. It never throws: a source
 * that fails or gives no board yields none, and is tried again after 30 s.
 */
export function leaderboardSource(key: string, label: string, load: () => Promise<Board[]>): () => Promise<LeaderboardData> {
  const read = cached(
    async (): Promise<LeaderboardData> => {
      const boards = await load();
      if (!boards.length) throw new Error(`${label} source unavailable`);
      return { boards, fetched_at: new Date().toISOString() };
    },
    [key],
    { revalidate: CACHE_SECONDS, serveStale: true, label },
  );
  let retryAt = 0;
  return async () => {
    if (Date.now() < retryAt) return EMPTY_LEADERBOARD;
    try {
      return await read();
    } catch {
      retryAt = Date.now() + RETRY_AFTER_MS;
      return EMPTY_LEADERBOARD;
    }
  };
}
