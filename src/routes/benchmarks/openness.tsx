import { useCallback, useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { fetchOpennessData } from "@/lib/server-fns";
import { OPENNESS_SOURCE_URL, parseOpennessSearch, type OpennessSearch } from "@/lib/openness-data";
import { OpennessView } from "@/components/openness/openness-view";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { benchmarkHead } from "@/lib/route-seo";
import { opennessSummary } from "@/lib/benchmark-summaries";
import { DataSummary } from "@/components/data-summary";
import { RelatedBenchmarks } from "@/components/benchmark-page";

export const Route = createFileRoute("/benchmarks/openness")({
  validateSearch: parseOpennessSearch,
  // The view state lives in the URL; changing it must not refetch the leaderboard.
  shouldReload: ({ cause }) => cause !== "stay",
  head: ({ match, loaderData }) =>
    benchmarkHead({
      lang: match.context.lang,
      key: "openness",
      path: "/benchmarks/openness",
      name: "Artificial Analysis Openness Index",
      summary: loaderData ? opennessSummary(loaderData) : null,
      creator: { name: "Artificial Analysis", url: "https://artificialanalysis.ai" },
      sourceUrl: OPENNESS_SOURCE_URL,
      measured: ["Openness Index", "Model availability", "Model transparency", "Pre-training data access and licence", "Post-training data access and licence"],
    }),
  loader: async () => fetchOpennessData(),
  component: OpennessPage,
});

function OpennessPage() {
  const data = Route.useLoaderData();
  const summary = useMemo(() => opennessSummary(data), [data]);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const updateSearch = useCallback(
    (next: OpennessSearch) => void navigate({ search: next, replace: true, resetScroll: false }),
    [navigate],
  );
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <OpennessView data={data} summary={<DataSummary data={summary} />} search={search} onSearchChange={updateSearch} />
        <RelatedBenchmarks current="/benchmarks/openness" />
      </main>
      <SiteFooter />
    </div>
  );
}
