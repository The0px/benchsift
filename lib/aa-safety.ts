import "@tanstack/react-start/server-only";

import { fetchWithRetry } from "./fetch-with-retry";
import { cached } from "@/lib/revalidate-cache";
import { AA_SAFETY_SOURCE_URL, EMPTY_AA_SAFETY, parseAaSafety, type AaSafetyData } from "./aa-safety-data";
export type { AaSafetyData, AaSafetyRow } from "./aa-safety-data";

const FETCH_TIMEOUT_MS = 8_000;
const CACHE_SECONDS = 21_600; // 6h

const getAaSafetyDataCached = cached(
  async (): Promise<AaSafetyData> => {
    const res = await fetchWithRetry(
      AA_SAFETY_SOURCE_URL,
      {
        headers: {
          RSC: "1",
          Accept: "text/x-component, */*",
          "User-Agent": "BenchSift/1.0 (+https://benchsift.nxtaigen.com)",
        },
      },
      { timeoutMs: FETCH_TIMEOUT_MS, maxAttempts: 2 },
    );
    if (!res.ok) throw new Error("AA Safety Index source unavailable");
    const rows = parseAaSafety(await res.text());
    if (!rows.length) throw new Error("AA Safety Index source unavailable");
    return { rows, fetched_at: new Date().toISOString() };
  },
  ["aa-safety-data"],
  { revalidate: CACHE_SECONDS, serveStale: true, label: "Safety Index" },
);

let retryAt = 0;
/** Never throws: an unavailable source yields no rows, retried after 30 s. */
export async function getAaSafetyData(): Promise<AaSafetyData> {
  if (Date.now() < retryAt) return EMPTY_AA_SAFETY;
  try {
    return await getAaSafetyDataCached();
  } catch {
    retryAt = Date.now() + 30_000;
    return EMPTY_AA_SAFETY;
  }
}
