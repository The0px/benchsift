import "@tanstack/react-start/server-only";

import { fetchWithRetry } from "./fetch-with-retry";
import { cached } from "@/lib/revalidate-cache";

const DEEPSWE_ARTIFACT_BASE = "https://deepswe.datacurve.ai/artifacts";
const FETCH_TIMEOUT_MS = 8_000;
const CACHE_SECONDS = 21_600; // 6h

import {
  DEEPSWE_VERSIONS,
  normalizeLeaderboard,
  normalizeComparison,
  type DeepSweData,
} from "./deepswe-data";
export type { DeepSweData } from "./deepswe-data";

/** Null quand la source ne publie pas l'artefact ; une panne lève, pour que l'instantané précédent reste servi. */
async function fetchArtifact<T>(path: string): Promise<T | null> {
  const res = await fetchWithRetry(
    `${DEEPSWE_ARTIFACT_BASE}/${path}.json`,
    {
      headers: {
        Accept: "application/json",
        "User-Agent": "BenchSift/1.0 (+https://benchsift.nxtaigen.com)",
      },
    },
    { timeoutMs: FETCH_TIMEOUT_MS, maxAttempts: 2 },
  );
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("DeepSWE source unavailable");
  return (await res.json()) as T;
}

const getDeepSweDataCached = cached(
  async (): Promise<DeepSweData> => {
    const [v11, v1, delta] = await Promise.all([
      fetchArtifact<Parameters<typeof normalizeLeaderboard>[1]>(
        "v1.1/leaderboard-live",
      ),
      fetchArtifact<Parameters<typeof normalizeLeaderboard>[1]>(
        "v1/leaderboard-live",
      ),
      fetchArtifact<Parameters<typeof normalizeComparison>[0]>("v1.1/v1-delta"),
    ]);
    const current = normalizeLeaderboard(DEEPSWE_VERSIONS[0], v11);
    if (!current.rows.length) throw new Error("DeepSWE source unavailable");
    return {
      leaderboards: [current, normalizeLeaderboard(DEEPSWE_VERSIONS[1], v1)],
      comparison: normalizeComparison(delta),
      fetched_at: new Date().toISOString(),
    };
  },
  ["deepswe-versioned-data"],
  { revalidate: CACHE_SECONDS, serveStale: true, label: "DeepSWE" },
);

let retryAt = 0;
// Le même objet à chaque échec : la mémoïsation du hub compare les instantanés par identité.
let unavailableData: DeepSweData | undefined;
const unavailable = (): DeepSweData => unavailableData ??= {
  leaderboards: DEEPSWE_VERSIONS.map((version) =>
    normalizeLeaderboard(version, null),
  ),
  comparison: null,
};
export async function getDeepSweData(): Promise<DeepSweData> {
  if (Date.now() < retryAt) return unavailable();
  try {
    return await getDeepSweDataCached();
  } catch {
    retryAt = Date.now() + 30_000;
    return unavailable();
  }
}
