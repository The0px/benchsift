import "@tanstack/react-start/server-only";

import { fetchWithRetry } from "./fetch-with-retry";
import { cached } from "@/lib/revalidate-cache";
import { HERMES_INDEX_SOURCE_URL, parseHermesIndex, type HermesIndexData } from "./hermes-index-data";
export type { HermesIndexData } from "./hermes-index-data";

const FETCH_TIMEOUT_MS = 8_000;
const CACHE_SECONDS = 21_600; // 6h

const getHermesIndexDataCached = cached(
  async (): Promise<HermesIndexData> => {
    const res = await fetchWithRetry(
      HERMES_INDEX_SOURCE_URL,
      {
        headers: {
          RSC: "1",
          Accept: "text/x-component, */*",
          "User-Agent": "BenchSift/1.0 (+https://benchsift.nxtaigen.com)",
        },
      },
      { timeoutMs: FETCH_TIMEOUT_MS, maxAttempts: 2 },
    );
    if (!res.ok) throw new Error("Hermes Index source unavailable");
    const rows = parseHermesIndex(await res.text());
    if (!rows.length) throw new Error("Hermes Index source unavailable");
    return { rows, fetched_at: new Date().toISOString() };
  },
  ["hermes-index-data"],
  { revalidate: CACHE_SECONDS, serveStale: true, label: "Hermes Index" },
);

// Le même objet à chaque échec : la mémoïsation du hub compare les instantanés par identité.
const UNAVAILABLE: HermesIndexData = Object.freeze({ rows: [] });

let retryAt = 0;
/** Never throws: an unavailable source yields no rows, retried after 30 s. */
export async function getHermesIndexData(): Promise<HermesIndexData> {
  if (Date.now() < retryAt) return UNAVAILABLE;
  try {
    return await getHermesIndexDataCached();
  } catch {
    retryAt = Date.now() + 30_000;
    return UNAVAILABLE;
  }
}
