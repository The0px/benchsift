/*
 * Le score BenchSift : la place d'un modèle de texte dans plusieurs classements
 * indépendants, ramenée à une échelle commune. Ce n'est pas un benchmark : il
 * ne mesure rien lui-même, il résume des mesures publiées par d'autres.
 *
 * L'Intelligence Index, qui mesure de loin le plus de modèles, donne l'échelle :
 * le centile parmi tous ceux qu'il a mesurés (100 = premier, 0 = dernier). Une
 * autre source n'apporte qu'un ordre, lu au niveau des modèles qu'elle a
 * choisis : son k-ième modèle reçoit le k-ième meilleur centile d'entre eux.
 * Finir au milieu d'une liste de modèles récents ne vaut donc pas 50.
 *
 * Le score est la moyenne pondérée de ces centiles, tirée vers 50 par un poids
 * fixe : un modèle vu par une seule source ne passe pas devant un modèle
 * confirmé par plusieurs.
 */

/** Les classements combinés : chacun appartient à sa source, plus haut = meilleur. */
export const BENCHSIFT_SCORE_SOURCES = [
  // L'Intelligence Index agrège déjà une dizaine d'évaluations : il compte double.
  { key: "artificial_analysis_intelligence_index", weight: 2, source: "Artificial Analysis", href: "https://artificialanalysis.ai/" },
  { key: "lmarena_text", weight: 1, source: "Arena (LMArena)", href: "/benchmarks/lmarena" },
  { key: "frontiermath_tiers_1_3", weight: 1, source: "Epoch AI", href: "/benchmarks/frontiermath" },
  { key: "arc_agi_2", weight: 1, source: "ARC Prize Foundation", href: "/benchmarks/arc-agi" },
  { key: "vals_index_v2", weight: 1, source: "Vals AI", href: "/benchmarks/vals-ai" },
  { key: "epoch_gpqa_diamond", weight: 1, source: "Epoch AI", href: "/benchmarks/frontiermath" },
] as const;

export type BenchSiftScoreSource = (typeof BENCHSIFT_SCORE_SOURCES)[number]["key"];

/** Poids du point neutre (50) ajouté à chaque modèle. */
export const BENCHSIFT_PRIOR_WEIGHT = 1;
const NEUTRAL = 50;

/** La source dont l'échelle sert aux autres. */
const SCALE_SOURCE: BenchSiftScoreSource = "artificial_analysis_intelligence_index";
/** En dessous, trop peu de modèles communs pour situer une liste : la source garde son propre centile. */
const MIN_SHARED_MODELS = 10;

export interface BenchSiftScorePart {
  key: BenchSiftScoreSource;
  value: number;
  /** Rang du modèle dans la source ; les ex æquo partagent le leur. */
  place: number;
  /** Ce rang sur l'échelle commune, de 0 à 100. */
  percentile: number;
  /** Nombre de modèles mesurés par la source. */
  measured: number;
}

export interface BenchSiftScore {
  score: number;
  parts: BenchSiftScorePart[];
}

type Scored = { slug: string; evaluations?: Partial<Record<string, number | null | undefined>> | null };

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

type SourceRank = Omit<BenchSiftScorePart, "key">;

/** Centiles d'une source ; les ex æquo partagent la moyenne de leurs places. */
function percentiles(models: readonly Scored[], key: BenchSiftScoreSource): Map<string, SourceRank> {
  const measured = models.flatMap((model) => {
    const value = model.evaluations?.[key];
    return finite(value) ? [{ slug: model.slug, value }] : [];
  }).sort((a, b) => b.value - a.value);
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

/** Ramène les centiles d'une source au niveau, sur l'échelle commune, des modèles qu'elle a mesurés. */
function onCommonScale(ranks: Map<string, SourceRank>, scale: ReadonlyMap<string, SourceRank>): Map<string, SourceRank> {
  const levels = [...ranks.keys()].flatMap((slug) => scale.get(slug)?.percentile ?? []).sort((a, b) => a - b);
  if (levels.length < MIN_SHARED_MODELS) return ranks;
  return new Map([...ranks].map(([slug, rank]) => {
    const position = (rank.percentile / 100) * (levels.length - 1);
    const low = levels[Math.floor(position)];
    const high = levels[Math.ceil(position)];
    return [slug, { ...rank, percentile: low + (high - low) * (position % 1) }];
  }));
}

const cache = new WeakMap<readonly Scored[], Map<string, BenchSiftScore>>();

/** Le score de chaque modèle mesuré par au moins une source, par slug. */
export function benchSiftScores(models: readonly Scored[]): Map<string, BenchSiftScore> {
  const cached = cache.get(models);
  if (cached) return cached;
  const scale = percentiles(models, SCALE_SOURCE);
  const bySource = BENCHSIFT_SCORE_SOURCES.map((source) => ({
    source,
    ranks: source.key === SCALE_SOURCE ? scale : onCommonScale(percentiles(models, source.key), scale),
  }));
  const scores = new Map<string, BenchSiftScore>();
  for (const model of models) {
    const parts: BenchSiftScorePart[] = [];
    let total = BENCHSIFT_PRIOR_WEIGHT * NEUTRAL;
    let weight = BENCHSIFT_PRIOR_WEIGHT;
    for (const { source, ranks } of bySource) {
      const rank = ranks.get(model.slug);
      if (!rank) continue;
      parts.push({ key: source.key, ...rank });
      total += source.weight * rank.percentile;
      weight += source.weight;
    }
    if (parts.length) scores.set(model.slug, { score: Math.round((total / weight) * 10) / 10, parts });
  }
  cache.set(models, scores);
  return scores;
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

type RowModel = Scored & { name: string; model_creator: { name: string; slug: string }; provider_icon_url?: string | null };

/** Le classement de la page du score : une ligne par modèle affiché, meilleur d'abord. */
export function benchSiftScoreData(scored: readonly Scored[], shown: readonly RowModel[]): BenchSiftScoreData {
  const scores = benchSiftScores(scored);
  const rows = shown.flatMap((model) => {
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
    scored.filter((model) => finite(model.evaluations?.[key])).length,
  ])) as Record<BenchSiftScoreSource, number>;
  return { rows, measured };
}
