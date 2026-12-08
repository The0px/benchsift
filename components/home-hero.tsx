import { Link } from "@/components/link";
import { ArrowRight } from "@/components/icons";
import { CompareMenu } from "@/components/compare-menu";
import { ModelProviderIcon } from "@/components/model-provider-icon";
import { getModelLogoKey } from "@/lib/provider-map";
import { useI18n } from "@/lib/i18n";
import type { LatestModelSummary } from "@/lib/home-catalog";
import type { BenchmarkNews } from "@/lib/benchmark-hub";
import { BenchmarkLogo } from "@/components/benchmark-logo";
import { BENCHMARK_LINKS } from "@/components/nav-links";
import { cn } from "@/lib/utils";
import { PageCat } from "@/components/diorama/page-cat";
import { Odometer } from "@/components/odometer";
import { TitleLetters } from "@/components/title-letters";

const STRIP = "latest-models-strip -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:overflow-visible sm:px-0 sm:pb-0";
const CARD = "group flex h-full items-center gap-3 rounded-xl border bg-card p-3 transition-[border-color,background-color] hover:border-foreground/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const HEADING = "mb-3 font-mono text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground";

function shortDate(value: string, lang: "en" | "fr"): string | null {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat(lang === "fr" ? "fr-FR" : "en-US", { day: "numeric", month: "short", timeZone: "UTC" }).format(date) : null;
}

export function HomeHero({ count, latestModels, benchmarkNews }: { count: number; latestModels: LatestModelSummary[]; benchmarkNews: BenchmarkNews[] }) {
  const { lang, t } = useI18n();
  return <header className="mb-6 space-y-6 sm:mb-8 sm:space-y-8">
    {/* The scene stands on the header's rule, as the blocks of a landing page do. */}
    <div className="flex items-end justify-between gap-4 border-b pb-5 sm:pb-7 lg:items-center">
      <div className="min-w-0 pb-1">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl"><TitleLetters text={t.hero.title} /></h1>
          <span className="font-mono text-sm tabular-nums text-muted-foreground"><Odometer text={String(count)} /></span>
        </div>
        <p className="mt-3 hidden max-w-xl text-sm leading-relaxed text-muted-foreground sm:block sm:text-base">{t.hero.description}</p>
        <div className="mt-5 hidden lg:block"><CompareMenu /></div>
      </div>
      <PageCat kind="home" className="page-cat-hero -mb-5 shrink-0 sm:-mb-7" />
    </div>
    {latestModels.length > 0 && <section aria-label={t.hero.latestModels}>
      <h2 className={HEADING}>{t.hero.latestModels}</h2>
      <ol className={cn(STRIP, "sm:grid-cols-3")}>
        {latestModels.map((model) => {
          const date = model.releaseDate ? shortDate(model.releaseDate, lang) : null;
          return <li key={model.slug} className="fall-in w-[80%] shrink-0 snap-start sm:w-auto sm:min-w-0">
            <Link href={`/models/${model.slug}`} className={CARD}>
              <ModelProviderIcon provider={getModelLogoKey(model.slug, model.providerSlug)} iconUrl={model.providerIconUrl} size={40} />
              <span className="min-w-0 flex-1"><span className="block text-sm font-medium leading-5 [overflow-wrap:anywhere]">{model.name}</span><span className="mt-1 flex flex-wrap gap-x-2 text-xs text-muted-foreground">{model.providerName}{date && <time dateTime={model.releaseDate!}>{date}</time>}</span></span>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>;
        })}
      </ol>
    </section>}
    {benchmarkNews.length > 0 && <section aria-label={t.hero.latestBenchmarks}>
      <h2 className={HEADING}>{t.hero.latestBenchmarks}</h2>
      <ol className={cn(STRIP, "sm:grid-cols-2 lg:grid-cols-4")}>
        {benchmarkNews.map((news) => {
          const link = BENCHMARK_LINKS.find((candidate) => candidate.href === news.href);
          if (!link) return null;
          const date = shortDate(news.date, lang);
          return <li key={news.href} className="fall-in w-[80%] shrink-0 snap-start sm:w-auto sm:min-w-0">
            <Link href={news.href} className={CARD}>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border bg-background"><BenchmarkLogo logo={link.logo} size={22} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium leading-5 [overflow-wrap:anywhere]">{link.label(t)}</span>
                <span className="mt-1 flex flex-wrap gap-x-2 text-xs text-muted-foreground">
                  <span className={news.kind === "added" ? "font-medium text-foreground" : undefined}>{news.kind === "added" ? t.hero.benchmarkAdded : t.hero.benchmarkUpdated}</span>
                  {date && <time dateTime={news.date}>{date}</time>}
                </span>
                {news.leader && <span className="mt-0.5 block truncate text-xs text-muted-foreground" title={news.leader.name}>{t.hero.benchmarkLeader(news.leader.name)}</span>}
              </span>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>;
        })}
      </ol>
    </section>}
  </header>;
}
