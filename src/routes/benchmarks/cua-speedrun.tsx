import { useCallback } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { LeaderboardPage } from "@/components/leaderboard/leaderboard-page";
import { leaderboardSummary } from "@/lib/benchmark-summaries";
import { parseLeaderboardSearch, type LeaderboardSearch } from "@/lib/leaderboard-data";
import { benchmarkHead } from "@/lib/route-seo";
import { fetchCuaSpeedrunData } from "@/lib/server-fns";
import { CUA_SPEEDRUN_SOURCE_URL, CUA_SPEEDRUN_SPEC } from "@/lib/cua-speedrun-data";

export const Route = createFileRoute("/benchmarks/cua-speedrun")({
  validateSearch: parseLeaderboardSearch,
  // The view state lives in the URL; changing it must not refetch the leaderboard.
  shouldReload: ({ cause }) => cause !== "stay",
  head: ({ match, loaderData }) =>
    benchmarkHead({
      lang: match.context.lang,
      key: "cuaSpeedrun",
      path: "/benchmarks/cua-speedrun",
      name: "cua-speedrun",
      summary: loaderData ? leaderboardSummary("cua-speedrun", "cuaSpeedrun", loaderData, CUA_SPEEDRUN_SPEC) : null,
      creator: { name: "Carnegie Mellon University", url: "https://www.cmu.edu" },
      sourceUrl: CUA_SPEEDRUN_SOURCE_URL,
      measured: ["Mean score with partial credit", "Time per task", "Model cost per task", "Steps per task"],
    }),
  loader: async () => fetchCuaSpeedrunData(),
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
  return <LeaderboardPage page="cuaSpeedrun" examples="cuaSpeedrun" path="/benchmarks/cua-speedrun" name="cua-speedrun" data={data} spec={CUA_SPEEDRUN_SPEC} logo="cuaSpeedrun" sourceUrl={CUA_SPEEDRUN_SOURCE_URL} search={search} onSearchChange={updateSearch} />;
}
