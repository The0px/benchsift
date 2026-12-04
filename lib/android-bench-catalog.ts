import type { LLMModel } from "./model-types";
import { matchCatalogRuns, type CatalogRunInfo } from "./benchmark-run-catalog";
import { androidBenchSlugCandidates, type AndroidBenchRow } from "./android-bench-data";

/** Google names the model and its reasoning level; its own model id is a second candidate slug. */
export function matchAndroidBenchModels(models: LLMModel[], rows: readonly AndroidBenchRow[]): Record<string, CatalogRunInfo> {
  return matchCatalogRuns(models, rows, (row) => ({ id: row.id, candidates: androidBenchSlugCandidates(row), effort: row.effort }));
}
