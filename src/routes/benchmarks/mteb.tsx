import { useCallback } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { LeaderboardPage } from "@/components/leaderboard/leaderboard-page";
import { leaderboardSummary } from "@/lib/benchmark-summaries";
import { parseLeaderboardSearch, type LeaderboardSearch } from "@/lib/leaderboard-data";
import { MTEB_SOURCE_URL, MTEB_SPEC } from "@/lib/mteb-data";
import { benchmarkHead } from "@/lib/route-seo";
import { fetchMtebData } from "@/lib/server-fns";

export const Route = createFileRoute("/benchmarks/mteb")({
  validateSearch: parseLeaderboardSearch,
  // The view state lives in the URL; changing it must not refetch the leaderboard.
  shouldReload: ({ cause }) => cause !== "stay",
  head: ({ match, loaderData }) =>
    benchmarkHead({
      lang: match.context.lang,
      key: "mteb",
      path: "/benchmarks/mteb",
      name: "MTEB",
      summary: loaderData ? leaderboardSummary("MTEB", "mteb", loaderData, MTEB_SPEC) : null,
      creator: { name: "MTEB", url: "https://huggingface.co/mteb" },
      sourceUrl: MTEB_SOURCE_URL,
      measured: ["Mean score over all tasks", "Mean score over task types", "Parameters", "Embedding dimensions", "Maximum input tokens"],
    }),
  loader: async () => fetchMtebData(),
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
  return <LeaderboardPage page="mteb" path="/benchmarks/mteb" name="MTEB" data={data} spec={MTEB_SPEC} logo="mteb" sourceUrl={MTEB_SOURCE_URL} search={search} onSearchChange={updateSearch} />;
}
