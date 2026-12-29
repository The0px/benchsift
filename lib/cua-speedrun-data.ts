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
const FAST_IO = "Fast I/O";

/** Whether a row is a Fast I/O run: its note opens with the variant, and a setting may follow it. */
export function isFastIo(row: { note: string | null }): boolean {
  return row.note === FAST_IO || row.note?.startsWith(`${FAST_IO} · `) === true;
}

const EFFORTS: ReadonlySet<string> = new Set<ReasoningEffort>(["minimal", "low", "medium", "high", "xhigh", "max"]);

const positive = (value: unknown) => {
  const figure = finite(value);
  return figure !== null && figure > 0 ? figure : null;
};

const RESULTS_OPEN = '<script type="application/json" data-results-data>';

export function parseCuaSpeedrun(board: CuaSpeedrunBoard, html: string): Board | null {
  const start = html.indexOf(RESULTS_OPEN);
  const end = start < 0 ? -1 : html.indexOf("</script>", start + RESULTS_OPEN.length);
  const json = end < 0 ? undefined : html.slice(start + RESULTS_OPEN.length, end);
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
  if (!rows.length) return null;
  const unique = uniqueRows(rows);
  // La source classe en mode normal : une ligne Fast I/O garde sa place par score, sans rang.
  const ranks = new Map(rankByScore(unique.filter((row) => !isFastIo(row))).map((row) => [row.id, row.rank]));
  const ordered = [...unique].sort((a, b) => b.score - a.score).map((row) => ({ ...row, rank: ranks.get(row.id) ?? null }));
  return { id: board.id, rows: ordered, updated_at: null };
}

export const CUA_SPEEDRUN_SPEC: LeaderboardSpec = {
  formatScore: (score, lang) => formatPercent(score, lang),
  bar: (score) => score,
  columns: [
    { key: "duration", format: formatDuration },
    { key: "steps", format: (value, lang) => formatNumber(value, lang, 0) },
  ],
};
