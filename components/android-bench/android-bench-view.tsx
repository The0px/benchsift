import { useMemo, type ReactNode } from "react";
import { Trophy } from "@/components/icons";
import { SearchField } from "@/components/search-field";
import { useUrlQuery } from "@/components/use-url-query";
import { Link } from "@/components/link";
import { BenchmarkDisclosure, BenchmarkHeader, ScoreBar, StatTiles } from "@/components/benchmark-page";
import { PageCat } from "@/components/diorama/page-cat";
import { ModelProviderIcon } from "@/components/model-provider-icon";
import { SegmentedControl } from "@/components/segmented-control";
import { Badge } from "@/components/ui/badge";
import type { CatalogRunInfo } from "@/lib/benchmark-run-catalog";
import {
  ANDROID_BENCH_SOURCE_URL,
  parseAndroidBenchSearch,
  selectAndroidBenchRows,
  type AndroidBenchData,
  type AndroidBenchRow,
  type AndroidBenchSearch,
} from "@/lib/android-bench-data";
import { formatMoney, formatNumber } from "@/lib/format";
import { useI18n, type Translations } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { getModelLogoKey } from "@/lib/provider-map";

export type AndroidBenchPageData = AndroidBenchData & { catalog: Record<string, CatalogRunInfo> };

type Lang = "en" | "fr";
type Copy = Translations["androidBench"];

const score = (value: number | null, lang: Lang) => formatNumber(value, lang, 1);

/**
 * Google's Android Bench: the long-horizon tasks by default, the 1.0 task set
 * on its own tab. Ranks follow the score within the shown table, so a search,
 * the open-weights filter or the cost sort never renumbers them. The tab, the
 * search, the filter and the sort live in the URL.
 */
export function AndroidBenchView({
  data,
  summary,
  search,
  onSearchChange,
}: {
  data: AndroidBenchPageData;
  summary?: ReactNode;
  search: AndroidBenchSearch;
  onSearchChange: (search: AndroidBenchSearch) => void;
}) {
  const { t, lang } = useI18n();
  const copy = t.androidBench;
  const colon = lang === "fr" ? " : " : ": ";
  const view = search.view === "v1" ? "v1" : "long_horizon";
  const sort = search.sort ?? "score";
  const openWeights = search.open === true;
  const table = view === "v1" ? data.v1 : data.long_horizon;
  const allRows = table.rows;
  const longHorizon = view === "long_horizon";

  const [query, setQuery] = useUrlQuery(search, onSearchChange, parseAndroidBenchSearch);

  const ranks = useMemo(() => new Map(allRows.map((row, index) => [row, index + 1])), [allRows]);
  const rows = useMemo(
    () => selectAndroidBenchRows(allRows, { query: search.q ?? "", sort, openWeights, searchText: (row) => data.catalog[row.id]?.name ?? "" }),
    [allRows, search.q, sort, openWeights, data.catalog],
  );

  const source = { href: ANDROID_BENCH_SOURCE_URL, label: copy.viewOnSource };
  const title = data.version ? `${copy.title} ${data.version}` : copy.title;

  if (data.long_horizon.rows.length === 0 && data.v1.rows.length === 0) {
    return (
      <div className="space-y-6">
        <BenchmarkHeader scene={<PageCat kind="android" />} logo="android" title={title} description={copy.description} source={source} />
        <p role="status" className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">{copy.empty}</p>
      </div>
    );
  }

  const top = allRows[0] ?? null;
  const topOpen = allRows.find((row) => row.open_weights) ?? null;
  const cheapest = allRows.reduce<AndroidBenchRow | null>(
    (best, row) => (row.cost_per_run_usd !== null && (best === null || row.cost_per_run_usd < best.cost_per_run_usd!) ? row : best),
    null,
  );
  const nameOf = (row: AndroidBenchRow) => (row.effort ? `${row.model} (${row.effort})` : row.model);
  const scoreHeader = longHorizon ? copy.headers.score : copy.headers.v1Score;

  return (
    <div className="flex flex-col gap-6">
      <BenchmarkHeader scene={<PageCat kind="android" />} logo="android" title={title} description={copy.description} source={source} summary={summary} />

      <div className="relative">
        <StatTiles
          tiles={[
            {
              key: "results",
              label: copy.stats.results,
              value: formatNumber(allRows.length, lang, 0),
              detail: table.tasks !== null ? copy.tasks(formatNumber(table.tasks, lang, 0)) : undefined,
              hint: copy.stats.resultsHint,
            },
            { key: "best", label: copy.stats.best, value: score(top?.score ?? null, lang), detail: top ? nameOf(top) : undefined, hint: copy.scoreHint },
            {
              key: "cheapest",
              label: copy.stats.cheapest,
              value: cheapest ? formatMoney(cheapest.cost_per_run_usd, lang) : "—",
              detail: cheapest ? `${nameOf(cheapest)} · ${score(cheapest.score, lang)}` : undefined,
            },
            { key: "open", label: copy.stats.bestOpen, value: score(topOpen?.score ?? null, lang), detail: topOpen ? nameOf(topOpen) : undefined },
          ]}
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <SegmentedControl
          value={view}
          onChange={(value) => onSearchChange(parseAndroidBenchSearch({ ...search, view: value }))}
          label={copy.title}
          options={[
            { value: "long_horizon", label: copy.views.long_horizon },
            { value: "v1", label: copy.views.v1 },
          ]}
        />
        <SearchField value={query} onChange={setQuery} placeholder={copy.search} clearLabel={t.compare.clear} className="flex-1 sm:min-w-64" />
        <SegmentedControl
          value={openWeights ? "open" : "all"}
          onChange={(value) => onSearchChange(parseAndroidBenchSearch({ ...search, open: value === "open" }))}
          label={copy.openOnly}
          options={[
            { value: "all", label: copy.allModels },
            { value: "open", label: copy.openOnly },
          ]}
        />
        <SegmentedControl
          value={sort}
          onChange={(value) => onSearchChange(parseAndroidBenchSearch({ ...search, sort: value }))}
          label={copy.sortBy}
          options={[
            { value: "score", label: scoreHeader },
            { value: "cost", label: copy.headers.cost },
          ]}
        />
        <p role="status" className="shrink-0 text-xs text-muted-foreground">
          {rows.length} / {allRows.length} {copy.results}
        </p>
      </div>

      {rows.length === 0 ? (
        <p role="status" className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">{t.grid.noResults}</p>
      ) : (
        <>
          <ol className="grid grid-cols-1 gap-2 lg:hidden">
            {rows.map((row) => (
              <li key={row.id} className="rounded-xl border bg-card p-4">
                <div className="flex items-start gap-3">
                  <span className="w-7 shrink-0 pt-1 text-xs font-semibold tabular-nums text-muted-foreground">#{ranks.get(row)}</span>
                  <RowIcon row={row} info={data.catalog[row.id]} />
                  <div className="min-w-0 flex-1">
                    <ModelName row={row} info={data.catalog[row.id]} openLabel={copy.openOnly} />
                    <RowDetail row={row} />
                  </div>
                  <ScoreBar value={row.score / 100} label={score(row.score, lang)} interval={interval(row)} className="w-20" />
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 border-t pt-3 text-xs text-muted-foreground">
                  <Figure label={copy.headers.interval} colon={colon}>{intervalText(row, lang)}</Figure>
                  {longHorizon && <Figure label={copy.headers.completion} colon={colon}>{score(row.completion_rate, lang)}</Figure>}
                  <Figure label={copy.headers.latency} colon={colon}>{hours(row, copy, lang)}</Figure>
                  <Figure label={copy.headers.cost} colon={colon}>{formatMoney(row.cost_per_run_usd, lang)}</Figure>
                </dl>
              </li>
            ))}
          </ol>

          <div className="hidden overflow-clip rounded-xl border bg-card lg:block">
            <table data-essential="3" className="w-full text-sm">
              <caption className="sr-only">{`${title} · ${copy.views[view]}`}</caption>
              <thead className="model-table-head">
                <tr>
                  <th scope="col" className="w-12 px-4 py-2 text-left text-xs font-medium text-muted-foreground">#</th>
                  <th scope="col" className="px-2 py-2 text-left text-xs font-medium text-muted-foreground">{copy.headers.model}</th>
                  <th scope="col" aria-sort={sort === "score" ? "descending" : undefined} className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">{scoreHeader}</th>
                  <th scope="col" className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">{copy.headers.interval}</th>
                  {longHorizon && <th scope="col" className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">{copy.headers.completion}</th>}
                  <th scope="col" className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">{copy.headers.latency}</th>
                  <th scope="col" aria-sort={sort === "cost" ? "ascending" : undefined} className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">{copy.headers.cost}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-b transition-colors duration-150 last:border-b-0 hover:bg-muted/40">
                    <td className="px-4 py-3 text-xs font-semibold tabular-nums text-muted-foreground">
                      {ranks.get(row) === 1 ? <Trophy aria-label="#1" className="size-4 text-foreground" /> : ranks.get(row)}
                    </td>
                    <td className="px-2 py-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <RowIcon row={row} info={data.catalog[row.id]} />
                        <div className="min-w-0">
                          <ModelName row={row} info={data.catalog[row.id]} openLabel={copy.openOnly} />
                          <RowDetail row={row} />
                        </div>
                      </div>
                    </td>
                    <td className={cn("px-3 py-3 text-right", sort !== "score" && "text-muted-foreground")}>
                      <ScoreBar value={row.score / 100} label={score(row.score, lang)} interval={interval(row)} className="ml-auto w-24" />
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-muted-foreground">{intervalText(row, lang)}</td>
                    {longHorizon && <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-muted-foreground">{score(row.completion_rate, lang)}</td>}
                    <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-muted-foreground">{hours(row, copy, lang)}</td>
                    <td className={cn("whitespace-nowrap px-3 py-3 text-right tabular-nums", sort === "cost" ? "font-semibold" : "text-muted-foreground")}>
                      {formatMoney(row.cost_per_run_usd, lang)}
                    </td>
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
      <p className="text-xs text-muted-foreground">{copy.sourceNote}</p>
    </div>
  );
}

function interval(row: AndroidBenchRow) {
  return row.ci_low !== null && row.ci_high !== null ? { low: row.ci_low / 100, high: row.ci_high / 100 } : null;
}

function intervalText(row: AndroidBenchRow, lang: Lang): string {
  return row.ci_low !== null && row.ci_high !== null ? `${score(row.ci_low, lang)}–${score(row.ci_high, lang)}` : "—";
}

function hours(row: AndroidBenchRow, copy: Copy, lang: Lang): string {
  return row.latency_hours === null ? "—" : copy.hours(formatNumber(row.latency_hours, lang, 1));
}

function Figure({ label, colon, children }: { label: string; colon: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="inline">{label}{colon}</dt>
      <dd className="inline font-medium tabular-nums text-foreground">{children}</dd>
    </div>
  );
}

function RowIcon({ row, info }: { row: AndroidBenchRow; info: CatalogRunInfo | undefined }) {
  return <ModelProviderIcon provider={getModelLogoKey(info?.slug ?? row.source_slug ?? row.id, info?.creatorSlug ?? row.creator_slug ?? "")} iconUrl={info?.iconUrl} size={28} />;
}

/** The reasoning level and the coding agent Google names. */
function RowDetail({ row }: { row: AndroidBenchRow }) {
  const detail = [row.effort, row.agent].filter(Boolean).join(" · ");
  return detail ? <p className="truncate font-mono text-xs text-muted-foreground">{detail}</p> : null;
}

function ModelName({ row, info, openLabel }: { row: AndroidBenchRow; info: CatalogRunInfo | undefined; openLabel: string }) {
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      {info ? (
        <Link href={`/models/${encodeURIComponent(info.slug)}`} className="truncate rounded-sm font-medium underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {row.model}
        </Link>
      ) : (
        <span className="truncate font-medium">{row.model}</span>
      )}
      {row.open_weights && <Badge variant="secondary" className="text-[10px]">{openLabel}</Badge>}
    </span>
  );
}
