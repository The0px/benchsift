import { matchCatalogRuns, type CatalogRunInfo } from "./benchmark-run-catalog";
import { matchCuaDriverBenchModels } from "./cua-driver-bench-catalog";
import type { CuaDriverBenchData } from "./cua-driver-bench-data";
import { FAST_IO } from "./cua-speedrun-data";
import { runFromName } from "./leaderboard-catalog";
import type { LeaderboardData } from "./leaderboard-data";
import type { LLMModel } from "./model-types";
import { collapsedFamilyModel, reasoningFamilies } from "./model-reasoning";
import type { ComputerUseRanking } from "./model-grid-logic";

/*
 * La catégorie « Computer use » de l'accueil. Les sources mesurent souvent un
 * autre niveau de raisonnement que celui que l'accueil affiche, ou n'en donnent
 * aucun : le score appartient donc à la famille du modèle, jamais à l'une de ses
 * configurations, et n'entre pas dans les évaluations du catalogue.
 */

/** Le pilote de Cua sur Linux, le seul système où la source a passé tous les modèles sur les dix tâches. */
export const CUA_HOME_SETUP = { system: "linux", driver: "cua-driver" } as const;

export type ComputerUseScores = Partial<Record<ComputerUseRanking, number>>;

/** Rattache les lignes de cua-speedrun au catalogue ; la source écrit « Meta Muse », le catalogue « Muse ». */
export function matchCuaSpeedrunModels(models: LLMModel[], data: LeaderboardData): Record<string, CatalogRunInfo> {
  return matchCatalogRuns(models, data.boards.flatMap((board) => board.rows), (row) => ({
    id: row.id, name: row.name, ...runFromName(row.name.replace(/^Meta (?=Muse\b)/, "")),
  }));
}

/** Le meilleur résultat de chaque modèle par source, rangé sous le slug que la liste repliée affiche. */
export function computerUseScores(
  models: LLMModel[],
  sources: { cuaDriverBench: CuaDriverBenchData; cuaSpeedrun: LeaderboardData },
): Map<string, ComputerUseScores> {
  const listed = new Map(reasoningFamilies(models).flatMap((family) => {
    const { slug } = collapsedFamilyModel(family);
    return family.variants.map(({ model }): [string, string] => [model.slug, slug]);
  }));
  const scores = new Map<string, ComputerUseScores>();
  const keep = (match: CatalogRunInfo | undefined, key: ComputerUseRanking, score: number) => {
    const slug = match && listed.get(match.slug);
    if (!slug) return;
    const entry = scores.get(slug) ?? {};
    entry[key] = Math.max(entry[key] ?? 0, score);
    scores.set(slug, entry);
  };

  const cuaModels = matchCuaDriverBenchModels(models, sources.cuaDriverBench);
  const system = sources.cuaDriverBench.systems.find(({ id }) => id === CUA_HOME_SETUP.system);
  for (const row of system?.configurations ?? []) {
    if (row.driver === CUA_HOME_SETUP.driver && row.foreground) keep(cuaModels[row.model], "computer_use", row.foreground.rate);
  }

  const speedrunModels = matchCuaSpeedrunModels(models, sources.cuaSpeedrun);
  for (const [boardId, key] of [["osworld", "computer_use_osworld"], ["osworld2", "computer_use_osworld2"]] as const) {
    for (const row of sources.cuaSpeedrun.boards.find(({ id }) => id === boardId)?.rows ?? []) {
      if (row.note !== FAST_IO) keep(speedrunModels[row.id], key, row.score);
    }
  }
  return scores;
}
