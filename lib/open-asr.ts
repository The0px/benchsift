import "@tanstack/react-start/server-only";

import { fetchWithRetry } from "./fetch-with-retry";
import { cached } from "@/lib/revalidate-cache";
import { EMPTY_OPEN_ASR, parseOpenAsr, type OpenAsrData } from "./open-asr-data";
export type { OpenAsrData, OpenAsrRow } from "./open-asr-data";

/** The Space's Gradio configuration: the only public copy of the leaderboard's tables. */
const OPEN_ASR_CONFIG_URL = "https://hf-audio-open-asr-leaderboard.hf.space/config";
const FETCH_TIMEOUT_MS = 12_000;
const CACHE_SECONDS = 21_600; // 6h

const getOpenAsrDataCached = cached(
  async (): Promise<OpenAsrData> => {
    const res = await fetchWithRetry(
      OPEN_ASR_CONFIG_URL,
      { headers: { Accept: "application/json", "User-Agent": "BenchSift/1.0 (+https://benchsift.nxtaigen.com)" } },
      { timeoutMs: FETCH_TIMEOUT_MS, maxAttempts: 2 },
    );
    if (!res.ok) throw new Error("Open ASR Leaderboard source unavailable");
    const data = parseOpenAsr(await res.json());
    // The English table is the page's default view: without it the snapshot is not one.
    if (!data.tables.english.rows.length) throw new Error("Open ASR Leaderboard source unavailable");
    return { ...data, fetched_at: new Date().toISOString() };
  },
  ["open-asr-data"],
  { revalidate: CACHE_SECONDS, serveStale: true, label: "Open ASR Leaderboard" },
);

let retryAt = 0;
/** Never throws: an unavailable source yields no rows, retried after 30 s. */
export async function getOpenAsrData(): Promise<OpenAsrData> {
  if (Date.now() < retryAt) return EMPTY_OPEN_ASR;
  try {
    return await getOpenAsrDataCached();
  } catch {
    retryAt = Date.now() + 30_000;
    return EMPTY_OPEN_ASR;
  }
}
