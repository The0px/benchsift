import { useMemo, type ReactNode } from "react";
import { SearchField } from "@/components/search-field";
import { useUrlQuery } from "@/components/use-url-query";
import { Link } from "@/components/link";
import { BenchmarkDisclosure, BenchmarkHeader, ScoreBar, StatTiles, RankBadge } from "@/components/benchmark-page";
import { TradeoffChart, type ChartSeries } from "@/components/tradeoff-chart";
import { ModelProviderIcon } from "@/components/model-provider-icon";
import { SegmentedControl } from "@/components/segmented-control";
import { Badge } from "@/components/ui/badge";
import type { CatalogRunInfo } from "@/lib/benchmark-run-catalog";
import {
  CURSORBENCH_SOURCE_URL,
  cursorBenchFamilyCandidates,
  parseCursorBenchSearch,
  selectCursorBenchRows,
  type CursorBenchAxis,
  type CursorBenchData,
  type CursorBenchRow,
  type CursorBenchSearch,
} from "@/lib/cursorbench-data";
import { formatMoney, formatMoneyCompact, formatNumber, formatPercent } from "@/lib/format";
import { providerColor, shadeIndex } from "@/lib/provider-colors";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { getModelLogoKey, resolveCreatorFromModelSlug } from "@/lib/provider-map";

export type CursorBenchPageData = CursorBenchData & { catalog: Record<string, CatalogRunInfo> };

const AXIS_VALUE: Record<CursorBenchAxis, (row: CursorBenchRow) => number | null> = {
  cost: (row) => row.cost_per_task_usd,
  tokens: (row) => row.tokens_per_task,
  steps: (row) => row.steps_per_task,
};

/**
 * Cursor's CursorBench leaderboard, laid out as on Cursor's own page: a
 * centred title, the score against cost chart (one line per model through its
 * reasoning levels), then a compact table where each model carries the dot of
 * its line. Ranks follow the score order, so a search or the cost sort never
 * renumbers them. Search, sort and the chart's axis live in the URL.
 */
export function CursorBenchView({
  data,
  summary,
  search,
  onSearchChange,
}: {
  data: CursorBenchPageData;
  summary?: ReactNode;
  search: CursorBenchSearch;
  onSearchChange: (search: CursorBenchSearch) => void;
}) {
  const { t, lang } = useI18n();
  const copy = t.cursorBench;
  const colon = lang === "fr" ? " : " : ": ";
  const sort = search.sort ?? "score";
  const axis: CursorBenchAxis = search.x ?? "cost";
  const allRows = data.rows;

  const [query, setQuery] = useUrlQuery(search, onSearchChange, parseCursorBenchSearch);

  const ranks = useMemo(() => new Map(allRows.map((row, index) => [row, index + 1])), [allRows]);
  // A configuration the catalogue does not list keeps the identity of a listed sibling of the same model, for its logo and creator.
  const creators = useMemo(() => {
    const byModel = new Map<string, CatalogRunInfo>();
    for (const row of allRows) {
      const info = data.catalog[row.id];
      if (info && !byModel.has(row.model)) byModel.set(row.model, info);
    }
    return byModel;
  }, [allRows, data.catalog]);
  const rows = useMemo(
    () => selectCursorBenchRows(allRows, { query: search.q ?? "", sort, searchText: (row) => data.catalog[row.id]?.name ?? "" }),
    [allRows, search.q, sort, data.catalog],
  );

  const creatorOf = (row: CursorBenchRow) => {
    const info = creators.get(row.model);
    return info?.creatorSlug ?? resolveCreatorFromModelSlug(info?.slug ?? cursorBenchFamilyCandidates(row)[0], "");
  };
  // One colour per model, shared by its line in the chart and its dot in the table.
  const colors = useMemo(() => {
    const shade = shadeIndex();
    const byModel = new Map<string, string>();
    for (const row of allRows) {
      if (byModel.has(row.model)) continue;
      const creator = creatorOf(row);
      byModel.set(row.model, providerColor(creator, shade(creator)));
    }
    return byModel;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allRows, creators]);
  const series = useMemo<ChartSeries[]>(() => {
    const visible = new Set(rows.map((row) => row.model));
    const groups = new Map<string, CursorBenchRow[]>();
    for (const row of allRows) if (visible.has(row.model)) groups.set(row.model, [...(groups.get(row.model) ?? []), row]);
    return [...groups.entries()].map(([model, group]) => {
      const best = group.reduce((a, b) => (b.score > a.score ? b : a));
      const color = colors.get(model) ?? "var(--foreground)";
      return {
        id: model,
        label: model,
        color,
        highlights: [{ id: best.id, color }],
        points: group.flatMap((row) => {
          const x = AXIS_VALUE[axis](row);
          return x === null ? [] : [{ id: row.id, name: row.id, tag: row.effort, x, y: row.score * 100 }];
        }),
      };
    });
  }, [rows, allRows, axis, colors]);

  const source = { href: CURSORBENCH_SOURCE_URL, label: copy.viewOnSource };
  const version = data.version ? `CursorBench ${data.version}` : copy.title;

  if (allRows.length === 0) {
    return (
      <div className="space-y-6">
        <BenchmarkHeader centered logo="cursor" title={copy.title} description={copy.description} source={source} />
        <p role="status" className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">{copy.empty}</p>
      </div>
    );
  }

  const top = allRows[0];
  const leaders = allRows.filter((row) => row.score === top.score).length;
  const cheapest = allRows.reduce<CursorBenchRow | null>(
    (best, row) => (row.cost_per_task_usd !== null && (best === null || row.cost_per_task_usd < best.cost_per_task_usd!) ? row : best),
    null,
  );

  return (
    <div className="flex flex-col gap-6">
      <BenchmarkHeader centered logo="cursor" title={version} description={copy.description} source={source} summary={summary} />

      <div className="relative">
        <StatTiles
          tiles={[
            { key: "runs", label: copy.stats.runs, value: formatNumber(allRows.length, lang, 0), hint: copy.stats.runsHint },
            {
              key: "best",
              label: copy.stats.best,
              value: formatPercent(top.score, lang),
              detail: leaders > 1 ? copy.stats.tied(top.id, leaders - 1) : top.id,
              hint: copy.scoreHint,
            },
            {
              key: "cheapest",
              label: copy.stats.cheapest,
              value: cheapest ? formatMoney(cheapest.cost_per_task_usd, lang) : "—",
              detail: cheapest ? `${cheapest.id} · ${formatPercent(cheapest.score, lang)}` : undefined,
            },
            { key: "version", label: copy.stats.version, value: data.version ?? "—", detail: copy.stats.versionDetail },
          ]}
        />
      </div>

      <section aria-labelledby="cursorbench-chart-title" className="min-w-0 space-y-4 surface p-4 sm:p-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <h2 id="cursorbench-chart-title" className="text-base font-semibold">{copy.chart.title}</h2>
            <p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">{copy.chart.hint}</p>
          </div>
          <SegmentedControl
            value={axis}
            onChange={(value) => onSearchChange(parseCursorBenchSearch({ ...search, x: value }))}
            label={copy.chart.xAxis}
            size="sm"
            options={[
              { value: "cost", label: copy.headers.cost },
              { value: "tokens", label: copy.headers.tokens },
              { value: "steps", label: copy.headers.steps },
            ]}
          />
        </div>
        <TradeoffChart
          series={series}
          title={copy.chart.title}
          xLabel={copy.chart.axes[axis]}
          yLabel={`${version} · ${copy.headers.score}`}
          formatX={(value) => (axis === "cost" ? formatMoneyCompact(value, lang) : formatNumber(value, lang, 0))}
          formatY={(value) => `${formatNumber(value, lang, Number.isInteger(value) ? 0 : 1)} %`}
          better="lower"
          scale="linear"
          efficientLabel={t.tradeoff.efficient}
          legend={false}
          picker
          empty={t.tradeoff.empty}
        />
      </section>

      <div className="flex w-full flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <SearchField value={query} onChange={setQuery} placeholder={copy.search} clearLabel={t.compare.clear} className="flex-1" />
        <SegmentedControl
          value={sort}
          onChange={(value) => onSearchChange(parseCursorBenchSearch({ ...search, sort: value }))}
          label={copy.sortBy}
          options={[
            { value: "score", label: copy.headers.score },
            { value: "cost", label: copy.headers.cost },
          ]}
        />
        <p role="status" className="shrink-0 text-xs text-muted-foreground">
          {rows.length} / {allRows.length} {copy.runs}
        </p>
      </div>

      {rows.length === 0 ? (
        <p role="status" className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">{t.grid.noResults}</p>
      ) : (
        <>
          <ol className="grid grid-cols-1 gap-2 lg:hidden">
            {rows.map((row) => (
              <li key={row.id} className="surface p-4">
                <div className="flex items-start gap-3">
                  <RankBadge rank={ranks.get(row)} />
                  <RowIcon row={row} creator={creators.get(row.model)} />
                  <div className="min-w-0 flex-1">
                    <ModelName row={row} info={data.catalog[row.id]} />
                    {creators.get(row.model)?.creatorName && <p className="mt-0.5 text-xs text-muted-foreground">{creators.get(row.model)?.creatorName}</p>}
                  </div>
                  <ScoreBar value={row.score} label={formatPercent(row.score, lang)} className="w-20" />
                </div>
                <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t pt-3 text-xs text-muted-foreground">
                  <span>{copy.headers.cost}{colon}<span className="font-medium tabular-nums text-foreground">{formatMoney(row.cost_per_task_usd, lang)}</span></span>
                  <span>{copy.headers.tokens}{colon}<span className="font-medium tabular-nums text-foreground">{formatCount(row.tokens_per_task, lang)}</span></span>
                  <span>{copy.headers.steps}{colon}<span className="font-medium tabular-nums text-foreground">{formatCount(row.steps_per_task, lang)}</span></span>
                </p>
              </li>
            ))}
          </ol>

          {/* As on Cursor's page: no card, hairline rows, small capitals for the headers, the model's dot after its name. */}
          <div className="hidden overflow-clip surface lg:block">
            <table className="w-full text-sm">
              <caption className="sr-only">{version}</caption>
              <thead>
                <tr className="model-table-head text-xs text-muted-foreground">
                  <th scope="col" className="w-14 py-2 pr-2 pl-5 text-left font-medium">#</th>
                  <th scope="col" className="px-2 py-2 text-left font-medium">{copy.headers.model}</th>
                  <th scope="col" aria-sort={sort === "score" ? "descending" : undefined} className="px-3 py-2 text-right font-medium">{copy.headers.score}</th>
                  <th scope="col" aria-sort={sort === "cost" ? "ascending" : undefined} className="px-3 py-2 text-right font-medium">{copy.headers.cost}</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">{copy.headers.tokens}</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">{copy.headers.steps}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-t border-border/60 transition-colors duration-150 hover:bg-muted/40">
                    <td className="py-2.5 pr-2 pl-5"><RankBadge rank={ranks.get(row)} /></td>
                    <td className="px-2 py-2.5">
                      <span className="flex min-w-0 items-center gap-3">
                        <RowIcon row={row} creator={creators.get(row.model)} />
                        <span className="min-w-0">
                          <ModelName row={row} info={data.catalog[row.id]} />
                          {creators.get(row.model)?.creatorName && <span className="mt-0.5 block text-xs text-muted-foreground">{creators.get(row.model)?.creatorName}</span>}
                        </span>
                        <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ backgroundColor: colors.get(row.model) }} />
                      </span>
                    </td>
                    <td className="w-48 px-3 py-2.5 text-right"><ScoreBar value={row.score} label={formatPercent(row.score, lang)} className={cn("ml-auto w-40", sort !== "score" && "opacity-80")} /></td>
                    <td className={cn("whitespace-nowrap px-3 py-2 text-right tabular-nums", sort !== "cost" && "text-muted-foreground")}>{formatMoney(row.cost_per_task_usd, lang)}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-muted-foreground">{formatCount(row.tokens_per_task, lang)}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-muted-foreground">{formatCount(row.steps_per_task, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <BenchmarkDisclosure title={t.benchmarkUi.methodology}>
        <p>{copy.methodDescription}</p>
        <ul className="mt-3 list-disc space-y-1.5 pl-4">
          {Object.values(copy.method).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </BenchmarkDisclosure>
      <p className="text-xs text-muted-foreground">{copy.sourceNote(version)}</p>
    </div>
  );
}

function formatCount(value: number | null, lang: "en" | "fr"): string {
  return value === null ? "—" : formatNumber(value, lang, 0);
}

function RowIcon({ row, creator }: { row: CursorBenchRow; creator: CatalogRunInfo | undefined }) {
  const slug = creator?.slug ?? cursorBenchFamilyCandidates(row)[0];
  return (
    <ModelProviderIcon
      provider={getModelLogoKey(slug, creator?.creatorSlug ?? resolveCreatorFromModelSlug(slug, ""))}
      iconUrl={creator?.iconUrl}
      size={28}
    />
  );
}

function ModelName({ row, info }: { row: CursorBenchRow; info: CatalogRunInfo | undefined }) {
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      {info ? (
        <Link href={`/models/${encodeURIComponent(info.slug)}`} className="truncate rounded-sm font-medium underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {row.model}
        </Link>
      ) : (
        <span className="truncate font-medium">{row.model}</span>
      )}
      {row.effort && <Badge variant="secondary" className="text-[11px]">{row.effort}</Badge>}
    </span>
  );
}
