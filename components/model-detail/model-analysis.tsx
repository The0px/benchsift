import { useId } from "react";
import { formatMoney, formatSpeed } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { analysisLabel, placement, standing, type ModelAnalysis } from "@/lib/model-analysis";

/**
 * Two or three sentences of analysis under the model's header, in both levels
 * of detail: where it stands out, how its price and speed place it, and what
 * to take away. Written from ranks computed on the server.
 */
export function ModelAnalysisText({ name, analysis }: { name: string; analysis: ModelAnalysis | null }) {
  const { t, lang } = useI18n();
  const titleId = useId();
  if (!analysis) return null;
  const copy = t.seoContent.modelAnalysis;
  const level = standing(analysis);
  const placements = analysis.strengths.map(({ key, rank, total }) => ({ label: analysisLabel(key, t), rank, total }));
  const sentences = [
    copy.strengths(name, placements, placement(analysis)),
    copy.position({
      price: analysis.price && { ...analysis.price, value: formatMoney(analysis.price.value, lang) },
      speed: analysis.speed && { ...analysis.speed, value: formatSpeed(analysis.speed.value, lang) },
    }),
    copy.takeaway({
      standing: level,
      price: analysis.price?.third ?? null,
      // The verdict reads the Intelligence Index when the model has a score.
      area: analysis.overall ? analysisLabel("artificial_analysis_intelligence_index", t) : placements[0].label,
      openWeights: analysis.openWeights,
      popularRank: analysis.popularRank,
    }),
  ];
  return (
    <section aria-labelledby={titleId} className="max-w-4xl">
      <h2 id={titleId} className="sr-only">{copy.title}</h2>
      <p className="text-sm leading-6 text-muted-foreground text-pretty">{sentences.join(" ")}</p>
    </section>
  );
}
