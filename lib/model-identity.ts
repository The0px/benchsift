import type { LLMModel } from "./api";
import { getCanonicalCreatorSlug } from "./provider-map";
import { isOpenRouterStealthEntry } from "./openrouter-model-filter";

export interface StealthIdentity {
  id: string;
  name: string;
  sourceUrl: string;
  announcementUrl?: string;
  listedAt: string | null;
  firstSeenAt: string | null;
  revealedAs?: string;
}

export function restoreStealthIdentity(model: LLMModel): LLMModel {
  const id = model.id.replace(/^(?:openrouter:|modelsdev:)/, "");
  if (!isOpenRouterStealthEntry({ id }) || model.stealth_history?.length) return model;
  return { ...model, is_stealth: true, stealth_history: [{
    id, name: model.name, sourceUrl: `https://openrouter.ai/${id.split("/").map(encodeURIComponent).join("/")}`,
    listedAt: model.release_date, firstSeenAt: null,
  }] };
}

function earliest(a: string | null, b: string | null): string | null {
  return [a, b].filter((v): v is string => Boolean(v) && Number.isFinite(Date.parse(v!))).sort()[0] ?? null;
}

export function mergeIdentityMetadata(primary: LLMModel, extra: LLMModel): LLMModel {
  const identities = new Map<string, StealthIdentity>();
  for (const row of [...(extra.stealth_history ?? []), ...(primary.stealth_history ?? [])]) {
    const previous = identities.get(row.id);
    identities.set(row.id, previous ? {
      ...previous, ...row,
      revealedAs: row.revealedAs ?? previous.revealedAs,
      listedAt: earliest(previous.listedAt, row.listedAt),
      firstSeenAt: earliest(previous.firstSeenAt, row.firstSeenAt),
    } : row);
  }
  return {
    ...primary,
    ...(identities.size ? { stealth_history: [...identities.values()] } : {}),
    alias_slugs: [...new Set([...(primary.alias_slugs ?? []), ...(extra.alias_slugs ?? []),
      ...(extra.slug !== primary.slug ? [extra.slug] : [])])].filter((slug) => slug !== primary.slug),
    search_aliases: [...new Set([...(primary.search_aliases ?? []), ...(extra.search_aliases ?? []),
      ...(extra.name !== primary.name ? [extra.name] : [])])],
  };
}

/**
 * A row an earlier scraper built from an Artificial Analysis page that was not
 * a model's own. It took the table header "Model Name", or a list page's title,
 * for the name, and its figures from whichever model the page listed first:
 * none of it can be kept, and a refresh rebuilds the real models among them.
 */
export function isPlaceholderModel(model: Pick<LLMModel, "id" | "slug" | "name">): boolean {
  return model.id === model.slug && (model.name === "Model Name" || model.name === "Models");
}

/**
 * A name as sources can be compared on: without the creator one of them puts
 * first ("Microsoft AI: MAI-Transcribe 2", "Mistral Voxtral 3 TTS"), and
 * whatever the case, hyphens and dots. Only for comparing two names of one
 * creator: it is never shown.
 */
export function comparableName(name: string, creatorName: string): string {
  const words = (value: string) => value.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const full = words(name);
  const maker = words(creatorName);
  return maker && full.startsWith(`${maker} `) ? full.slice(maker.length + 1) : full;
}

interface SlugIndex {
  slugs: Set<string>;
  /** Each alias to the first model that lists it. */
  aliases: Map<string, string>;
  /** Each lowercased slug to its model, or null when several models share it. */
  lower: Map<string, string | null>;
}

type SlugSource = readonly Pick<LLMModel, "slug" | "alias_slugs">[];

/* Built once per catalogue array: benchmark pages resolve a slug for every row they publish. */
const slugIndexes = new WeakMap<SlugSource, SlugIndex>();

function slugIndex(models: SlugSource): SlugIndex {
  let index = slugIndexes.get(models);
  if (!index) {
    index = { slugs: new Set(), aliases: new Map(), lower: new Map() };
    for (const model of models) {
      index.slugs.add(model.slug);
      for (const alias of model.alias_slugs ?? []) if (!index.aliases.has(alias)) index.aliases.set(alias, model.slug);
      const lower = model.slug.toLowerCase();
      index.lower.set(lower, index.lower.has(lower) ? null : model.slug);
    }
    slugIndexes.set(models, index);
  }
  return index;
}

export function resolveModelSlug(models: SlugSource, slug: string): string {
  const index = slugIndex(models);
  if (index.slugs.has(slug)) return slug;
  const alias = index.aliases.get(slug);
  if (alias) return alias;
  // A URL typed in another case reaches the model when only one slug matches.
  return index.lower.get(slug.toLowerCase()) ?? slug;
}

function sourceId(value: string): string {
  const [creator, ...parts] = value.toLowerCase().replace(/^(?:openrouter:|modelsdev:)/, "").split("/");
  return `${getCanonicalCreatorSlug(creator)}/${parts.join("/")}`;
}

/** A reveal moves only identity history, never the preview's prices or scores. */
export function mergeRevealedStealthModels(models: LLMModel[]): LLMModel[] {
  const result = [...models];
  const removed = new Set<number>();
  models.forEach((model, index) => {
    if (!model.is_stealth) return;
    const targets = new Set((model.stealth_history ?? []).flatMap((row) => row.revealedAs ? [sourceId(row.revealedAs)] : []));
    if (targets.size !== 1) return;
    const target = [...targets][0];
    const candidates = models.flatMap((candidate, i) => !candidate.is_stealth &&
      [candidate.openrouter_api_id, candidate.models_dev_id, candidate.id]
        .some((id) => id && sourceId(id) === target) ? [i] : []);
    // Multiple reasoning configurations may share the same published model ID.
    // Preserve them and attach the sourced history to each configuration.
    for (const i of candidates) result[i] = mergeIdentityMetadata(result[i], model);
    if (candidates.length) removed.add(index);
  });
  return result.filter((_, i) => !removed.has(i));
}
