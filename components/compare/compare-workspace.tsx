import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import type { ModelBenchmarkResult } from "@/lib/model-benchmark-results";
import { useNavigate } from "@tanstack/react-router";
import { CatalogSelect } from "@/components/catalog-select";
import { BenchSiftMascot } from "@/components/benchsift-mascot";
import { CompareModelSearch } from "@/components/compare-model-search";
import { Link2, Check } from "@/components/icons";
import { ModelProviderIcon } from "@/components/model-provider-icon";
import { SegmentedControl } from "@/components/segmented-control";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { LLMModel } from "@/lib/model-types";
import type { CompareModelOption } from "@/lib/compare-model";
import type { CatalogueModelKind } from "@/lib/model-kind";
import type { ComparisonFamily } from "@/lib/model-insights";
import { useCompare } from "@/lib/compare-store";
import { selectionGesture, type MascotHandle } from "@/lib/kingfisher";
import { buildComparisonRows } from "@/lib/comparison-rows";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { getModelLogoKey } from "@/lib/provider-map";
import { ComparisonLineup } from "./comparison-lineup";
import { ComparisonOverview } from "./comparison-overview";
import { ComparisonMatrix } from "./comparison-matrix";
import { ComparisonStack } from "./comparison-stack";
import { ComparisonBenchmarks } from "./comparison-benchmarks";
import { ComparisonTradeoff } from "./comparison-tradeoff";
import { visibleSections, type ComparisonView } from "./row-sections";
import { useComparisonModels } from "./use-comparison-models";

const MAX_COMPARED_MODELS = 4;
const FRESH_COLUMN_MS = 700;

export function CompareWorkspace({
  models: baseModels,
  allModels,
  families,
  benchsift,
  benchmarkResults,
  heading,
  dropped = 0,
}: {
  models: LLMModel[];
  /** Every model that can be searched; only those of the compared kind are offered once one is chosen. */
  allModels: CompareModelOption[];
  /** Requested models left out because their kind differs from the first one's. */
  dropped?: number;
  families: Record<string, ComparisonFamily>;
  /** Score BenchSift par slug. */
  benchsift: Record<string, number>;
  /** Standalone benchmark results by model slug, streamed after the page. */
  benchmarkResults: Promise<Record<string, ModelBenchmarkResult[]>>;
  /** Title and introduction of a static pair page, in place of the generic ones. */
  heading?: { title: string; intro: ReactNode };
}) {
  const { t, lang } = useI18n();
  const copy = t.compareWorkspace;
  const models = useComparisonModels(baseModels);
  const navigate = useNavigate({ from: "/compare" });
  const { replace } = useCompare();
  const [pending, startTransition] = useTransition();
  const [view, setView] = useState<ComparisonView>("essential");
  const [differencesOnly, setDifferencesOnly] = useState(false);
  const [shareState, setShareState] = useState<"idle" | "copied" | { url: string }>("idle");
  const [failed, setFailed] = useState(false);
  const [leaving, setLeaving] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef(false);
  const requested = useRef(models.map((model) => model.slug));
  const navigating = useRef(false);

  const signature = baseModels.map((model) => model.slug).join(",");
  const mascot = useRef<MascotHandle>(null);
  const priorSelection = useRef({ signature, count: baseModels.length });
  useEffect(() => {
    const before = priorSelection.current;
    if (signature === before.signature) return;
    priorSelection.current = { signature, count: baseModels.length };
    const target = root.current?.querySelector(".compare-column-fresh");
    mascot.current?.respond(selectionGesture(before.count, baseModels.length), target);
  }, [signature, baseModels.length]);

  // Models of different kinds share no measure: the first one sets what may join it.
  const kind = useMemo<CatalogueModelKind | null>(() => {
    const first = signature.split(",")[0];
    return first ? allModels.find((option) => option.slug === first)?.kind ?? "text" : null;
  }, [signature, allModels]);
  const options = useMemo(
    () => (kind ? allModels.filter((option) => (option.kind ?? "text") === kind) : allModels),
    [allModels, kind],
  );
  useEffect(() => {
    requested.current = signature ? signature.split(",") : [];
    // Une adresse sans modèle ne dit rien de la sélection gardée : seule une liste la remplace (vider passe par `update`).
    if (signature) replace(requested.current, kind);
    setLeaving(null);
    setShareState("idle");
  }, [signature, kind, replace]);

  // After adding or removing, keyboard focus returns to the visible search field
  // (mobile and desktop each render one), or to the workspace once it is full.
  useEffect(() => {
    if (pending || !restoreFocus.current) return;
    restoreFocus.current = false;
    const visibleSearch = [...(root.current?.querySelectorAll<HTMLInputElement>("input[role=combobox]") ?? [])]
      .find((input) => input.offsetParent !== null);
    (visibleSearch ?? root.current)?.focus({ preventScroll: true });
  }, [pending, signature]);

  useEffect(() => {
    if (!fresh) return;
    const timer = window.setTimeout(() => setFresh(null), FRESH_COLUMN_MS);
    return () => window.clearTimeout(timer);
  }, [fresh]);

  function update(slugs: string[], { focusSearch = true } = {}) {
    if (navigating.current) return;
    const next = [...new Set(slugs)].slice(0, MAX_COMPARED_MODELS);
    requested.current = next;
    navigating.current = true;
    restoreFocus.current = focusSearch;
    setFailed(false);
    startTransition(async () => {
      try {
        await navigate({
          to: "/compare",
          search: next.length ? { models: next.join(",") } : {},
          resetScroll: false,
        });
        replace(next, next[0] ? allModels.find((option) => option.slug === next[0])?.kind ?? "text" : null);
      } catch {
        requested.current = models.map((model) => model.slug);
        setLeaving(null);
        setFailed(true);
      } finally {
        navigating.current = false;
      }
    });
  }

  function add(slug: string) {
    if (requested.current.length >= MAX_COMPARED_MODELS) return;
    setFresh(slug);
    update([...requested.current, slug]);
  }

  function remove(slug: string) {
    setLeaving(slug);
    update(requested.current.filter((item) => item !== slug));
  }

  /** Replaces a compared model with another reasoning level of the same family. */
  function swap(slug: string, variant: string) {
    if (requested.current.includes(variant)) return;
    setFresh(variant);
    update(requested.current.map((item) => (item === slug ? variant : item)), { focusSearch: false });
  }

  async function share() {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setShareState("copied");
      mascot.current?.respond("copied", document.activeElement);
    } catch {
      setShareState({ url });
    }
  }

  const rows = useMemo(() => buildComparisonRows(models, t, lang), [models, t, lang]);
  const groupTitles = {
    benchmarks: t.compare.sections.benchmarks,
    performance: t.compare.sections.performance,
    pricing: copy.pricing,
    capabilities: t.compare.sections.capabilities,
    info: t.compare.sections.info,
  };
  const sections = visibleSections(rows, view, models.length > 1 && differencesOnly, groupTitles);
  const views: Array<{ value: ComparisonView; label: string }> = [
    { value: "essential", label: copy.essential },
    { value: "benchmarks", label: groupTitles.benchmarks },
    { value: "performance", label: groupTitles.performance },
    { value: "pricing", label: groupTitles.pricing },
    { value: "capabilities", label: groupTitles.capabilities },
    { value: "info", label: groupTitles.info },
    { value: "all", label: copy.all },
  ];
  const canAdd = models.length < MAX_COMPARED_MODELS && allModels.length > 0;
  const search = (compact: boolean) => (
    <CompareModelSearch
      options={options}
      selected={models.map((model) => model.slug)}
      onAdd={add}
      disabled={pending}
      inputRef={searchInput}
      compact={compact}
    />
  );

  return (
    <div ref={root} tabIndex={-1} className="flex min-w-0 flex-col gap-4 outline-none sm:gap-5">
      <header className={cn("panorama-intro", heading ? "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4" : "flex flex-wrap items-center gap-4")}>
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-semibold leading-tight text-balance wrap-anywhere sm:text-4xl">
            {heading?.title ?? t.compare.title}
          </h1>
          {!heading && <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{copy.lead}</p>}
        </div>
        <BenchSiftMascot ref={mascot} pose="watching" className={heading ? "size-16 justify-self-end sm:size-22" : "size-16 sm:order-last sm:size-22"} />
        {heading && <div className="col-span-full min-w-0 sm:col-span-1 sm:col-start-1">{heading.intro}</div>}
        {models.length > 0 && (
          <div className={heading ? "col-span-full mt-4 flex gap-2 sm:col-span-1 sm:col-start-1 sm:self-end" : "flex w-full gap-2 sm:w-auto sm:self-end"}>
            <Button variant="outline" size="control" className="touch-target gap-2" disabled={pending} onClick={share}>
              {shareState === "copied" ? <Check className="size-4" /> : <Link2 className="size-4" />}
              {shareState === "copied" ? copy.copied : copy.share}
            </Button>
            <Button variant="outline" size="control" className="touch-target" disabled={pending} onClick={() => update([])}>
              {t.compare.clear}
            </Button>
          </div>
        )}
      </header>

      {typeof shareState === "object" && (
        <input
          aria-label={copy.share}
          readOnly
          value={shareState.url}
          onFocus={(event) => event.currentTarget.select()}
          className="h-11 rounded-lg border bg-card px-3 text-sm"
        />
      )}

      <p role="status" aria-live="polite" className="sr-only">
        {pending ? t.compare.loading : t.compare.selectedCount(models.length)}
      </p>
      {failed && <p role="alert" className="text-sm text-destructive">{copy.failed}</p>}
      {dropped > 0 && kind && <p role="status" className="text-sm text-muted-foreground">{t.compare.droppedKinds(dropped, t.modelKinds[kind])}</p>}

      {models.length === 0 ? (
        <EmptyComparison allModels={allModels} search={search(false)} pending={pending} onAdd={add} />
      ) : (
        <>
          <ComparisonLineup
            models={models}
            pending={pending}
            leaving={leaving}
            fresh={fresh}
            onRemove={remove}
            addSlot={canAdd ? search(true) : null}
            max={MAX_COMPARED_MODELS}
          />

          <ComparisonOverview models={models} benchsift={benchsift} />

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2">
            <div className="w-full sm:hidden!">
              <CatalogSelect value={view} onChange={setView} label={copy.metrics} options={views} />
            </div>
            <SegmentedControl
              value={view}
              onChange={setView}
              options={views}
              label={copy.metrics}
              size="sm"
              className="hidden overflow-x-auto sm:inline-flex"
            />
            <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm pointer-coarse:min-h-11">
              <Switch
                checked={models.length > 1 && differencesOnly}
                disabled={models.length < 2}
                onCheckedChange={setDifferencesOnly}
              />
              {copy.differences}
            </label>
            <p className="w-full text-xs leading-5 text-muted-foreground lg:ml-auto lg:w-auto lg:max-w-md lg:text-right">
              {models.length < 2 ? copy.addSecond : copy.legend}
            </p>
          </div>

          <ComparisonMatrix
            models={models}
            sections={sections}
            viewKey={`${view}-${differencesOnly}`}
            pending={pending}
            leaving={leaving}
            fresh={fresh}
            empty={copy.noMetrics}
          />
          <ComparisonStack
            models={models}
            sections={sections}
            viewKey={`${view}-${differencesOnly}`}
            pending={pending}
            empty={copy.noMetrics}
          />
          <p className="text-xs text-muted-foreground">{copy.configurations}</p>

          <div className="contents">
            <ComparisonTradeoff models={models} families={families} onSelectVariant={swap} />
            <ComparisonBenchmarks models={models} promise={benchmarkResults} />
          </div>
        </>
      )}
    </div>
  );
}

function EmptyComparison({
  allModels,
  search,
  pending,
  onAdd,
}: {
  allModels: CompareModelOption[];
  search: React.ReactNode;
  pending: boolean;
  onAdd: (slug: string) => void;
}) {
  const { t } = useI18n();
  const copy = t.compareWorkspace;
  if (!allModels.length) {
    return (
      <section className="rounded-3xl border border-dashed p-8 text-center">
        <h2 className="font-medium">{t.grid.unavailableTitle}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t.grid.unavailableDescription}</p>
      </section>
    );
  }
  // Un modèle par famille : ses niveaux de raisonnement (« Max », « High »…) ne font pas quatre suggestions.
  const families = new Set<string>();
  const suggestions = [...allModels]
    .filter((model) => model.intelligence_score != null)
    .sort((a, b) => (b.intelligence_score ?? 0) - (a.intelligence_score ?? 0))
    .filter((model) => {
      const family = model.name.replace(/\s*\([^)]*\)\s*$/, "").toLowerCase();
      if (families.has(family)) return false;
      families.add(family);
      return true;
    })
    .slice(0, 4);
  return (
    <section className="surface p-5 sm:p-8">
      <div className="grid max-w-xl gap-3 sm:gap-5">
        <div>
          <h2 className="text-base font-semibold">{copy.start}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{copy.startHint}</p>
        </div>
        <div className="min-w-0">{search}</div>
      </div>
      {suggestions.length > 0 && (
        <>
          <h3 className="mt-6 text-xs font-medium text-muted-foreground">{copy.suggestions}</h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {suggestions.map((model) => (
              <button
                key={model.slug}
                type="button"
                disabled={pending}
                onClick={() => onAdd(model.slug)}
                className="flex min-h-12 items-center gap-3 rounded-full border bg-background py-2 pr-4 pl-2 text-left transition-[background-color,border-color,transform] duration-150 hover:border-foreground/25 hover:bg-muted/40 active:scale-[0.98]"
              >
                <ModelProviderIcon
                  provider={getModelLogoKey(model.slug, model.model_creator.slug)}
                  iconUrl={model.provider_icon_url}
                  size={24}
                />
                <span className="min-w-0 flex-1 text-sm font-medium leading-5">{model.name}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
