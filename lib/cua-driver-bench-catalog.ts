import type { LLMModel } from "./model-types";
import { matchCatalogRuns, type CatalogRunInfo } from "./benchmark-run-catalog";
import { catalogSlug } from "./catalog-slug";
import type { CuaDriverBenchData } from "./cua-driver-bench-data";

/** Le tableau de la source nomme le modèle sans son niveau de raisonnement : les correspondances sont rangées par nom. */
export function matchCuaDriverBenchModels(models: LLMModel[], data: CuaDriverBenchData): Record<string, CatalogRunInfo> {
  const names = [...new Set(data.systems.flatMap((system) => system.configurations.map((row) => row.model)))];
  return matchCatalogRuns(models, names, (name) => ({ id: name, candidates: [catalogSlug(name)], effort: null }));
}
