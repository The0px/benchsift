import "@tanstack/react-start/server-only";

import { fetchWithRetry } from "./fetch-with-retry";
import { leaderboardSource } from "./leaderboard-source";
import { OSWORLD_DATA_URL, parseOsworld } from "./osworld-data";

export const getOsworldData = leaderboardSource("osworld-data", "OSWorld", async () => {
  const res = await fetchWithRetry(
    OSWORLD_DATA_URL,
    { headers: { Accept: "application/json", "User-Agent": "BenchSift/1.0 (+https://benchsift.nxtaigen.com)" } },
    { timeoutMs: 15_000, maxAttempts: 2 },
  );
  if (!res.ok) throw new Error("OSWorld source unavailable");
  return parseOsworld(await res.json());
});
