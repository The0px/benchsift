import { use, type ReactNode } from "react";
import { AudioLines, BookOpen, Boxes, Captions, DollarSign, ImageIcon, Info, Mic, Route, Type, Video, Zap, type RuneIcon } from "@/components/icons";
import { SourceLink } from "@/components/source-link";
import { Badge } from "@/components/ui/badge";
import type { LLMModel } from "@/lib/model-types";
import {
  formatDuration,
  formatMoney,
  formatNumber,
  formatParameters,
  formatSeconds,
  formatSpeed,
  formatTokens,
} from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { formatDate } from "@/lib/format";
import { hasPricingData, inputModalities, outputModalities } from "@/lib/model-metrics";
import type { MetricRank, ModelInsights } from "@/lib/model-insights";
import { modelKind } from "@/lib/model-kind";
import { Label, RankNote } from "./detail-primitives";

type Caps = Partial<LLMModel>;

/** The model's page adds to what the catalogue holds; a value it does not give leaves the catalogue's in place. */
function withCaps(model: LLMModel, caps: Caps): LLMModel {
  return { ...model, ...Object.fromEntries(Object.entries(caps).filter(([, value]) => value !== null && value !== undefined)) };
}

/** A specification line; rows whose value is missing are not rendered. */
interface Spec {
  key: string;
  label: string;
  hint?: string;
  value: ReactNode | null | undefined;
  rank?: MetricRank;
}

/**
 * Un groupe de la section « Prix et capacités » : titre à gauche, valeurs en
 * tuiles sur plusieurs colonnes. Les groupes se suivent dans un seul bloc plat.
 */
function SpecGroup({ icon: Icon, title, note, specs, after }: { icon: RuneIcon; title: string; note?: string; specs: Spec[]; after?: ReactNode }) {
  const shown = specs.filter((spec) => spec.value != null && spec.value !== false);
  if (shown.length === 0 && !after) return null;
  return (
    // Le filet du haut sépare deux groupes ; celui du premier glisse sous le bord du bloc, qui le masque.
    <section className="-mt-px grid gap-3 border-t px-5 py-4 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-8">
      <header className="flex items-start gap-2.5">
        <span className="icon-chip size-8" aria-hidden="true"><Icon className="size-4" /></span>
        <div className="min-w-0 pt-1">
          <h3 className="text-sm font-semibold tracking-tight">{title}</h3>
          {note && <p className="text-xs text-muted-foreground">{note}</p>}
        </div>
      </header>
      <div className="min-w-0">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 xl:grid-cols-4">
          {shown.map((spec) => (
            <div key={spec.key} className="min-w-0">
              <dt className="text-xs"><Label label={spec.label} tooltip={spec.hint} /></dt>
              <dd className="figure mt-0.5 text-sm font-semibold">{spec.value}</dd>
              {spec.rank && <dd><RankNote rank={spec.rank} /></dd>}
            </div>
          ))}
        </dl>
        {after}
      </div>
    </section>
  );
}

/** Formats a present value, or returns null so the row is skipped. */
function when<T>(value: T | null | undefined, format: (value: T) => ReactNode): ReactNode | null {
  return value == null ? null : format(value);
}

/** Every modality a source names, in reading order; one it names that is not listed here follows them. */
const MODALITY_ORDER = ["text", "image", "audio", "speech", "music", "video", "file", "transcription", "embeddings", "rerank", "decisions"];
const MODALITY_ICONS: Record<string, RuneIcon> = {
  text: Type,
  image: ImageIcon,
  audio: AudioLines,
  speech: Mic,
  music: AudioLines,
  video: Video,
  transcription: Captions,
  embeddings: Boxes,
  decisions: Route,
};

function orderedModalities(modalities: Set<string>): string[] {
  return [...modalities].sort((a, b) => (MODALITY_ORDER.indexOf(a) + 1 || 99) - (MODALITY_ORDER.indexOf(b) + 1 || 99) || a.localeCompare(b));
}

function ModalityBadges({ modalities }: { modalities: string[] }) {
  const { t } = useI18n();
  if (!modalities.length) return null;
  return (
    <span className="flex flex-wrap gap-1.5">
      {modalities.map((modality) => {
        const Icon = MODALITY_ICONS[modality];
        return (
          <span key={modality} className="inline-flex items-center gap-1 rounded-full border bg-muted px-2 py-0.5 text-xs font-normal">
            {Icon && <Icon aria-hidden="true" className="size-3.5" />}
            {t.creator.modalityLabels[modality] ?? modality}
          </span>
        );
      })}
    </span>
  );
}

/** Context, limits, parameters and modalities, merged from OpenRouter and the AA page. */
export function CapabilitiesCard({ promise, model }: { promise: Promise<Caps>; model: LLMModel }) {
  const { t, lang } = useI18n();
  const caps = withCaps(model, use(promise));
  const input = orderedModalities(inputModalities(caps));
  const output = orderedModalities(outputModalities(caps));
  const parameters = caps.openrouter_supported_parameters ?? [];
  const voices = caps.openrouter_supported_voices ?? [];
  const tokens = (value: number) => `${formatTokens(value, lang)} tokens`;

  const specs: Spec[] = [
    { key: "kind", label: t.detail.modelKind, value: t.modelKinds[modelKind(caps)] },
    { key: "context", label: t.detail.contextWindow, hint: t.glossary.contextWindow, value: when(caps.context_window_tokens, tokens) },
    // A source that writes 0 here gives no limit: a transcription has no completion tokens.
    { key: "max-output", label: t.detail.maxOutputTokens, value: when(caps.openrouter_max_completion_tokens || null, tokens) },
    { key: "expiry", label: t.detail.deprecationDate, value: caps.openrouter_expiration_date },
    { key: "cutoff", label: t.detail.knowledgeCutoff, hint: t.detail.knowledgeCutoffTooltip, value: caps.knowledge_cutoff },
    { key: "total", label: t.detail.totalParams, value: when(caps.total_parameters_b, (value) => formatParameters(value, lang)) },
    { key: "active", label: t.detail.activeParams, value: when(caps.active_parameters_b, (value) => formatParameters(value, lang)) },
    { key: "openness", label: t.detail.opennessIndex, hint: t.detail.opennessTooltip, value: when(caps.openness_index, (value) => `${formatNumber(value, lang, 0)} / 100`) },
    { key: "input", label: t.detail.inputModality, value: input.length ? <ModalityBadges modalities={input} /> : null },
    { key: "output", label: t.detail.outputModality, value: output.length ? <ModalityBadges modalities={output} /> : null },
    { key: "voices", label: t.detail.voices, value: when(voices.length || null, (count) => formatNumber(count, lang, 0)) },
  ];

  return (
    <SpecGroup
      icon={BookOpen}
      title={t.detail.capabilities}
      specs={specs}
      after={parameters.length > 0 && (
        <details className="group mt-3 text-sm">
          <summary className="inline-flex min-h-8 cursor-pointer list-none items-center gap-2 rounded-sm text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
            {t.detail.supportedParameters}
            <span className="figure text-foreground">{parameters.length}</span>
          </summary>
          <div className="mt-2 flex flex-wrap gap-1">
            {parameters.map((parameter) => (
              <Badge key={parameter} variant="secondary" className="text-[11px]">{parameter}</Badge>
            ))}
          </div>
        </details>
      )}
    />
  );
}

/**
 * The creator's own repository on Hugging Face: licence, use and upkeep, as
 * the Hub publishes them. Shown only for a repository verified as official.
 */
export function HuggingFaceCard({ promise, model }: { promise?: Promise<Caps>; model: LLMModel }) {
  const { t, lang } = useI18n();
  const caps = withCaps(model, promise ? use(promise) : {});
  if (caps.huggingface_official !== true || !caps.huggingface_id) return null;
  const count = (value: number) => formatNumber(value, lang, 0);
  const providers = caps.huggingface_inference_providers ?? [];
  const specs: Spec[] = [
    { key: "repository", label: t.detail.hub.repository, value: caps.huggingface_url ? <SourceLink href={caps.huggingface_url} label={caps.huggingface_id} verified={caps.huggingface_org_verified === true ? t.card.huggingfaceVerified : undefined} /> : caps.huggingface_id },
    { key: "license", label: t.detail.hub.license, value: caps.huggingface_license },
    { key: "task", label: t.detail.hub.task, value: caps.huggingface_pipeline_tag },
    { key: "library", label: t.detail.hub.library, value: caps.huggingface_library_name },
    { key: "downloads", label: t.detail.hub.downloads, hint: t.detail.hub.downloadsHint, value: when(caps.huggingface_downloads, count) },
    { key: "likes", label: t.detail.hub.likes, value: when(caps.huggingface_likes, count) },
    { key: "gated", label: t.detail.hub.gated, value: caps.huggingface_gated ? t.detail.hub.gatedYes : null },
    { key: "updated", label: t.detail.hub.updated, value: when(caps.huggingface_last_modified, (value) => formatDate(value, lang)) },
    { key: "providers", label: t.detail.hub.providers, value: providers.length ? providers.join(", ") : null },
  ];
  return (
    <SpecGroup icon={Boxes} title={t.card.huggingface} specs={specs} />
  );
}

export function PerformanceCard({ model, ranks }: { model: LLMModel; ranks: ModelInsights["ranks"] }) {
  const { t, lang } = useI18n();
  const seconds = (value: number) => formatSeconds(value, lang);
  const specs: Spec[] = [
    { key: "speed", label: t.detail.outputSpeed, hint: t.glossary.outputSpeed, value: when(model.median_output_tokens_per_second, (value) => formatSpeed(value, lang)), rank: ranks.speed },
    { key: "ttft", label: t.detail.ttft, hint: t.glossary.ttft, value: when(model.median_time_to_first_token_seconds, seconds), rank: ranks.ttft },
    { key: "first-answer", label: t.detail.firstAnswer, hint: t.glossary.firstAnswer, value: when(model.median_time_to_first_answer_token, seconds) },
    { key: "end-to-end", label: t.detail.endToEnd, hint: t.detail.endToEndTooltip, value: when(model.end_to_end_response_time_seconds, seconds) },
    { key: "time-per-task", label: t.detail.timePerTask, hint: t.glossary.timePerTask, value: when(model.time_per_task_seconds, (value) => formatDuration(value, lang)) },
    { key: "rank", label: t.detail.openrouterWeeklyRank, hint: t.glossary.openrouterRank, value: when(model.openrouter_weekly_rank, (value) => `#${value}`) },
  ];
  if (!specs.some((spec) => spec.value != null)) return null;
  return (
    <SpecGroup icon={Zap} title={t.detail.performance} specs={specs} />
  );
}

export function PricingCard({ model, ranks }: { model: LLMModel; ranks: ModelInsights["ranks"] }) {
  const { t, lang } = useI18n();
  if (!hasPricingData(model)) return null;
  const { pricing } = model;
  const money = (value: number) => formatMoney(value, lang);
  const unitPrices = pricing.openrouter_display_prices ?? [];

  // Media models are billed per unit (image, minute…); token prices do not apply to them.
  const specs: Spec[] = unitPrices.length
    ? unitPrices.map((row) => ({ key: `${row.label}-${row.unit}`, label: row.label, value: `${money(row.price)} ${row.unit}`.trim() }))
    : [
        // Input, output and blended stay visible as "—" when absent: they frame the other prices.
        { key: "input", label: t.detail.inputTokens, value: formatMoney(pricing.price_1m_input_tokens, lang) },
        { key: "output", label: t.detail.outputTokens, value: formatMoney(pricing.price_1m_output_tokens, lang) },
        { key: "cache-hit", label: t.detail.cacheHit, hint: t.detail.cacheHitTooltip, value: when(pricing.price_1m_cache_hit_tokens, money) },
        { key: "cache-write", label: t.detail.cacheWrite, value: when(pricing.price_1m_cache_write_tokens, money) },
        { key: "reasoning", label: t.detail.reasoningTokens, value: when(pricing.price_1m_reasoning_tokens, money) },
        { key: "web-search", label: t.detail.webSearch, value: when(pricing.price_web_search, (value) => `${money(value)} / op`) },
        { key: "blended", label: t.detail.blended, hint: t.detail.blendedTooltip, value: formatMoney(pricing.price_1m_blended_3_to_1, lang), rank: ranks.price },
        { key: "blended-721", label: t.detail.blended721, hint: t.detail.blended721Tooltip, value: when(pricing.price_1m_blended_7_2_1, money) },
      ];

  return (
    <SpecGroup
      icon={DollarSign}
      title={t.detail.pricing}
      note={unitPrices.length ? undefined : t.detail.pricePerMillion}
      specs={specs}
      after={pricing.price_source_url && (
        <p className="mt-3 text-xs text-muted-foreground">
          <SourceLink href={pricing.price_source_url} label={t.detail.creatorPrice} />
        </p>
      )}
    />
  );
}

/** Tokens and cost Artificial Analysis spent running its Intelligence Index. */
export function MetaEvalCard({ promise, model }: { promise: Promise<Caps>; model: LLMModel }) {
  const { t, lang } = useI18n();
  const caps = use(promise);
  const money = (value: number) => formatMoney(value, lang);
  const specs: Spec[] = [
    { key: "cost-per-task", label: t.detail.costPerTask, hint: t.detail.costPerTaskTooltip, value: when(model.intelligence_index_cost_per_task_usd ?? caps.intelligence_index_cost_per_task_usd, money) },
    { key: "tokens", label: t.detail.intelligenceTokens, hint: t.detail.intelligenceTokensTooltip, value: when(model.intelligence_index_tokens ?? caps.intelligence_index_tokens, (value) => formatTokens(value, lang)) },
    { key: "cost", label: t.detail.intelligenceCost, hint: t.detail.intelligenceCostTooltip, value: when(model.intelligence_index_cost_usd ?? caps.intelligence_index_cost_usd, money) },
  ];
  if (!specs.some((spec) => spec.value != null)) return null;
  return (
    <SpecGroup icon={Info} title={t.detail.metaInfo} specs={specs} />
  );
}
