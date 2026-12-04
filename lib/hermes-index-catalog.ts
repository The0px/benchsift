import type { LLMModel } from "./model-types";
import { matchCatalogRuns, type CatalogRunInfo } from "./benchmark-run-catalog";
import type { HermesIndexRow } from "./hermes-index-data";

/** Nous runs reasoning models at high effort, and its ids follow the catalogue slugs. */
export function matchHermesIndexModels(models: LLMModel[], rows: readonly HermesIndexRow[]): Record<string, CatalogRunInfo> {
  return matchCatalogRuns(models, rows, (row) => ({ id: row.id, candidates: [row.id], effort: "high" }));
}
