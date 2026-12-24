import "@tanstack/react-start/server-only";

import { fetchWithRetry } from "./fetch-with-retry";
import { leaderboardSource } from "./leaderboard-source";
import { CUA_SPEEDRUN_BOARDS, CUA_SPEEDRUN_ORIGIN, parseCuaSpeedrun, type CuaSpeedrunBoard } from "./cua-speedrun-data";

async function fetchBoard(board: CuaSpeedrunBoard) {
  const res = await fetchWithRetry(
    `${CUA_SPEEDRUN_ORIGIN}${board.path}`,
    { headers: { Accept: "text/html", "User-Agent": "BenchSift/1.0 (+https://benchsift.nxtaigen.com)" } },
    { timeoutMs: 15_000, maxAttempts: 2 },
  );
  if (!res.ok) throw new Error("cua-speedrun source unavailable");
  return parseCuaSpeedrun(board, await res.text());
}

/** Un jeu de tâches illisible est laissé de côté ; l'autre reste affiché. */
export const getCuaSpeedrunData = leaderboardSource("cua-speedrun-data", "cua-speedrun", async () =>
  (await Promise.all(CUA_SPEEDRUN_BOARDS.map((board) => fetchBoard(board).catch(() => null)))).filter((board) => board !== null));
