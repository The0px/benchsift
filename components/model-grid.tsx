import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@/components/link";
import { Combobox, type ComboboxItem } from "@/components/catalog-combobox";
import { CatalogSelect } from "@/components/catalog-select";
import { Blocks, Loader2, SlidersHorizontal } from "@/components/icons";
import { SearchField } from "@/components/search-field";
import { MobileCompareBar } from "@/components/mobile-compare-bar";
import { RankedModelCard, RankingTopChart, SpecialModelCard } from "@/components/ranked-model-card";
import { SegmentedControl } from "@/components/segmented-control";
import { Button } from "@/components/ui/button";
import type { CatalogSearch } from "@/lib/catalog-search";
import { HOME_PREVIEW_SIZE, type HomeCatalogModel } from "@/lib/home-catalog";
import { isSourcedRanking, type SourcedRanking } from "@/lib/catalogue-sources";
import { formatDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import {
  COMPUTER_USE_RANKINGS,
  KIND_RANKINGS,
  hasNormalRankingValue,
  hasBenchmarkPage,
  isComputerUseRanking,
  isMediaRanking,
  COMPUTER_USE_EXAMPLE_PAGES,
  RANKING_BENCHMARK_PAGES,
  normalRankingValue,
  rankingKind,
  rankingTab,
  matchesSearch,
  matchesWeightAccess,
  sortHomeModels,
} from "@/lib/model-grid-logic";
import { getCanonicalCreatorSlug, getCreatorDisplayName } from "@/lib/provider-map";
import { CatalogFilters } from "./catalog/catalog-filters";
import { ActiveFilters } from "./catalog/active-filters";
import { MODEL_KIND_OPTIONS, NORMAL_RANKING_OPTIONS } from "./catalog/catalog-options";
import { SourceLink } from "@/components/source-link";
import { useCatalogState } from "./catalog/use-catalog-state";

/** Rows rendered first (the size of the server preview), then added per "show more". */
const INITIAL_ROWS = HOME_PREVIEW_SIZE;
const BATCH = 32;

type RankedEntry = { model: HomeCatalogModel; rank?: number };

/** The Artificial Analysis leaderboard behind each image, video and speech ranking. */
const MEDIA_SOURCE_PAGES = {
  image: "https://artificialanalysis.ai/image/leaderboard/text-to-image",
  image_editing: "https://artificialanalysis.ai/image/leaderboard/editing",
  video: "https://artificialanalysis.ai/video/leaderboard/text-to-video",
  image_to_video: "https://artificialanalysis.ai/video/leaderboard/image-to-video",
  tts: "https://artificialanalysis.ai/text-to-speech",
  stt: "https://artificialanalysis.ai/speech-to-text",
  voice: "https://artificialanalysis.ai/speech-to-speech",
  voice_dynamics: "https://artificialanalysis.ai/speech-to-speech",
  voice_agent: "https://artificialanalysis.ai/speech-to-speech",
} as const;

function matchesProvider(provider: string, creatorSlug: string): boolean {
  return provider === "all" || getCanonicalCreatorSlug(creatorSlug) === provider;
}

function StatusPanel({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" aria-live="polite" className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-lg border border-dashed bg-card/50 px-6 text-center">
      {children}
    </div>
  );
}

/** Waiting for the full ranking after a preview, or the failure to load it. */
function CatalogStatus({ failed, onRetry }: { failed: boolean; onRetry?: () => void }) {
  const { t } = useI18n();
  return (
    <StatusPanel>
      {failed ? (
        <>
          <Blocks aria-hidden="true" className="size-7 text-muted-foreground" />
          <p className="font-medium">{t.grid.unavailableTitle}</p>
          <p className="max-w-md text-sm text-muted-foreground">{t.grid.unavailableDescription}</p>
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>{t.errors.actions.retry}</Button>
        </>
      ) : (
        <>
          <Loader2 aria-hidden="true" className="size-5 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">{t.grid.loadingDetails}</p>
        </>
      )}
    </StatusPanel>
  );
}

/**
 * Home catalogue: the models of one kind, ranked as cards on one measure. Every
 * control is mirrored in the URL through `useCatalogState`.
 */
export function ModelGrid({
  models,
  cyberModels,
  carriedScores,
  preview,
  search,
  onSearchChange,
}: {
  models: HomeCatalogModel[];
  cyberModels: HomeCatalogModel[];
  /** Rankings whose scores were kept from an earlier refresh, with their date. */
  carriedScores?: Partial<Record<SourcedRanking, string>>;
  /** Set while `models` is only the top of the default ranking; `total` is the full ranking's length. */
  preview?: { total: number; failed: boolean; retry: () => void };
  search: CatalogSearch;
  onSearchChange: (search: CatalogSearch) => void;
}) {
  const { t, lang } = useI18n();
  const { state, update, resetFilters, activeFilterCount } = useCatalogState(search, onSearchChange);
  const appliedQuery = useDeferredValue(state.query).toLowerCase().trim();
  const kind = rankingKind(state.ranking);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtersButton = useRef<HTMLButtonElement>(null);
  const [visibleCount, setVisibleCount] = useState(INITIAL_ROWS);
  const resultsRef = useRef<HTMLDivElement>(null);

  // Any change to the result set restarts paging and briefly marks the update.
  useEffect(() => {
    setVisibleCount(INITIAL_ROWS);
  }, [appliedQuery, state.ranking, state.provider, state.weights]);

  const providerItems = useMemo<ComboboxItem[]>(() => {
    const names = new Map<string, string>();
    for (const model of models) {
      const slug = getCanonicalCreatorSlug(model.model_creator.slug);
      if (!names.has(slug)) {
        names.set(slug, slug === "stealth" ? t.stealth.unknownCreator : getCreatorDisplayName(slug, model.model_creator.name));
      }
    }
    const sorted = [...names.entries()].sort((a, b) => a[1].localeCompare(b[1]));
    return [{ value: "all", label: t.grid.allProviders }, ...sorted.map(([value, label]) => ({ value, label }))];
  }, [models, t.stealth.unknownCreator, t.grid.allProviders]);

  // Global ranks are computed before filtering, so filters never renumber them.
  const ranked = useMemo<RankedEntry[]>(
    () =>
      sortHomeModels(
        (state.ranking === "cyber" ? cyberModels : models).filter((model) => hasNormalRankingValue(model, state.ranking)),
        state.ranking,
      ).map((model, index) => ({ model, rank: index + 1 })),
    [models, cyberModels, state.ranking],
  );

  const rankingBest = ranked[0] ? normalRankingValue(ranked[0].model, state.ranking) : null;
  const normalResults = useMemo(() => {
    // A search also finds unranked models, listed after the ranking without a rank.
    // Not on the Special tab: its cards say access is restricted, which is false of any other model.
    const unranked: RankedEntry[] = appliedQuery && state.ranking !== "special"
      ? models.filter((model) => !hasNormalRankingValue(model, state.ranking)).map((model) => ({ model }))
      : [];
    return [...ranked, ...unranked].filter(
      ({ model }) =>
        matchesProvider(state.provider, model.model_creator.slug) &&
        matchesWeightAccess(model.is_open_weights === true, state.weights) &&
        matchesSearch(model, appliedQuery),
    );
  }, [ranked, models, state.ranking, appliedQuery, state.provider, state.weights]);

  // A preview holds only the default ranking's first rows: that view counts
  // the full ranking, and any other normal view waits for the full list.
  const defaultView = !appliedQuery && state.ranking === "intelligence" && state.provider === "all" && state.weights === "all";
  const awaitingCatalog = Boolean(preview) && (!defaultView || visibleCount > normalResults.length);
  const resultCount = preview && defaultView ? preview.total : normalResults.length;
  const totalCount = preview ? preview.total : appliedQuery ? models.length : ranked.length;
  const hasMore = visibleCount < resultCount;
  const filtersApplied = Boolean(state.query) || activeFilterCount > 0;

  if (models.length === 0) {
    return (
      <StatusPanel>
        <Blocks aria-hidden="true" className="size-8 text-muted-foreground" />
        <p className="font-medium">{t.grid.unavailableTitle}</p>
        <p className="max-w-md text-sm text-muted-foreground">{t.grid.unavailableDescription}</p>
      </StatusPanel>
    );
  }

  // Wide screens keep the two most used filters in view, as the sheet does on mobile.
  const inlineFilters = (
    <div className="hidden items-center gap-2 2xl:flex">
      <Combobox
        items={providerItems}
        value={state.provider}
        onChange={(value) => update("provider", value)}
        placeholder={t.grid.allProviders}
        label={t.grid.providerLabel}
        width="w-48"
      />
      <CatalogSelect
        value={state.weights}
        onChange={(value) => update("weights", value)}
        label={t.grid.weightAccess.label}
        className="w-36"
        options={[
          { value: "all", label: t.grid.weightAccess.all },
          { value: "open", label: t.grid.weightAccess.open },
          { value: "closed", label: t.grid.weightAccess.closed },
        ]}
      />
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl
        value={kind}
        // A kind opens on its first ranking; the ranking alone is kept in the URL.
        onChange={(value) => update("ranking", KIND_RANKINGS[value][0])}
        label={t.grid.ranking.kindLabel}
        variant="tabs"
        options={MODEL_KIND_OPTIONS.map((option) => ({ value: option.value, label: t.grid.ranking.kinds[option.value], icon: option.icon }))}
        className="w-full min-w-0 overflow-x-auto [scrollbar-width:none] sm:w-auto sm:self-start"
      />

      <div className="flex flex-wrap items-center gap-2">
        {/* A kind measured one way has nothing to choose between. */}
        {KIND_RANKINGS[kind].length > 1 && (
          <SegmentedControl
            value={rankingTab(state.ranking)}
            onChange={(value) => update("ranking", value)}
            label={t.grid.ranking.label}
            className="order-2 w-full overflow-x-auto [scrollbar-width:none] sm:order-none sm:w-auto"
            options={NORMAL_RANKING_OPTIONS
              .filter((option) => KIND_RANKINGS[kind].includes(option.value))
              .map((option) => ({ value: option.value, label: t.grid.ranking[option.label], icon: option.icon }))}
          />
        )}
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:ml-auto sm:flex-none">
          <SearchField
            value={state.query}
            onChange={(value) => update("query", value)}
            placeholder={t.grid.search}
            clearLabel={t.compare.clear}
            className="flex-1 sm:w-80 sm:flex-none"
          />
          {inlineFilters}
          <Button
            ref={filtersButton}
            variant="outline"
            size="control"
            onClick={() => setFiltersOpen(true)}
            aria-haspopup="dialog"
            aria-label={t.catalogUi.filters}
          >
            <SlidersHorizontal aria-hidden="true" className="size-4" />
            <span className="hidden xl:inline">{t.catalogUi.filters}</span>
            {activeFilterCount > 0 && <span className="rounded bg-muted px-1.5 text-xs tabular-nums">{activeFilterCount}</span>}
          </Button>
        </div>
      </div>

      {isComputerUseRanking(state.ranking) && (
        <SegmentedControl
          value={state.ranking}
          onChange={(value) => update("ranking", value)}
          label={t.grid.ranking.computerUseLabel}
          className="w-full min-w-0 overflow-x-auto [scrollbar-width:none] sm:w-auto sm:self-start"
          options={COMPUTER_USE_RANKINGS.map((ranking) => ({ value: ranking, label: t.grid.ranking.computerUse[ranking] }))}
        />
      )}

      <CatalogFilters
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        returnFocus={filtersButton}
        state={state}
        update={update}
        onReset={() => resetFilters()}
        providerItems={providerItems}
        resultCount={resultCount}
      />
      <MobileCompareBar />

      {awaitingCatalog && !defaultView ? (
        <CatalogStatus failed={preview?.failed ?? false} onRetry={preview?.retry} />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
              <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
                {t.grid.results(resultCount, totalCount)}
              </p>
              <ActiveFilters
                state={state}
                providerLabel={providerItems.find((item) => item.value === state.provider)?.label}
                onRemove={(key) => update(key, "all")}
              />
            </div>
            {filtersApplied && (
              <Button variant="ghost" size="sm" onClick={() => resetFilters({ query: true })}>{t.trust.resetFilters}</Button>
            )}
          </div>
          {state.ranking !== "special" && <p className="hidden text-xs text-muted-foreground sm:block">{t.trust.catalogNote}</p>}
          {state.ranking === "special" && <p className="text-xs text-muted-foreground">{t.grid.ranking.specialNote}</p>}
          {hasBenchmarkPage(state.ranking) && (
            <p className="text-xs text-muted-foreground">
              {t.grid.ranking.sources[state.ranking]}{" "}
              <Link
                href={RANKING_BENCHMARK_PAGES[state.ranking]}
                className="font-medium text-foreground underline underline-offset-4"
              >
                {state.ranking === "intelligence" ? t.benchsiftScore.methodLink : t.grid.ranking.sourceLink}
              </Link>
              {isComputerUseRanking(state.ranking) && (
                <>
                  {" · "}
                  <Link href={COMPUTER_USE_EXAMPLE_PAGES[state.ranking]} className="font-medium text-foreground underline underline-offset-4">
                    {t.computerUseExamples.jump}
                  </Link>
                </>
              )}
            </p>
          )}
          {isMediaRanking(state.ranking) && (
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
              <span>{t.grid.ranking.mediaSources[state.ranking]}</span>
              <SourceLink href={MEDIA_SOURCE_PAGES[state.ranking]} label={t.grid.ranking.mediaSourceLink} />
              {(state.ranking === "stt" || state.ranking === "tts") && (
                <Link href={state.ranking === "stt" ? "/benchmarks/open-asr" : "/benchmarks/open-tts"} className="rounded-sm font-medium text-foreground underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {state.ranking === "stt" ? t.grid.ranking.openAsrLink : t.grid.ranking.openTtsLink}
                </Link>
              )}
            </p>
          )}
          {isSourcedRanking(state.ranking) && carriedScores?.[state.ranking] && (
            <p className="text-xs text-muted-foreground">{t.grid.ranking.scoresAsOf(formatDate(carriedScores[state.ranking], lang))}</p>
          )}

          {/* Stable keys keep focus and mounted rows while the filters change. */}
          <div ref={resultsRef} aria-busy={state.query.toLowerCase().trim() !== appliedQuery}>
            {resultCount === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <p className="text-muted-foreground">{t.grid.noResults}</p>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
              {state.ranking === "special" ? (
              <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 min-[1700px]:grid-cols-4">
                {normalResults.slice(0, visibleCount).map(({ model }) => <SpecialModelCard key={model.slug} model={model} />)}
              </ul>
              ) : (<>
              <RankingTopChart rows={normalResults} metric={state.ranking} />
              <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 min-[1700px]:grid-cols-4">
                {normalResults.slice(0, visibleCount).map(({ model, rank }) => (
                  <RankedModelCard key={model.slug} model={model} rank={rank} metric={state.ranking} best={rankingBest} />
                ))}
              </ol>
              </>)}
              </div>
            )}
            {awaitingCatalog ? (
              <CatalogStatus failed={preview?.failed ?? false} onRetry={preview?.retry} />
            ) : hasMore && (
              <div className="flex justify-center py-4">
                <Button variant="outline" onClick={() => setVisibleCount((count) => Math.min(count + BATCH, resultCount))}>
                  {t.grid.showMore}
                </Button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
