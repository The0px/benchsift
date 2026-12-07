import { useCallback, useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { fetchOpenAsrData } from "@/lib/server-fns";
import { OPEN_ASR_SOURCE_URL, parseOpenAsrSearch, type OpenAsrSearch } from "@/lib/open-asr-data";
import { OpenAsrView } from "@/components/open-asr/open-asr-view";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { benchmarkHead } from "@/lib/route-seo";
import { openAsrSummary } from "@/lib/benchmark-summaries";
import { DataSummary } from "@/components/data-summary";
import { RelatedBenchmarks } from "@/components/benchmark-page";

export const Route = createFileRoute("/benchmarks/open-asr")({
  validateSearch: parseOpenAsrSearch,
  // The view state lives in the URL; changing it must not refetch the leaderboard.
  shouldReload: ({ cause }) => cause !== "stay",
  head: ({ match, loaderData }) =>
    benchmarkHead({
      lang: match.context.lang,
      key: "openAsr",
      path: "/benchmarks/open-asr",
      name: "Open ASR Leaderboard",
      summary: loaderData ? openAsrSummary(loaderData) : null,
      creator: { name: "Hugging Face", url: "https://huggingface.co" },
      sourceUrl: OPEN_ASR_SOURCE_URL,
      measured: ["Average word error rate", "Word error rate per dataset and language", "Inverse real-time factor (RTFx)"],
    }),
  loader: async () => fetchOpenAsrData(),
  component: OpenAsrPage,
});

function OpenAsrPage() {
  const data = Route.useLoaderData();
  const summary = useMemo(() => openAsrSummary(data), [data]);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const updateSearch = useCallback(
    (next: OpenAsrSearch) => void navigate({ search: next, replace: true, resetScroll: false }),
    [navigate],
  );
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <OpenAsrView data={data} summary={<DataSummary data={summary} />} search={search} onSearchChange={updateSearch} />
        <RelatedBenchmarks current="/benchmarks/open-asr" />
      </main>
      <SiteFooter />
    </div>
  );
}
