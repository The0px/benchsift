import { useCallback } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { LeaderboardPage } from "@/components/leaderboard/leaderboard-page";
import { leaderboardSummary } from "@/lib/benchmark-summaries";
import { parseLeaderboardSearch, type LeaderboardSearch } from "@/lib/leaderboard-data";
import { ARC_AGI_SOURCE_URL, ARC_AGI_SPEC } from "@/lib/arc-agi-data";
import { benchmarkHead } from "@/lib/route-seo";
import { fetchArcAgiData } from "@/lib/server-fns";

export const Route = createFileRoute("/benchmarks/arc-agi")({
  validateSearch: parseLeaderboardSearch,
  // The view state lives in the URL; changing it must not refetch the leaderboard.
  shouldReload: ({ cause }) => cause !== "stay",
  head: ({ match, loaderData }) =>
    benchmarkHead({
      lang: match.context.lang,
      key: "arcAgi",
      path: "/benchmarks/arc-agi",
      name: "ARC-AGI",
      summary: loaderData ? leaderboardSummary("ARC-AGI", "arcAgi", loaderData, ARC_AGI_SPEC) : null,
      creator: { name: "ARC Prize Foundation", url: "https://arcprize.org" },
      sourceUrl: ARC_AGI_SOURCE_URL,
      measured: ["Share of tasks solved on the semi-private set", "Cost per task"],
    }),
  loader: async () => fetchArcAgiData(),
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
  return <LeaderboardPage page="arcAgi" path="/benchmarks/arc-agi" name="ARC-AGI" data={data} spec={ARC_AGI_SPEC} logo="arcPrize" sourceUrl={ARC_AGI_SOURCE_URL} search={search} onSearchChange={updateSearch} />;
}
