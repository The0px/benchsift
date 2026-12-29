import { useMemo, type ReactNode } from "react";
import { SearchField } from "@/components/search-field";
import { useUrlQuery } from "@/components/use-url-query";
import { BenchmarkDisclosure, BenchmarkHeader, ScoreBar, StatTiles, RankBadge } from "@/components/benchmark-page";
import { CatalogSelect } from "@/components/catalog-select";
import { HarnessIcon } from "@/components/harness-icon";
import { HarnessLink } from "@/components/harness-link";
import { SegmentedControl } from "@/components/segmented-control";
import { SourceLink } from "@/components/source-link";
import {
  HARNESS_ALL,
  HARNESS_LEADERBOARD_SOURCE_URL,
  harnessEfforts,
  parseHarnessLeaderboardSearch,
  selectHarnessRows,
  selectHarnessView,
  type HarnessLeaderboardData,
  type HarnessLeaderboardSearch,
  type HarnessRow,
} from "@/lib/harness-leaderboard-data";
import { formatDate, formatDuration, formatMoney, formatNumber, formatPercent, formatTokens, labelColon } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * The Harness Leaderboard: agent harnesses ranked against each other with the
 * model held fixed. Ranks are the source's, shared by the harnesses it cannot
 * tell apart, so a search or the cost order never renumbers them. The model,
 * the reasoning effort, the order and the search live in the URL.
 */
export function HarnessLeaderboardView({
  data,
  summary,
  search,
  onSearchChange,
}: {
  data: HarnessLeaderboardData;
  summary?: ReactNode;
  search: HarnessLeaderboardSearch;
  onSearchChange: (search: HarnessLeaderboardSearch) => void;
}) {
  const { t, lang } = useI18n();
  const copy = t.harnessLeaderboard;
  const colon = labelColon(lang);
  const sort = search.sort ?? "rank";
  const view = useMemo(() => selectHarnessView(data, search), [data, search]);
  const allRows = view?.rows ?? [];
  const [query, setQuery] = useUrlQuery(search, onSearchChange, parseHarnessLeaderboardSearch);
  const rows = useMemo(() => selectHarnessRows(allRows, { query: search.q ?? "", sort }), [allRows, search.q, sort]);

  const source = { href: HARNESS_LEADERBOARD_SOURCE_URL, label: copy.viewOnSource };

  if (!view) {
    return (
      <div className="space-y-6">
        <BenchmarkHeader logo="huggingFace" title={copy.title} description={copy.description} source={source} />
        <p role="status" className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">{copy.empty}</p>
      </div>
    );
  }

  const efforts = harnessEfforts(data, view.model);
  const leaders = allRows.filter((row) => row.rank === 1);
  const cheapest = allRows.reduce<HarnessRow | null>(
    (best, row) => (row.cost_per_trial_usd !== null && (best === null || row.cost_per_trial_usd < best.cost_per_trial_usd!) ? row : best),
    null,
  );
  const version = data.version ? `${copy.title} ${data.version}` : copy.title;

  return (
    <div className="flex flex-col gap-6">
      <BenchmarkHeader logo="huggingFace" title={copy.title} description={copy.description} source={source} summary={summary} />

      <div className="relative">
        <StatTiles
          tiles={[
            { key: "harnesses", label: copy.stats.harnesses, value: formatNumber(allRows.length, lang, 0), hint: copy.stats.harnessesHint },
            // Une vue sans ligne classée n'a pas de premier : la tuile ne s'affiche pas.
            ...(leaders[0] ? [{
              key: "best",
              label: copy.stats.best,
              value: formatPercent(leaders[0].rate, lang),
              detail: leaders.length > 1 ? copy.stats.tied(leaders[0].name, leaders.length - 1) : leaders[0].name,
              hint: copy.rateHint,
            }] : []),
            {
              key: "cheapest",
              label: copy.stats.cheapest,
              value: cheapest ? formatMoney(cheapest.cost_per_trial_usd, lang) : "—",
              detail: cheapest ? `${cheapest.name} · ${formatPercent(cheapest.rate, lang)}` : undefined,
            },
            {
              key: "version",
              label: copy.stats.version,
              value: data.version ?? "—",
              detail: data.generated_at ? copy.stats.versionDetail(formatDate(data.generated_at, lang)) : undefined,
            },
          ]}
        />
      </div>

      <div className="flex w-full flex-col gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <CatalogSelect
            value={view.model}
            onChange={(value) => onSearchChange(parseHarnessLeaderboardSearch({ ...search, model: value, effort: undefined }))}
            label={copy.model}
            className="sm:min-w-56"
            options={[{ value: HARNESS_ALL, label: copy.allModels }, ...data.models.map((model) => ({ value: model.id, label: model.name, group: model.org ?? undefined }))]}
          />
          {efforts.length > 1 && (
            <SegmentedControl
              value={view.effort}
              onChange={(value) => onSearchChange(parseHarnessLeaderboardSearch({ ...search, model: view.model, effort: value }))}
              label={copy.effort}
              options={efforts.map((effort) => ({ value: effort, label: effort === HARNESS_ALL ? copy.allEfforts : effort }))}
            />
          )}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <SearchField value={query} onChange={setQuery} placeholder={copy.search} clearLabel={t.compare.clear} className="flex-1" />
          <SegmentedControl
            value={sort}
            onChange={(value) => onSearchChange(parseHarnessLeaderboardSearch({ ...search, sort: value }))}
            label={copy.sortBy}
            options={[
              { value: "rank", label: copy.headers.rate },
              { value: "cost", label: copy.headers.cost },
            ]}
          />
          <p role="status" className="shrink-0 text-xs text-muted-foreground">
            {rows.length} / {allRows.length} {copy.harnesses}
          </p>
        </div>
        <p className="text-xs leading-5 text-muted-foreground">{copy.tieHint}</p>
      </div>

      {rows.length === 0 ? (
        <p role="status" className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">{t.grid.noResults}</p>
      ) : (
        <>
          <ol className="grid grid-cols-1 gap-2 lg:hidden">
            {rows.map((row) => (
              <li key={row.id} className="surface p-4">
                <div className="flex items-start gap-3">
                  <RankBadge rank={row.rank} />
                  <HarnessIcon slug={row.id} size={28} />
                  <div className="min-w-0 flex-1">
                    <HarnessName row={row} />
                    {(row.vendor || row.version) && <p className="mt-0.5 truncate text-xs text-muted-foreground">{[row.vendor, row.version].filter(Boolean).join(" · ")}</p>}
                  </div>
                  <ScoreBar value={row.rate} label={formatPercent(row.rate, lang)} interval={row.ci && { low: row.ci[0], high: row.ci[1] }} className="w-20" />
                </div>
                <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t pt-3 text-xs text-muted-foreground">
                  {data.benchmarks.map((benchmark) => (
                    <span key={benchmark.id}>{benchmark.name}{colon}<span className="font-medium tabular-nums text-foreground">{formatPercent(row.benchmarks[benchmark.id]?.rate, lang)}</span></span>
                  ))}
                  <span>{copy.headers.cost}{colon}<span className="font-medium tabular-nums text-foreground">{formatMoney(row.cost_per_trial_usd, lang)}</span></span>
                  <span>{copy.headers.tokens}{colon}<span className="font-medium tabular-nums text-foreground">{formatTokens(row.tokens_per_trial, lang)}</span></span>
                  <span>{copy.headers.time}{colon}<span className="font-medium tabular-nums text-foreground">{formatDuration(row.seconds_per_trial, lang)}</span></span>
                  <span>{copy.headers.reliability}{colon}<span className="font-medium tabular-nums text-foreground">{formatPercent(row.pass_all3, lang)}</span></span>
                </p>
              </li>
            ))}
          </ol>

          <div className="hidden overflow-clip surface lg:block">
            <table className="w-full text-sm">
              <caption className="sr-only">{version}</caption>
              <thead>
                <tr className="model-table-head text-xs text-muted-foreground">
                  <th scope="col" className="w-14 py-2 pr-2 pl-5 text-left font-medium">#</th>
                  <th scope="col" className="px-2 py-2 text-left font-medium">{copy.headers.harness}</th>
                  <th scope="col" aria-sort={sort === "rank" ? "descending" : undefined} title={copy.rateHint} className="px-3 py-2 text-right font-medium">{copy.headers.rate}</th>
                  {data.benchmarks.map((benchmark) => (
                    <th key={benchmark.id} scope="col" className="px-3 py-2 text-right font-medium">{benchmark.name}</th>
                  ))}
                  <th scope="col" aria-sort={sort === "cost" ? "ascending" : undefined} className="px-3 py-2 text-right font-medium">{copy.headers.cost}</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">{copy.headers.tokens}</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">{copy.headers.time}</th>
                  <th scope="col" title={copy.reliabilityHint} className="px-3 py-2 text-right font-medium">{copy.headers.reliability}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-t border-border/60 transition-colors duration-150 hover:bg-muted/40">
                    <td className="py-3 pr-2 pl-5"><RankBadge rank={row.rank} /></td>
                    <td className="px-2 py-2">
                      <span className="flex min-w-0 items-center gap-2.5">
                        <HarnessIcon slug={row.id} size={22} />
                        <span className="min-w-0">
                          <HarnessName row={row} />
                          {(row.vendor || row.version) && <span className="block truncate text-xs text-muted-foreground">{[row.vendor, row.version].filter(Boolean).join(" · ")}</span>}
                        </span>
                      </span>
                    </td>
                    <td className={cn("px-3 py-2", sort !== "rank" && "text-muted-foreground")}>
                      <ScoreBar value={row.rate} label={formatPercent(row.rate, lang)} interval={row.ci && { low: row.ci[0], high: row.ci[1] }} className="ml-auto w-20" />
                    </td>
                    {data.benchmarks.map((benchmark) => (
                      <td key={benchmark.id} className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-muted-foreground">{formatPercent(row.benchmarks[benchmark.id]?.rate, lang)}</td>
                    ))}
                    <td className={cn("whitespace-nowrap px-3 py-2 text-right tabular-nums", sort !== "cost" && "text-muted-foreground")}>{formatMoney(row.cost_per_trial_usd, lang)}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-muted-foreground">{formatTokens(row.tokens_per_trial, lang)}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-muted-foreground">{formatDuration(row.seconds_per_trial, lang)}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-muted-foreground">{formatPercent(row.pass_all3, lang)}</td>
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
        <p className="mt-3 flex flex-wrap items-center gap-2">
          {data.benchmarks.flatMap((benchmark) => (benchmark.url ? [<SourceLink key={benchmark.id} href={benchmark.url} label={benchmark.name} />] : []))}
        </p>
      </BenchmarkDisclosure>
      <p className="text-xs text-muted-foreground">{copy.sourceNote(version)}</p>
    </div>
  );
}

function HarnessName({ row }: { row: HarnessRow }) {
  return <HarnessLink slug={row.id} name={row.name} className="block truncate font-medium" />;
}
