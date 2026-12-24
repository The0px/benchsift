import { Suspense, use, useMemo } from "react";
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
import { AnnouncementCards } from "@/components/model-detail/announced-figures";
import { ModelAnalysisText } from "@/components/model-detail/model-analysis";
import { BenchSiftStanding } from "@/components/model-detail/benchsift-standing";
import { ModelHero } from "@/components/model-detail/model-hero";
import { ReasoningLevelsCard, reasoningVariantLabel } from "@/components/model-detail/reasoning-levels";
import { SimilarModelsCard } from "@/components/model-detail/similar-models";
import { CapabilitiesCard, HuggingFaceCard, MetaEvalCard, PerformanceCard, PricingCard } from "@/components/model-detail/spec-sections";
import { ModelAvailabilityNotice } from "@/components/model-availability";
import { SectionNav, type SectionLink } from "@/components/model-detail/section-nav";
import { PeersChartCard } from "@/components/model-detail/peers-chart";
import { StealthHistory } from "@/components/stealth-history";
import type { LLMModel } from "@/lib/model-types";
import { useI18n } from "@/lib/i18n";
import { modelAccessRestriction } from "@/lib/model-availability";
import { hasAnyBenchmarkData } from "@/lib/model-metrics";
import { announcedModel } from "@/lib/announced-models";
import type { ModelDecisionIndex } from "@/lib/decision-index-catalog";
import type { ModelBenchmarkResult } from "@/lib/model-benchmark-results";
import type { BenchSiftScore } from "@/lib/benchsift-score";
import type { ModelAnalysis } from "@/lib/model-analysis";
import type { ModelInsights } from "@/lib/model-insights";
import type { ModelReasoningVariantOption } from "@/lib/model-reasoning";
import { cn } from "@/lib/utils";

type Caps = Partial<LLMModel>;

const SECTION_TITLE = "mb-3 text-lg font-semibold tracking-tight";
/** Cards flow down balanced columns, so cards of different heights leave no holes. */
const COLUMNS = "detail-columns gap-4 md:columns-2 [&_.detail-card]:mb-4";

function StreamedAvailabilityNotice({ promise, slug }: { promise: Promise<Caps>; slug: string }) {
  const caps = use(promise);
  return <ModelAvailabilityNotice model={{ slug, availability_status: caps.availability_status }} />;
}

/** Model page: the header and its verdicts, then the benchmarks, then price, speed and specifications. */
export function ModelDetailClient({
  model,
  familyName,
  variants,
  insights,
  analysis = null,
  benchsift = null,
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
  /** Null when no combined source measured the model. */
  benchsift?: BenchSiftScore | null;
  capabilitiesPromise?: Promise<Caps>;
  decisionIndexPromise?: Promise<ModelDecisionIndex | null>;
  benchmarkResultsPromise?: Promise<ModelBenchmarkResult[]>;
}) {
  const { t } = useI18n();
  const selectedVariant = variants.find((variant) => variant.slug === model.slug) ?? variants[0];
  const variantLabel = selectedVariant
    ? reasoningVariantLabel(selectedVariant, t.detail.reasoningLevels)
    : t.detail.reasoningLevels.default;

  const sections = useMemo<SectionLink[]>(() => [
    { id: "detail-specifications", label: t.mobile.specifications },
    { id: "detail-benchmarks", label: t.mobile.overview },
    { id: "detail-similar", label: t.detail.similarTitle },
  ], [t]);

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <ModelHero
        model={model}
        familyName={familyName}
        variants={variants}
        points={insights.familyPoints}
        ranks={insights.ranks}
        distributions={insights.distributions}
        capabilitiesPromise={capabilitiesPromise}
      />

      <SectionNav label={t.mobile.overview} sections={sections} />

      <BenchSiftStanding standing={benchsift} />

      <ModelAnalysisText name={familyName} analysis={analysis} />

      <PeersChartCard model={model} similar={insights.similar} />

      <ModelAvailabilityNotice model={model} />
      <StealthHistory model={model} />
      {capabilitiesPromise && !modelAccessRestriction(model) && (
        <Suspense>
          <StreamedAvailabilityNotice promise={capabilitiesPromise} slug={model.slug} />
        </Suspense>
      )}

      <section id="detail-specifications" aria-labelledby="detail-specifications-title" className="min-w-0 scroll-mt-28">
        <h2 id="detail-specifications-title" className={SECTION_TITLE}>{t.mobile.specifications}</h2>
        <div className="surface overflow-hidden text-sm empty:hidden">
          <div className="contents">
            <PricingCard model={model} ranks={insights.ranks} />
            <PerformanceCard model={model} ranks={insights.ranks} />
          </div>
          {capabilitiesPromise && (
            <Suspense>
              <CapabilitiesCard promise={capabilitiesPromise} model={model} />
              <div className="contents">
                <HuggingFaceCard promise={capabilitiesPromise} model={model} />
                <MetaEvalCard promise={capabilitiesPromise} model={model} />
              </div>
            </Suspense>
          )}
        </div>
      </section>

      <section id="detail-benchmarks" aria-labelledby="detail-benchmarks-title" className="min-w-0 scroll-mt-28">
        <h2 id="detail-benchmarks-title" className={SECTION_TITLE}>{t.mobile.overview}</h2>
        <div className={COLUMNS}>
          <ModelExamplesCard model={model} />
          <MediaBenchmarksCard model={model} />
          <LeaderboardScoresCard model={model} />
          <AnnouncementCards model={model} />
          <div className="contents">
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
          {!hasAnyBenchmarkData(model) && !announcedModel(model.slug) && (decisionIndexPromise ? (
            <Suspense>
              <NoBenchmarksUnlessDecision promise={decisionIndexPromise} />
            </Suspense>
          ) : <NoBenchmarksCard />)}
        </div>
      </section>


      <div id="detail-similar" className="scroll-mt-28">
        <SimilarModelsCard model={model} similar={insights.similar} />
      </div>
    </div>
  );
}
