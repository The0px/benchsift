import { useCallback } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { LeaderboardPage } from "@/components/leaderboard/leaderboard-page";
import { leaderboardSummary } from "@/lib/benchmark-summaries";
import { parseLeaderboardSearch, type LeaderboardSearch } from "@/lib/leaderboard-data";
import { DAIS_SOURCE_URL, DAIS_SPEC } from "@/lib/dais-data";
import { benchmarkHead } from "@/lib/route-seo";
import { fetchDaisData } from "@/lib/server-fns";

export const Route = createFileRoute("/benchmarks/dais")({
  validateSearch: parseLeaderboardSearch,
  // The view state lives in the URL; changing it must not refetch the leaderboard.
  shouldReload: ({ cause }) => cause !== "stay",
  head: ({ match, loaderData }) =>
    benchmarkHead({
      lang: match.context.lang,
      key: "dais",
      path: "/benchmarks/dais",
      name: "DAIS-2",
      summary: loaderData ? leaderboardSummary("DAIS-2", "dais", loaderData, DAIS_SPEC) : null,
      creator: { name: "David AI", url: "https://withdavid.ai" },
      sourceUrl: DAIS_SOURCE_URL,
      measured: ["Transcription error rate (WER, CER)", "Semantic error rate", "Diarization error rate"],
    }),
  loader: async () => fetchDaisData(),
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
  return <LeaderboardPage page="dais" path="/benchmarks/dais" name="DAIS-2" data={data} spec={DAIS_SPEC} logo="davidAi" sourceUrl={DAIS_SOURCE_URL} search={search} onSearchChange={updateSearch} />;
}
