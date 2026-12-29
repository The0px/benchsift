import { BarChart3 } from "@/components/icons";
import { MetricBars, MetricBarsGrid, MIN_METRIC_BAR_ROWS } from "@/components/metric-bars";
import { DetailCard } from "@/components/model-detail/detail-primitives";
import { formatMoney, formatNumber, formatSpeed } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { LLMModel } from "@/lib/model-types";
import { textMetricValue } from "@/lib/model-metrics";
import { ModelMarker, seriesColor } from "./compared-model";

/** Les mesures principales des modèles comparés, en barres de leur couleur de série. */
export function ComparisonOverview({ models, benchsift }: { models: LLMModel[]; benchsift: Record<string, number> }) {
  const { t, lang } = useI18n();
  if (models.length < 2) return null;
  const measures: Array<{ key: string; title: string; better: "higher" | "lower"; value: (model: LLMModel) => number | null | undefined; format: (value: number) => string }> = [
    { key: "benchsift", title: t.nav.benchsiftScore, better: "higher", value: (model) => benchsift[model.slug], format: (value) => formatNumber(value, lang) },
    { key: "intelligence", title: t.card.intelligence, better: "higher", value: (model) => textMetricValue(model, "artificial_analysis_intelligence_index"), format: (value) => formatNumber(value, lang) },
    { key: "speed", title: t.detail.outputSpeed, better: "higher", value: (model) => model.median_output_tokens_per_second, format: (value) => formatSpeed(value, lang) },
    { key: "price", title: t.insight.pricePer1m, better: "lower", value: (model) => model.pricing.price_1m_blended_3_to_1, format: (value) => formatMoney(value, lang) },
    { key: "task", title: t.detail.costPerTask, better: "lower", value: (model) => model.intelligence_index_cost_per_task_usd, format: (value) => formatMoney(value, lang) },
  ];
  // Une mesure se dessine à partir de deux valeurs : sans aucune, la carte n'aurait que son titre.
  const drawn = measures.filter((measure) => models.filter((model) => Number.isFinite(measure.value(model) ?? Number.NaN)).length >= MIN_METRIC_BAR_ROWS);
  if (!drawn.length) return null;
  const charts = drawn.map((measure) => (
    <MetricBars
      key={measure.key}
      title={measure.title}
      better={measure.better}
      format={measure.format}
      rows={models.map((model, index) => ({
        key: model.slug,
        label: <><ModelMarker index={index} /><span className="min-w-0 truncate">{model.name}</span></>,
        value: measure.value(model),
        color: seriesColor(index),
        emphasis: true,
      }))}
    />
  ));
  return (
    <DetailCard icon={BarChart3} title={t.insight.overviewTitle} description={t.insight.overviewHint}>
      <MetricBarsGrid>{charts}</MetricBarsGrid>
    </DetailCard>
  );
}
