import { useEffect, useState, type ReactNode } from "react";
import { BenchmarkLogo, type BenchmarkLogoKey } from "@/components/benchmark-logo";
import { ChevronDown, ExternalLink } from "@/components/icons";
import { InfoTip } from "@/components/info-tip";
import { LinkPills } from "@/components/link-pills";
import { BENCHMARK_LINK_GROUPS } from "@/components/nav-links";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Link } from "@/components/link";
import { ModelProviderIcon } from "@/components/model-provider-icon";
import { Badge } from "@/components/ui/badge";
import type { FrontierCodeModelInfo } from "@/lib/frontiercode-catalog";
import { getModelLogoKey } from "@/lib/provider-map";

/** Title block shared by the external benchmark pages, with the source link. */
export function BenchmarkHeader({
  logo,
  title,
  description,
  source,
  children,
  summary,
  centered = false,
}: {
  /** Official logo of the organisation that runs the benchmark. */
  logo: BenchmarkLogoKey;
  title: string;
  description: string;
  /** Absent quand la page est la source, comme celle du score BenchSift. */
  source?: { href: string; label: string };
  children?: ReactNode;
  /** Data-generated summary shown under the description. */
  summary?: ReactNode;
  /** Title block centred on the page, for a source whose own page is laid out that way. */
  centered?: boolean;
}) {
  // Every benchmark page shares one layout; `centered` is accepted and ignored.
  void centered;
  return (
    // Une seule carte d'en-tête : identité et source en haut, ce que dit le classement dessous.
    <header className="surface min-w-0 flex-1 overflow-hidden">
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:gap-5 sm:p-6">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-border/70 bg-background sm:size-14">
          <BenchmarkLogo logo={logo} size={28} />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="min-w-0 text-2xl font-semibold leading-tight sm:text-3xl">{title}</h1>
          <p className="mt-1.5 max-w-3xl text-sm leading-6 text-muted-foreground">{description}</p>
          {children}
        </div>
        {source && <a
          href={source.href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-9 shrink-0 items-center gap-1.5 self-start rounded-full border bg-background px-3.5 text-sm font-medium transition-colors hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11"
        >
          {source.label}
          <ExternalLink aria-hidden="true" className="size-3.5 text-muted-foreground" />
        </a>}
      </div>
      {summary && (
        <div className="border-t border-border/60 bg-muted/40 px-5 py-4 text-sm leading-6 sm:px-6">
          <div className="max-w-4xl">{summary}</div>
        </div>
      )}
    </header>
  );
}

export interface StatTile {
  key: string;
  label: string;
  value: string;
  detail?: string;
  hint?: string;
}

/** A row of headline figures; each value comes straight from the source. */
export function StatTiles({ tiles }: { tiles: StatTile[] }) {
  const { t } = useI18n();
  return (
    // Two or three figures share the row between them: a column left empty reads as one missing.
    <dl className={cn("surface grid grid-cols-2 gap-px overflow-hidden bg-border/60", tiles.length === 3 ? "lg:grid-cols-3" : tiles.length > 3 && "lg:grid-cols-4")}>
      {tiles.map((tile) => (
        <div key={tile.key} className="flex min-w-0 flex-col bg-card px-4 py-3.5 max-lg:last:odd:col-span-2 sm:px-5 sm:py-4">
          <dt className="flex min-h-5 items-center gap-1 text-xs text-muted-foreground">
            <span className="min-w-0 wrap-break-word">{tile.label}</span>
            {tile.hint && <InfoTip label={`${t.glossary.infoLabel} · ${tile.label}`} content={tile.hint} />}
          </dt>
          {/* Un nom de modèle peut être long : il passe à la ligne plutôt que de perdre sa fin. */}
          <dd className={cn("figure mt-1.5 font-semibold leading-tight tracking-tight text-balance wrap-break-word", tile.value.length > 18 ? "text-lg" : "text-2xl")}>{tile.value}</dd>
          {tile.detail && <dd className="mt-0.5 wrap-break-word text-xs text-muted-foreground">{tile.detail}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** Le rang d'une ligne de classement : une pastille, bleutée sur le podium. */
export function RankBadge({ rank }: { rank: number | null | undefined }) {
  return (
    <span
      aria-label={rank == null ? undefined : `#${rank}`}
      data-podium={rank != null && rank <= 3 ? rank : undefined}
      className={cn(
        "figure inline-flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
        rank != null && rank <= 3 ? "bg-chart-1-soft text-[color:var(--link)]" : "text-muted-foreground",
      )}
    >
      {rank ?? "—"}
    </span>
  );
}

/**
 * A score with a thin bar on a 0–1 scale and, when published, its confidence
 * interval drawn as a whisker over the bar.
 */
export function ScoreBar({
  value,
  label,
  interval,
  className,
}: {
  value: number | null;
  label: ReactNode;
  interval?: { low: number; high: number } | null;
  className?: string;
}) {
  const clamp = (number: number) => Math.min(Math.max(number, 0), 1);
  return (
    <span className={cn("flex min-w-0 flex-col items-end gap-1", className)}>
      <span className="figure font-semibold">{label}</span>
      {value != null && (
        <span aria-hidden="true" className="relative h-1.5 w-full max-w-28 rounded-full bg-muted">
          <span
            className="absolute inset-y-0 left-0 block w-full origin-left rounded-full bg-chart-1"
            style={{ transform: `scaleX(${clamp(value)})` }}
          />
          {interval && (
            <span
              className="absolute -inset-y-0.5 rounded-full border-x border-foreground/70"
              style={{ left: `${clamp(interval.low) * 100}%`, width: `${Math.max(1, (clamp(interval.high) - clamp(interval.low)) * 100)}%` }}
            />
          )}
        </span>
      )}
    </span>
  );
}

/** A collapsed note under a leaderboard: methodology, cost basis, comparisons. */
export function BenchmarkDisclosure({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group surface">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-4 text-sm font-medium hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
      </summary>
      <div className="disclosure-content border-t px-4 py-3 text-xs leading-5 text-muted-foreground">{children}</div>
    </details>
  );
}

/** Links from a benchmark page to the other benchmarks, the catalogue and the comparator. */
export function RelatedBenchmarks({ current }: { current: string }) {
  const { t } = useI18n();
  // La catégorie de la page ouverte passe devant : ce sont les benchmarks les plus proches.
  const isCurrent = (group: (typeof BENCHMARK_LINK_GROUPS)[number]) => group.links.some((link) => link.href === current);
  const groups = [...BENCHMARK_LINK_GROUPS.filter(isCurrent), ...BENCHMARK_LINK_GROUPS.filter((group) => !isCurrent(group))];
  return (
    <LinkPills
      id="related-benchmarks"
      title={t.nav.otherBenchmarks}
      groups={groups.map(({ key, links }) => ({
        title: t.benchmarkHub.groups[key].title,
        links: links.filter((link) => link.href !== current).map((link) => ({ href: link.href, label: link.label(t) })),
      }))}
      links={[{ href: "/compare", label: t.seoContent.relatedPages.compare, secondary: true }]}
    />
  );
}

/** A label and its value, as one line of a row's figures on a phone. */
export function RowFigure({ label, colon, strong, children }: { label: string; colon: string; strong?: boolean; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="inline">{label}{colon}</dt>
      <dd className={cn("inline tabular-nums text-foreground", strong ? "font-semibold" : "font-medium")}>{children}</dd>
    </div>
  );
}

/** What a row of an Artificial Analysis leaderboard shows of its model: its source name, and its catalogue page when it has one. */
export interface CatalogueRowModel {
  name: string;
  /** The source's key for the model's logo when the catalogue has none. */
  logoKey: string;
  creatorSlug: string | null;
  isOpenWeights: boolean | null;
  info: FrontierCodeModelInfo | undefined;
}

export function CatalogueRowIcon({ model }: { model: CatalogueRowModel }) {
  return <ModelProviderIcon provider={getModelLogoKey(model.info?.slug ?? model.logoKey, model.info?.creatorSlug ?? model.creatorSlug ?? "")} iconUrl={model.info?.iconUrl} size={28} />;
}

export function CatalogueRowName({ model, openLabel }: { model: CatalogueRowModel; openLabel: string }) {
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      {model.info ? (
        <Link href={`/models/${encodeURIComponent(model.info.slug)}`} className="truncate rounded-sm font-medium underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {model.name}
        </Link>
      ) : (
        <span className="truncate font-medium">{model.name}</span>
      )}
      {model.isOpenWeights && <Badge variant="secondary" className="text-[10px]">{openLabel}</Badge>}
    </span>
  );
}

const PAGE_SIZE = 50;

/** Les lignes d'un long classement, par pages de 50 : la liste repart du début quand elle change. */
export function usePagedRows<T>(rows: T[]) {
  const [shown, setShown] = useState(PAGE_SIZE);
  useEffect(() => setShown(PAGE_SIZE), [rows]);
  return {
    visible: rows.length > shown ? rows.slice(0, shown) : rows,
    remaining: Math.max(0, rows.length - shown),
    showMore: () => setShown((count) => count + PAGE_SIZE),
  };
}

export function ShowMoreRows({ paged }: { paged: { remaining: number; showMore: () => void } }) {
  const { t } = useI18n();
  if (paged.remaining === 0) return null;
  return (
    <div className="flex justify-center">
      <button
        type="button"
        onClick={paged.showMore}
        className="inline-flex min-h-9 items-center rounded-full border bg-card px-4 text-sm font-medium transition-colors hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11"
      >
        {t.grid.showMore} · {Math.min(PAGE_SIZE, paged.remaining)}
      </button>
    </div>
  );
}
