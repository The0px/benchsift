import { useCallback } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { LeaderboardPage } from "@/components/leaderboard/leaderboard-page";
import { leaderboardSummary } from "@/lib/benchmark-summaries";
import { parseLeaderboardSearch, type LeaderboardSearch } from "@/lib/leaderboard-data";
import { benchmarkHead } from "@/lib/route-seo";
import { fetchValsAiData } from "@/lib/server-fns";
import { VALS_AI_ORIGIN, VALS_AI_SOURCE_URL, VALS_AI_SPEC } from "@/lib/vals-ai-data";

export const Route = createFileRoute("/benchmarks/vals-ai")({
  validateSearch: parseLeaderboardSearch,
  // The view state lives in the URL; changing it must not refetch the leaderboard.
  shouldReload: ({ cause }) => cause !== "stay",
  head: ({ match, loaderData }) =>
    benchmarkHead({
      lang: match.context.lang,
      key: "valsAi",
      path: "/benchmarks/vals-ai",
      name: "Vals AI",
      summary: loaderData ? leaderboardSummary("Vals AI", "valsAi", loaderData, VALS_AI_SPEC) : null,
      creator: { name: "Vals AI", url: VALS_AI_ORIGIN },
      sourceUrl: VALS_AI_SOURCE_URL,
      measured: ["Weighted score on professional tasks", "Score per sector or component benchmark", "Cost per task", "Time per task"],
    }),
  loader: async () => fetchValsAiData(),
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
  return <LeaderboardPage page="valsAi" path="/benchmarks/vals-ai" name="Vals AI" data={data} spec={VALS_AI_SPEC} logo="valsAi" sourceUrl={VALS_AI_SOURCE_URL} search={search} onSearchChange={updateSearch} />;
}
