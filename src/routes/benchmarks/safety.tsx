import { useCallback, useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { fetchAaSafetyData } from "@/lib/server-fns";
import { AA_SAFETY_COMPONENTS, AA_SAFETY_SOURCE_URL, parseAaSafetySearch, type AaSafetySearch } from "@/lib/aa-safety-data";
import { SafetyView } from "@/components/safety/safety-view";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { benchmarkHead } from "@/lib/route-seo";
import { aaSafetySummary } from "@/lib/benchmark-summaries";
import { DataSummary } from "@/components/data-summary";
import { RelatedBenchmarks } from "@/components/benchmark-page";

export const Route = createFileRoute("/benchmarks/safety")({
  validateSearch: parseAaSafetySearch,
  // The view state lives in the URL; changing it must not refetch the leaderboard.
  shouldReload: ({ cause }) => cause !== "stay",
  head: ({ match, loaderData }) =>
    benchmarkHead({
      lang: match.context.lang,
      key: "safety",
      path: "/benchmarks/safety",
      name: "Artificial Analysis Safety Index",
      summary: loaderData ? aaSafetySummary(loaderData) : null,
      creator: { name: "Artificial Analysis", url: "https://artificialanalysis.ai" },
      sourceUrl: AA_SAFETY_SOURCE_URL,
      measured: ["Safety Index", "Refusal rate on harmful tasks", "Compliance rate on harmless tasks", ...AA_SAFETY_COMPONENTS.map((component) => component.name)],
    }),
  loader: async () => fetchAaSafetyData(),
  component: SafetyPage,
});

function SafetyPage() {
  const data = Route.useLoaderData();
  const summary = useMemo(() => aaSafetySummary(data), [data]);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const updateSearch = useCallback(
    (next: AaSafetySearch) => void navigate({ search: next, replace: true, resetScroll: false }),
    [navigate],
  );
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <SafetyView data={data} summary={<DataSummary data={summary} />} search={search} onSearchChange={updateSearch} />
        <RelatedBenchmarks current="/benchmarks/safety" />
      </main>
      <SiteFooter />
    </div>
  );
}
