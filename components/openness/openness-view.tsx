import { useMemo, type ReactNode } from "react";
import { Trophy } from "@/components/icons";
import { SearchField } from "@/components/search-field";
import { useUrlQuery } from "@/components/use-url-query";
import {
  BenchmarkDisclosure,
  BenchmarkHeader,
  CatalogueRowIcon,
  CatalogueRowName,
  RowFigure,
  ScoreBar,
  StatTiles,
  type CatalogueRowModel,
} from "@/components/benchmark-page";
import { PageCat } from "@/components/diorama/page-cat";
import { SegmentedControl } from "@/components/segmented-control";
import type { FrontierCodeModelInfo } from "@/lib/frontiercode-catalog";
import {
  OPENNESS_POINTS,
  OPENNESS_SOURCE_URL,
  parseOpennessSearch,
  selectOpennessRows,
  type OpennessData,
  type OpennessDataScore,
  type OpennessRow,
  type OpennessSearch,
} from "@/lib/openness-data";
import { formatNumber } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type OpennessPageData = OpennessData & { catalog: Record<string, FrontierCodeModelInfo> };

type Lang = "en" | "fr";

const index = (value: number | null, lang: Lang) => formatNumber(value, lang, 1);
const points = (value: number | null, max: number, lang: Lang) => (value === null ? "—" : `${formatNumber(value, lang, value % 1 ? 1 : 0)} / ${max}`);
/** How many of the most intelligent models the "most open of the smartest" tile looks among. */
const SMARTEST = 10;

const rowModel = (row: OpennessRow, info: FrontierCodeModelInfo | undefined): CatalogueRowModel => ({
  name: row.name,
  logoKey: row.slug ?? row.creator_slug ?? "",
  creatorSlug: row.creator_slug,
  isOpenWeights: row.is_open_weights,
  info,
});

/**
 * The Artificial Analysis Openness Index: headline figures, the parts it
 * counts, then a searchable table of the index, its two halves and the data
 * scores. Ranks follow the index, so a search or a sort never renumbers them;
 * both live in the URL.
 */
export function OpennessView({
  data,
  summary,
  search,
  onSearchChange,
}: {
  data: OpennessPageData;
  summary?: ReactNode;
  search: OpennessSearch;
  onSearchChange: (search: OpennessSearch) => void;
}) {
  const { t, lang } = useI18n();
  const copy = t.openness;
  const colon = lang === "fr" ? " : " : ": ";
  const sort = search.sort ?? "index";
  const allRows = data.rows;

  const [query, setQuery] = useUrlQuery(search, onSearchChange, parseOpennessSearch);

  const ranks = useMemo(() => new Map(allRows.map((row, position) => [row, position + 1])), [allRows]);
  const rows = useMemo(
    () => selectOpennessRows(allRows, { query: search.q ?? "", sort, searchText: (row) => data.catalog[row.id]?.slug ?? "" }),
    [allRows, search.q, sort, data.catalog],
  );

  const source = { href: OPENNESS_SOURCE_URL, label: copy.viewOnSource };
  const header = (extra?: ReactNode) => (
    <BenchmarkHeader scene={<PageCat kind="openness" />} logo="artificialAnalysis" title={copy.title} description={copy.description} source={source} summary={extra} />
  );

  if (allRows.length === 0) {
    return (
      <div className="space-y-6">
        {header()}
        <p role="status" className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">{copy.empty}</p>
      </div>
    );
  }

  const top = allRows[0];
  const sorted = allRows.map((row) => row.index).sort((a, b) => a - b);
  const middle = sorted.length / 2;
  const median = sorted.length % 2 ? sorted[Math.floor(middle)] : (sorted[middle - 1] + sorted[middle]) / 2;
  const smartest = allRows
    .filter((row) => row.intelligence_index !== null)
    .sort((a, b) => b.intelligence_index! - a.intelligence_index!)
    .slice(0, SMARTEST);
  const capable = smartest.reduce<OpennessRow | null>((pick, row) => (pick === null || row.index > pick.index ? row : pick), null);

  return (
    <div className="flex flex-col gap-6">
      {header(summary)}

      <div className="relative">
        <StatTiles
          tiles={[
            { key: "models", label: copy.stats.models, value: formatNumber(allRows.length, lang, 0), hint: copy.stats.modelsHint },
            { key: "best", label: copy.stats.best, value: index(top.index, lang), detail: top.name, hint: copy.indexHint },
            { key: "median", label: copy.stats.median, value: index(median, lang) },
            { key: "capable", label: copy.stats.capable, value: index(capable?.index ?? null, lang), detail: capable?.name, hint: copy.stats.capableHint },
          ]}
        />
      </div>

      <section aria-labelledby="openness-parts" className="flex flex-col gap-3">
        <h2 id="openness-parts" className="text-sm font-semibold">{copy.partsTitle}</h2>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {(["availability", "methodology", "data"] as const).map((part) => (
            <li key={part} className="flex flex-col gap-1.5 rounded-xl border bg-card p-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium">{copy.parts[part].title}</span>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{copy.parts[part].points}</span>
              </div>
              <p className="text-xs leading-5 text-muted-foreground">{copy.parts[part].text}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <SearchField value={query} onChange={setQuery} placeholder={copy.search} clearLabel={t.compare.clear} className="flex-1 sm:min-w-64" />
        <SegmentedControl
          value={sort}
          onChange={(value) => onSearchChange(parseOpennessSearch({ ...search, sort: value }))}
          label={copy.sortBy}
          options={[
            { value: "index", label: copy.sorts.index },
            { value: "transparency", label: copy.sorts.transparency },
            { value: "intelligence", label: copy.sorts.intelligence },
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
          <ol className="grid grid-cols-1 gap-2 xl:hidden">
            {rows.map((row) => {
              const model = rowModel(row, data.catalog[row.id]);
              return (
                <li key={row.id} className="rounded-xl border bg-card p-4">
                  <div className="flex items-start gap-3">
                    <span className="w-7 shrink-0 pt-1 text-xs font-semibold tabular-nums text-muted-foreground">#{ranks.get(row)}</span>
                    <CatalogueRowIcon model={model} />
                    <div className="min-w-0 flex-1">
                      <CatalogueRowName model={model} openLabel={t.safety.openOnly} />
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">{row.creator_name ?? "—"}</p>
                    </div>
                    <ScoreBar value={row.index / 100} label={index(row.index, lang)} className="w-20" />
                  </div>
                  <dl className="mt-3 grid grid-cols-1 gap-x-3 gap-y-1.5 border-t pt-3 text-xs text-muted-foreground sm:grid-cols-2">
                    <RowFigure label={copy.headers.availability} colon={colon}>{points(row.availability, OPENNESS_POINTS.availability, lang)}</RowFigure>
                    <RowFigure label={copy.headers.transparency} colon={colon} strong={sort === "transparency"}>{points(row.transparency, OPENNESS_POINTS.transparency, lang)}</RowFigure>
                    <RowFigure label={copy.headers.pretraining} colon={colon}>{dataCell(row.pretraining, copy.dataCell)}</RowFigure>
                    <RowFigure label={copy.headers.posttraining} colon={colon}>{dataCell(row.posttraining, copy.dataCell)}</RowFigure>
                    <RowFigure label={copy.headers.intelligence} colon={colon} strong={sort === "intelligence"}>{index(row.intelligence_index, lang)}</RowFigure>
                  </dl>
                </li>
              );
            })}
          </ol>

          <div className="hidden overflow-clip rounded-xl border bg-card xl:block">
            <table data-essential="3" className="w-full text-sm">
              <caption className="sr-only">{copy.title}</caption>
              <thead className="model-table-head">
                <tr>
                  <th scope="col" className="w-12 px-4 py-2 text-left text-xs font-medium text-muted-foreground">#</th>
                  <th scope="col" className="px-2 py-2 text-left text-xs font-medium text-muted-foreground">{copy.headers.model}</th>
                  <th scope="col" aria-sort={sort === "index" ? "descending" : undefined} className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">{copy.headers.index}</th>
                  <th scope="col" className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">{copy.headers.availability}</th>
                  <th scope="col" aria-sort={sort === "transparency" ? "descending" : undefined} className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">{copy.headers.transparency}</th>
                  <th scope="col" className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">
                    <abbr title={copy.dataHint} className="no-underline">{copy.headers.pretraining}</abbr>
                  </th>
                  <th scope="col" className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">
                    <abbr title={copy.dataHint} className="no-underline">{copy.headers.posttraining}</abbr>
                  </th>
                  <th scope="col" aria-sort={sort === "intelligence" ? "descending" : undefined} className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">{copy.headers.intelligence}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const model = rowModel(row, data.catalog[row.id]);
                  return (
                    <tr key={row.id} className="border-b transition-colors duration-150 last:border-b-0 hover:bg-muted/40">
                      <td className="px-4 py-3 text-xs font-semibold tabular-nums text-muted-foreground">
                        {ranks.get(row) === 1 ? <Trophy aria-label="#1" className="size-4 text-foreground" /> : ranks.get(row)}
                      </td>
                      <td className="px-2 py-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <CatalogueRowIcon model={model} />
                          <div className="min-w-0">
                            <CatalogueRowName model={model} openLabel={t.safety.openOnly} />
                            <p className="truncate text-xs text-muted-foreground">{row.creator_name ?? "—"}</p>
                          </div>
                        </div>
                      </td>
                      <td className={cn("px-3 py-3 text-right", sort !== "index" && "text-muted-foreground")}>
                        <ScoreBar value={row.index / 100} label={index(row.index, lang)} className="ml-auto w-24" />
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-muted-foreground">{points(row.availability, OPENNESS_POINTS.availability, lang)}</td>
                      <td className={cn("whitespace-nowrap px-3 py-3 text-right tabular-nums", sort === "transparency" ? "font-semibold" : "text-muted-foreground")}>{points(row.transparency, OPENNESS_POINTS.transparency, lang)}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-muted-foreground">{dataPair(row.pretraining)}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-muted-foreground">{dataPair(row.posttraining)}</td>
                      <td className={cn("whitespace-nowrap px-3 py-3 text-right tabular-nums", sort === "intelligence" ? "font-semibold" : "text-muted-foreground")}>{index(row.intelligence_index, lang)}</td>
                    </tr>
                  );
                })}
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

const value = (score: number | null) => (score === null ? "—" : String(score));

/** A phase's data scores in a table cell: access · licence. */
function dataPair(score: OpennessDataScore): string {
  return `${value(score.access)} · ${value(score.license)}`;
}

function dataCell(score: OpennessDataScore, label: (access: string, license: string) => string): string {
  return label(value(score.access), value(score.license));
}
