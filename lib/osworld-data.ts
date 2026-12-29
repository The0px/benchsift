import type { ReasoningEffort } from "./model-reasoning";
import { formatPercent } from "./format";
import { finite, isoDate, rankByScore, record, text, uniqueRows, type Board, type LeaderboardSpec } from "./leaderboard-data";

/*
 * Le tableau officiel d'OSWorld 2.0 (XLANG Lab), un fichier JSON. Ses tâches ont
 * été révisées deux fois : chaque version forme son propre classement, car un
 * même modèle change de score d'une version à l'autre.
 */

export const OSWORLD_SOURCE_URL = "https://osworld-v2.xlang.ai/";
export const OSWORLD_DATA_URL = `${OSWORLD_SOURCE_URL}static/data/leaderboard/official-results.json`;

/** Le nombre d'actions de la vue par défaut de la source ; les essais plus courts ne s'y comparent pas. */
const STEP_BUDGET = 500;
const EFFORTS: ReadonlySet<string> = new Set<ReasoningEffort>(["minimal", "low", "medium", "high", "xhigh", "max"]);

const percent = (value: unknown) => {
  const figure = finite(value);
  return figure !== null && figure >= 0 && figure <= 100 ? figure / 100 : null;
};

function toolSetting(value: unknown): "batch" | "single" | null {
  const label = text(value);
  if (!label) return null;
  return /^batch/i.test(label) ? "batch" : label === "standard" ? "single" : null;
}

/** Un classement par version des tâches, de la plus récente à la plus ancienne. */
export function parseOsworld(raw: unknown): Board[] {
  const source = record(raw);
  if (!source || !Array.isArray(source.results)) return [];
  const defaultRelease = text(source.defaultResultReleaseVersion);
  const defaultScope = text(source.defaultResultDatasetScope) ?? "full";
  const tasks = finite(source.datasetSize);
  const byRelease = new Map<string, Array<Omit<Board["rows"][number], "rank">>>();
  for (const entry of source.results) {
    const run = record(entry);
    const model = text(run?.model);
    const score = percent(run?.binaryAccuracy);
    const release = text(run?.releaseVersion) ?? defaultRelease;
    if (!run || !model || score === null || !release) continue;
    // Seuls les modèles qui pilotent eux-mêmes l'écran, sur toutes les tâches.
    if ((run.modelType ?? "e2e") !== "e2e" || (run.datasetScope ?? defaultScope) !== "full" || run.stepBudget !== STEP_BUDGET) continue;
    const effort = text(run.reasoning);
    const tools = toolSetting(run.toolSetting);
    const name = effort && EFFORTS.has(effort) ? `${model} (${effort})` : model;
    const cost = finite(run.estimatedCostUsd);
    const rows = byRelease.get(release) ?? [];
    rows.push({
      // Un réglage hors des efforts connus (« thinking », « none ») ne se lit pas dans le nom : il distingue encore deux runs.
      id: [release, name, effort && !EFFORTS.has(effort) ? effort : null, tools].filter(Boolean).join(" · "),
      name,
      organisation: text(run.company) ?? text(run.modelFamily),
      score,
      interval: null,
      // La source donne le coût de toutes les tâches et l'affiche par tâche.
      cost_usd: cost !== null && cost > 0 && tasks ? cost / tasks : null,
      values: { partial: percent(run.partialScore) },
      note: run.official === false ? "self_reported" : tools,
      url: null,
    });
    byRelease.set(release, rows);
  }
  const order = Array.isArray(source.releaseVersions) ? source.releaseVersions : [];
  return [...byRelease]
    .sort(([a], [b]) => order.indexOf(b) - order.indexOf(a))
    .map(([release, rows], index) => ({
      id: release.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      title: `OSWorld 2.0 ${release}`,
      rows: rankByScore(uniqueRows(rows)),
      // La date du fichier vaut pour le tableau entier : seule la version en cours évolue encore.
      updated_at: index === 0 ? isoDate(source.updatedAt) : null,
    }));
}

export const OSWORLD_SPEC: LeaderboardSpec = {
  formatScore: (score, lang) => formatPercent(score, lang),
  bar: (score) => score,
  columns: [{ key: "partial", format: formatPercent }],
};
