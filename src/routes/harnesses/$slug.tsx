import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { fetchHarnessProfile } from "@/lib/server-fns";
import { HarnessProfileView } from "@/components/harness/harness-profile-view";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { translationsFor } from "@/lib/i18n";
import { breadcrumbJsonLd, seo } from "@/lib/seo";

export const Route = createFileRoute("/harnesses/$slug")({
  loader: async ({ params }) => {
    const profile = await fetchHarnessProfile({ data: params.slug });
    if (!profile) throw notFound();
    // A source's own spelling of the harness (kimi-code-cli…) moves to the profile's address.
    if (params.slug !== profile.slug) throw redirect({
      to: "/harnesses/$slug", params: { slug: profile.slug }, statusCode: 301,
    });
    return profile;
  },
  head: ({ match, loaderData }) => {
    if (!loaderData) return {};
    const lang = match.context.lang;
    const t = translationsFor(lang);
    const path = `/harnesses/${loaderData.slug}`;
    return seo({
      title: t.seo.harness.title(loaderData.name),
      description: t.seo.harness.description(loaderData.name, loaderData.agents.length, loaderData.hub.length),
      lang,
      path,
      jsonLd: [
        breadcrumbJsonLd(lang, [
          { name: t.seo.breadcrumb.home, path: "/" },
          { name: t.agents.title, path: "/agents/coding" },
          { name: loaderData.name, path },
        ]),
      ],
    });
  },
  component: HarnessPage,
});

function HarnessPage() {
  const data = Route.useLoaderData();
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader backHref="/agents/coding" />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <HarnessProfileView data={data} />
      </main>
      <SiteFooter />
    </div>
  );
}
