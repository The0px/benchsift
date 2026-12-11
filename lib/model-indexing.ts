/*
 * Which model pages search engines may index: the /models catalogue, the
 * sitemap, creator profiles and each page's robots tag all read this one
 * list, so they never disagree. Client-safe.
 */
import type { LLMModel } from "./model-types";
import { modelAnalysis } from "./model-analysis";
import { shouldIndexModelPage } from "./model-metrics";
import { collapseReasoningVariants } from "./model-reasoning";

/**
 * How many pages of models measured less fully are opened, most used first.
 * Raise it step by step as search engines take the pages in.
 */
export const MODEL_INDEX_LIMIT = 150;

function popularity(a: LLMModel, b: LLMModel): number {
  const weekly = (model: LLMModel) =>
    typeof model.openrouter_weekly_rank === "number" && model.openrouter_weekly_rank > 0 ? model.openrouter_weekly_rank : Infinity;
  const downloads = (model: LLMModel) => model.huggingface_downloads ?? 0;
  return weekly(a) - weekly(b) || downloads(b) - downloads(a) || a.slug.localeCompare(b.slug);
}

const indexed = new WeakMap<LLMModel[], ReadonlySet<string>>();

/**
 * Slugs of the indexed model pages, one variant per reasoning family. Every
 * fully measured page is indexed (`shouldIndexModelPage`), then the most used
 * of the others, by OpenRouter's weekly rank then Hugging Face downloads, up
 * to MODEL_INDEX_LIMIT pages, as long as they open on an analysis of their own
 * (a benchmark placement, and a price or a speed to place them).
 */
export function indexedModelSlugs(models: LLMModel[]): ReadonlySet<string> {
  const known = indexed.get(models);
  if (known) return known;
  const families = collapseReasoningVariants(models);
  const measured = families.filter(shouldIndexModelPage);
  const popular = families
    .filter((model) => !shouldIndexModelPage(model) && modelAnalysis(models, model) !== null)
    .sort(popularity)
    .slice(0, MODEL_INDEX_LIMIT);
  const slugs = new Set([...measured, ...popular].map((model) => model.slug));
  indexed.set(models, slugs);
  return slugs;
}

export function isIndexedModel(models: LLMModel[], slug: string): boolean {
  return indexedModelSlugs(models).has(slug);
}
