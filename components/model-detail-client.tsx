import { Suspense, use, useState } from "react";
import {
  AAIndicesCard,
  CapabilityIndexesCard,
  CyberIndexCard,
  DecisionIndexCard,
  ExtraBenchmarks,
  LeaderboardScoresCard,
  MediaBenchmarksCard,
  NoBenchmarksCard,
  NoBenchmarksUnlessDecision,
  OtherBenchmarksCard,
  StandardBenchmarksCard,
} from "@/components/model-detail/benchmark-sections";
import { ModelExamplesCard } from "@/components/model-detail/model-examples";
import { ModelAnalysisText } from "@/components/model-detail/model-analysis";
import { ModelHero } from "@/components/model-detail/model-hero";
import { ModelSummary } from "@/components/model-detail/model-summary";
import { ReasoningLevelsCard, reasoningVariantLabel } from "@/components/model-detail/reasoning-levels";
import { SimilarModelsCard } from "@/components/model-detail/similar-models";
import { CapabilitiesCard, HuggingFaceCard, MetaEvalCard, PerformanceCard, PricingCard } from "@/components/model-detail/spec-sections";
import { ModelAvailabilityNotice } from "@/components/model-availability";
import { MoreInAdvanced } from "@/components/more-in-advanced";
import { useViewMode } from "@/lib/view-mode";
import { SegmentedControl } from "@/components/segmented-control";
import { StealthHistory } from "@/components/stealth-history";
import type { LLMModel } from "@/lib/model-types";
import { useI18n } from "@/lib/i18n";
import { modelAccessRestriction } from "@/lib/model-availability";
import { hasAnyBenchmarkData } from "@/lib/model-metrics";
import type { ModelDecisionIndex } from "@/lib/decision-index-catalog";
import type { ModelBenchmarkResult } from "@/lib/model-benchmark-results";
import type { ModelAnalysis } from "@/lib/model-analysis";
import type { ModelInsights } from "@/lib/model-insights";
import type { ModelReasoningVariantOption } from "@/lib/model-reasoning";
import { cn } from "@/lib/utils";

type Caps = Partial<LLMModel>;
type Section = "benchmarks" | "specifications";

function StreamedAvailabilityNotice({ promise, slug }: { promise: Promise<Caps>; slug: string }) {
  const caps = use(promise);
  return <ModelAvailabilityNotice model={{ slug, availability_status: caps.availability_status }} />;
}

/**
 * Model page. Desktop shows benchmarks beside specifications; smaller screens
 * switch between the two panels with the same content and order.
 */
export function ModelDetailClient({
  model,
  familyName,
  variants,
  insights,
  analysis = null,
  capabilitiesPromise,
  decisionIndexPromise,
  benchmarkResultsPromise,
}: {
  model: LLMModel;
  familyName: string;
  variants: ModelReasoningVariantOption[];
  insights: ModelInsights;
  /** The opening analysis; null when the model has too little to place it. */
  analysis?: ModelAnalysis | null;
  capabilitiesPromise?: Promise<Caps>;
  decisionIndexPromise?: Promise<ModelDecisionIndex | null>;
  benchmarkResultsPromise?: Promise<ModelBenchmarkResult[]>;
}) {
  const { t } = useI18n();
  const [section, setSection] = useState<Section>("benchmarks");
  const selectedVariant = variants.find((variant) => variant.slug === model.slug) ?? variants[0];
  const variantLabel = selectedVariant
    ? reasoningVariantLabel(selectedVariant, t.detail.reasoningLevels)
    : t.detail.reasoningLevels.default;
  const { advanced } = useViewMode();
  // Normal mode is one short column: nothing to split into two tabs on a phone.
  const panel = (key: Section) => cn("detail-panel min-w-0 flex-col gap-4 sm:gap-6 lg:flex", !advanced || section === key ? "flex" : "hidden");

  return (
    <div className="flex flex-col gap-4 pb-20 sm:gap-6 sm:pb-0">
      <ModelHero
        model={model}
        familyName={familyName}
        variants={variants}
        points={insights.familyPoints}
        ranks={insights.ranks}
        capabilitiesPromise={capabilitiesPromise}
      />

      <ModelAnalysisText name={familyName} analysis={analysis} />

      <div className="advanced-only"><ModelSummary model={model} insights={insights} /></div>

      <ModelAvailabilityNotice model={model} />
      <StealthHistory model={model} />
      {capabilitiesPromise && !modelAccessRestriction(model) && (
        <Suspense>
          <StreamedAvailabilityNotice promise={capabilitiesPromise} slug={model.slug} />
        </Suspense>
      )}

      <SegmentedControl
        value={section}
        onChange={setSection}
        label={t.compareWorkspace.metrics}
        stretch
        className={cn("sticky top-[calc(var(--site-header-height)+0.5rem)] z-10 w-full bg-muted shadow-sm lg:hidden", advanced ? "flex" : "hidden")}
        options={[
          { value: "benchmarks", label: t.mobile.overview, controls: "detail-benchmarks" },
          { value: "specifications", label: t.mobile.specifications, controls: "detail-specifications" },
        ]}
      />

      <div className={cn("grid min-w-0 items-start gap-4 sm:gap-6", advanced && "lg:grid-cols-[minmax(0,1fr)_minmax(20rem,25rem)]")}>
        <div id="detail-benchmarks" className={panel("benchmarks")}>
          <ModelExamplesCard model={model} />
          <MediaBenchmarksCard model={model} />
          <LeaderboardScoresCard model={model} />
          {/* Normal mode stops at the verdicts of the header; `contents` keeps these cards in the panel's own column. */}
          <div className="advanced-only contents">
            <AAIndicesCard model={model} variantLabel={variants.length > 1 ? variantLabel : undefined} ranks={insights.ranks} />
            {benchmarkResultsPromise && (
              <Suspense>
                <OtherBenchmarksCard promise={benchmarkResultsPromise} />
              </Suspense>
            )}
            {variants.length > 1 && <ReasoningLevelsCard points={insights.familyPoints} currentSlug={model.slug} />}
            <CapabilityIndexesCard model={model} ranks={insights.ranks} />
            <CyberIndexCard model={model} ranks={insights.ranks} counterparts={insights.cyberCounterparts} />
            {decisionIndexPromise && (
              <Suspense>
                <DecisionIndexCard promise={decisionIndexPromise} />
              </Suspense>
            )}
            <StandardBenchmarksCard model={model} ranks={insights.ranks} />
            <ExtraBenchmarks model={model} />
          </div>
          {!hasAnyBenchmarkData(model) && (decisionIndexPromise ? (
            <Suspense>
              <NoBenchmarksUnlessDecision promise={decisionIndexPromise} />
            </Suspense>
          ) : <NoBenchmarksCard />)}
        </div>

        <aside id="detail-specifications" aria-label={t.mobile.specifications} className={panel("specifications")}>
          <div className="advanced-only contents">
            <PricingCard model={model} ranks={insights.ranks} />
            <PerformanceCard model={model} ranks={insights.ranks} />
          </div>
          {capabilitiesPromise && (
            <Suspense>
              <CapabilitiesCard promise={capabilitiesPromise} model={model} />
              <div className="advanced-only contents">
                <HuggingFaceCard promise={capabilitiesPromise} model={model} />
                <MetaEvalCard promise={capabilitiesPromise} model={model} />
              </div>
            </Suspense>
          )}
        </aside>
      </div>

      <MoreInAdvanced />

      <SimilarModelsCard model={model} similar={insights.similar} />
    </div>
  );
}
