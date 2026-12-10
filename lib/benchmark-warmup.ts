import "@tanstack/react-start/server-only";

import { getCodingAgents } from "./api";
import { getAa3dData } from "./aa3d";
import { getPersonalityData } from "./aa-personality";
import { getRoboticsData } from "./aa-robotics";
import { getAaSafetyData } from "./aa-safety";
import { getAndroidBenchData } from "./android-bench";
import { getArcAgiData } from "./arc-agi";
import { getCursorBenchData } from "./cursorbench";
import { getDecisionIndexData } from "./decision-index";
import { getDeepSweData } from "./deepswe";
import { getFrontierCodeData } from "./frontiercode";
import { getFrontierMathData } from "./frontiermath";
import { getHarnessLeaderboardData } from "./harness-leaderboard";
import { getHermesIndexData } from "./hermes-index";
import { getLmArenaData } from "./lmarena";
import { logEvent } from "./logger";
import { getMathArenaData } from "./matharena";
import { getMtebData } from "./mteb";
import { getOpenAsrData } from "./open-asr";
import { getOpennessData } from "./openness";

/** The source of every benchmark page, read in turn so no source is hit in a burst. */
const SOURCES: ReadonlyArray<() => Promise<unknown>> = [
  getLmArenaData, getArcAgiData, getFrontierMathData, getMathArenaData, getDeepSweData, getCursorBenchData,
  getAndroidBenchData, getHermesIndexData, getFrontierCodeData, getMtebData, getOpenAsrData, getHarnessLeaderboardData,
  getAa3dData, getDecisionIndexData, getAaSafetyData, getOpennessData, getRoboticsData, getPersonalityData, getCodingAgents,
];

let running: Promise<void> | null = null;

/**
 * Loads every benchmark page's source into its process cache, so the first
 * visitor after a start, or after a source's six hours ran out, does not wait
 * on it. Each getter never throws and keeps its own failure cooldown.
 */
export function warmBenchmarkCaches(): Promise<void> {
  running ??= (async () => {
    const started = Date.now();
    for (const read of SOURCES) await read().catch(() => undefined);
    logEvent("info", "benchmarks.warmed", { sources: SOURCES.length, durationMs: Date.now() - started });
  })().finally(() => { running = null; });
  return running;
}
