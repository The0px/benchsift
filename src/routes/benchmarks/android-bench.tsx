import { useCallback, useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { fetchAndroidBenchData } from "@/lib/server-fns";
import { ANDROID_BENCH_SOURCE_URL, parseAndroidBenchSearch, type AndroidBenchSearch } from "@/lib/android-bench-data";
import { AndroidBenchView } from "@/components/android-bench/android-bench-view";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { benchmarkHead } from "@/lib/route-seo";
import { androidBenchSummary } from "@/lib/benchmark-summaries";
import { DataSummary } from "@/components/data-summary";
import { RelatedBenchmarks } from "@/components/benchmark-page";

export const Route = createFileRoute("/benchmarks/android-bench")({
  validateSearch: parseAndroidBenchSearch,
  // The view state lives in the URL; changing it must not refetch the leaderboard.
  shouldReload: ({ cause }) => cause !== "stay",
  head: ({ match, loaderData }) =>
    benchmarkHead({
      lang: match.context.lang,
      key: "androidBench",
      path: "/benchmarks/android-bench",
      name: "Android Bench",
      summary: loaderData ? androidBenchSummary(loaderData) : null,
      creator: { name: "Google", url: "https://developer.android.com" },
      sourceUrl: ANDROID_BENCH_SOURCE_URL,
      measured: ["Pass rate", "Confidence interval", "Completion rate", "Average latency", "Average cost per full run"],
    }),
  loader: async () => fetchAndroidBenchData(),
  component: AndroidBenchPage,
});

function AndroidBenchPage() {
  const data = Route.useLoaderData();
  const summary = useMemo(() => androidBenchSummary(data), [data]);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const updateSearch = useCallback(
    (next: AndroidBenchSearch) => void navigate({ search: next, replace: true, resetScroll: false }),
    [navigate],
  );
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <AndroidBenchView data={data} summary={<DataSummary data={summary} />} search={search} onSearchChange={updateSearch} />
        <RelatedBenchmarks current="/benchmarks/android-bench" />
      </main>
      <SiteFooter />
    </div>
  );
}
