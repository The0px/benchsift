import { useCallback } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { LeaderboardPage } from "@/components/leaderboard/leaderboard-page";
import { leaderboardSummary } from "@/lib/benchmark-summaries";
import { parseLeaderboardSearch, type LeaderboardSearch } from "@/lib/leaderboard-data";
import { PROGRESS_INDEX_SOURCE_URL, PROGRESS_INDEX_SPEC } from "@/lib/progress-index-data";
import { benchmarkHead } from "@/lib/route-seo";
import { fetchProgressIndexData } from "@/lib/server-fns";

export const Route = createFileRoute("/benchmarks/progress-index")({
  validateSearch: parseLeaderboardSearch,
  // The view state lives in the URL; changing it must not refetch the leaderboard.
  shouldReload: ({ cause }) => cause !== "stay",
  head: ({ match, loaderData }) =>
    benchmarkHead({
      lang: match.context.lang,
      key: "progressIndex",
      path: "/benchmarks/progress-index",
      name: "AA Progress Index",
      summary: loaderData ? leaderboardSummary("AA Progress Index", "progressIndex", loaderData, PROGRESS_INDEX_SPEC) : null,
      creator: { name: "Artificial Analysis", url: "https://artificialanalysis.ai" },
      sourceUrl: PROGRESS_INDEX_SOURCE_URL,
      measured: ["General ability on one scale over time", "Release date"],
    }),
  loader: async () => fetchProgressIndexData(),
  component: Page,
});

function Page() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const updateSearch = useCallback(
    (next: LeaderboardSearch) => void navigate({ search: next, replace: true, resetScroll: false }),
    [navigate],
  );
  return <LeaderboardPage page="progressIndex" path="/benchmarks/progress-index" name="AA Progress Index" data={data} spec={PROGRESS_INDEX_SPEC} logo="artificialAnalysis" sourceUrl={PROGRESS_INDEX_SOURCE_URL} search={search} onSearchChange={updateSearch} />;
}
