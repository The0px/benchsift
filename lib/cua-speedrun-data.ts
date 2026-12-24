import type { ReasoningEffort } from "./model-reasoning";
import { formatDuration, formatNumber, formatPercent } from "./format";
import { finite, rankByScore, record, text, uniqueRows, type Board, type LeaderboardSpec } from "./leaderboard-data";

/*
 * cua-speedrun (Carnegie Mellon) relance plusieurs benchmarks d'utilisation d'un
 * ordinateur sur les mêmes machines. Chaque page de résultats porte ses lignes
 * dans un bloc JSON.
 */

export const CUA_SPEEDRUN_ORIGIN = "https://cuaspeedrun.com";
export const CUA_SPEEDRUN_SOURCE_URL = `${CUA_SPEEDRUN_ORIGIN}/results.html`;

/** Les jeux de tâches lus. CUA-World et MyPCBench n'ont qu'un modèle testé : rien à classer. */
export const CUA_SPEEDRUN_BOARDS = [
  { id: "osworld", path: "/results.html" },
  { id: "osworld2", path: "/dataset-osworld2-k52.html" },
] as const;
export type CuaSpeedrunBoard = (typeof CUA_SPEEDRUN_BOARDS)[number];

/** Une variante à l'écran accéléré : la source la montre, mais classe en mode normal. */
export const FAST_IO = "Fast I/O";

const EFFORTS: ReadonlySet<string> = new Set<ReasoningEffort>(["minimal", "low", "medium", "high", "xhigh", "max"]);

const positive = (value: unknown) => {
  const figure = finite(value);
  return figure !== null && figure > 0 ? figure : null;
};

export function parseCuaSpeedrun(board: CuaSpeedrunBoard, html: string): Board | null {
  const json = html.match(/<script type="application\/json" data-results-data>([\s\S]*?)<\/script>/)?.[1];
  let entries: unknown;
  try {
    entries = json ? JSON.parse(json) : null;
  } catch {
    return null;
  }
  if (!Array.isArray(entries)) return null;
  const rows = entries.flatMap((entry) => {
    const run = record(entry);
    const id = finite(run?.entry_id);
    const model = text(run?.model);
    const score = finite(run?.performance);
    if (!run || id === null || !model || score === null || score < 0 || score > 1) return [];
    // Une ablation change une pièce de l'agent pour l'étudier ; une ligne provisoire ou de référence n'est pas un résultat.
    if (run.ablation === true || run.provisional === true || run.reference === true) return [];
    const effort = text(run.effort);
    const setting = effort && effort !== "default" && !EFFORTS.has(effort) ? effort : null;
    return [{
      id: `${board.id}-${id}`,
      name: effort && EFFORTS.has(effort) ? `${model} (${effort})` : model,
      organisation: null,
      score,
      interval: null,
      cost_usd: positive(run.cost_usd),
      values: { duration: positive(run.time_per_task_sec), steps: positive(run.steps_per_task) },
      note: [text(run.variant), setting].filter(Boolean).join(" · ") || null,
      url: null,
    }];
  });
  return rows.length ? { id: board.id, rows: rankByScore(uniqueRows(rows)), updated_at: null } : null;
}

export const CUA_SPEEDRUN_SPEC: LeaderboardSpec = {
  formatScore: (score, lang) => formatPercent(score, lang),
  bar: (score) => score,
  columns: [
    { key: "duration", format: formatDuration },
    { key: "steps", format: (value, lang) => formatNumber(value, lang, 0) },
  ],
};
