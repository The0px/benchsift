import { useCallback } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { LeaderboardPage } from "@/components/leaderboard/leaderboard-page";
import { leaderboardSummary } from "@/lib/benchmark-summaries";
import { parseLeaderboardSearch, type LeaderboardSearch } from "@/lib/leaderboard-data";
import { OPEN_TTS_SOURCE_URL, OPEN_TTS_SPEC } from "@/lib/open-tts-data";
import { benchmarkHead } from "@/lib/route-seo";
import { fetchOpenTtsData } from "@/lib/server-fns";

export const Route = createFileRoute("/benchmarks/open-tts")({
  validateSearch: parseLeaderboardSearch,
  // The view state lives in the URL; changing it must not refetch the leaderboard.
  shouldReload: ({ cause }) => cause !== "stay",
  head: ({ match, loaderData }) =>
    benchmarkHead({
      lang: match.context.lang,
      key: "openTts",
      path: "/benchmarks/open-tts",
      name: "Open TTS Leaderboard",
      summary: loaderData ? leaderboardSummary("Open TTS Leaderboard", "openTts", loaderData, OPEN_TTS_SPEC) : null,
      creator: { name: "Hugging Face", url: "https://huggingface.co" },
      sourceUrl: OPEN_TTS_SOURCE_URL,
      measured: ["Error rate of the transcribed speech (WER, CER)", "Speaker similarity", "Predicted naturalness (UTMOS)", "Time to first audio"],
    }),
  loader: async () => fetchOpenTtsData(),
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
  return <LeaderboardPage page="openTts" path="/benchmarks/open-tts" name="Open TTS Leaderboard" data={data} spec={OPEN_TTS_SPEC} logo="huggingFace" sourceUrl={OPEN_TTS_SOURCE_URL} search={search} onSearchChange={updateSearch} />;
}
