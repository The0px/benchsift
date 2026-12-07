import { useCallback } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { LeaderboardPage } from "@/components/leaderboard/leaderboard-page";
import { leaderboardSummary } from "@/lib/benchmark-summaries";
import { parseLeaderboardSearch, type LeaderboardSearch } from "@/lib/leaderboard-data";
import { LMARENA_SOURCE_URL, LMARENA_SPEC } from "@/lib/lmarena-data";
import { benchmarkHead } from "@/lib/route-seo";
import { fetchLmArenaData } from "@/lib/server-fns";

export const Route = createFileRoute("/benchmarks/lmarena")({
  validateSearch: parseLeaderboardSearch,
  // The view state lives in the URL; changing it must not refetch the leaderboard.
  shouldReload: ({ cause }) => cause !== "stay",
  head: ({ match, loaderData }) =>
    benchmarkHead({
      lang: match.context.lang,
      key: "lmArena",
      path: "/benchmarks/lmarena",
      name: "LMArena",
      summary: loaderData ? leaderboardSummary("LMArena", "lmArena", loaderData, LMARENA_SPEC) : null,
      creator: { name: "Arena", url: "https://huggingface.co/lmarena-ai" },
      sourceUrl: LMARENA_SOURCE_URL,
      measured: ["Rating from blind pairwise votes", "Confidence interval of the rating", "Number of votes"],
    }),
  loader: async () => fetchLmArenaData(),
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
  return <LeaderboardPage page="lmArena" path="/benchmarks/lmarena" name="LMArena" data={data} spec={LMARENA_SPEC} logo="lmArena" sourceUrl={LMARENA_SOURCE_URL} search={search} onSearchChange={updateSearch} />;
}
