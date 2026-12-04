import { useCallback, useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { fetchHermesIndexData } from "@/lib/server-fns";
import { HERMES_INDEX_SOURCE_URL, parseHermesIndexSearch, type HermesIndexSearch } from "@/lib/hermes-index-data";
import { HermesIndexView } from "@/components/hermes-index/hermes-index-view";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { benchmarkHead } from "@/lib/route-seo";
import { hermesIndexSummary } from "@/lib/benchmark-summaries";
import { DataSummary } from "@/components/data-summary";
import { RelatedBenchmarks } from "@/components/benchmark-page";

export const Route = createFileRoute("/benchmarks/hermes-index")({
  validateSearch: parseHermesIndexSearch,
  // The view state lives in the URL; changing it must not refetch the leaderboard.
  shouldReload: ({ cause }) => cause !== "stay",
  head: ({ match, loaderData }) =>
    benchmarkHead({
      lang: match.context.lang,
      key: "hermesIndex",
      path: "/benchmarks/hermes-index",
      name: "Hermes Index",
      summary: loaderData ? hermesIndexSummary(loaderData) : null,
      creator: { name: "Nous Research", url: "https://nousresearch.com" },
      sourceUrl: HERMES_INDEX_SOURCE_URL,
      measured: ["Hermes Index", "Average cost per task", "Hermes Bench", "TerminalBench 4", "TerminalBench Science", "SkillsBench"],
    }),
  loader: async () => fetchHermesIndexData(),
  component: HermesIndexPage,
});

function HermesIndexPage() {
  const data = Route.useLoaderData();
  const summary = useMemo(() => hermesIndexSummary(data), [data]);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const updateSearch = useCallback(
    (next: HermesIndexSearch) => void navigate({ search: next, replace: true, resetScroll: false }),
    [navigate],
  );
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <HermesIndexView data={data} summary={<DataSummary data={summary} />} search={search} onSearchChange={updateSearch} />
        <RelatedBenchmarks current="/benchmarks/hermes-index" />
      </main>
      <SiteFooter />
    </div>
  );
}
