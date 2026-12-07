import { useMemo, type ReactNode } from "react";
import { ExternalLink, Trophy } from "@/components/icons";
import { SearchField } from "@/components/search-field";
import { useUrlQuery } from "@/components/use-url-query";
import { Link } from "@/components/link";
import { BenchmarkDisclosure, BenchmarkHeader, StatTiles } from "@/components/benchmark-page";
import { CatalogSelect } from "@/components/catalog-select";
import { PageCat } from "@/components/diorama/page-cat";
import { ModelProviderIcon } from "@/components/model-provider-icon";
import { SegmentedControl } from "@/components/segmented-control";
import { Badge } from "@/components/ui/badge";
import type { CatalogRunInfo } from "@/lib/benchmark-run-catalog";
import {
  OPEN_ASR_SOURCE_URL,
  OPEN_ASR_VIEWS,
  parseOpenAsrSearch,
  resolveOpenAsrSort,
  selectOpenAsrRows,
  type OpenAsrData,
  type OpenAsrRow,
  type OpenAsrSearch,
} from "@/lib/open-asr-data";
import { openAsrColumnLabel } from "@/lib/open-asr-fr";
import { formatDate, formatNumber, formatPercent } from "@/lib/format";
import { useI18n, type Translations } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { getModelLogoKey } from "@/lib/provider-map";

export type OpenAsrPageData = OpenAsrData & { catalog: Record<string, CatalogRunInfo> };

type Lang = "en" | "fr";
type Copy = Translations["openAsr"];

// Error rates keep the two decimals the leaderboard publishes: models are often a few hundredths apart.
const rate = (value: number | null, lang: Lang) => formatNumber(value, lang, 2);
const averageRate = (value: number | null, lang: Lang) => formatPercent(value === null ? null : value / 100, lang, 2);
const speed = (value: number | null, lang: Lang) => formatNumber(value, lang, value !== null && value < 100 ? 1 : 0);
const entityMatch = (value: number | null, lang: Lang) => formatPercent(value === null ? null : value / 100, lang, 1);

/**
 * Hugging Face's Open ASR Leaderboard: English short-form by default,
 * multilingual and long-form on their own tabs. Every figure is an error rate
 * unless its header says otherwise, so the lowest leads and no bar is drawn:
 * a bar would read as a score. Ranks are the leaderboard's own, which a
 * search, the open-weights filter or another sort never renumbers. The tab,
 * the search, the filter and the sort live in the URL.
 */
export function OpenAsrView({
  data,
  summary,
  search,
  onSearchChange,
}: {
  data: OpenAsrPageData;
  summary?: ReactNode;
  search: OpenAsrSearch;
  onSearchChange: (search: OpenAsrSearch) => void;
}) {
  const { t, lang } = useI18n();
  const copy = t.openAsr;
  const colon = lang === "fr" ? " : " : ": ";
  const view = search.view ?? "english";
  const openWeights = search.open === true;
  const table = data.tables[view];
  const allRows = table.rows;
  const sort = useMemo(() => resolveOpenAsrSort(table, search.sort), [table, search.sort]);
  const sortKey = sort.by === "column" ? table.columns[sort.index].key : sort.by;

  const [query, setQuery] = useUrlQuery(search, onSearchChange, parseOpenAsrSearch);

  const rows = useMemo(
    () => selectOpenAsrRows(allRows, { query: search.q ?? "", sort, openWeights, searchText: (row) => data.catalog[row.id]?.name ?? "" }),
    [allRows, search.q, sort, openWeights, data.catalog],
  );

  const source = { href: OPEN_ASR_SOURCE_URL, label: copy.viewOnSource };
  const header = (
    <BenchmarkHeader scene={<PageCat kind="openasr" />} logo="huggingFace" title={copy.title} description={copy.description} source={source} summary={summary} />
  );

  if (OPEN_ASR_VIEWS.every((key) => data.tables[key].rows.length === 0)) {
    return (
      <div className="space-y-6">
        {header}
        <p role="status" className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">{copy.empty}</p>
      </div>
    );
  }

  // What this table publishes decides which columns and tiles exist.
  const has = {
    rtfx: allRows.some((row) => row.rtfx !== null),
    entityMatch: allRows.some((row) => row.entity_match !== null),
    coverage: allRows.some((row) => row.coverage !== null),
  };
  const lowest = allRows.find((row) => row.average !== null) ?? null;
  const fastest = allRows.reduce<OpenAsrRow | null>((best, row) => (row.rtfx !== null && (best === null || row.rtfx > best.rtfx!) ? row : best), null);
  const ranked = allRows.filter((row) => row.rank !== null).length;
  const languages = allRows.find((row) => row.coverage !== null)?.coverage?.total ?? null;
  const updatedOn = data.updated_on ? formatDate(data.updated_on, lang) : null;
  const averageHeader = view === "multilingual" ? copy.headers.averageEr : copy.headers.averageWer;
  const caption = `${copy.title} · ${copy.views[view]}`;
  const columns = table.columns.map((column) => ({ ...column, label: openAsrColumnLabel(column, lang) }));
  const columnGroup = view === "multilingual" ? copy.headers.languages : copy.headers.datasets;

  return (
    <div className="flex flex-col gap-6">
      {header}

      <div className="relative">
        <StatTiles
          tiles={[
            {
              key: "models",
              label: copy.stats.models,
              value: formatNumber(allRows.length, lang, 0),
              detail: allRows.length ? copy.stats.openWeights(formatNumber(allRows.filter((row) => row.open_weights).length, lang, 0)) : undefined,
              hint: copy.stats.modelsHint,
            },
            { key: "lowest", label: copy.stats.lowest, value: averageRate(lowest?.average ?? null, lang), detail: lowest?.id, hint: copy.stats.lowestHint },
            has.rtfx || !has.coverage
              ? { key: "fastest", label: copy.stats.fastest, value: speed(fastest?.rtfx ?? null, lang), detail: fastest?.id, hint: copy.stats.fastestHint }
              : {
                  key: "ranked",
                  label: copy.stats.ranked,
                  value: `${formatNumber(ranked, lang, 0)} / ${formatNumber(allRows.length, lang, 0)}`,
                  detail: languages !== null ? copy.stats.rankedDetail(formatNumber(languages, lang, 0)) : undefined,
                },
            {
              key: "version",
              label: copy.stats.version,
              value: data.version ? `v${data.version}` : "—",
              detail: updatedOn ? copy.stats.versionDetail(updatedOn) : undefined,
            },
          ]}
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <SegmentedControl
          value={view}
          // A sort names a column of one table: it does not follow to another.
          onChange={(value) => onSearchChange(parseOpenAsrSearch({ ...search, view: value, sort: undefined }))}
          label={copy.title}
          options={OPEN_ASR_VIEWS.map((key) => ({ value: key, label: copy.views[key] }))}
        />
        <SearchField value={query} onChange={setQuery} placeholder={copy.search} clearLabel={t.compare.clear} className="flex-1 sm:min-w-64" />
        <SegmentedControl
          value={openWeights ? "open" : "all"}
          onChange={(value) => onSearchChange(parseOpenAsrSearch({ ...search, open: value === "open" }))}
          label={copy.openOnly}
          options={[
            { value: "all", label: copy.allModels },
            { value: "open", label: copy.openOnly },
          ]}
        />
        <CatalogSelect
          value={sortKey}
          onChange={(value) => onSearchChange(parseOpenAsrSearch({ ...search, sort: value }))}
          label={copy.sortBy}
          className="sm:w-56"
          options={[
            { value: "average", label: averageHeader },
            ...(has.rtfx ? [{ value: "rtfx", label: copy.headers.rtfx }] : []),
            ...(has.entityMatch ? [{ value: "entity-match", label: copy.headers.entityMatch }] : []),
            ...columns.map((column) => ({ value: column.key, label: column.label, group: columnGroup })),
          ]}
        />
        <p role="status" className="shrink-0 text-xs text-muted-foreground">
          {rows.length} / {allRows.length} {copy.models}
        </p>
      </div>

      <p className="max-w-3xl text-xs leading-5 text-muted-foreground">
        {copy.viewHints[view]} {copy.legend}
      </p>

      {allRows.length === 0 ? (
        <p role="status" className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">{copy.emptyView}</p>
      ) : rows.length === 0 ? (
        <p role="status" className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">{t.grid.noResults}</p>
      ) : (
        <>
          <ol className="grid grid-cols-1 gap-2 lg:hidden">
            {rows.map((row) => (
              <li key={row.id} className="rounded-xl border bg-card p-4">
                <div className="flex items-start gap-3">
                  <span className="w-7 shrink-0 pt-1 text-xs font-semibold tabular-nums text-muted-foreground">
                    {row.rank === null ? <Unranked label={copy.unranked} /> : `#${row.rank}`}
                  </span>
                  <RowIcon row={row} info={data.catalog[row.id]} />
                  <div className="min-w-0 flex-1">
                    <ModelName row={row} info={data.catalog[row.id]} copy={copy} />
                    <RowNote row={row} />
                  </div>
                  <p className="shrink-0 text-right">
                    <span className="block text-sm font-semibold tabular-nums">{averageRate(row.average, lang)}</span>
                    <span className="block text-[11px] text-muted-foreground">{averageHeader}</span>
                  </p>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 border-t pt-3 text-xs text-muted-foreground">
                  {has.rtfx && <Figure label={copy.headers.rtfx} colon={colon}>{speed(row.rtfx, lang)}</Figure>}
                  {has.entityMatch && <Figure label={copy.headers.entityMatch} colon={colon}>{entityMatch(row.entity_match, lang)}</Figure>}
                  {has.coverage && <Figure label={copy.headers.coverage} colon={colon}>{coverage(row)}</Figure>}
                  {columns.map((column, index) => (
                    <Figure key={column.key} label={column.label} colon={colon}>{rate(row.scores[index] ?? null, lang)}</Figure>
                  ))}
                </dl>
              </li>
            ))}
          </ol>

          {/* One column per dataset or language: the table scrolls inside its card and keeps the model in sight. */}
          <div
            className="hidden overflow-x-auto rounded-xl border bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring lg:block"
            tabIndex={0}
            role="region"
            aria-label={caption}
          >
            <table className="w-full text-sm">
              <caption className="sr-only">{caption}</caption>
              {/* Not sticky: inside a scroll container a sticky header would offset over the first row. */}
              <thead className="border-b bg-muted/30">
                <tr>
                  <th scope="col" className="w-12 px-4 py-2 text-left align-bottom text-xs font-medium text-muted-foreground">#</th>
                  <th scope="col" className="sticky left-0 z-[1] bg-card px-2 py-2 text-left align-bottom text-xs font-medium text-muted-foreground">{copy.headers.model}</th>
                  <HeaderCell sorted={sort.by === "average" ? "ascending" : undefined}>{averageHeader}</HeaderCell>
                  {has.rtfx && <HeaderCell sorted={sort.by === "rtfx" ? "descending" : undefined}>{copy.headers.rtfx}</HeaderCell>}
                  {has.entityMatch && <HeaderCell sorted={sort.by === "entity-match" ? "descending" : undefined}>{copy.headers.entityMatch}</HeaderCell>}
                  {has.coverage && <HeaderCell>{copy.headers.coverage}</HeaderCell>}
                  {columns.map((column, index) => (
                    <HeaderCell key={column.key} sorted={sort.by === "column" && sort.index === index ? "ascending" : undefined}>{column.label}</HeaderCell>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-b last:border-b-0">
                    <td className="px-4 py-3 text-xs font-semibold tabular-nums text-muted-foreground">
                      {row.rank === null ? <Unranked label={copy.unranked} /> : row.rank === 1 ? <Trophy aria-label="#1" className="size-4 text-foreground" /> : row.rank}
                    </td>
                    <th scope="row" className="sticky left-0 z-[1] min-w-64 max-w-80 bg-card px-2 py-3 text-left font-normal">
                      <div className="flex min-w-0 items-center gap-3">
                        <RowIcon row={row} info={data.catalog[row.id]} />
                        <div className="min-w-0">
                          <ModelName row={row} info={data.catalog[row.id]} copy={copy} />
                          <RowNote row={row} />
                        </div>
                      </div>
                    </th>
                    <FigureCell active={sort.by === "average"} strong>{averageRate(row.average, lang)}</FigureCell>
                    {has.rtfx && <FigureCell active={sort.by === "rtfx"}>{speed(row.rtfx, lang)}</FigureCell>}
                    {has.entityMatch && <FigureCell active={sort.by === "entity-match"}>{entityMatch(row.entity_match, lang)}</FigureCell>}
                    {has.coverage && <FigureCell>{coverage(row)}</FigureCell>}
                    {columns.map((column, index) => (
                      <FigureCell key={column.key} active={sort.by === "column" && sort.index === index}>{rate(row.scores[index] ?? null, lang)}</FigureCell>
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
      <p className="text-xs text-muted-foreground">{copy.sourceNote(data.version, updatedOn)}</p>
    </div>
  );
}

function coverage(row: OpenAsrRow): string {
  return row.coverage ? `${row.coverage.covered} / ${row.coverage.total}` : "—";
}

/** The dash of a row the leaderboard leaves without a rank, said in words to a screen reader. */
function Unranked({ label }: { label: string }) {
  return (
    <>
      <span aria-hidden="true">—</span>
      <span className="sr-only">{label}</span>
    </>
  );
}

function HeaderCell({ children, sorted }: { children: ReactNode; sorted?: "ascending" | "descending" }) {
  return (
    <th scope="col" aria-sort={sorted} className={cn("px-3 py-2 text-right align-bottom text-xs font-medium", sorted ? "text-foreground" : "text-muted-foreground")}>
      {/* Long dataset names wrap instead of widening their column. */}
      <span className="inline-block max-w-28">{children}</span>
    </th>
  );
}

/** A figure of the table; the column the table is sorted by, and the average, stand out. */
function FigureCell({ children, active = false, strong = false }: { children: ReactNode; active?: boolean; strong?: boolean }) {
  return (
    <td className={cn("whitespace-nowrap px-3 py-3 text-right tabular-nums", active ? "font-semibold" : strong ? "font-medium" : "text-muted-foreground")}>
      {children}
    </td>
  );
}

function Figure({ label, colon, children }: { label: string; colon: string; children: ReactNode }) {
  return (
    <div className="min-w-0 [overflow-wrap:anywhere]">
      <dt className="inline">{label}{colon}</dt>
      <dd className="inline font-medium tabular-nums text-foreground">{children}</dd>
    </div>
  );
}

/** "org/name" as the leaderboard writes it, split at its one slash. */
function idParts(row: OpenAsrRow): { organisation: string; name: string } {
  const slash = row.model.indexOf("/");
  return { organisation: row.model.slice(0, slash), name: row.model.slice(slash + 1) };
}

function RowIcon({ row, info }: { row: OpenAsrRow; info: CatalogRunInfo | undefined }) {
  const { organisation, name } = idParts(row);
  return <ModelProviderIcon provider={getModelLogoKey(info?.slug ?? name, info?.creatorSlug ?? organisation)} iconUrl={info?.iconUrl} size={28} />;
}

/** What the leaderboard adds in brackets, e.g. the library the model was run with. */
function RowNote({ row }: { row: OpenAsrRow }) {
  return row.note ? <p className="font-mono text-xs text-muted-foreground [overflow-wrap:anywhere]">{row.note}</p> : null;
}

/**
 * The model's name on one line and who publishes it under it: the catalogue's
 * name with the leaderboard's id when the catalogue holds this very
 * repository, otherwise the repository's name as the leaderboard writes it.
 * It leads to the catalogue page, or to the page the leaderboard itself links.
 */
function ModelName({ row, info, copy }: { row: OpenAsrRow; info: CatalogRunInfo | undefined; copy: Copy }) {
  const { organisation, name } = idParts(row);
  // A long name wraps at a hyphen, never between its last part and the icon after it.
  const cut = name.lastIndexOf("-") + 1;
  const linked = "rounded-sm font-medium underline-offset-2 [overflow-wrap:anywhere] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  return (
    <>
      <span className="block min-w-0">
        {info ? (
          <Link href={`/models/${encodeURIComponent(info.slug)}`} className={linked}>{info.name}</Link>
        ) : row.url ? (
          <a href={row.url} target="_blank" rel="noopener noreferrer" aria-label={copy.onSource(row.model)} className={linked}>
            {name.slice(0, cut)}
            <span className="whitespace-nowrap">
              {name.slice(cut)}
              <ExternalLink aria-hidden="true" className="ml-1 inline size-3 align-baseline text-muted-foreground" />
            </span>
          </a>
        ) : (
          <span className="font-medium [overflow-wrap:anywhere]">{name}</span>
        )}
      </span>
      <span className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        <span className="[overflow-wrap:anywhere]">{info ? row.model : organisation}</span>
        {row.open_weights && <Badge variant="secondary" className="text-[10px]">{copy.openOnly}</Badge>}
        {row.ensemble && <Badge variant="outline" className="text-[10px]">{copy.ensemble}</Badge>}
      </span>
    </>
  );
}
