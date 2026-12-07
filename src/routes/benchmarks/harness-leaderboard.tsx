import { useCallback, useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { fetchHarnessLeaderboardData } from "@/lib/server-fns";
import { HARNESS_LEADERBOARD_SOURCE_URL, parseHarnessLeaderboardSearch, type HarnessLeaderboardSearch } from "@/lib/harness-leaderboard-data";
import { HarnessLeaderboardView } from "@/components/harness-leaderboard/harness-leaderboard-view";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { benchmarkHead } from "@/lib/route-seo";
import { harnessLeaderboardSummary } from "@/lib/benchmark-summaries";
import { DataSummary } from "@/components/data-summary";
import { RelatedBenchmarks } from "@/components/benchmark-page";

export const Route = createFileRoute("/benchmarks/harness-leaderboard")({
  validateSearch: parseHarnessLeaderboardSearch,
  // The view state lives in the URL; changing it must not refetch the leaderboard.
  shouldReload: ({ cause }) => cause !== "stay",
  head: ({ match, loaderData }) =>
    benchmarkHead({
      lang: match.context.lang,
      key: "harnessLeaderboard",
      path: "/benchmarks/harness-leaderboard",
      name: "Harness Leaderboard",
      summary: loaderData ? harnessLeaderboardSummary(loaderData) : null,
      creator: { name: "harness-hub", url: "https://huggingface.co/harness-hub" },
      sourceUrl: HARNESS_LEADERBOARD_SOURCE_URL,
      measured: ["Resolve rate with the model held fixed", "Cost per trial", "Tokens per trial", "Time per trial", "Tasks resolved on all three attempts"],
    }),
  loader: async () => fetchHarnessLeaderboardData(),
  component: HarnessLeaderboardPage,
});

function HarnessLeaderboardPage() {
  const data = Route.useLoaderData();
  const summary = useMemo(() => harnessLeaderboardSummary(data), [data]);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const updateSearch = useCallback(
    (next: HarnessLeaderboardSearch) => void navigate({ search: next, replace: true, resetScroll: false }),
    [navigate],
  );
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <HarnessLeaderboardView data={data} summary={<DataSummary data={summary} />} search={search} onSearchChange={updateSearch} />
        <RelatedBenchmarks current="/benchmarks/harness-leaderboard" />
      </main>
      <SiteFooter />
    </div>
  );
}
