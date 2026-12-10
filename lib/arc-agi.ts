import "@tanstack/react-start/server-only";

import { fetchWithRetry } from "./fetch-with-retry";
import { cached } from "@/lib/revalidate-cache";
import { EMPTY_LEADERBOARD, type LeaderboardData } from "./leaderboard-data";
import { ARC_AGI_EVALUATIONS_URL, ARC_AGI_MODELS_URL, parseArcAgi } from "./arc-agi-data";

const FETCH_TIMEOUT_MS = 15_000;
const CACHE_SECONDS = 21_600; // 6h

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetchWithRetry(
    url,
    { headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0 (compatible; BenchSift/1.0; +https://benchsift.nxtaigen.com)" } },
    { timeoutMs: FETCH_TIMEOUT_MS, maxAttempts: 2 },
  );
  if (!res.ok) throw new Error("ARC Prize source unavailable");
  return res.json();
}

const getArcAgiCached = cached(
  async (): Promise<LeaderboardData> => {
    const [evaluations, models] = await Promise.all([fetchJson(ARC_AGI_EVALUATIONS_URL), fetchJson(ARC_AGI_MODELS_URL)]);
    const data = parseArcAgi(evaluations, models);
    if (!data.boards.length) throw new Error("ARC Prize source unavailable");
    return { ...data, fetched_at: new Date().toISOString() };
  },
  ["arc-agi-data"],
  { revalidate: CACHE_SECONDS, serveStale: true, label: "ARC-AGI" },
);

let retryAt = 0;
/** Never throws: an unavailable source yields no board, retried after 30 s. */
export async function getArcAgiData(): Promise<LeaderboardData> {
  if (Date.now() < retryAt) return EMPTY_LEADERBOARD;
  try {
    return await getArcAgiCached();
  } catch {
    retryAt = Date.now() + 30_000;
    return EMPTY_LEADERBOARD;
  }
}
