import { createFileRoute } from "@tanstack/react-router";
import { ExamplesView } from "@/components/examples/examples-view";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { pageHead } from "@/lib/route-seo";
import { fetchExampleModels } from "@/lib/server-fns";

export const Route = createFileRoute("/examples")({
  head: ({ match }) => pageHead(match.context.lang, "examples", "/examples"),
  loader: async () => fetchExampleModels(),
  component: ExamplesPage,
});

function ExamplesPage() {
  const models = Route.useLoaderData();
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <ExamplesView models={models} />
      </main>
      <SiteFooter />
    </div>
  );
}
