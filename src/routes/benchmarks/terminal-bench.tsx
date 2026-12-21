import { useCallback } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { LeaderboardPage } from "@/components/leaderboard/leaderboard-page";
import { leaderboardSummary } from "@/lib/benchmark-summaries";
import { parseLeaderboardSearch, type LeaderboardSearch } from "@/lib/leaderboard-data";
import { TERMINAL_BENCH_SOURCE_URL, TERMINAL_BENCH_SPEC } from "@/lib/terminal-bench-data";
import { benchmarkHead } from "@/lib/route-seo";
import { fetchTerminalBenchData } from "@/lib/server-fns";

export const Route = createFileRoute("/benchmarks/terminal-bench")({
  validateSearch: parseLeaderboardSearch,
  // The view state lives in the URL; changing it must not refetch the leaderboard.
  shouldReload: ({ cause }) => cause !== "stay",
  head: ({ match, loaderData }) =>
    benchmarkHead({
      lang: match.context.lang,
      key: "terminalBench",
      path: "/benchmarks/terminal-bench",
      name: "Terminal-Bench",
      summary: loaderData ? leaderboardSummary("Terminal-Bench", "terminalBench", loaderData, TERMINAL_BENCH_SPEC) : null,
      creator: { name: "Terminal-Bench", url: "https://www.tbench.ai" },
      sourceUrl: TERMINAL_BENCH_SOURCE_URL,
      measured: ["Resolution rate on terminal tasks", "95% confidence interval", "Cost of the full run", "Tokens used"],
    }),
  loader: async () => fetchTerminalBenchData(),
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
  return <LeaderboardPage page="terminalBench" path="/benchmarks/terminal-bench" name="Terminal-Bench" data={data} spec={TERMINAL_BENCH_SPEC} logo="terminalBench" sourceUrl={TERMINAL_BENCH_SOURCE_URL} search={search} onSearchChange={updateSearch} />;
}
