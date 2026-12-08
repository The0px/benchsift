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
  HERMES_INDEX_SOURCE_URL,
  HERMES_SUITES,
  parseHermesIndexSearch,
  selectHermesIndexRows,
  type HermesIndexData,
  type HermesIndexRow,
  type HermesIndexSearch,
  type HermesSuiteResult,
} from "@/lib/hermes-index-data";
import { formatMoney, formatNumber } from "@/lib/format";
import { useI18n, type Translations } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { getModelLogoKey } from "@/lib/provider-map";

export type HermesIndexPageData = HermesIndexData & { catalog: Record<string, CatalogRunInfo> };

type Lang = "en" | "fr";

/**
 * As on Nous's page: the index always has two decimals, a suite score up to
 * two (54 reads 54.0). Rounding goes through toFixed like that page, so a mean
 * of 57.095 reads 57.09 there and here.
 */
function formatScore(value: number | null, lang: Lang, decimals = value !== null && Number.isInteger(value * 10) ? 1 : 2): string {
  return value === null ? "—" : formatNumber(Number(value.toFixed(decimals)), lang, decimals);
}

function formatIndex(value: number | null, lang: Lang): string {
  return formatScore(value, lang, 2);
}

/**
 * Nous Research's Hermes Index: headline figures, then a searchable table of
 * the index and its four suites. Ranks follow the index, so a search, the
 * open-weights filter or the cost sort never renumbers them. All three live
 * in the URL.
 */
export function HermesIndexView({
  data,
  summary,
  search,
  onSearchChange,
}: {
  data: HermesIndexPageData;
  summary?: ReactNode;
  search: HermesIndexSearch;
  onSearchChange: (search: HermesIndexSearch) => void;
}) {
  const { t, lang } = useI18n();
  const copy = t.hermesIndex;
  const colon = lang === "fr" ? " : " : ": ";
  const sort = search.sort ?? "index";
  const openWeights = search.open === true;
  const allRows = data.rows;

  const [query, setQuery] = useUrlQuery(search, onSearchChange, parseHermesIndexSearch);

  const ranks = useMemo(() => new Map(allRows.map((row, index) => [row, row.index === null ? null : index + 1])), [allRows]);
  const rows = useMemo(
    () => selectHermesIndexRows(allRows, { query: search.q ?? "", sort, openWeights, searchText: (row) => data.catalog[row.id]?.name ?? "" }),
    [allRows, search.q, sort, openWeights, data.catalog],
  );

  const source = { href: HERMES_INDEX_SOURCE_URL, label: copy.viewOnSource };

  if (allRows.length === 0) {
    return (
      <div className="space-y-6">
        <BenchmarkHeader scene={<PageCat kind="hermes" />} logo="hermesAgent" title={copy.title} description={copy.description} source={source} />
        <p role="status" className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">{copy.empty}</p>
      </div>
    );
  }

  const indexed = allRows.filter((row) => row.index !== null);
  const top = indexed[0] ?? null;
  const topOpen = indexed.find((row) => row.open_weights) ?? null;
  const cheapest = indexed.reduce<HermesIndexRow | null>(
    (best, row) => (row.cost_per_task_usd !== null && (best === null || row.cost_per_task_usd < best.cost_per_task_usd!) ? row : best),
    null,
  );
  const nameOf = (row: HermesIndexRow) => data.catalog[row.id]?.name ?? row.name;

  return (
    <div className="flex flex-col gap-6">
      <BenchmarkHeader scene={<PageCat kind="hermes" />} logo="hermesAgent" title={copy.title} description={copy.description} source={source} summary={summary} />

      <div className="relative">
        <StatTiles
          tiles={[
            { key: "models", label: copy.stats.models, value: formatNumber(allRows.length, lang, 0), hint: copy.stats.modelsHint },
            { key: "best", label: copy.stats.best, value: formatIndex(top?.index ?? null, lang), detail: top ? nameOf(top) : undefined, hint: copy.indexHint },
            {
              key: "cheapest",
              label: copy.stats.cheapest,
              value: cheapest ? formatMoney(cheapest.cost_per_task_usd, lang) : "—",
              detail: cheapest ? `${nameOf(cheapest)} · ${formatIndex(cheapest.index, lang)}` : undefined,
            },
            { key: "open", label: copy.stats.bestOpen, value: formatIndex(topOpen?.index ?? null, lang), detail: topOpen ? nameOf(topOpen) : undefined },
          ]}
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <SearchField value={query} onChange={setQuery} placeholder={copy.search} clearLabel={t.compare.clear} className="flex-1 sm:min-w-64" />
        <SegmentedControl
          value={openWeights ? "open" : "all"}
          onChange={(value) => onSearchChange(parseHermesIndexSearch({ ...search, open: value === "open" }))}
          label={copy.openOnly}
          options={[
            { value: "all", label: copy.allModels },
            { value: "open", label: copy.openOnly },
          ]}
        />
        <SegmentedControl
          value={sort}
          onChange={(value) => onSearchChange(parseHermesIndexSearch({ ...search, sort: value }))}
          label={copy.sortBy}
          options={[
            { value: "index", label: copy.headers.index },
            { value: "cost", label: copy.headers.cost },
          ]}
        />
        <p role="status" className="shrink-0 text-xs text-muted-foreground">
          {rows.length} / {allRows.length} {copy.models}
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
                  <span className="w-7 shrink-0 pt-1 text-xs font-semibold tabular-nums text-muted-foreground">{ranks.get(row) ? `#${ranks.get(row)}` : "—"}</span>
                  <RowIcon row={row} info={data.catalog[row.id]} />
                  <div className="min-w-0 flex-1">
                    <ModelName row={row} info={data.catalog[row.id]} openLabel={copy.openOnly} />
                    <p className="mt-0.5 text-xs text-muted-foreground">{row.lab ?? "—"}</p>
                  </div>
                  <ScoreBar value={row.index === null ? null : row.index / 100} label={formatIndex(row.index, lang)} className="w-20" />
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 border-t pt-3 text-xs text-muted-foreground">
                  <div className="col-span-2">
                    <dt className="inline">{copy.headers.cost}{colon}</dt>
                    <dd className="inline font-medium tabular-nums text-foreground"><Cost value={row.cost_per_task_usd} provisional={row.cost_provisional} copy={copy} lang={lang} /></dd>
                  </div>
                  {HERMES_SUITES.map((suite) => (
                    <div key={suite} className="min-w-0">
                      <dt className="truncate">{copy.headers[suite]}</dt>
                      <dd className="font-medium tabular-nums text-foreground"><SuiteScore result={row.suites[suite]} copy={copy} lang={lang} /></dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ol>

          <div className="hidden overflow-clip rounded-xl border bg-card lg:block">
            <table data-essential="3" className="w-full text-sm">
              <caption className="sr-only">{copy.title}</caption>
              <thead className="model-table-head">
                <tr>
                  <th scope="col" className="w-12 px-4 py-2 text-left text-xs font-medium text-muted-foreground">#</th>
                  <th scope="col" className="px-2 py-2 text-left text-xs font-medium text-muted-foreground">{copy.headers.model}</th>
                  <th scope="col" aria-sort={sort === "index" ? "descending" : undefined} className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">{copy.headers.index}</th>
                  <th scope="col" aria-sort={sort === "cost" ? "ascending" : undefined} className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">{copy.headers.cost}</th>
                  {HERMES_SUITES.map((suite) => (
                    <th key={suite} scope="col" className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">{copy.headers[suite]}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-b transition-colors duration-150 last:border-b-0 hover:bg-muted/40">
                    <td className="px-4 py-3 text-xs font-semibold tabular-nums text-muted-foreground">
                      {ranks.get(row) === 1 ? <Trophy aria-label="#1" className="size-4 text-foreground" /> : ranks.get(row) ?? "—"}
                    </td>
                    <td className="px-2 py-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <RowIcon row={row} info={data.catalog[row.id]} />
                        <div className="min-w-0">
                          <ModelName row={row} info={data.catalog[row.id]} openLabel={copy.openOnly} />
                          <p className="truncate text-xs text-muted-foreground">{row.lab ?? "—"}</p>
                        </div>
                      </div>
                    </td>
                    <td className={cn("px-3 py-3 text-right", sort !== "index" && "text-muted-foreground")}>
                      <ScoreBar value={row.index === null ? null : row.index / 100} label={formatIndex(row.index, lang)} className="ml-auto w-24" />
                    </td>
                    <td className={cn("whitespace-nowrap px-3 py-3 text-right tabular-nums", sort === "cost" ? "font-semibold" : "text-muted-foreground")}>
                      <Cost value={row.cost_per_task_usd} provisional={row.cost_provisional} copy={copy} lang={lang} />
                    </td>
                    {HERMES_SUITES.map((suite) => (
                      <td key={suite} className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-muted-foreground">
                        <SuiteScore result={row.suites[suite]} copy={copy} lang={lang} />
                      </td>
                    ))}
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

function Cost({ value, provisional, copy, lang }: { value: number | null; provisional: boolean; copy: Translations["hermesIndex"]; lang: Lang }) {
  return (
    <>
      {formatMoney(value, lang)}
      {value !== null && provisional && (
        <>
          <span aria-hidden="true" title={copy.provisional}>*</span>
          <span className="sr-only">{copy.provisional}</span>
        </>
      )}
    </>
  );
}

function SuiteScore({ result, copy, lang }: { result: HermesSuiteResult | null; copy: Translations["hermesIndex"]; lang: Lang }) {
  if (!result) return <>—</>;
  return (
    <span className="inline-flex flex-col items-end">
      <span>{formatScore(result.score, lang)}</span>
      {result.raw_score !== null && <span className="text-[11px] font-normal text-muted-foreground">{copy.rawScore(formatScore(result.raw_score, lang))}</span>}
      <span className="text-[11px] font-normal text-muted-foreground">
        <Cost value={result.cost_per_task_usd} provisional={result.cost_provisional} copy={copy} lang={lang} />
      </span>
    </span>
  );
}

function RowIcon({ row, info }: { row: HermesIndexRow; info: CatalogRunInfo | undefined }) {
  return <ModelProviderIcon provider={getModelLogoKey(info?.slug ?? row.id, info?.creatorSlug ?? row.creator_slug ?? "")} iconUrl={info?.iconUrl} size={28} />;
}

function ModelName({ row, info, openLabel }: { row: HermesIndexRow; info: CatalogRunInfo | undefined; openLabel: string }) {
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      {info ? (
        <Link href={`/models/${encodeURIComponent(info.slug)}`} className="truncate rounded-sm font-medium underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {row.name}
        </Link>
      ) : (
        <span className="truncate font-medium">{row.name}</span>
      )}
      {row.open_weights && <Badge variant="secondary" className="text-[10px]">{openLabel}</Badge>}
    </span>
  );
}
