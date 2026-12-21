import { createFileRoute } from "@tanstack/react-router";
import { BenchSiftScoreView } from "@/components/benchsift-score/benchsift-score-view";
import { RelatedBenchmarks } from "@/components/benchmark-page";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { benchmarkHead } from "@/lib/route-seo";
import { SITE_URL } from "@/lib/seo";
import { fetchBenchSiftScoreData } from "@/lib/server-fns";

export const Route = createFileRoute("/benchmarks/benchsift-score")({
  head: ({ match }) =>
    benchmarkHead({
      lang: match.context.lang,
      key: "benchsiftScore",
      path: "/benchmarks/benchsift-score",
      name: "BenchSift score",
      summary: null,
      creator: { name: "BenchSift", url: SITE_URL },
      sourceUrl: `${SITE_URL}/benchmarks/benchsift-score`,
      measured: ["BenchSift score (0–100)", "Percentile per source"],
    }),
  loader: async () => fetchBenchSiftScoreData(),
  component: Page,
});

function Page() {
  const data = Route.useLoaderData();
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <BenchSiftScoreView data={data} />
        <RelatedBenchmarks current="/benchmarks/benchsift-score" />
      </main>
      <SiteFooter />
    </div>
  );
}
