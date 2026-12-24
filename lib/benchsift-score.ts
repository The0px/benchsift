import type { LLMModel } from "./model-types";
import { collapsedFamilyModel, reasoningFamilies } from "./model-reasoning";

/*
 * Le score BenchSift : la place d'un modèle de texte dans plusieurs classements
 * indépendants, ramenée à une échelle commune. Ce n'est pas un benchmark : il
 * ne mesure rien lui-même, il résume des mesures publiées par d'autres.
 *
 * Chaque source n'apporte qu'un ordre, lu au niveau des modèles qu'elle a
 * choisis : son k-ième modèle reçoit le k-ième meilleur niveau d'entre eux.
 * Finir au milieu d'une liste de modèles récents ne vaut donc pas 50.
 *
 * Aucune source ne mesure tous les modèles : le niveau d'un modèle est son
 * centile dans le score lui-même. L'un dépend de l'autre, le calcul est donc
 * repris jusqu'à ce qu'ils ne bougent plus.
 *
 * Le score est la moyenne pondérée de ces niveaux, tirée vers 50 par un poids
 * fixe : un modèle que peu de sources ont vu est retenu, sans plus.
 */

/** Les classements combinés : chacun appartient à sa source, plus haut = meilleur. */
export const BENCHSIFT_SCORE_SOURCES = [
  // L'Intelligence Index agrège déjà une dizaine d'évaluations : il compte double.
  { key: "artificial_analysis_intelligence_index", weight: 2, source: "Artificial Analysis", href: "https://artificialanalysis.ai/" },
  // Tous les modèles depuis 2022, dont ceux que l'Intelligence Index ne couvre plus.
  { key: "aa_progress_index", weight: 1, source: "Artificial Analysis", href: "/benchmarks/progress-index" },
  // Deux classements d'un même organisme se partagent son poids.
  { key: "lmarena_text", weight: 0.5, source: "Arena (LMArena)", href: "/benchmarks/lmarena" },
  { key: "lmarena_webdev", weight: 0.5, source: "Arena (LMArena)", href: "/benchmarks/lmarena?board=webdev" },
  { key: "frontiermath_tiers_1_3", weight: 1, source: "Epoch AI", href: "/benchmarks/frontiermath" },
  { key: "arc_agi_2", weight: 1, source: "ARC Prize Foundation", href: "/benchmarks/arc-agi" },
  { key: "vals_index_v2", weight: 1, source: "Vals AI", href: "/benchmarks/vals-ai" },
  { key: "epoch_gpqa_diamond", weight: 1, source: "Epoch AI", href: "/benchmarks/frontiermath" },
] as const;

export type BenchSiftScoreSource = (typeof BENCHSIFT_SCORE_SOURCES)[number]["key"];

/** Poids du point neutre (50) ajouté à chaque modèle. */
export const BENCHSIFT_PRIOR_WEIGHT = 0.5;
const NEUTRAL = 50;

/** Plafond de reprises du calcul ; il s'arrête avant, dès que rien ne bouge de plus de TOLERANCE. */
const MAX_ROUNDS = 200;
const TOLERANCE = 0.001;

export interface BenchSiftScorePart {
  key: BenchSiftScoreSource;
  value: number;
  /** Rang du modèle dans la source ; les ex æquo partagent le leur. */
  place: number;
  /** Ce rang au niveau des modèles que la source a mesurés, de 0 à 100. */
  percentile: number;
  /** Nombre de modèles mesurés par la source. */
  measured: number;
}

export interface BenchSiftScore {
  score: number;
  /** Rang parmi tous les modèles classés ; les ex æquo partagent le leur. */
  rank: number;
  total: number;
  parts: BenchSiftScorePart[];
}

type Scored = { slug: string; evaluations?: Partial<Record<string, number | null | undefined>> | null };

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

type SourceRank = Omit<BenchSiftScorePart, "key">;

/** Place et centile de chaque valeur, la plus haute d'abord ; les ex æquo partagent la moyenne de leurs places. */
function percentiles(values: ReadonlyMap<string, number>): Map<string, SourceRank> {
  const measured = [...values].map(([slug, value]) => ({ slug, value })).sort((a, b) => b.value - a.value);
  const result = new Map<string, SourceRank>();
  const n = measured.length;
  let start = 0;
  while (start < n) {
    let end = start;
    while (end + 1 < n && measured[end + 1].value === measured[start].value) end += 1;
    const place = (start + end) / 2;
    const percentile = n === 1 ? 100 : (100 * (n - 1 - place)) / (n - 1);
    for (let index = start; index <= end; index += 1) {
      result.set(measured[index].slug, { value: measured[index].value, place: start + 1, percentile, measured: n });
    }
    start = end + 1;
  }
  return result;
}

/** Ramène les centiles d'une source au niveau des modèles qu'elle a mesurés. */
function atLevelOfMeasured(ranks: ReadonlyMap<string, SourceRank>, levels: ReadonlyMap<string, number>): Map<string, SourceRank> {
  const sorted = [...ranks.keys()].map((slug) => levels.get(slug) ?? NEUTRAL).sort((a, b) => a - b);
  return new Map([...ranks].map(([slug, rank]) => {
    const position = (rank.percentile / 100) * (sorted.length - 1);
    const low = sorted[Math.floor(position)];
    const high = sorted[Math.ceil(position)];
    return [slug, { ...rank, percentile: low + (high - low) * (position % 1) }];
  }));
}

/** Le score de chaque modèle mesuré par au moins une source, par slug. */
export function benchSiftScores(models: readonly Scored[]): Map<string, BenchSiftScore> {
  const sources = BENCHSIFT_SCORE_SOURCES.map((source) => ({
    source,
    ranks: percentiles(new Map(models.flatMap((model) => {
      const value = model.evaluations?.[source.key];
      return finite(value) ? [[model.slug, value] as const] : [];
    }))),
  }));
  const slugs = models.map(({ slug }) => slug).filter((slug) => sources.some(({ ranks }) => ranks.has(slug)));

  const averages = (ranked: typeof sources) => new Map(slugs.map((slug) => {
    let total = BENCHSIFT_PRIOR_WEIGHT * NEUTRAL;
    let weight = BENCHSIFT_PRIOR_WEIGHT;
    for (const { source, ranks } of ranked) {
      const rank = ranks.get(slug);
      if (!rank) continue;
      total += source.weight * rank.percentile;
      weight += source.weight;
    }
    return [slug, total / weight];
  }));

  let levelled = sources;
  let levels = averages(sources);
  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    levelled = sources.map(({ source, ranks }) => ({ source, ranks: atLevelOfMeasured(ranks, levels) }));
    const next = percentiles(averages(levelled));
    let moved = 0;
    levels = new Map(slugs.map((slug) => {
      const before = levels.get(slug)!;
      // Un demi-pas : deux modèles voisins ne s'échangent pas leur place sans fin.
      const after = (before + next.get(slug)!.percentile) / 2;
      moved = Math.max(moved, Math.abs(after - before));
      return [slug, after];
    }));
    if (moved < TOLERANCE) break;
  }

  // Deux décimales, une seule affichée : des voisins gardent le même ordre partout sur le site.
  const rounded = new Map([...averages(levelled)].map(([slug, score]) => [slug, Math.round(score * 100) / 100]));
  const ranks = percentiles(rounded);
  return new Map([...rounded].map(([slug, score]) => [slug, {
    score,
    rank: ranks.get(slug)!.place,
    total: rounded.size,
    parts: levelled.flatMap(({ source, ranks }) => {
      const rank = ranks.get(slug);
      return rank ? [{ key: source.key, ...rank }] : [];
    }),
  }]));
}

/**
 * Une entrée par famille, avec sa meilleure mesure dans chaque source. Les
 * sources ne testent pas toutes le même effort de raisonnement : lues par
 * configuration, leurs mesures d'un même modèle se perdraient sur des
 * variantes que le classement n'affiche pas.
 */
function familyMeasurements(models: LLMModel[]): Array<{ model: LLMModel; variants: string[]; scored: Scored }> {
  return reasoningFamilies(models).map((family) => {
    const model = collapsedFamilyModel(family);
    const evaluations = Object.fromEntries(BENCHSIFT_SCORE_SOURCES.map(({ key }) => {
      const values = family.variants.map((variant) => variant.model.evaluations?.[key]).filter(finite);
      return [key, values.length ? Math.max(...values) : null];
    }));
    return { model, variants: family.variants.map((variant) => variant.model.slug), scored: { slug: model.slug, evaluations } };
  });
}

interface ScoredFamilies {
  models: LLMModel[];
  scores: Map<string, BenchSiftScore>;
  /** Slug affiché de la famille, pour chacune de ses variantes. */
  listedAs: Map<string, string>;
}

const cache = new WeakMap<LLMModel[], ScoredFamilies>();

function scoredFamilies(models: LLMModel[]): ScoredFamilies {
  let entry = cache.get(models);
  if (!entry) {
    const families = familyMeasurements(models);
    entry = {
      models: families.map(({ model }) => model),
      scores: benchSiftScores(families.map(({ scored }) => scored)),
      listedAs: new Map(families.flatMap(({ model, variants }) => variants.map((slug) => [slug, model.slug] as const))),
    };
    cache.set(models, entry);
  }
  return entry;
}

/** Le score de chaque famille du catalogue, sous le slug que les listes repliées affichent. */
export function benchSiftFamilyScores(models: LLMModel[]): Map<string, BenchSiftScore> {
  return scoredFamilies(models).scores;
}

/** Le score de la famille d'un modèle, quel que soit le niveau de raisonnement demandé. */
export function benchSiftStanding(models: LLMModel[], slug: string): BenchSiftScore | null {
  const { scores, listedAs } = scoredFamilies(models);
  return scores.get(listedAs.get(slug) ?? slug) ?? null;
}

export interface BenchSiftScoreRow {
  slug: string;
  name: string;
  creatorName: string;
  creatorSlug: string;
  iconUrl: string | null;
  score: number;
  parts: BenchSiftScorePart[];
}

export interface BenchSiftScoreData {
  rows: BenchSiftScoreRow[];
  /** Modèles mesurés par chaque source. */
  measured: Record<BenchSiftScoreSource, number>;
}

/** Le classement de la page du score : une ligne par famille, meilleur d'abord. */
export function benchSiftScoreData(catalog: LLMModel[]): BenchSiftScoreData {
  const { models, scores } = scoredFamilies(catalog);
  const rows = models.flatMap((model) => {
    const score = scores.get(model.slug);
    return score ? [{
      slug: model.slug,
      name: model.name,
      creatorName: model.model_creator.name,
      creatorSlug: model.model_creator.slug,
      iconUrl: model.provider_icon_url ?? null,
      score: score.score,
      parts: score.parts,
    }] : [];
  }).sort((a, b) => b.score - a.score || b.parts.length - a.parts.length || a.name.localeCompare(b.name));
  const measured = Object.fromEntries(BENCHSIFT_SCORE_SOURCES.map(({ key }) => [
    key,
    rows.filter((row) => row.parts.some((part) => part.key === key)).length,
  ])) as Record<BenchSiftScoreSource, number>;
  return { rows, measured };
}
