import "@tanstack/react-start/server-only";

import { fetchWithRetry } from "./fetch-with-retry";
import { cached } from "@/lib/revalidate-cache";
import { EMPTY_OPENNESS, OPENNESS_SOURCE_URL, parseOpenness, type OpennessData } from "./openness-data";
export type { OpennessData, OpennessRow } from "./openness-data";

const FETCH_TIMEOUT_MS = 8_000;
const CACHE_SECONDS = 21_600; // 6h

const getOpennessDataCached = cached(
  async (): Promise<OpennessData> => {
    const res = await fetchWithRetry(
      OPENNESS_SOURCE_URL,
      {
        headers: {
          RSC: "1",
          Accept: "text/x-component, */*",
          "User-Agent": "BenchSift/1.0 (+https://benchsift.nxtaigen.com)",
        },
      },
      { timeoutMs: FETCH_TIMEOUT_MS, maxAttempts: 2 },
    );
    if (!res.ok) throw new Error("AA Openness Index source unavailable");
    const rows = parseOpenness(await res.text());
    if (!rows.length) throw new Error("AA Openness Index source unavailable");
    return { rows, fetched_at: new Date().toISOString() };
  },
  ["aa-openness-data"],
  { revalidate: CACHE_SECONDS, serveStale: true, label: "Openness Index" },
);

let retryAt = 0;
/** Never throws: an unavailable source yields no rows, retried after 30 s. */
export async function getOpennessData(): Promise<OpennessData> {
  if (Date.now() < retryAt) return EMPTY_OPENNESS;
  try {
    return await getOpennessDataCached();
  } catch {
    retryAt = Date.now() + 30_000;
    return EMPTY_OPENNESS;
  }
}
