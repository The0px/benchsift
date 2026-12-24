import { useCallback, useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { fetchCuaDriverBenchData } from "@/lib/server-fns";
import { CUA_DRIVER_BENCH_SOURCE_URL, parseCuaDriverBenchSearch, type CuaDriverBenchSearch } from "@/lib/cua-driver-bench-data";
import { CuaDriverBenchView } from "@/components/cua-driver-bench/cua-driver-bench-view";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { benchmarkHead } from "@/lib/route-seo";
import { cuaDriverBenchSummary } from "@/lib/benchmark-summaries";
import { DataSummary } from "@/components/data-summary";
import { RelatedBenchmarks } from "@/components/benchmark-page";

export const Route = createFileRoute("/benchmarks/cua-driver-bench")({
  validateSearch: parseCuaDriverBenchSearch,
  // The view state lives in the URL; changing it must not refetch the leaderboard.
  shouldReload: ({ cause }) => cause !== "stay",
  head: ({ match, loaderData }) =>
    benchmarkHead({
      lang: match.context.lang,
      key: "cuaDriverBench",
      path: "/benchmarks/cua-driver-bench",
      name: "Cua Driver Bench",
      summary: loaderData ? cuaDriverBenchSummary(loaderData) : null,
      creator: { name: "earakely-scale", url: "https://huggingface.co/earakely-scale" },
      sourceUrl: CUA_DRIVER_BENCH_SOURCE_URL,
      measured: ["Pass rate with the desktop to itself", "Pass rate while a user types", "Share of trials that disturb the user", "Cost per trial", "Time per trial"],
    }),
  loader: async () => fetchCuaDriverBenchData(),
  component: CuaDriverBenchPage,
});

function CuaDriverBenchPage() {
  const data = Route.useLoaderData();
  const summary = useMemo(() => cuaDriverBenchSummary(data), [data]);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const updateSearch = useCallback(
    (next: CuaDriverBenchSearch) => void navigate({ search: next, replace: true, resetScroll: false }),
    [navigate],
  );
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <CuaDriverBenchView data={data} summary={<DataSummary data={summary} />} search={search} onSearchChange={updateSearch} />
        <RelatedBenchmarks current="/benchmarks/cua-driver-bench" />
      </main>
      <SiteFooter />
    </div>
  );
}
