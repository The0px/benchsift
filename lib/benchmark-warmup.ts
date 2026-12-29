import "@tanstack/react-start/server-only";

import { getCodingAgents } from "./api";
import { getAa3dData } from "./aa3d";
import { getAaArenasData } from "./aa-arenas";
import { getDaisData } from "./dais";
import { getPersonalityData } from "./aa-personality";
import { getRoboticsData } from "./aa-robotics";
import { getAaSafetyData } from "./aa-safety";
import { getAndroidBenchData } from "./android-bench";
import { getArcAgiData } from "./arc-agi";
import { getCuaDriverBenchData } from "./cua-driver-bench";
import { getCuaSpeedrunData } from "./cua-speedrun";
import { getOsworldData } from "./osworld";
import { getCursorBenchData } from "./cursorbench";
import { getDecisionIndexData } from "./decision-index";
import { getDeepSweData } from "./deepswe";
import { getFrontierCodeData } from "./frontiercode";
import { getFrontierMathData } from "./frontiermath";
import { getHarnessLeaderboardData } from "./harness-leaderboard";
import { getHermesIndexData } from "./hermes-index";
import { getLmArenaData } from "./lmarena";
import { logEvent } from "./logger";
import { mapPool } from "./map-pool";
import { getMathArenaData } from "./matharena";
import { getMtebData } from "./mteb";
import { getOpenAsrData } from "./open-asr";
import { getOpenTtsData } from "./open-tts";
import { getOpennessData } from "./openness";
import { getProgressIndexData } from "./progress-index";
import { reportProgress } from "./refresh-progress";
import { readAndSettle, watchLoads } from "./revalidate-cache";
import { getTerminalBenchData } from "./terminal-bench";
import { getValsAiData } from "./vals-ai";

/** Sources read at the same time: enough for a slow one to hold up nobody, too few to hit the pages of one site in a burst. */
const WARMUP_CONCURRENCY = 3;

/** The source of every benchmark page. */
const SOURCES: ReadonlyArray<() => Promise<unknown>> = [
  getLmArenaData, getArcAgiData, getFrontierMathData, getMathArenaData, getDeepSweData, getCursorBenchData,
  getAndroidBenchData, getHermesIndexData, getFrontierCodeData, getMtebData, getOpenAsrData, getHarnessLeaderboardData,
  getAa3dData, getDecisionIndexData, getAaSafetyData, getOpennessData, getRoboticsData, getPersonalityData, getCodingAgents,
  getTerminalBenchData, getProgressIndexData, getAaArenasData, getDaisData, getValsAiData, getOpenTtsData, getCuaDriverBenchData, getOsworldData, getCuaSpeedrunData,
];

let running: Promise<void> | null = null;

/**
 * Loads every benchmark page's source into its process cache, so the first
 * visitor after a start, or after a source's six hours ran out, does not wait
 * on it. Each getter never throws and keeps its own failure cooldown. A source
 * past its six hours answers at once and reloads in the background: each one
 * is waited for before the next starts, and every reload is reported.
 */
export function warmBenchmarkCaches(): Promise<void> {
  running ??= (async () => {
    const started = Date.now();
    let updated = 0;
    let failed = 0;
    const stop = watchLoads((label, ok) => {
      if (ok) updated++;
      else failed++;
      reportProgress(ok ? `Benchmark ${label} updated` : `Benchmark ${label} unavailable, previous data kept`);
    });
    try {
      await mapPool(SOURCES, WARMUP_CONCURRENCY, readAndSettle);
    } finally {
      stop();
    }
    const current = Math.max(0, SOURCES.length - updated - failed);
    reportProgress(`Benchmarks: ${updated} updated, ${current} already up to date${failed ? `, ${failed} unavailable` : ""}`);
    logEvent("info", "benchmarks.warmed", { sources: SOURCES.length, updated, failed, durationMs: Date.now() - started });
  })().finally(() => { running = null; });
  return running;
}
