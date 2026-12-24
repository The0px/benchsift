import { useCallback } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { LeaderboardPage } from "@/components/leaderboard/leaderboard-page";
import { leaderboardSummary } from "@/lib/benchmark-summaries";
import { parseLeaderboardSearch, type LeaderboardSearch } from "@/lib/leaderboard-data";
import { benchmarkHead } from "@/lib/route-seo";
import { fetchOsworldData } from "@/lib/server-fns";
import { OSWORLD_SOURCE_URL, OSWORLD_SPEC } from "@/lib/osworld-data";

export const Route = createFileRoute("/benchmarks/osworld")({
  validateSearch: parseLeaderboardSearch,
  // The view state lives in the URL; changing it must not refetch the leaderboard.
  shouldReload: ({ cause }) => cause !== "stay",
  head: ({ match, loaderData }) =>
    benchmarkHead({
      lang: match.context.lang,
      key: "osworld",
      path: "/benchmarks/osworld",
      name: "OSWorld 2.0",
      summary: loaderData ? leaderboardSummary("OSWorld 2.0", "osworld", loaderData, OSWORLD_SPEC) : null,
      creator: { name: "XLANG Lab", url: "https://xlang.ai" },
      sourceUrl: OSWORLD_SOURCE_URL,
      measured: ["Share of tasks fully completed", "Partial score", "Cost per task"],
    }),
  loader: async () => fetchOsworldData(),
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
  return <LeaderboardPage page="osworld" examples="osworld" path="/benchmarks/osworld" name="OSWorld 2.0" data={data} spec={OSWORLD_SPEC} logo="osworld" sourceUrl={OSWORLD_SOURCE_URL} search={search} onSearchChange={updateSearch} />;
}
