import type { LLMModel } from "./model-types";
import { catalogRunInfo, type CatalogRunInfo } from "./benchmark-run-catalog";
import type { OpenAsrData } from "./open-asr-data";

/**
 * Ties leaderboard rows to catalogue models, keyed by the row's id, for their
 * name, logo and link only: the leaderboard writes no catalogue field. A row
 * matches when its id is, whatever the case, the Hugging Face repository of
 * exactly one catalogue model. A row with a note in brackets is another way
 * of running the model and matches nothing; so does a repository several
 * catalogue models share, which would name one of them at random.
 */
export function matchOpenAsrModels(models: LLMModel[], tables: OpenAsrData["tables"]): Record<string, CatalogRunInfo> {
  const byRepository = new Map<string, LLMModel | null>();
  for (const model of models) {
    const repository = model.huggingface_id?.trim().toLowerCase();
    if (repository) byRepository.set(repository, byRepository.has(repository) ? null : model);
  }
  const matches: Record<string, CatalogRunInfo> = {};
  for (const { rows } of Object.values(tables)) {
    for (const row of rows) {
      const model = byRepository.get(row.id.toLowerCase());
      if (model && !(row.id in matches)) matches[row.id] = catalogRunInfo(model);
    }
  }
  return matches;
}
