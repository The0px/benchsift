import { Suspense, use } from "react";
import { useNavigate } from "@tanstack/react-router";
import { StealthBadge } from "@/components/stealth-history";
import { BookOpen, Brain, CircleDollarSign, GitCompareArrows, Lock, Unlock, Check, Zap } from "@/components/icons";
import { DistributionStrip } from "./distribution-strip";
import { InfoTip } from "@/components/info-tip";
import { ModelAvailabilityBadge } from "@/components/model-availability";
import { ModelProviderIcon } from "@/components/model-provider-icon";
import { CreatorName } from "@/components/creator-name";
import { SourceLink } from "@/components/source-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { LLMModel } from "@/lib/model-types";
import { useCompare } from "@/lib/compare-store";
import { formatDate, formatMoney, formatNumber, formatSpeed, formatTokens } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { modelAccessRestriction } from "@/lib/model-availability";
import { isOpenWeightsModel, textMetricValue } from "@/lib/model-metrics";
import type { DistributedMetric, FamilyPoint, MetricRank, ModelInsights, RankedMetric } from "@/lib/model-insights";
import type { ModelReasoningVariantOption } from "@/lib/model-reasoning";
import { modelKind } from "@/lib/model-kind";
import { AnnouncementSummary } from "./announced-figures";
import { getModelLogoKey } from "@/lib/provider-map";
import { RankNote } from "./detail-primitives";
import { ReasoningLevelPicker } from "./reasoning-levels";

type Caps = Partial<LLMModel>;

/**
 * Reasoning and weights, as every list of the site tells them
 * (`isOpenWeightsModel`): the catalogue's own evidence shows at once, and the
 * model's page, read after it, can only add to it.
 */
function TraitBadges({ model }: { model: Caps }) {
  const { t } = useI18n();
  const open = isOpenWeightsModel(model);
  return (
    <>
      {model.reasoning_model && <Badge variant="secondary"><Brain data-icon="inline-start" />{t.detail.reasoning}</Badge>}
      {open && <Badge variant="outline"><Unlock data-icon="inline-start" />{t.detail.openWeights}</Badge>}
      {!open && model.is_open_weights === false && <Badge variant="outline" className="text-muted-foreground"><Lock data-icon="inline-start" />{t.detail.closedWeights}</Badge>}
    </>
  );
}

function ScrapedBadges({ promise, model, restricted }: { promise: Promise<Caps>; model: LLMModel; restricted: boolean }) {
  const caps = use(promise);
  const known = Object.fromEntries(Object.entries(caps).filter(([, value]) => value !== null && value !== undefined));
  return (
    <>
      {!restricted && <ModelAvailabilityBadge model={{ availability_status: caps.availability_status }} />}
      <TraitBadges model={{ ...model, ...known, is_open_weights: model.is_open_weights === true ? true : caps.is_open_weights ?? model.is_open_weights }} />
    </>
  );
}

/** The official repository, from the catalogue or from what the page streams after it. */
function HuggingFaceLink({ model, label, verified }: { model: Caps; label: string; verified: string }) {
  return model.huggingface_official === true && model.huggingface_url
    ? <SourceLink href={model.huggingface_url} label={label} verified={model.huggingface_org_verified === true ? verified : undefined} />
    : null;
}

function StreamedHuggingFaceLink({ promise, model, label, verified }: { promise: Promise<Caps>; model: Caps; label: string; verified: string }) {
  const caps = use(promise);
  const known = Object.fromEntries(Object.entries(caps).filter(([, value]) => value != null));
  return <HuggingFaceLink model={{ ...model, ...known }} label={label} verified={verified} />;
}

/** The handful of figures most people look for first, when they are published. */
function KeyFigures({ model, ranks, distributions, exclude }: { model: LLMModel; ranks: ModelInsights["ranks"]; distributions: ModelInsights["distributions"]; exclude?: ReadonlySet<string> }) {
  const { t, lang } = useI18n();
  const unitPrice = model.pricing.openrouter_display_prices?.find((row) => row.kind === "unit");
  const figures: Array<{ key: string; label: string; hint?: string; value: number | null | undefined; format: (value: number) => string; rank?: RankedMetric }> = [
    { key: "intelligence", label: t.card.intelligence, hint: t.glossary.intelligence, value: textMetricValue(model, "artificial_analysis_intelligence_index"), format: (v) => formatNumber(v, lang), rank: "artificial_analysis_intelligence_index" },
    { key: "coding", label: t.card.coding, hint: t.glossary.coding, value: textMetricValue(model, "artificial_analysis_coding_index"), format: (v) => formatNumber(v, lang), rank: "artificial_analysis_coding_index" },
    { key: "speed", label: t.detail.outputSpeed, hint: t.glossary.outputSpeed, value: model.median_output_tokens_per_second, format: (v) => formatSpeed(v, lang), rank: "speed" },
    unitPrice
      ? { key: "price", label: unitPrice.label, value: unitPrice.price, format: (v) => `${formatMoney(v, lang)} ${unitPrice.unit}` }
      : { key: "price", label: t.card.price1m, hint: t.detail.blendedTooltip, value: model.pricing.price_1m_blended_3_to_1, format: (v) => formatMoney(v, lang), rank: "price" },
    { key: "task", label: t.detail.costPerTask, hint: t.detail.costPerTaskTooltip, value: model.intelligence_index_cost_per_task_usd ?? null, format: (v) => formatMoney(v, lang), rank: "cost_per_task" },
  ];
  const shown = figures.filter((figure) => figure.value != null && !exclude?.has(figure.key));
  if (!shown.length) return null;
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]">
      {shown.map((figure) => {
        const rank: MetricRank | undefined = figure.rank ? ranks[figure.rank] : undefined;
        const distribution = figure.rank ? distributions[figure.rank as DistributedMetric] : undefined;
        return (
          <div key={figure.key} className="surface flex min-w-0 flex-col px-4 py-3.5">
            <dt className="flex items-center gap-1 text-xs text-muted-foreground">
              <span className="line-clamp-2">{figure.label}</span>
              {figure.hint && <InfoTip label={`${t.glossary.infoLabel} · ${figure.label}`} content={figure.hint} />}
            </dt>
            <dd className="figure mt-1.5 text-2xl font-semibold tracking-tight [overflow-wrap:anywhere]">{figure.format(figure.value!)}</dd>
            {rank && <dd className="pt-0.5"><RankNote rank={rank} /></dd>}
            {distribution && rank && (
              <dd className="mt-auto pt-3">
                <DistributionStrip distribution={distribution} minLabel={figure.format(distribution.min)} maxLabel={figure.format(distribution.max)} label={t.insight.distribution(rank.total)} />
              </dd>
            )}
          </div>
        );
      })}
    </dl>
  );
}

/** Fewer ranked models than this and "half of the models" says nothing. */
const PLAIN_MIN_RANKED = 10;

/**
 * What the model is like in plain words, read from its ranks.
 * Top tenth, first half or second half of the models measured; the figure and
 * the rank stay underneath for whoever wants them.
 */
function plainFigures(model: LLMModel, ranks: ModelInsights["ranks"]) {
  const perToken = model.pricing.price_1m_blended_3_to_1 != null && ranks.price;
  const figures: Array<{ key: "quality" | "speed" | "price" | "context"; metric: DistributedMetric; value: number | null | undefined; rank: MetricRank | undefined }> = [
    { key: "quality", metric: "artificial_analysis_intelligence_index", value: textMetricValue(model, "artificial_analysis_intelligence_index"), rank: ranks.artificial_analysis_intelligence_index },
    { key: "speed", metric: "speed", value: model.median_output_tokens_per_second, rank: ranks.speed },
    // A model with no price per token is read by what a task costs to run.
    perToken
      ? { key: "price", metric: "price", value: model.pricing.price_1m_blended_3_to_1, rank: ranks.price }
      : { key: "price", metric: "cost_per_task", value: model.intelligence_index_cost_per_task_usd, rank: ranks.cost_per_task },
    // Ce qu'il peut lire d'un coup : la fenêtre de contexte ne dit quelque chose que d'un modèle de texte.
    { key: "context", metric: "context", value: modelKind(model) === "text" ? model.context_window_tokens : null, rank: ranks.context },
  ];
  return figures.flatMap(({ key, metric, value, rank }) => (value != null && rank && rank.total >= PLAIN_MIN_RANKED ? [{ key, metric, value, rank }] : []));
}

/** Les chiffres de la grille que ceux racontés au-dessus montrent déjà : ni doublon, ni chiffre perdu. */
function shownAbove(plain: ReturnType<typeof plainFigures>, model: LLMModel): ReadonlySet<string> {
  // Avec un prix à l'unité, la grille montre ce prix-là, que le prix au token raconté au-dessus ne remplace pas.
  const unitPrice = model.pricing.openrouter_display_prices?.some((row) => row.kind === "unit") === true;
  return new Set(plain.flatMap(({ key, metric }) =>
    key === "quality" ? ["intelligence"]
      : key === "speed" ? ["speed"]
      : metric === "cost_per_task" ? ["task"]
      : metric === "price" && !unitPrice ? ["price"]
      : []));
}

const PLAIN_ICONS = { quality: Brain, speed: Zap, price: CircleDollarSign, context: BookOpen } as const;

function PlainFigures({ figures, distributions }: { figures: ReturnType<typeof plainFigures>; distributions: ModelInsights["distributions"] }) {
  const { t, lang } = useI18n();
  const format = (metric: DistributedMetric, value: number) =>
    metric === "speed" ? formatSpeed(value, lang) : metric === "artificial_analysis_intelligence_index" ? formatNumber(value, lang) : metric === "context" ? `${formatTokens(value, lang)} tokens` : formatMoney(value, lang);
  return (
    <dl className="grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(14rem,1fr))]">
      {figures.map(({ key, metric, value, rank }) => {
        const copy = t.detail.plain[key];
        const verdict = rank.rank <= Math.max(1, Math.ceil(rank.total / 10)) ? copy.top : rank.rank <= rank.total / 2 ? copy.upper : copy.lower;
        const distribution = distributions[metric];
        const Icon = PLAIN_ICONS[key];
        return (
          <div key={key} className="surface flex min-w-0 flex-col p-4">
            <dt className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="icon-chip size-7" aria-hidden="true"><Icon className="size-4" /></span>
              <span>{copy.label}</span>
              <InfoTip label={`${t.glossary.infoLabel} · ${copy.label}`} content={copy.hint} />
            </dt>
            <dd className="mt-3 text-lg font-semibold leading-snug tracking-tight">{verdict}</dd>
            <dd className="mt-0.5 flex items-baseline gap-2 text-sm text-muted-foreground">
              <span className="figure font-medium text-foreground">{format(metric, value)}</span>
              <RankNote rank={rank} />
            </dd>
            {distribution && (
              <dd className="mt-auto pt-4">
                <DistributionStrip distribution={distribution} minLabel={format(metric, distribution.min)} maxLabel={format(metric, distribution.max)} label={t.insight.distribution(rank.total)} />
              </dd>
            )}
          </div>
        );
      })}
    </dl>
  );
}

function splitTitle(familyName: string): { title: string; qualifier: string | null } {
  // Long configuration names keep the parenthesised qualifier on its own line.
  const start = familyName.length > 52 ? familyName.indexOf(" (") : -1;
  if (start <= 0) return { title: familyName, qualifier: null };
  const qualifier = familyName.slice(start + 2, familyName.endsWith(")") ? -1 : undefined);
  return { title: familyName.slice(0, start), qualifier };
}

export function ModelHero({
  model,
  familyName,
  variants,
  points,
  ranks,
  distributions,
  capabilitiesPromise,
}: {
  model: LLMModel;
  familyName: string;
  variants: ModelReasoningVariantOption[];
  points: FamilyPoint[];
  ranks: ModelInsights["ranks"];
  distributions: ModelInsights["distributions"];
  capabilitiesPromise?: Promise<Caps>;
}) {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const { replace, isSelected, isFull, selected, accepts, kind: comparedKind } = useCompare();
  const inComparison = isSelected(model.slug);
  const kind = modelKind(model);
  const otherKind = !inComparison && !accepts(kind);
  const blocked = !inComparison && (isFull || otherKind);
  const blockedHint = otherKind && comparedKind ? t.compare.otherKind(t.modelKinds[comparedKind]) : isFull ? t.compare.maxReached : undefined;
  const { title, qualifier } = splitTitle(familyName);
  const plain = plainFigures(model, ranks);

  function openComparison() {
    const next = inComparison ? selected : [...selected, model.slug];
    replace(next, kind);
    void navigate({ to: "/compare", search: next.length ? { models: next.join(",") } : {} });
  }

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="flex min-w-0 flex-1 items-start gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center surface">
            <ModelProviderIcon provider={getModelLogoKey(model.slug, model.model_creator.slug)} size={34} iconUrl={model.provider_icon_url} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm text-muted-foreground"><CreatorName slug={model.model_creator.slug} name={model.model_creator.name} markSize={16} /></p>
            <h1 className="mt-0.5 text-balance break-words text-3xl font-semibold leading-tight sm:text-4xl">{title}</h1>
            {qualifier && <p className="mt-1 text-sm leading-5 text-muted-foreground">{qualifier}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {model.release_date && formatDate(model.release_date, lang) !== "—" && (
                <Badge variant="secondary" title={t.detail.releaseDate}>
                  <time dateTime={model.release_date}>{formatDate(model.release_date, lang)}</time>
                </Badge>
              )}
              {kind !== "text" && <Badge variant="secondary">{t.modelKinds[kind]}</Badge>}
              <ModelAvailabilityBadge model={model} />
              <StealthBadge model={model} />
              {capabilitiesPromise ? (
                <Suspense fallback={<TraitBadges model={model} />}>
                  <ScrapedBadges promise={capabilitiesPromise} model={model} restricted={modelAccessRestriction(model) !== null} />
                </Suspense>
              ) : <TraitBadges model={model} />}
              {/* Where the figures come from is for Advanced; `contents` keeps the links in the row of badges. */}
              <span className="contents">
                {model.models_dev_url && <SourceLink href={model.models_dev_url} label="Models.dev" />}
                {capabilitiesPromise ? (
                  <Suspense fallback={<HuggingFaceLink model={model} label={t.card.huggingface} verified={t.card.huggingfaceVerified} />}>
                    <StreamedHuggingFaceLink promise={capabilitiesPromise} model={model} label={t.card.huggingface} verified={t.card.huggingfaceVerified} />
                  </Suspense>
                ) : <HuggingFaceLink model={model} label={t.card.huggingface} verified={t.card.huggingfaceVerified} />}
              </span>
            </div>
          </div>
        </div>
        <Button
          variant={inComparison ? "default" : "outline"}
          disabled={blocked}
          title={blocked ? blockedHint : undefined}
          onClick={openComparison}
          size="control"
          className="touch-target w-full sm:w-auto"
        >
          {inComparison ? <Check data-icon="inline-start" /> : <GitCompareArrows data-icon="inline-start" />}
          {!inComparison && isFull ? t.compare.maxReached : t.compare.compare}
        </Button>
      </div>

      {plain.length > 0 ? <PlainFigures figures={plain} distributions={distributions} /> : <AnnouncementSummary model={model} />}
      {/* Les chiffres racontés au-dessus ne se répètent pas dans la grille. */}
      <KeyFigures model={model} ranks={ranks} distributions={distributions} exclude={shownAbove(plain, model)} />

      {variants.length > 1 && <ReasoningLevelPicker variants={variants} points={points} currentSlug={model.slug} />}
    </section>
  );
}
