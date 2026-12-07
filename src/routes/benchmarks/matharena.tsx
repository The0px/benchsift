import { useCallback } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { LeaderboardPage } from "@/components/leaderboard/leaderboard-page";
import { leaderboardSummary } from "@/lib/benchmark-summaries";
import { parseLeaderboardSearch, type LeaderboardSearch } from "@/lib/leaderboard-data";
import { MATHARENA_SOURCE_URL, MATHARENA_SPEC } from "@/lib/matharena-data";
import { benchmarkHead } from "@/lib/route-seo";
import { fetchMathArenaData } from "@/lib/server-fns";

export const Route = createFileRoute("/benchmarks/matharena")({
  validateSearch: parseLeaderboardSearch,
  // The view state lives in the URL; changing it must not refetch the leaderboard.
  shouldReload: ({ cause }) => cause !== "stay",
  head: ({ match, loaderData }) =>
    benchmarkHead({
      lang: match.context.lang,
      key: "mathArena",
      path: "/benchmarks/matharena",
      name: "MathArena",
      summary: loaderData ? leaderboardSummary("MathArena", "mathArena", loaderData, MATHARENA_SPEC) : null,
      creator: { name: "MathArena", url: "https://matharena.ai" },
      sourceUrl: MATHARENA_SOURCE_URL,
      measured: ["Expected performance on mathematics competitions", "95% confidence interval", "Expected cost per problem"],
    }),
  loader: async () => fetchMathArenaData(),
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
  return <LeaderboardPage page="mathArena" path="/benchmarks/matharena" name="MathArena" data={data} spec={MATHARENA_SPEC} logo="mathArena" sourceUrl={MATHARENA_SOURCE_URL} search={search} onSearchChange={updateSearch} />;
}
