import "@tanstack/react-start/server-only";

import { fetchWithRetry } from "./fetch-with-retry";
import { leaderboardSource } from "./leaderboard-source";
import { VALS_AI_BOARDS, VALS_AI_ORIGIN, parseValsAiIndex, valsAiDetailUrl, type ValsAiBoard } from "./vals-ai-data";

async function fetchVals(url: string, accept: string): Promise<Response> {
  const res = await fetchWithRetry(
    url,
    { headers: { Accept: accept, "User-Agent": "BenchSift/1.0 (+https://benchsift.nxtaigen.com)" } },
    { timeoutMs: 15_000, maxAttempts: 2 },
  );
  if (!res.ok) throw new Error("Vals AI source unavailable");
  return res;
}

async function fetchIndex(board: ValsAiBoard) {
  const html = await (await fetchVals(`${VALS_AI_ORIGIN}/benchmarks/${board.slug}`, "text/html")).text();
  const detailUrl = valsAiDetailUrl(html);
  const detail = detailUrl ? await fetchVals(detailUrl, "application/json").then((res) => res.json()).catch(() => null) : null;
  return parseValsAiIndex(board, html, detail);
}

/** An index that fails is left out; the others still show. */
export const getValsAiData = leaderboardSource("vals-ai-data", "Vals AI", async () =>
  (await Promise.all(VALS_AI_BOARDS.map((board) => fetchIndex(board).catch(() => null)))).filter((board) => board !== null));
