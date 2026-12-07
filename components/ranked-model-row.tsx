import { StealthBadge } from "./stealth-history";
import { CompareToggle } from "@/components/compare-toggle";
import { Brain, ImageIcon, Unlock } from "@/components/icons";
import { AccessRestrictionBadge } from "@/components/model-availability";
import { Link } from "@/components/link";
import { ModelProviderIcon } from "@/components/model-provider-icon";
import { CreatorName } from "@/components/creator-name";
import { useCompare } from "@/lib/compare-store";
import { formatMoney, formatNumber, formatPercent, formatSpeed, formatTokens } from "@/lib/format";
import type { HomeCatalogModel } from "@/lib/home-catalog";
import { useI18n, type Lang, type Translations } from "@/lib/i18n";
import {
  isLowestFirstRanking,
  isMediaRanking,
  normalRankingValue,
  rankingKind,
  type MediaRankingKey,
  type NormalRankingKey,
} from "@/lib/model-grid-logic";
import { getModelLogoKey } from "@/lib/provider-map";
import { cn } from "@/lib/utils";

/** Shared by the rows and their header so every column lines up. */
const ROW_GRID =
  "grid grid-cols-[1.75rem_2.25rem_minmax(0,1fr)_4.25rem_2.75rem] items-center gap-2 px-3 sm:grid-cols-[3rem_2.25rem_minmax(0,1fr)_5rem_2.75rem] sm:gap-3 sm:px-3 md:grid-cols-[3rem_2.25rem_minmax(0,1fr)_5.5rem_5.5rem_5.5rem_2.75rem] lg:grid-cols-[3rem_2.25rem_minmax(0,1fr)_6rem_6rem_6rem_6rem_2.75rem]";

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

/**
 * Empty cells standing before the ranked column, so every row keeps the same
 * columns and a ranking with fewer measures ends beside the compare button.
 */
function SpareColumns({ metric }: { metric: NormalRankingKey }) {
  const text = rankingKind(metric) === "text";
  const spare = SECONDARY_COLUMNS - secondaryMetrics(metric).length;
  return (
    <>
      {Array.from({ length: spare }, (_, index) => <span key={index} aria-hidden="true" className="hidden md:block" />)}
      {/* A context window is a measure of text models only. */}
      {!text && <span aria-hidden="true" className="hidden lg:block" />}
    </>
  );
}

function metricLabel(metric: NormalRankingKey, t: Translations): string {
  if (metric === "intelligence") return t.grid.ranking.general;
  if (metric === "price_asc") return t.grid.ranking.price;
  // Name the benchmark itself, so a score is never read as another methodology's.
  if (metric === "coding") return t.nav.frontierCode;
  if (metric === "math") return t.nav.frontierMath;
  if (metric === "arena" || metric === "image_arena" || metric === "video_arena") return t.nav.lmArena;
  if (metric === "arc_agi") return "ARC-AGI-2";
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
  if (metric === "coding" || metric === "math" || metric === "arc_agi") return formatPercent(value, lang);
  if (metric === "arena" || metric === "image_arena" || metric === "video_arena") return formatNumber(value, lang, 0);
  // An error rate of a few percent is told apart by its hundredths.
  if (metric === "stt") return formatPercent(value, lang, 2);
  if (metric === "voice" || metric === "voice_dynamics" || metric === "voice_agent") return formatPercent(value, lang);
  if (isMediaRanking(metric)) return formatNumber(value, lang, 0);
  return formatNumber(value, lang);
}

export function RankedListHeader({ metric }: { metric: NormalRankingKey }) {
  const { t } = useI18n();
  return (
    <div aria-hidden="true" className={cn(ROW_GRID, "hidden border-b py-2.5 text-xs font-medium text-muted-foreground md:grid")}>
      <span className="text-center">#</span>
      <span />
      <span>{t.grid.modelColumn}</span>
      <SpareColumns metric={metric} />
      <span className="text-right text-foreground">{primaryLabel(metric, t)}</span>
      {secondaryMetrics(metric).map((key) => <span key={key} className="text-right">{metricLabel(key, t)}</span>)}
      {rankingKind(metric) === "text" && <span className="hidden text-right lg:block">{t.grid.contextShort}</span>}
      <span />
    </div>
  );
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
    <span className="mt-1 flex flex-wrap gap-1">
      <AccessRestrictionBadge restriction={model.access_restriction} compact />
      {badges.map(({ key, label, icon: Icon }) => (
        <span
          key={key}
          className={cn(
            "inline-flex items-center gap-1 rounded border px-1.5 py-px text-[10px] font-medium leading-4",
            key === "new" ? "border-foreground/30 text-foreground" : "text-muted-foreground",
          )}
        >
          {Icon && <Icon aria-hidden="true" className="size-3" />}
          {label}
        </span>
      ))}
    </span>
  );
}

export function RankedModelRow({
  model,
  rank,
  metric,
  best,
}: {
  model: HomeCatalogModel;
  rank?: number;
  metric: NormalRankingKey;
  /** Top value of the ranking, for the bar under each score (scores and speed only). */
  best?: number | null;
}) {
  const { t, lang } = useI18n();
  const { isSelected } = useCompare();
  const selected = isSelected(model.slug);
  const text = rankingKind(metric) === "text";
  const rankedLabel = isMediaRanking(metric) ? `${metricLabel(metric, t)} · ${primaryLabel(metric, t)}` : metricLabel(metric, t);
  const primaryRaw = normalRankingValue(model, metric);
  const primaryValue = formatMetric(metric, primaryRaw, lang);
  // A price or an error rate ranks the lowest first, so a bar against the top value would read backwards.
  const share = !isLowestFirstRanking(metric) && best && primaryRaw != null ? Math.min(Math.max(primaryRaw / best, 0), 1) : null;

  return (
    <li
      value={rank}
      data-selected={selected ? "true" : undefined}
      className={cn(
        ROW_GRID,
        "min-h-16 border-b py-2 transition-colors duration-150 last:border-b-0 hover:bg-muted/40 data-[selected=true]:bg-primary/[0.04] sm:min-h-14",
      )}
    >
      <span
        className="text-center text-sm font-semibold tabular-nums text-muted-foreground sm:text-base"
        aria-label={rank == null ? t.stealth.unranked : t.grid.ranking.rank(rank)}
      >
        {rank == null ? "—" : rank}
      </span>

      <span className="flex size-9 items-center justify-center">
        <ModelProviderIcon provider={getModelLogoKey(model.slug, model.model_creator.slug)} size={32} iconUrl={model.provider_icon_url} />
      </span>

      <div className="min-w-0 py-1">
        <Link
          href={`/models/${model.slug}`}
          title={model.name}
          className="line-clamp-2 rounded-md break-words text-sm font-medium leading-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:block sm:truncate sm:text-[15px]"
        >
          {model.name}
        </Link>
        <span className="block text-xs text-muted-foreground sm:truncate">
          <CreatorName slug={model.model_creator.slug} name={model.model_creator.name} />
          {/* Phones hide the extra columns, so their values join the creator line. */}
          {secondaryMetrics(metric).map((key) => {
            const value = normalRankingValue(model, key);
            // An Elo or a share says nothing alone: beside another kind of ranking it keeps its name.
            const name = isMediaRanking(key) ? `${metricLabel(key, t)} ` : "";
            return value == null ? null : <span key={key} className="md:hidden"> · {name}{formatMetric(key, value, lang)}</span>;
          })}
        </span>
        <RowBadges model={model} />
        <StealthBadge model={model} />
      </div>

      <SpareColumns metric={metric} />
      <span
        className="flex flex-col items-end gap-1 text-right text-sm font-semibold tabular-nums tracking-tight sm:text-base"
        aria-label={`${rankedLabel}: ${primaryValue}`}
        title={rankedLabel}
      >
        {primaryValue}
        {share != null && (
          <span aria-hidden="true" className="h-1 w-full max-w-16 overflow-hidden rounded-full bg-muted">
            <span className="compare-bar block h-full w-full origin-left rounded-full bg-foreground/50" style={{ transform: `scaleX(${share})` }} />
          </span>
        )}
      </span>

      {secondaryMetrics(metric).map((key) => {
        const label = metricLabel(key, t);
        const value = formatMetric(key, normalRankingValue(model, key), lang);
        return (
          <span key={key} className="hidden text-right text-sm tabular-nums text-muted-foreground md:block" aria-label={`${label}: ${value}`}>
            {value}
          </span>
        );
      })}
      {text && (
        <span className="hidden text-right text-sm tabular-nums text-muted-foreground lg:block" aria-label={`${t.detail.contextWindow}: ${formatTokens(model.context_window_tokens, lang)}`}>
          {formatTokens(model.context_window_tokens, lang)}
        </span>
      )}

      <CompareToggle slug={model.slug} name={model.name} className="justify-self-end" />
    </li>
  );
}
