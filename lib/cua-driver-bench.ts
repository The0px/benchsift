import "@tanstack/react-start/server-only";

import { parquetReadObjects } from "hyparquet";
import { fetchWithRetry } from "./fetch-with-retry";
import { cached } from "@/lib/revalidate-cache";
import { CUA_DRIVER_BENCH_BOARD_URL, EMPTY_CUA_DRIVER_BENCH, parseCuaDriverBench, type CuaDriverBenchData } from "./cua-driver-bench-data";
export type { CuaDriverBenchData } from "./cua-driver-bench-data";

const FETCH_TIMEOUT_MS = 15_000;
const CACHE_SECONDS = 21_600; // 6h
// Le fichier pèse environ 110 Ko : au-delà, ce n'est plus le tableau attendu.
const MAX_BYTES = 5_000_000;
// Un fichier compressé de quelques Mo peut se déplier en millions de lignes.
const MAX_ROWS = 200_000;

const getCuaDriverBenchCached = cached(
  async (): Promise<CuaDriverBenchData> => {
    const res = await fetchWithRetry(
      CUA_DRIVER_BENCH_BOARD_URL,
      { headers: { "User-Agent": "BenchSift/1.0 (+https://benchsift.nxtaigen.com)" } },
      { timeoutMs: FETCH_TIMEOUT_MS, maxAttempts: 2, maxBytes: MAX_BYTES },
    );
    if (!res.ok) throw new Error("Cua Driver Bench source unavailable");
    const file = await res.arrayBuffer();
    const data = parseCuaDriverBench(await parquetReadObjects({ file, rowEnd: MAX_ROWS }));
    if (!data.systems.length) throw new Error("Cua Driver Bench source unavailable");
    return { ...data, fetched_at: new Date().toISOString() };
  },
  ["cua-driver-bench-data"],
  { revalidate: CACHE_SECONDS, serveStale: true, label: "Cua Driver Bench" },
);

let retryAt = 0;
/** Ne lève jamais d'erreur : une source indisponible donne un tableau vide, relu après 30 s. */
export async function getCuaDriverBenchData(): Promise<CuaDriverBenchData> {
  if (Date.now() < retryAt) return EMPTY_CUA_DRIVER_BENCH;
  try {
    return await getCuaDriverBenchCached();
  } catch {
    retryAt = Date.now() + 30_000;
    return EMPTY_CUA_DRIVER_BENCH;
  }
}
