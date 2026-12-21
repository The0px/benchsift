import { useCallback } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { LeaderboardPage } from "@/components/leaderboard/leaderboard-page";
import { leaderboardSummary } from "@/lib/benchmark-summaries";
import { parseLeaderboardSearch, type LeaderboardSearch } from "@/lib/leaderboard-data";
import { AA_ARENAS_SOURCE_URL, AA_ARENAS_SPEC } from "@/lib/aa-arenas-data";
import { benchmarkHead } from "@/lib/route-seo";
import { fetchAaArenasData } from "@/lib/server-fns";

export const Route = createFileRoute("/benchmarks/aa-arenas")({
  validateSearch: parseLeaderboardSearch,
  // The view state lives in the URL; changing it must not refetch the leaderboard.
  shouldReload: ({ cause }) => cause !== "stay",
  head: ({ match, loaderData }) =>
    benchmarkHead({
      lang: match.context.lang,
      key: "aaArenas",
      path: "/benchmarks/aa-arenas",
      name: "AA Arenas",
      summary: loaderData ? leaderboardSummary("AA Arenas", "aaArenas", loaderData, AA_ARENAS_SPEC) : null,
      creator: { name: "Artificial Analysis", url: "https://artificialanalysis.ai" },
      sourceUrl: AA_ARENAS_SOURCE_URL,
      measured: ["Elo rating from blind votes", "95% confidence interval", "Votes"],
    }),
  loader: async () => fetchAaArenasData(),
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
  return <LeaderboardPage page="aaArenas" path="/benchmarks/aa-arenas" name="AA Arenas" data={data} spec={AA_ARENAS_SPEC} logo="artificialAnalysis" sourceUrl={AA_ARENAS_SOURCE_URL} search={search} onSearchChange={updateSearch} />;
}
