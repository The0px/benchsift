import "@tanstack/react-start/server-only";

import { fetchWithRetry } from "./fetch-with-retry";
import { cached } from "@/lib/revalidate-cache";
import { ANDROID_BENCH_SOURCE_URL, EMPTY_ANDROID_BENCH, parseAndroidBench, type AndroidBenchData } from "./android-bench-data";
export type { AndroidBenchData, AndroidBenchRow } from "./android-bench-data";

const FETCH_TIMEOUT_MS = 8_000;
const CACHE_SECONDS = 21_600; // 6h

const getAndroidBenchDataCached = cached(
  async (): Promise<AndroidBenchData> => {
    const res = await fetchWithRetry(
      ANDROID_BENCH_SOURCE_URL,
      { headers: { Accept: "text/html", "User-Agent": "BenchSift/1.0 (+https://benchsift.nxtaigen.com)" } },
      { timeoutMs: FETCH_TIMEOUT_MS, maxAttempts: 2 },
    );
    if (!res.ok) throw new Error("Android Bench source unavailable");
    const data = parseAndroidBench(await res.text());
    if (!data.long_horizon.rows.length) throw new Error("Android Bench source unavailable");
    return { ...data, fetched_at: new Date().toISOString() };
  },
  ["android-bench-data"],
  { revalidate: CACHE_SECONDS, serveStale: true, label: "Android Bench" },
);

let retryAt = 0;
/** Never throws: an unavailable source yields no rows, retried after 30 s. */
export async function getAndroidBenchData(): Promise<AndroidBenchData> {
  if (Date.now() < retryAt) return EMPTY_ANDROID_BENCH;
  try {
    return await getAndroidBenchDataCached();
  } catch {
    retryAt = Date.now() + 30_000;
    return EMPTY_ANDROID_BENCH;
  }
}
