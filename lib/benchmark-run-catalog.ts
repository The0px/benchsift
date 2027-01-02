import type { LLMModel } from "./model-types";
import { resolveModelSlug } from "./model-identity";
import { catalogSlug } from "./catalog-slug";
import { collapsedFamilyModel, describeReasoningVariant, getModelReasoningFamily, type ReasoningEffort } from "./model-reasoning";

/*
 * Joins a third-party benchmark run, named by model and reasoning effort, to
 * the catalogue. Shared by the leaderboards that publish one row per
 * configuration (FrontierMath, CursorBench).
 */

interface CatalogRunMatch {
  model: LLMModel;
  /** True when the catalogue lists the configuration the source ran, not only the model. */
  exact: boolean;
}

/** Catalogue identity of a benchmark row, for its name, logo and link. */
export interface CatalogRunInfo {
  slug: string;
  name: string;
  creatorSlug: string;
  creatorName: string;
  iconUrl: string | null;
  /**
   * Set when the source ran a configuration the catalogue does not list: the
   * row keeps the family's name and leads to its page, and takes no
   * configuration's identity.
   */
  family?: true;
}

/** Names a source writes in another order or without its creator, by the slug they read as. */
const SOURCE_SPELLINGS: Readonly<Record<string, string>> = {
  "ergo": "amazon-ergo",
  "ergo-1-0": "amazon-ergo",
  "amazon-ergo-1-0": "amazon-ergo",
  "gemini-flash-3-8": "gemini-3-8-flash",
  "grok-5-beta": "grok-5",
  "inkling-small-2": "inkling-2-small",
  "kimi-2-6": "kimi-k2-6",
  "muse-ember-1-0": "muse-ember",
  "muse-glimmer-1-5-30b": "muse-glimmer-1-5",
  "muse-wonder-1-0": "muse-wonder",
  "musespark-1-2": "muse-spark-1-2",
  "musespark-1-3": "muse-spark-1-3",
};

/* Built once per catalogue array, like the slug index of `resolveModelSlug`. */
const nameIndexes = new WeakMap<readonly LLMModel[], Map<string, { familyKey: string; model: LLMModel } | null>>();

/** Each family's name, as a slug, to one of its models; null when two families share the name. */
function nameIndex(models: readonly LLMModel[]) {
  let index = nameIndexes.get(models);
  if (!index) {
    index = new Map();
    for (const model of models) {
      const { familyKey, familyName } = describeReasoningVariant(model);
      const name = catalogSlug(familyName.replace(/\+/g, " plus"));
      const known = index.get(name);
      if (known === undefined) index.set(name, { familyKey, model });
      else if (known && known.familyKey !== familyKey) index.set(name, null);
    }
    nameIndexes.set(models, index);
  }
  return index;
}

/**
 * The catalogue model a slug names. A slug the catalogue does not have may
 * still be a name it shows: Artificial Analysis keeps a model's address when a
 * dated version takes it over ("DeepSeek V4.1 Flash 1214" at
 * `deepseek-v4-1-flash`), and sources write that date in full.
 */
function findCatalogModel(models: LLMModel[], bySlug: ReadonlyMap<string, LLMModel>, candidate: string): LLMModel | null {
  const slug = Object.hasOwn(SOURCE_SPELLINGS, candidate) ? SOURCE_SPELLINGS[candidate] : candidate;
  const model = bySlug.get(resolveModelSlug(models, candidate)) ?? bySlug.get(resolveModelSlug(models, slug));
  return model ?? nameIndex(models).get(slug.replace(/-20\d{2}-?(\d{2})-?(\d{2})$/, "-$1$2"))?.model ?? null;
}

/**
 * The first candidate slug found in the catalogue decides the model. The
 * effort opens the matching reasoning configuration; otherwise the run lands
 * on a model listed without configurations, or on the family's unqualified
 * default entry. A family whose listed configurations are all explicit and
 * none is the one the source ran stays unmatched, rather than borrowing
 * another configuration's identity.
 */
export function matchCatalogRun(
  models: LLMModel[],
  bySlug: ReadonlyMap<string, LLMModel>,
  run: { candidates: readonly string[]; effort: ReasoningEffort | null },
): CatalogRunMatch | null {
  for (const candidate of run.candidates) {
    const base = findCatalogModel(models, bySlug, candidate);
    if (!base) continue;
    const variants = getModelReasoningFamily(models, base.slug)?.variants ?? [];
    if (variants.length <= 1) return { model: base, exact: true };
    if (run.effort) {
      const variant = variants.find(({ descriptor }) => descriptor.effort === run.effort);
      if (variant) return { model: variant.model, exact: true };
    }
    const fallback = variants.find(({ descriptor }) => !descriptor.explicit);
    return fallback ? { model: fallback.model, exact: false } : null;
  }
  return null;
}

/** What a benchmark row shows of the catalogue model it matched. */
export function catalogRunInfo(model: LLMModel): CatalogRunInfo {
  return {
    slug: model.slug,
    name: model.name,
    creatorSlug: model.model_creator.slug,
    creatorName: model.model_creator.name,
    iconUrl: model.provider_icon_url ?? null,
  };
}

/** A slug with the hyphen between a name and its number dropped: `qwen-3-8-max` and `qwen3-8-max` are one name. Digits are never joined. */
function looseSlug(slug: string): string {
  return slug.replace(/([a-z])-(?=\d)/g, "$1");
}

/**
 * The catalogue entry of the model a row names when the catalogue lists none
 * of the configuration it ran, or spells the name with other hyphens: the
 * family's entry, as a collapsed list shows it. It gives the row a logo and a
 * link to the model's page and says nothing of the configuration, so no score
 * ever follows it. A loose spelling two catalogue models share names neither.
 */
function matchCatalogFamily(
  models: LLMModel[],
  bySlug: ReadonlyMap<string, LLMModel>,
  candidates: readonly string[],
  loose?: () => ReadonlyMap<string, LLMModel | null>,
): CatalogRunInfo | null {
  for (const candidate of candidates) {
    const base = findCatalogModel(models, bySlug, candidate) ?? loose?.().get(looseSlug(candidate));
    if (!base) continue;
    const family = getModelReasoningFamily(models, base.slug);
    if (!family || family.variants.length <= 1) return catalogRunInfo(base);
    return { ...catalogRunInfo(collapsedFamilyModel(family)), family: true };
  }
  return null;
}

/**
 * Matches every row once, keyed by the row's own id: to the configuration it
 * ran when the catalogue lists it, else to its model's family. `family` names
 * the model when it differs from the run's candidates, and `name` is what a
 * family match is called: the source's own words, which a family's name would
 * strip of the configuration they state.
 */
export function matchCatalogRuns<Row>(
  models: LLMModel[],
  rows: readonly Row[],
  run: (row: Row) => { id: string; candidates: readonly string[]; effort: ReasoningEffort | null; family?: readonly string[]; name?: string },
): Record<string, CatalogRunInfo> {
  const bySlug = new Map(models.map((model) => [model.slug, model]));
  let looseSlugs: Map<string, LLMModel | null> | undefined;
  const loose = () => {
    if (!looseSlugs) {
      looseSlugs = new Map();
      for (const model of models) {
        const key = looseSlug(model.slug);
        looseSlugs.set(key, looseSlugs.has(key) ? null : model);
      }
    }
    return looseSlugs;
  };
  const matches: Record<string, CatalogRunInfo> = {};
  for (const row of rows) {
    const { id, family, name, ...target } = run(row);
    if (id in matches) continue;
    const match = matchCatalogRun(models, bySlug, target);
    if (match) {
      matches[id] = catalogRunInfo(match.model);
      continue;
    }
    const entry = matchCatalogFamily(models, bySlug, family ?? target.candidates, loose);
    if (entry) matches[id] = name ? { ...entry, name } : entry;
  }
  return matches;
}
