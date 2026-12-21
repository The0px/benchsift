import "@tanstack/react-start/server-only";

import { DAIS_SOURCE_URL, parseDais } from "./dais-data";
import { fetchFlightPayload, leaderboardSource } from "./leaderboard-source";

export const getDaisData = leaderboardSource("dais-data", "DAIS", async () => parseDais(await fetchFlightPayload(DAIS_SOURCE_URL)));
