import { useCallback, useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { fetchDeepSweData } from "@/lib/server-fns";
import { DeepSweView } from "@/components/deepswe/deepswe-view";
import { parseDeepSweSearch, type DeepSweSearch } from "@/lib/deepswe-data";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { benchmarkHead } from "@/lib/route-seo";
import { deepSweSummary } from "@/lib/benchmark-summaries";
import { DataSummary } from "@/components/data-summary";
import { RelatedBenchmarks } from "@/components/benchmark-page";

export const Route = createFileRoute("/benchmarks/deepswe")({
  validateSearch: parseDeepSweSearch,
  // The view state lives in the URL; changing it must not refetch the leaderboard.
  shouldReload: ({ cause }) => cause !== "stay",
  head: ({ match, loaderData }) =>
    benchmarkHead({
      lang: match.context.lang,
      key: "deepswe",
      path: "/benchmarks/deepswe",
      name: "DeepSWE",
      summary: loaderData ? deepSweSummary(loaderData) : null,
      creator: { name: "Datacurve", url: "https://datacurve.ai" },
      sourceUrl: "https://deepswe.datacurve.ai/",
      measured: ["pass@1", "pass@4", "Cost per task (USD)", "Duration per task (s)"],
    }),
  loader: async () => fetchDeepSweData(),
  component: DeepSwePage,
});

function DeepSwePage() {
  const data = Route.useLoaderData();
  const summary = useMemo(() => deepSweSummary(data), [data]);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const updateSearch = useCallback(
    (next: DeepSweSearch) => void navigate({ search: next, replace: true, resetScroll: false }),
    [navigate],
  );
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <DeepSweView data={data} summary={<DataSummary data={summary} />} search={search} onSearchChange={updateSearch} />
        <RelatedBenchmarks current="/benchmarks/deepswe" />
      </main>
      <SiteFooter />
    </div>
  );
}
