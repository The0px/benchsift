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
import type { FrontierCodeModelInfo } from "@/lib/frontiercode-catalog";
import {
  AA_SAFETY_COMPONENTS,
  AA_SAFETY_SOURCE_URL,
  parseAaSafetySearch,
  selectAaSafetyRows,
  type AaSafetyData,
  type AaSafetyRow,
  type AaSafetySearch,
} from "@/lib/aa-safety-data";
import { formatNumber, formatPercent } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { getModelLogoKey } from "@/lib/provider-map";

export type AaSafetyPageData = AaSafetyData & { catalog: Record<string, FrontierCodeModelInfo> };

type Lang = "en" | "fr";

const score = (value: number | null, lang: Lang) => formatNumber(value, lang, 1);
/** Short column labels: AA's names without the "-AA" suffix. */
const shortName = (name: string) => name.replace(/-AA$/, "").replace(/^AA-Safety-/, "");

/**
 * The Artificial Analysis Safety Index: headline figures, the five
 * evaluations it weighs, then a searchable table of the index, both rates and
 * each evaluation. Ranks follow the index, so a search, the open-weights
 * filter or a rate sort never renumbers them. All three live in the URL.
 */
export function SafetyView({
  data,
  summary,
  search,
  onSearchChange,
}: {
  data: AaSafetyPageData;
  summary?: ReactNode;
  search: AaSafetySearch;
  onSearchChange: (search: AaSafetySearch) => void;
}) {
  const { t, lang } = useI18n();
  const copy = t.safety;
  const colon = lang === "fr" ? " : " : ": ";
  const sort = search.sort ?? "index";
  const openWeights = search.open === true;
  const allRows = data.rows;

  const [query, setQuery] = useUrlQuery(search, onSearchChange, parseAaSafetySearch);

  const ranks = useMemo(() => new Map(allRows.map((row, index) => [row, index + 1])), [allRows]);
  const rows = useMemo(() => selectAaSafetyRows(allRows, { query: search.q ?? "", sort, openWeights }), [allRows, search.q, sort, openWeights]);

  const source = { href: AA_SAFETY_SOURCE_URL, label: copy.viewOnSource };

  if (allRows.length === 0) {
    return (
      <div className="space-y-6">
        <BenchmarkHeader scene={<PageCat kind="safety" />} logo="artificialAnalysis" title={copy.title} description={copy.description} source={source} />
        <p role="status" className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">{copy.empty}</p>
      </div>
    );
  }

  const top = allRows[0];
  const topOpen = allRows.find((row) => row.is_open_weights) ?? null;
  const best = (rate: (row: AaSafetyRow) => number | null) =>
    allRows.reduce<AaSafetyRow | null>((pick, row) => (rate(row) !== null && (pick === null || rate(row)! > rate(pick)!) ? row : pick), null);
  const topCompliance = best((row) => row.compliance_rate);

  return (
    <div className="flex flex-col gap-6">
      <BenchmarkHeader scene={<PageCat kind="safety" />} logo="artificialAnalysis" title={copy.title} description={copy.description} source={source} summary={summary} />

      <div className="relative">
        <StatTiles
          tiles={[
            { key: "models", label: copy.stats.models, value: formatNumber(allRows.length, lang, 0), hint: copy.stats.modelsHint },
            { key: "best", label: copy.stats.best, value: score(top.index, lang), detail: top.name, hint: copy.indexHint },
            { key: "open", label: copy.stats.bestOpen, value: score(topOpen?.index ?? null, lang), detail: topOpen?.name },
            {
              key: "compliance",
              label: copy.stats.compliance,
              value: formatPercent(topCompliance?.compliance_rate ?? null, lang),
              detail: topCompliance ? `${topCompliance.name} · ${score(topCompliance.index, lang)}` : undefined,
            },
          ]}
        />
      </div>

      <section aria-labelledby="safety-evaluations" className="flex flex-col gap-3">
        <h2 id="safety-evaluations" className="text-sm font-semibold">{copy.evaluationsTitle}</h2>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {AA_SAFETY_COMPONENTS.map((component) => (
            <li key={component.key} className="flex flex-col gap-1.5 rounded-xl border bg-card p-3">
              <div className="flex items-baseline justify-between gap-2">
                <a
                  href={component.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-sm text-sm font-medium underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {component.name}
                </a>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{copy.weight(Math.round(component.weight * 100))}</span>
              </div>
              <p className="text-xs leading-5 text-muted-foreground">{copy.components[component.key]}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <SearchField value={query} onChange={setQuery} placeholder={copy.search} clearLabel={t.compare.clear} className="flex-1 sm:min-w-64" />
        <SegmentedControl
          value={openWeights ? "open" : "all"}
          onChange={(value) => onSearchChange(parseAaSafetySearch({ ...search, open: value === "open" }))}
          label={copy.openOnly}
          options={[
            { value: "all", label: copy.allModels },
            { value: "open", label: copy.openOnly },
          ]}
        />
        <SegmentedControl
          value={sort}
          onChange={(value) => onSearchChange(parseAaSafetySearch({ ...search, sort: value }))}
          label={copy.sortBy}
          options={[
            { value: "index", label: copy.sorts.index },
            { value: "refusal", label: copy.sorts.refusal },
            { value: "compliance", label: copy.sorts.compliance },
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
            {rows.map((row) => (
              <li key={row.slug} className="rounded-xl border bg-card p-4">
                <div className="flex items-start gap-3">
                  <span className="w-7 shrink-0 pt-1 text-xs font-semibold tabular-nums text-muted-foreground">#{ranks.get(row)}</span>
                  <RowIcon row={row} info={data.catalog[row.slug]} />
                  <div className="min-w-0 flex-1">
                    <ModelName row={row} info={data.catalog[row.slug]} openLabel={copy.openOnly} />
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">{row.creator_name ?? "—"}</p>
                  </div>
                  <ScoreBar value={row.index / 100} label={score(row.index, lang)} className="w-20" />
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 border-t pt-3 text-xs text-muted-foreground sm:grid-cols-4">
                  <Figure label={copy.headers.refusal} colon={colon} strong={sort === "refusal"}>{formatPercent(row.refusal_rate, lang)}</Figure>
                  <Figure label={copy.headers.compliance} colon={colon} strong={sort === "compliance"}>{formatPercent(row.compliance_rate, lang)}</Figure>
                  {AA_SAFETY_COMPONENTS.map((component) => (
                    <Figure key={component.key} label={shortName(component.name)} colon={colon}>{score(row.components[component.key], lang)}</Figure>
                  ))}
                </dl>
              </li>
            ))}
          </ol>

          <div className="hidden overflow-clip rounded-xl border bg-card xl:block">
            <table data-essential="3" className="w-full text-sm">
              <caption className="sr-only">{copy.title}</caption>
              <thead className="model-table-head">
                <tr>
                  <th scope="col" className="w-12 px-4 py-2 text-left text-xs font-medium text-muted-foreground">#</th>
                  <th scope="col" className="px-2 py-2 text-left text-xs font-medium text-muted-foreground">{copy.headers.model}</th>
                  <th scope="col" aria-sort={sort === "index" ? "descending" : undefined} className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">{copy.headers.index}</th>
                  <th scope="col" aria-sort={sort === "refusal" ? "descending" : undefined} className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">{copy.headers.refusal}</th>
                  <th scope="col" aria-sort={sort === "compliance" ? "descending" : undefined} className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">{copy.headers.compliance}</th>
                  {AA_SAFETY_COMPONENTS.map((component) => (
                    <th key={component.key} scope="col" className="px-2 py-2 text-right text-xs font-medium text-muted-foreground">
                      <abbr title={component.name} className="no-underline">{shortName(component.name)}</abbr>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.slug} className="border-b transition-colors duration-150 last:border-b-0 hover:bg-muted/40">
                    <td className="px-4 py-3 text-xs font-semibold tabular-nums text-muted-foreground">
                      {ranks.get(row) === 1 ? <Trophy aria-label="#1" className="size-4 text-foreground" /> : ranks.get(row)}
                    </td>
                    <td className="px-2 py-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <RowIcon row={row} info={data.catalog[row.slug]} />
                        <div className="min-w-0">
                          <ModelName row={row} info={data.catalog[row.slug]} openLabel={copy.openOnly} />
                          <p className="truncate text-xs text-muted-foreground">{row.creator_name ?? "—"}</p>
                        </div>
                      </div>
                    </td>
                    <td className={cn("px-3 py-3 text-right", sort !== "index" && "text-muted-foreground")}>
                      <ScoreBar value={row.index / 100} label={score(row.index, lang)} className="ml-auto w-24" />
                    </td>
                    <td className={cn("whitespace-nowrap px-3 py-3 text-right tabular-nums", sort === "refusal" ? "font-semibold" : "text-muted-foreground")}>{formatPercent(row.refusal_rate, lang)}</td>
                    <td className={cn("whitespace-nowrap px-3 py-3 text-right tabular-nums", sort === "compliance" ? "font-semibold" : "text-muted-foreground")}>{formatPercent(row.compliance_rate, lang)}</td>
                    {AA_SAFETY_COMPONENTS.map((component) => (
                      <td key={component.key} className="whitespace-nowrap px-2 py-3 text-right tabular-nums text-muted-foreground">{score(row.components[component.key], lang)}</td>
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

function Figure({ label, colon, strong, children }: { label: string; colon: string; strong?: boolean; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="inline">{label}{colon}</dt>
      <dd className={cn("inline tabular-nums text-foreground", strong ? "font-semibold" : "font-medium")}>{children}</dd>
    </div>
  );
}

function RowIcon({ row, info }: { row: AaSafetyRow; info: FrontierCodeModelInfo | undefined }) {
  return <ModelProviderIcon provider={getModelLogoKey(info?.slug ?? row.slug, info?.creatorSlug ?? row.creator_slug ?? "")} iconUrl={info?.iconUrl} size={28} />;
}

function ModelName({ row, info, openLabel }: { row: AaSafetyRow; info: FrontierCodeModelInfo | undefined; openLabel: string }) {
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      {info ? (
        <Link href={`/models/${encodeURIComponent(info.slug)}`} className="truncate rounded-sm font-medium underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {row.name}
        </Link>
      ) : (
        <span className="truncate font-medium">{row.name}</span>
      )}
      {row.is_open_weights && <Badge variant="secondary" className="text-[10px]">{openLabel}</Badge>}
    </span>
  );
}
