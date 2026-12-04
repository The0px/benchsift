import { Link } from "@/components/link";
import { ArrowRight } from "@/components/icons";
import { CompareMenu } from "@/components/compare-menu";
import { ModelProviderIcon } from "@/components/model-provider-icon";
import { getModelLogoKey } from "@/lib/provider-map";
import { useI18n } from "@/lib/i18n";
import type { LatestModelSummary } from "@/lib/home-catalog";
import { PageCat } from "@/components/diorama/page-cat";
import { Odometer } from "@/components/odometer";
import { TitleLetters } from "@/components/title-letters";

export function HomeHero({ count, latestModels }: { count: number; latestModels: LatestModelSummary[] }) {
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
      <h2 className="mb-3 font-mono text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">{t.hero.latestModels}</h2>
      <ol className="latest-models-strip -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 sm:pb-0">
        {latestModels.map((model) => {
          const date = model.releaseDate ? new Date(model.releaseDate) : null;
          return <li key={model.slug} className="fall-in w-[80%] shrink-0 snap-start sm:w-auto sm:min-w-0">
            <Link href={`/models/${model.slug}`} className="group flex h-full items-center gap-3 rounded-xl border bg-card p-3 transition-[border-color,background-color] hover:border-foreground/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <ModelProviderIcon provider={getModelLogoKey(model.slug, model.providerSlug)} iconUrl={model.providerIconUrl} size={40} />
              <span className="min-w-0 flex-1"><span className="block text-sm font-medium leading-5 [overflow-wrap:anywhere]">{model.name}</span><span className="mt-1 flex flex-wrap gap-x-2 text-xs text-muted-foreground">{model.providerName}{date && Number.isFinite(date.getTime()) && <time dateTime={model.releaseDate!}>{new Intl.DateTimeFormat(lang === "fr" ? "fr-FR" : "en-US", { day: "numeric", month: "short", timeZone: "UTC" }).format(date)}</time>}</span></span>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>;
        })}
      </ol>
    </section>}
  </header>;
}
