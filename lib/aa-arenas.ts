import "@tanstack/react-start/server-only";

import { AA_ARENA_PAGES, parseAaArena, type AaArenaId } from "./aa-arenas-data";
import { fetchFlightPayload, leaderboardSource } from "./leaderboard-source";

/** An arena that does not answer is left out until the next read. */
export const getAaArenasData = leaderboardSource("aa-arenas-data", "AA Arenas", async () => {
  const boards = await Promise.all(
    (Object.entries(AA_ARENA_PAGES) as Array<[AaArenaId, string]>).map(async ([arena, url]) =>
      parseAaArena(arena, await fetchFlightPayload(url).catch(() => ""))),
  );
  return boards.filter((board) => board !== null);
});
