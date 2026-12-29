import { createFileRoute } from "@tanstack/react-router";
import { fetchCompareBenchmarkResults, fetchCompareData } from "@/lib/server-fns";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CompareWorkspace } from "@/components/compare/compare-workspace";
import { ComparePairLinks } from "@/components/compare/compare-pair-links";
import { ChevronLeft, GitCompareArrows } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "@/components/link";
import { localizedUrl } from "@/lib/seo";
import { pageHead } from "@/lib/route-seo";
import { useI18n } from "@/lib/i18n";

interface CompareSearch {
  models?: string;
}

export const Route = createFileRoute("/compare")({
  validateSearch: (search: Record<string, unknown>): CompareSearch => ({
    models: typeof search.models === "string" ? search.models : undefined,
  }),
  loaderDeps: ({ search }) => ({ models: search.models }),
  loader: async ({ deps }) => {
    const slugs = [
      ...new Set((deps.models ?? "").split(",").filter(Boolean)),
    ].slice(0, 4);
    const data = await fetchCompareData({ data: slugs });
    // Streamed: the comparison renders without waiting for every leaderboard.
    const benchmarkResults = fetchCompareBenchmarkResults({ data: data.selected.map((model) => model.slug) });
    return { ...data, benchmarkResults };
  },
  pendingMs: 200,
  pendingMinMs: 0,
  pendingComponent: ComparePending,
  head: ({ match }) =>
    pageHead(match.context.lang, "compare", "/compare", {
      // The empty comparator is a pillar page; a chosen selection is a
      // variant of it (the indexed pairs live under /compare/<a>-vs-<b>).
      robots: match.search.models
        ? "noindex, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"
        : undefined,
      jsonLd: [{
        "@context": "https://schema.org",
        "@type": "WebPage",
        name: match.context.lang === "fr" ? "Comparateur de modèles d'IA" : "AI Model Compare",
        url: localizedUrl("/compare", match.context.lang),
        inLanguage: match.context.lang,
      }],
    }),
  component: ComparePage,
});

function ComparePending() {
  const { t } = useI18n();
  // Le compte vient de l'adresse : la liste demandée se charge encore.
  const count = new Set((Route.useSearch().models ?? "").split(",").filter(Boolean)).size;

  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 pb-20 sm:px-6 sm:py-8 lg:px-8"
      >
        <section className="flex flex-col gap-4 border-b border-border/70 pb-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-card text-muted-foreground">
              <GitCompareArrows className="size-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">
                  {t.compare.title}
                </h1>
                {count > 0 && <Badge variant="secondary">{t.compare.selectedCount(Math.min(count, 4))}</Badge>}
              </div>
              <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                {t.compare.description}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            asChild
            className="touch-target shrink-0 self-start"
          >
            <Link href="/" aria-label={t.compare.backToList}>
              <ChevronLeft data-icon="inline-start" />
              <span className="hidden sm:inline">{t.compare.backToList}</span>
            </Link>
          </Button>
        </section>

        <section
          role="status"
          aria-live="polite"
          className="rounded-xl border bg-card p-5"
        >
          <p className="text-sm text-muted-foreground">{t.compare.loading}</p>
          <div
            aria-hidden="true"
            className="mt-4 grid grid-cols-2 gap-3 motion-safe:animate-pulse lg:grid-cols-4"
          >
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="h-24 rounded-lg bg-muted" />
            ))}
          </div>
          <div
            aria-hidden="true"
            className="mt-4 h-11 rounded-lg bg-muted motion-safe:animate-pulse"
          />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function ComparePage() {
  const { allModels, selected, dropped, families, benchsift, popularPairs, benchmarkResults } = Route.useLoaderData();
  const { t } = useI18n();

  return (
    <div className="flex flex-col flex-1">
      <SiteHeader />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-6 pb-20 sm:px-6 sm:py-8 lg:px-8"
      >
        <CompareWorkspace models={selected} allModels={allModels} dropped={dropped} families={families} benchsift={benchsift} benchmarkResults={benchmarkResults} />
        {selected.length === 0 && (
          <>
            <section aria-labelledby="compare-intro" className="mt-10 border-t pt-6">
              <h2 id="compare-intro" className="text-base font-semibold">{t.seoContent.compareIntro.title}</h2>
              <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground text-pretty">{t.seoContent.compareIntro.body}</p>
            </section>
            <ComparePairLinks id="popular-comparisons" title={t.seoContent.compareIntro.popular} pairs={popularPairs} className="mt-6 border-t-0 pt-0" />
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
