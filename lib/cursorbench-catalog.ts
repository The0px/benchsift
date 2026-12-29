import type { LLMModel } from "./model-types";
import { matchCatalogRuns, type CatalogRunInfo } from "./benchmark-run-catalog";
import { cursorBenchFamilyCandidates, cursorBenchSlugCandidates, type CursorBenchRow } from "./cursorbench-data";
import { getModelReasoningFamily } from "./model-reasoning";

export function matchCursorBenchModels(models: LLMModel[], rows: readonly CursorBenchRow[]): Record<string, CatalogRunInfo> {
  const slugs = new Set(models.map((model) => model.slug));
  // « Qwen3.8 Max » peut être un modèle et non « Qwen3.8 » à l'effort max : le nom entier
  // l'emporte quand le catalogue en fait un modèle à part, sans niveaux de réflexion.
  const ownModel = (row: CursorBenchRow) =>
    row.effort
      ? cursorBenchFamilyCandidates({ model: row.id }).find((slug) => slugs.has(slug) && (getModelReasoningFamily(models, slug)?.variants.length ?? 0) <= 1)
      : undefined;
  return matchCatalogRuns(models, rows, (row) => {
    const own = ownModel(row);
    return own
      ? { id: row.id, candidates: [own], effort: null }
      : { id: row.id, candidates: cursorBenchSlugCandidates(row), effort: row.effort, family: cursorBenchFamilyCandidates(row) };
  });
}
