import { StealthBadge } from "./stealth-history";
import { CompareToggle } from "@/components/compare-toggle";
import { Brain, ExternalLink, ImageIcon, Unlock } from "@/components/icons";
import { AccessRestrictionBadge } from "@/components/model-availability";
import { Link } from "@/components/link";
import { ModelProviderIcon } from "@/components/model-provider-icon";
import { CreatorName } from "@/components/creator-name";
import { useCompare } from "@/lib/compare-store";
import { formatMoney, formatNumber, formatPercent, formatSpeed, formatTokens } from "@/lib/format";
import type { HomeCatalogModel } from "@/lib/home-catalog";
import { useI18n, type Lang, type Translations } from "@/lib/i18n";
import {
  isComputerUseRanking,
  isLowestFirstRanking,
  isMediaRanking,
  normalRankingValue,
  rankingKind,
  type MediaRankingKey,
  type NormalRankingKey,
} from "@/lib/model-grid-logic";
import { AA_TRUSTED_ACCESS_ARTICLE, accessProgram } from "@/lib/model-availability";
import { getModelLogoKey } from "@/lib/provider-map";
import { cn } from "@/lib/utils";
import { TopChart } from "@/components/top-chart";

/** Context columns that sit beside the ranked metric on wider screens. */
const SECONDARY_POOL: NormalRankingKey[] = ["intelligence", "price_asc", "speed"];
const SECONDARY_COLUMNS = 2;

/**
 * Measures of the same models that sit beside an image, video or speech
 * ranking. A voice that reads and a model that transcribes share none.
 */
const MEDIA_COMPANIONS: Record<MediaRankingKey, NormalRankingKey[]> = {
  image: ["image_editing"],
  image_editing: ["image"],
  video: ["image_to_video"],
  image_to_video: ["video"],
  tts: [],
  stt: [],
  voice: ["voice_dynamics", "voice_agent"],
  voice_dynamics: ["voice", "voice_agent"],
  voice_agent: ["voice", "voice_dynamics"],
};

/** Text rankings sit beside intelligence, price and speed, which other kinds of model do not have. */
function secondaryMetrics(primary: NormalRankingKey): NormalRankingKey[] {
  if (isMediaRanking(primary)) return MEDIA_COMPANIONS[primary];
  return SECONDARY_POOL.filter((key) => key !== primary).slice(0, SECONDARY_COLUMNS);
}

function metricLabel(metric: NormalRankingKey, t: Translations): string {
  if (metric === "intelligence") return t.nav.benchsiftScore;
  if (metric === "price_asc") return t.grid.ranking.price;
  // Name the benchmark itself, so a score is never read as another methodology's.
  if (metric === "coding") return t.nav.frontierCode;
  if (metric === "math") return t.nav.frontierMath;
  if (isComputerUseRanking(metric)) return t.grid.ranking.computerUse[metric];
  return t.grid.ranking[metric];
}

/** Heading of the ranked column: an image, video or speech ranking names its measure. */
function primaryLabel(metric: NormalRankingKey, t: Translations): string {
  if (!isMediaRanking(metric)) return metricLabel(metric, t);
  const measures = t.grid.ranking.measures;
  return metric === "stt" || metric === "voice" || metric === "voice_dynamics" || metric === "voice_agent"
    ? measures[metric]
    : measures.elo;
}

function formatMetric(metric: NormalRankingKey, value: number | null, lang: Lang): string {
  if (metric === "speed") return formatSpeed(value, lang);
  if (metric === "price_asc") return formatMoney(value, lang);
  if (metric === "cyber") return formatPercent(value == null ? null : value / 100, lang);
  if (metric === "coding" || metric === "math" || isComputerUseRanking(metric)) return formatPercent(value, lang);
  // An error rate of a few percent is told apart by its hundredths.
  if (metric === "stt") return formatPercent(value, lang, 2);
  if (metric === "voice" || metric === "voice_dynamics" || metric === "voice_agent") return formatPercent(value, lang);
  if (isMediaRanking(metric)) return formatNumber(value, lang, 0);
  return formatNumber(value, lang);
}

const NEW_MODEL_DAYS = 30;

/** Short facts under a model name: open weights, reasoning, recent release. */
function RowBadges({ model }: { model: HomeCatalogModel }) {
  const { t } = useI18n();
  const released = model.release_date ? Date.parse(model.release_date) : Number.NaN;
  // Same rule as the Advanced cards; server and client agree except within
  // seconds of the 30-day boundary.
  const isNew = Number.isFinite(released) && Date.now() - released <= NEW_MODEL_DAYS * 86_400_000;
  const badges = [
    isNew && { key: "new", label: t.card.newBadge, icon: null },
    model.reasoning_model && { key: "reasoning", label: t.detail.reasoning, icon: Brain },
    model.is_open_weights && { key: "open", label: t.card.openWeightsBadge, icon: Unlock },
    model.has_examples && { key: "examples", label: t.card.examplesBadge, icon: ImageIcon },
  ].filter(Boolean) as Array<{ key: string; label: string; icon: typeof Brain | null }>;
  if (!badges.length && !model.access_restriction) return null;
  return (
    <span className="flex flex-wrap items-center gap-1 text-[11px] leading-4 text-muted-foreground">
      <AccessRestrictionBadge restriction={model.access_restriction} compact />
      {badges.map(({ key, label, icon: Icon }) => (
        <span key={key} className={cn("inline-flex items-center gap-1 rounded-full bg-muted px-1.5 py-px", key === "new" && "bg-chart-1-soft font-medium text-[color:var(--link)]")}>
          {Icon && <Icon aria-hidden="true" className="size-3" />}
          {label}
        </span>
      ))}
    </span>
  );
}

/**
 * Un modèle du classement en carte : son rang, qui il est, la mesure classée en
 * grand avec sa jauge, puis deux mesures voisines et le contexte.
 */
export function RankedModelCard({
  model,
  rank,
  metric,
  best,
}: {
  model: HomeCatalogModel;
  rank?: number;
  metric: NormalRankingKey;
  /** Top value of the ranking, for the gauge under the score (scores and speed only). */
  best?: number | null;
}) {
  const { t, lang } = useI18n();
  const { isSelected } = useCompare();
  const selected = isSelected(model.slug);
  const text = rankingKind(metric) === "text";
  const rankedLabel = primaryLabel(metric, t);
  const primaryRaw = normalRankingValue(model, metric);
  const primaryValue = formatMetric(metric, primaryRaw, lang);
  // A price or an error rate ranks the lowest first, so a gauge against the top value would read backwards.
  const share = !isLowestFirstRanking(metric) && best && primaryRaw != null ? Math.min(Math.max(primaryRaw / best, 0), 1) : null;
  const facts = [
    ...secondaryMetrics(metric).map((key) => ({ key, label: metricLabel(key, t), value: formatMetric(key, normalRankingValue(model, key), lang) })),
    ...(text ? [{ key: "context", label: t.grid.contextShort, value: formatTokens(model.context_window_tokens, lang) }] : []),
  ];

  return (
    <li
      value={rank}
      data-selected={selected ? "true" : undefined}
      className="surface group relative flex min-w-0 flex-col p-4 transition-[border-color,box-shadow] duration-150 hover:border-foreground/20 hover:shadow-[0_8px_24px_-12px_rgb(15_17_21/0.25)] data-[selected=true]:border-[color:var(--chart-1)] sm:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            "figure inline-flex h-7 min-w-7 items-center justify-center rounded-full px-2 text-xs font-semibold",
            rank != null && rank <= 3 ? "bg-chart-1-soft text-[color:var(--link)]" : "bg-muted text-muted-foreground",
          )}
          data-podium={rank != null && rank <= 3 ? rank : undefined}
          aria-label={rank == null ? t.stealth.unranked : t.grid.ranking.rank(rank)}
        >
          {rank == null ? "—" : `#${rank}`}
        </span>
        <CompareToggle slug={model.slug} name={model.name} kind={model.kind ?? "text"} className="relative z-10" />
      </div>

      <div className="mt-3 flex min-w-0 items-center gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-border/70 bg-background">
          <ModelProviderIcon provider={getModelLogoKey(model.slug, model.model_creator.slug)} size={26} iconUrl={model.provider_icon_url} />
        </span>
        <div className="min-w-0">
          <Link
            href={`/models/${model.slug}`}
            title={model.name}
            className="line-clamp-2 rounded-md break-words text-[15px] font-semibold leading-5 after:absolute after:inset-0 after:rounded-[inherit] group-hover:text-[color:var(--link)] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {model.name}
          </Link>
          <p className="relative z-10 mt-0.5 w-fit max-w-full truncate text-xs text-muted-foreground">
            <CreatorName slug={model.model_creator.slug} name={model.model_creator.name} />
          </p>
        </div>
      </div>

      <div className="mt-4" aria-label={`${rankedLabel}: ${primaryValue}`}>
        <p className="text-xs text-muted-foreground">{rankedLabel}</p>
        <p className="figure mt-0.5 text-3xl font-semibold tracking-tight">{primaryValue}</p>
        {share != null && (
          <span aria-hidden="true" className="mt-2 block h-2 overflow-hidden rounded-full bg-muted">
            <span className="compare-bar block h-full w-full origin-left rounded-full bg-chart-1" style={{ transform: `scaleX(${share})` }} />
          </span>
        )}
      </div>

      <div className="mt-3 mb-4 min-h-5"><RowBadges model={model} /><StealthBadge model={model} /></div>

      {facts.length > 0 && (
        <dl className="mt-auto grid gap-px overflow-hidden rounded-xl border border-border/60 bg-border/60 pt-0" style={{ gridTemplateColumns: `repeat(${facts.length}, minmax(0, 1fr))` }}>
          {facts.map((fact) => (
            <div key={fact.key} className="min-w-0 bg-card px-3 py-2">
              <dt className="truncate text-[11px] text-muted-foreground" title={fact.label}>{fact.label}</dt>
              <dd className={cn("figure mt-0.5 truncate text-sm font-medium", fact.value === "—" && "text-muted-foreground")}>{fact.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </li>
  );
}

/** Le top 10 du classement affiché, en colonnes, au-dessus de la liste. */
export function RankingTopChart({ rows, metric }: { rows: Array<{ model: HomeCatalogModel; rank?: number }>; metric: NormalRankingKey }) {
  const { t, lang } = useI18n();
  const entries = rows
    .filter((row) => row.rank != null)
    .slice(0, 10)
    .flatMap(({ model }) => {
      const value = normalRankingValue(model, metric);
      return value == null ? [] : [{ slug: model.slug, name: model.name, creatorSlug: model.model_creator.slug, iconUrl: model.provider_icon_url ?? null, value }];
    });
  const title = `${primaryLabel(metric, t)} · ${t.insight.topTen}`;
  return (
    <TopChart
      title={title}
      label={title}
      note={isLowestFirstRanking(metric) ? t.insight.lowerIsBetter : undefined}
      entries={entries}
      format={(value) => formatMetric(metric, value, lang)}
    />
  );
}

/**
 * Un modèle à part : son créateur en réserve l'accès. Il n'est pas classé ;
 * la carte dit pourquoi il est à part, d'où vient l'information, et ce que
 * des sources indépendantes en ont déjà mesuré.
 */
export function SpecialModelCard({ model }: { model: HomeCatalogModel }) {
  const { t, lang } = useI18n();
  const { isSelected } = useCompare();
  const restriction = model.access_restriction ?? null;
  const trusted = restriction === "trusted_access";
  const program = trusted ? null : accessProgram(model.slug);
  const reason = trusted
    ? t.glossary.trustedAccess
    : program
      ? t.detail.accessPrograms[program.id].description
      : restriction === "limited_access" ? t.glossary.limitedAccess : t.glossary.notPublic;
  const source = trusted
    ? { href: AA_TRUSTED_ACCESS_ARTICLE, label: t.detail.trustedAccessSource }
    : program ? { href: program.article[lang], label: t.detail.accessPrograms[program.id].source } : null;
  const facts = (["intelligence", "price_asc", "speed"] as const).map((key) => ({ key, label: metricLabel(key, t), value: formatMetric(key, normalRankingValue(model, key), lang) }));

  return (
    <li
      data-selected={isSelected(model.slug) ? "true" : undefined}
      className="surface group relative flex min-w-0 flex-col p-4 transition-[border-color,box-shadow] duration-150 hover:border-foreground/20 hover:shadow-[0_8px_24px_-12px_rgb(15_17_21/0.25)] data-[selected=true]:border-[color:var(--chart-1)] sm:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <AccessRestrictionBadge restriction={restriction} />
        <CompareToggle slug={model.slug} name={model.name} kind={model.kind ?? "text"} className="relative z-10" />
      </div>

      <div className="mt-3 flex min-w-0 items-center gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-border/70 bg-background">
          <ModelProviderIcon provider={getModelLogoKey(model.slug, model.model_creator.slug)} size={26} iconUrl={model.provider_icon_url} />
        </span>
        <div className="min-w-0">
          <Link
            href={`/models/${model.slug}`}
            title={model.name}
            className="line-clamp-2 rounded-md break-words text-[15px] font-semibold leading-5 after:absolute after:inset-0 after:rounded-[inherit] group-hover:text-[color:var(--link)] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {model.name}
          </Link>
          <p className="relative z-10 mt-0.5 w-fit max-w-full truncate text-xs text-muted-foreground">
            <CreatorName slug={model.model_creator.slug} name={model.model_creator.name} />
          </p>
        </div>
      </div>

      <p className="mt-4 text-sm leading-6 text-muted-foreground">{reason}</p>
      {source && (
        <a href={source.href} target="_blank" rel="noopener noreferrer" className="relative z-10 mt-2 inline-flex w-fit items-center gap-1 rounded-sm text-xs font-medium underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {source.label}
          <ExternalLink aria-hidden="true" className="size-3" />
        </a>
      )}

      {/* Le bloc des chiffres descend au bas de la carte, jamais collé au lien qui le précède. */}
      <div className="mt-auto pt-4">
        <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-border/60 bg-border/60">
          {facts.map((fact) => (
            <div key={fact.key} className="min-w-0 bg-card px-3 py-2">
              <dt className="truncate text-[11px] text-muted-foreground" title={fact.label}>{fact.label}</dt>
              <dd className={cn("figure mt-0.5 truncate text-sm font-medium", fact.value === "—" && "text-muted-foreground")}>{fact.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </li>
  );
}
