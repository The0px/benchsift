import { useEffect, useRef } from "react";
import { Link } from "@/components/link";
import { BenchSiftMascot } from "@/components/benchsift-mascot";
import { ModelProviderIcon } from "@/components/model-provider-icon";
import { getModelLogoKey } from "@/lib/provider-map";
import { useI18n } from "@/lib/i18n";
import { useCompare } from "@/lib/compare-store";
import { selectionGesture, type MascotHandle } from "@/lib/kingfisher";
import type { CatalogSearch } from "@/lib/catalog-search";
import type { LatestModelSummary } from "@/lib/home-catalog";
import type { BenchmarkNews } from "@/lib/benchmark-hub";
import { BenchmarkLogo } from "@/components/benchmark-logo";
import { BENCHMARK_LINKS } from "@/components/nav-links";

const CHIP =
  "flex h-8 shrink-0 items-center gap-2 rounded-full border bg-card pl-1 pr-3 text-xs hover:border-foreground/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** The title, one line on what the page is for, and what is new as one quiet row of chips. */
export function HomeHero({ count, latestModels, benchmarkNews, rank }: {
  count: number;
  latestModels: LatestModelSummary[];
  benchmarkNews: BenchmarkNews[];
  rank?: CatalogSearch["rank"];
}) {
  const { lang, t } = useI18n();
  const { lastChange, selected } = useCompare();
  const mascot = useRef<MascotHandle>(null);
  const previous = useRef({ rank, lastChange, count: selected.length });
  useEffect(() => {
    const before = previous.current;
    previous.current = { rank, lastChange, count: selected.length };
    if (rank !== before.rank) mascot.current?.respond("look", document.activeElement);
    else if (lastChange && lastChange !== before.lastChange) {
      mascot.current?.respond(selectionGesture(before.count, selected.length), document.activeElement);
    }
  }, [rank, lastChange, selected.length]);

  const news = benchmarkNews.flatMap((entry) => {
    const link = BENCHMARK_LINKS.find((candidate) => candidate.href === entry.href);
    return link ? [{ ...entry, link }] : [];
  });
  return (
    <header className="panorama-intro mb-6 sm:mb-8">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 sm:gap-x-5">
        <h1 className="flex flex-wrap items-baseline gap-x-2 text-[clamp(1.375rem,6.25vw,1.875rem)] font-semibold leading-tight sm:gap-x-3 sm:text-4xl">
          {t.hero.title}
          <span className="figure text-sm font-normal text-muted-foreground sm:text-base">{count.toLocaleString(lang)}</span>
        </h1>
        <BenchSiftMascot ref={mascot} pose="flight" className="-my-2 size-16 sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:-my-3 sm:size-25" />
        <p className="col-span-full max-w-2xl text-sm text-balance text-muted-foreground sm:col-span-1 sm:col-start-1 sm:text-base">{t.hero.description}</p>
      </div>
      {(latestModels.length > 0 || news.length > 0) && (
        <nav aria-label={t.hero.latestModels} className="-mx-4 mt-4 -mb-2 flex h-11 items-center gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:mb-0 sm:h-9 sm:px-0 pointer-coarse:-mb-2 pointer-coarse:h-11">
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
