import { createFileRoute } from "@tanstack/react-router";
import { BenchmarkHubView } from "@/components/benchmark-hub/benchmark-hub-view";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { pageHead } from "@/lib/route-seo";
import { localizedUrl } from "@/lib/seo";
import { fetchBenchmarkHub } from "@/lib/server-fns";

export const Route = createFileRoute("/benchmarks/")({
  head: ({ match }) =>
    pageHead(match.context.lang, "benchmarks", "/benchmarks", {
      crumb: "Benchmarks",
      jsonLd: [{
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Benchmarks",
        url: localizedUrl("/benchmarks", match.context.lang),
        inLanguage: match.context.lang,
      }],
    }),
  loader: async () => fetchBenchmarkHub(),
  component: BenchmarksPage,
});

function BenchmarksPage() {
  const entries = Route.useLoaderData();
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <BenchmarkHubView entries={entries} />
      </main>
      <SiteFooter />
    </div>
  );
}
