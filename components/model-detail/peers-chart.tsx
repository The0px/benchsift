import { MetricBars, MetricBarsGrid } from "@/components/metric-bars";
import { BarChart3 } from "@/components/icons";
import { ModelProviderIcon } from "@/components/model-provider-icon";
import { formatMoney, formatNumber, formatSpeed } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { LLMModel } from "@/lib/model-types";
import type { SimilarModel } from "@/lib/model-insights";
import { textMetricValue } from "@/lib/model-metrics";
import { getModelLogoKey } from "@/lib/provider-map";
import { DetailCard } from "./detail-primitives";

interface Peer {
  slug: string;
  name: string;
  creatorSlug: string;
  iconUrl: string | null;
  intelligence: number | null;
  speed: number | null;
  price: number | null;
  self: boolean;
}

/** Le modèle à côté de ses voisins sur l'Intelligence Index : trois mesures, chacune triée du meilleur au moins bon. */
export function PeersChartCard({ model, similar }: { model: LLMModel; similar: SimilarModel[] }) {
  const { t, lang } = useI18n();
  if (similar.length === 0) return null;
  const peers: Peer[] = [
    {
      slug: model.slug,
      name: model.name,
      creatorSlug: model.model_creator.slug,
      iconUrl: model.provider_icon_url ?? null,
      intelligence: textMetricValue(model, "artificial_analysis_intelligence_index"),
      speed: model.median_output_tokens_per_second ?? null,
      price: model.pricing.price_1m_blended_3_to_1 ?? null,
      self: true,
    },
    ...similar.slice(0, 5).map((peer) => ({
      slug: peer.slug,
      name: peer.name,
      creatorSlug: peer.creatorSlug,
      iconUrl: peer.providerIconUrl,
      intelligence: peer.intelligence,
      speed: peer.speed,
      price: peer.price,
      self: false,
    })),
  ];
  const measures: Array<{ measure: "intelligence" | "speed" | "price"; title: string; better: "higher" | "lower"; format: (value: number) => string }> = [
    { measure: "intelligence", title: t.card.intelligence, better: "higher", format: (value) => formatNumber(value, lang) },
    { measure: "speed", title: t.detail.outputSpeed, better: "higher", format: (value) => formatSpeed(value, lang) },
    { measure: "price", title: t.insight.pricePer1m, better: "lower", format: (value) => formatMoney(value, lang) },
  ];
  return (
    <DetailCard icon={BarChart3} title={t.insight.peersTitle} description={t.insight.peersHint}>
      <MetricBarsGrid>
        {measures.map(({ measure, title, better, format }) =>
          peers[0][measure] == null ? null : (
            <MetricBars key={measure} title={title} better={better} format={format} rows={peers.map((peer) => ({
              key: peer.slug,
              label: <><ModelProviderIcon provider={getModelLogoKey(peer.slug, peer.creatorSlug)} iconUrl={peer.iconUrl} size={16} /><span className="min-w-0 truncate">{peer.name}</span></>,
              value: peer[measure],
              emphasis: peer.self,
              href: `/models/${peer.slug}`,
            }))} />
          ),
        )}
      </MetricBarsGrid>
    </DetailCard>
  );
}
