import type { ReactNode } from "react";
import { BenchmarkLogo, type BenchmarkLogoKey } from "@/components/benchmark-logo";
import { ChevronDown, ExternalLink } from "@/components/icons";
import { InfoTip } from "@/components/info-tip";
import { LinkPills } from "@/components/link-pills";
import { MoreInAdvanced } from "@/components/more-in-advanced";
import { BENCHMARK_LINKS } from "@/components/nav-links";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Odometer } from "@/components/odometer";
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
  scene,
  centered = false,
}: {
  /** Official logo of the organisation that runs the benchmark. */
  logo: BenchmarkLogoKey;
  title: string;
  description: string;
  source: { href: string; label: string };
  children?: ReactNode;
  /** Data-generated summary shown under the description. */
  summary?: ReactNode;
  /** The page's scene: beside the title block, above it on a phone or when the block is centred. */
  scene?: ReactNode;
  /** Title block centred on the page, for a source whose own page is laid out that way. */
  centered?: boolean;
}) {
  const header = (
    <header className={cn("flex min-w-0 flex-1 gap-3", centered ? "flex-col items-center text-center" : "items-start")}>
      <span data-subject="logo" className="flex size-10 shrink-0 items-center justify-center rounded-lg border bg-card">
        <BenchmarkLogo logo={logo} size={24} />
      </span>
      <div className="min-w-0">
        <h1 data-subject="title" className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
        <p className={cn("mt-1.5 max-w-2xl text-sm leading-6 text-muted-foreground", centered && "mx-auto")}>{description}</p>
        {children}
        {summary && <div className={cn("mt-3", centered && "mx-auto max-w-3xl text-left")}>{summary}</div>}
        <Button variant="outline" asChild className="touch-target mt-4">
          <a href={source.href} target="_blank" rel="noopener noreferrer" className="gap-1.5">
            {source.label}
            <ExternalLink aria-hidden="true" className="size-3.5" />
          </a>
        </Button>
      </div>
    </header>
  );
  if (!scene) return header;
  return (
    <div className={cn("flex flex-col gap-4", centered ? "items-center" : "sm:flex-row sm:items-end sm:gap-6")}>
      <div className={cn("shrink-0", !centered && "self-end sm:order-last")}>{scene}</div>
      {header}
    </div>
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
    // Three figures share the row between them: a fourth column left empty reads as one missing.
    <dl className={cn("grid grid-cols-2 gap-2 sm:gap-3", tiles.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4")}>
      {tiles.map((tile) => (
        <div key={tile.key} className="fall-in flex min-w-0 flex-col rounded-xl border bg-card p-3 sm:p-4">
          <dt className="flex items-center gap-1 text-xs text-muted-foreground">
            <span className="min-w-0 wrap-break-word">{tile.label}</span>
            {tile.hint && <InfoTip label={`${t.glossary.infoLabel} · ${tile.label}`} content={tile.hint} />}
          </dt>
          <dd className="mt-1 truncate text-xl font-semibold tracking-tight tabular-nums sm:text-2xl" title={tile.value}><Odometer text={tile.value} /></dd>
          {tile.detail && <dd className="mt-0.5 wrap-break-word text-xs text-muted-foreground">{tile.detail}</dd>}
        </div>
      ))}
    </dl>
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
      <span className="font-semibold tabular-nums">{label}</span>
      {value != null && (
        <span aria-hidden="true" className="relative h-1 w-full max-w-24 rounded-full bg-muted">
          <span
            className="compare-bar absolute inset-y-0 left-0 block w-full origin-left rounded-full bg-foreground/60"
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
    <details className="group rounded-xl border bg-card">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 text-sm font-medium transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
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
  return (
    <>
    <MoreInAdvanced className="mt-6" />
    <LinkPills
      id="related-benchmarks"
      title={t.nav.otherBenchmarks}
      links={[
        ...BENCHMARK_LINKS.filter((link) => link.href !== current).map((link) => ({ href: link.href, label: link.label(t) })),
        { href: "/compare", label: t.seoContent.relatedPages.compare, secondary: true },
      ]}
    />
    </>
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
