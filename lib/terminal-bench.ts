import "@tanstack/react-start/server-only";

import { fetchFlightPayload, leaderboardSource } from "./leaderboard-source";
import { TERMINAL_BENCH_SOURCE_URL, parseTerminalBench } from "./terminal-bench-data";

export const getTerminalBenchData = leaderboardSource("terminal-bench-data", "Terminal-Bench", async () =>
  parseTerminalBench(await fetchFlightPayload(TERMINAL_BENCH_SOURCE_URL)));
