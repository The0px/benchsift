import { BOARD_ID_PATTERN, finite, rankByScore, record, text } from "./leaderboard-data";
import { catalogSlug } from "./catalog-slug";

/*
 * Cua Driver Bench relancé par earakely-scale sur AgentEnv. La source publie un
 * essai par ligne ; la page les regroupe par configuration : un modèle, le
 * pilote qui lui donne l'écran et la souris, et un système d'exploitation.
 */

export const CUA_DRIVER_BENCH_SOURCE_URL = "https://huggingface.co/spaces/earakely-scale/CuaDriverBench-AgentEnv";
export const CUA_DRIVER_BENCH_BOARD_URL = "https://huggingface.co/datasets/earakely-scale/CuaDriverBench-AgentEnv/resolve/main/results/board.parquet";

/** `foreground` : l'agent a l'ordinateur pour lui. `background` : quelqu'un tape dans sa fenêtre pendant ce temps. */
export type CuaCondition = "foreground" | "background";

export interface CuaTally {
  passed: number;
  trials: number;
}

export interface CuaResult extends CuaTally {
  /** Taux de réussite moyen par tâche, entre 0 et 1, comme la source le calcule. */
  rate: number;
  tasks: Record<string, CuaTally>;
}

export interface CuaConfiguration {
  id: string;
  model: string;
  driver: string;
  driver_version: string | null;
  foreground: CuaResult | null;
  background: CuaResult | null;
  /** Part des essais où la personne qui tape a été dérangée, entre 0 et 1. */
  disturbed: number | null;
  /** Moyenne par essai, les deux situations réunies. */
  cost_per_trial_usd: number | null;
  /** Durée médiane d'un essai, les deux situations réunies. */
  seconds_per_trial: number | null;
}

export type CuaTaskFamily = "apps" | "precision" | "interruptions";

export interface CuaTask {
  id: string;
  title: string;
  family: CuaTaskFamily;
}

export interface CuaSystem {
  id: string;
  name: string;
  configurations: CuaConfiguration[];
}

export interface CuaDriverBenchData {
  systems: CuaSystem[];
  tasks: CuaTask[];
  trials: number;
  fetched_at?: string;
}

export type CuaSort = "foreground" | "background" | "cost";

export interface CuaDriverBenchSearch {
  os?: string;
  driver?: string;
  q?: string;
  sort?: "background" | "cost";
}

export const EMPTY_CUA_DRIVER_BENCH: CuaDriverBenchData = { systems: [], tasks: [], trials: 0 };

/** macOS d'abord : la source y a mesuré le plus de pilotes. */
const SYSTEM_ORDER = ["macos", "windows", "linux", "omarchy"];
const FAMILIES: ReadonlyArray<{ prefix: string; family: CuaTaskFamily }> = [
  { prefix: "CDB-G", family: "apps" },
  { prefix: "MB-", family: "precision" },
  { prefix: "IR-", family: "interruptions" },
];
const TASK_ID_PATTERN = /^[A-Z]{2,4}-[A-Z]?\d{2}$/;
const VERSION_PATTERN = /^[\w.+-]{1,40}$/;
const MAX_QUERY_LENGTH = 80;

interface Trial {
  condition: CuaCondition;
  task: string;
  passed: boolean;
  undisturbed: boolean | null;
  cost: number | null;
  seconds: number | null;
}

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function measured(trials: Trial[], key: "cost" | "seconds"): number[] {
  return trials.flatMap((trial) => trial[key] ?? []);
}

function result(trials: Trial[]): CuaResult | null {
  if (!trials.length) return null;
  const tasks: Record<string, CuaTally> = {};
  for (const trial of trials) {
    const tally = (tasks[trial.task] ??= { passed: 0, trials: 0 });
    tally.trials++;
    if (trial.passed) tally.passed++;
  }
  const tallies = Object.values(tasks);
  return {
    passed: tallies.reduce((sum, tally) => sum + tally.passed, 0),
    trials: trials.length,
    rate: tallies.reduce((sum, tally) => sum + tally.passed / tally.trials, 0) / tallies.length,
    tasks,
  };
}

function configuration(identity: Pick<CuaConfiguration, "id" | "model" | "driver" | "driver_version">, trials: Trial[]): CuaConfiguration {
  const background = trials.filter((trial) => trial.condition === "background");
  const watched = background.filter((trial) => trial.undisturbed !== null);
  const costs = measured(trials, "cost");
  return {
    ...identity,
    foreground: result(trials.filter((trial) => trial.condition === "foreground")),
    background: result(background),
    disturbed: watched.length ? watched.filter((trial) => !trial.undisturbed).length / watched.length : null,
    cost_per_trial_usd: costs.length ? costs.reduce((sum, cost) => sum + cost, 0) / costs.length : null,
    seconds_per_trial: median(measured(trials, "seconds")),
  };
}

const nonNegative = (value: unknown) => {
  const number = finite(value);
  return number !== null && number >= 0 ? number : null;
};

/** Lit les lignes de `results/board.parquet`, une par essai compté au tableau de la source. */
export function parseCuaDriverBench(rows: readonly unknown[]): CuaDriverBenchData {
  const systems = new Map<string, { name: string; groups: Map<string, { identity: Pick<CuaConfiguration, "id" | "model" | "driver" | "driver_version">; trials: Trial[] }> }>();
  const tasks = new Map<string, CuaTask>();
  const seen = new Set<string>();

  for (const raw of rows) {
    const row = record(raw);
    const os = text(row?.os);
    const model = text(row?.model);
    const driver = text(row?.driver);
    const task = text(row?.task);
    const title = text(row?.title);
    const condition = row?.condition;
    const family = FAMILIES.find(({ prefix }) => task?.startsWith(prefix))?.family;
    if (!row || !os || !model || !driver || !task || !title || !family || !TASK_ID_PATTERN.test(task)) continue;
    if ((condition !== "foreground" && condition !== "background") || typeof row.passed !== "boolean") continue;
    const systemId = catalogSlug(os);
    if (!BOARD_ID_PATTERN.test(systemId)) continue;

    const version = text(row.driver_version);
    const id = [catalogSlug(model), catalogSlug(driver), version].join("|");
    // Le parquet code le numéro d'essai en entier 64 bits, que JSON ne sait pas écrire.
    const trialKey = [systemId, id, condition, task, String(row.run)].join("|");
    if (seen.has(trialKey)) continue;
    seen.add(trialKey);

    if (!tasks.has(task)) tasks.set(task, { id: task, title, family });
    let system = systems.get(systemId);
    if (!system) systems.set(systemId, (system = { name: os, groups: new Map() }));
    let group = system.groups.get(id);
    if (!group) {
      group = { identity: { id, model, driver, driver_version: version && VERSION_PATTERN.test(version) ? version : null }, trials: [] };
      system.groups.set(id, group);
    }
    group.trials.push({
      condition,
      task,
      passed: row.passed,
      undisturbed: typeof row.user_undisturbed === "boolean" ? row.user_undisturbed : null,
      cost: nonNegative(row.cost_usd),
      seconds: nonNegative(row.seconds),
    });
  }

  const place = (id: string) => (SYSTEM_ORDER.includes(id) ? SYSTEM_ORDER.indexOf(id) : SYSTEM_ORDER.length);
  const familyPlace = (task: CuaTask) => FAMILIES.findIndex(({ family }) => family === task.family);
  return {
    systems: [...systems]
      .map(([id, { name, groups }]) => ({ id, name, configurations: [...groups.values()].map(({ identity, trials }) => configuration(identity, trials)) }))
      .sort((a, b) => place(a.id) - place(b.id) || a.name.localeCompare(b.name)),
    tasks: [...tasks.values()].sort((a, b) => familyPlace(a) - familyPlace(b) || a.id.localeCompare(b.id)),
    trials: seen.size,
  };
}

/** Le système demandé par l'URL ; un système inconnu ramène au premier. */
export function selectCuaSystem(data: CuaDriverBenchData, id: string | undefined): CuaSystem | null {
  return data.systems.find((system) => system.id === id) ?? data.systems[0] ?? null;
}

export function cuaDrivers(system: CuaSystem): string[] {
  return [...new Set(system.configurations.map((row) => row.driver))].sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }));
}

export interface RankedCuaConfiguration extends CuaConfiguration {
  /** Absent quand la source n'a pas mesuré cette situation. */
  rank: number | null;
}

/**
 * Classe les configurations d'un système sur une situation. L'autre situation
 * ordonne les ex æquo, qui gardent le même rang.
 */
export function rankCuaConfigurations(system: CuaSystem, condition: CuaCondition): RankedCuaConfiguration[] {
  const other = condition === "foreground" ? "background" : "foreground";
  const ordered = [...system.configurations].sort((a, b) => (b[other]?.rate ?? -1) - (a[other]?.rate ?? -1));
  const ranked = rankByScore(ordered.flatMap((row) => (row[condition] ? [{ row, score: row[condition].rate }] : [])));
  return [
    ...ranked.map(({ row, rank }) => ({ ...row, rank })),
    ...ordered.filter((row) => !row[condition]).map((row) => ({ ...row, rank: null })),
  ];
}

/** Filtre et ordonne les lignes affichées sans changer leur rang. Un coût absent passe en dernier. */
export function selectCuaConfigurations(
  rows: readonly RankedCuaConfiguration[],
  options: { query: string; driver: string | undefined; sort: CuaSort },
): RankedCuaConfiguration[] {
  const query = options.query.trim().toLowerCase();
  const selected = rows.filter((row) =>
    (!options.driver || row.driver === options.driver) && (!query || [row.model, row.driver].some((value) => value.toLowerCase().includes(query))));
  if (options.sort !== "cost") return selected;
  const cost = (row: CuaConfiguration) => row.cost_per_trial_usd ?? Number.MAX_VALUE;
  return selected.sort((a, b) => cost(a) - cost(b));
}

/** Réussites d'une tâche, toutes configurations réunies ; `null` si la source ne l'a pas mesurée dans cette situation. */
export function cuaTaskTally(rows: readonly CuaConfiguration[], task: string, condition: CuaCondition): CuaTally | null {
  const tallies = rows.flatMap((row) => row[condition]?.tasks[task] ?? []);
  if (!tallies.length) return null;
  return {
    passed: tallies.reduce((sum, tally) => sum + tally.passed, 0),
    trials: tallies.reduce((sum, tally) => sum + tally.trials, 0),
  };
}

/** État de la page dans l'URL ; les valeurs par défaut en sont absentes. */
export function parseCuaDriverBenchSearch(raw: Record<string, unknown>): CuaDriverBenchSearch {
  const q = typeof raw.q === "string" ? raw.q.trim().slice(0, MAX_QUERY_LENGTH) : "";
  const driver = text(raw.driver);
  const os = typeof raw.os === "string" && BOARD_ID_PATTERN.test(raw.os) && raw.os !== SYSTEM_ORDER[0] ? raw.os : null;
  return {
    ...(os ? { os } : {}),
    ...(driver ? { driver } : {}),
    ...(q ? { q } : {}),
    ...(raw.sort === "background" || raw.sort === "cost" ? { sort: raw.sort } : {}),
  };
}
