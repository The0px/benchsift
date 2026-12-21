import { Link } from "@/components/link";
import { ModelProviderIcon } from "@/components/model-provider-icon";
import { getModelLogoKey } from "@/lib/provider-map";
import { useI18n } from "@/lib/i18n";
import type { LatestModelSummary } from "@/lib/home-catalog";
import type { BenchmarkNews } from "@/lib/benchmark-hub";
import { BenchmarkLogo } from "@/components/benchmark-logo";
import { BENCHMARK_LINKS } from "@/components/nav-links";

const CHIP =
  "flex h-8 shrink-0 items-center gap-2 rounded-full border bg-card pl-1 pr-3 text-xs hover:border-foreground/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** The title, one line on what the page is for, and what is new as one quiet row of chips. */
export function HomeHero({ count, latestModels, benchmarkNews }: { count: number; latestModels: LatestModelSummary[]; benchmarkNews: BenchmarkNews[] }) {
  const { lang, t } = useI18n();
  const news = benchmarkNews.flatMap((entry) => {
    const link = BENCHMARK_LINKS.find((candidate) => candidate.href === entry.href);
    return link ? [{ ...entry, link }] : [];
  });
  return (
    <header className="mb-6 sm:mb-8">
      <h1 className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-3xl font-semibold leading-tight sm:text-4xl">
        {t.hero.title}
        <span className="figure text-base font-normal text-muted-foreground">{count.toLocaleString(lang)}</span>
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">{t.hero.description}</p>
      {(latestModels.length > 0 || news.length > 0) && (
        <nav aria-label={t.hero.latestModels} className="-mx-4 mt-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0">
          <span className="shrink-0 text-xs font-medium text-muted-foreground">{lang === "fr" ? "Nouveau" : "New"}</span>
          {latestModels.map((model) => (
            <Link key={model.slug} href={`/models/${model.slug}`} className={CHIP}>
              <ModelProviderIcon provider={getModelLogoKey(model.slug, model.providerSlug)} iconUrl={model.providerIconUrl} size={22} />
              <span className="font-medium">{model.name}</span>
            </Link>
          ))}
          {news.map(({ href, link, kind }) => (
            <Link key={href} href={href} className={CHIP}>
              <span className="flex size-[22px] items-center justify-center"><BenchmarkLogo logo={link.logo} size={16} /></span>
              <span className="font-medium">{link.label(t)}</span>
              <span className="text-muted-foreground">{kind === "added" ? t.hero.benchmarkAdded : t.hero.benchmarkUpdated}</span>
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
