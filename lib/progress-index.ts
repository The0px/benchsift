import "@tanstack/react-start/server-only";

import { fetchFlightPayload, leaderboardSource } from "./leaderboard-source";
import { PROGRESS_INDEX_SOURCE_URL, parseProgressIndex } from "./progress-index-data";

export const getProgressIndexData = leaderboardSource("progress-index-data", "AA Progress Index", async () =>
  parseProgressIndex(await fetchFlightPayload(PROGRESS_INDEX_SOURCE_URL)));
