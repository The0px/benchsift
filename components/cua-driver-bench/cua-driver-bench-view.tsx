import { Fragment, useMemo, type ReactNode } from "react";
import {
  BenchmarkDisclosure,
  BenchmarkHeader,
  CatalogueRowIcon,
  CatalogueRowName,
  RankBadge,
  RowFigure,
  ScoreBar,
  StatTiles,
  type CatalogueRowModel,
} from "@/components/benchmark-page";
import { ComputerUseExamples, ComputerUseExamplesJump } from "@/components/computer-use-examples";
import { CatalogSelect } from "@/components/catalog-select";
import { SearchField } from "@/components/search-field";
import { SegmentedControl } from "@/components/segmented-control";
import { useUrlQuery } from "@/components/use-url-query";
import type { CatalogRunInfo } from "@/lib/benchmark-run-catalog";
import { catalogSlug } from "@/lib/catalog-slug";
import {
  CUA_DRIVER_BENCH_SOURCE_URL,
  cuaDrivers,
  cuaTaskTally,
  parseCuaDriverBenchSearch,
  rankCuaConfigurations,
  selectCuaConfigurations,
  selectCuaSystem,
  type CuaCondition,
  type CuaDriverBenchData,
  type CuaDriverBenchSearch,
  type CuaSystem,
  type CuaTally,
  type CuaTask,
  type RankedCuaConfiguration,
} from "@/lib/cua-driver-bench-data";
import { formatDuration, formatMoney, formatNumber, formatPercent } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type CuaDriverBenchPageData = CuaDriverBenchData & { catalog: Record<string, CatalogRunInfo> };

const CONDITIONS = ["foreground", "background"] as const;
const ALL_DRIVERS = "all";

/**
 * Cua Driver Bench : un classement par système d'exploitation, puis la réussite
 * de chaque tâche. Le rang suit la situation choisie ; ni la recherche, ni le
 * pilote, ni le tri par coût ne le changent.
 */
export function CuaDriverBenchView({
  data,
  summary,
  search,
  onSearchChange,
}: {
  data: CuaDriverBenchPageData;
  summary?: ReactNode;
  search: CuaDriverBenchSearch;
  onSearchChange: (search: CuaDriverBenchSearch) => void;
}) {
  const { t, lang } = useI18n();
  const copy = t.cuaDriverBench;
  const colon = lang === "fr" ? " : " : ": ";
  const sort = search.sort ?? "foreground";
  const system = useMemo(() => selectCuaSystem(data, search.os), [data, search.os]);
  const drivers = useMemo(() => (system ? cuaDrivers(system) : []), [system]);
  const driver = search.driver && drivers.includes(search.driver) ? search.driver : undefined;
  const ranked = useMemo(() => (system ? rankCuaConfigurations(system, sort === "background" ? "background" : "foreground") : []), [system, sort]);
  const rows = useMemo(() => selectCuaConfigurations(ranked, { query: search.q ?? "", driver, sort }), [ranked, search.q, driver, sort]);
  const [query, setQuery] = useUrlQuery(search, onSearchChange, parseCuaDriverBenchSearch);
  const update = (next: Record<string, unknown>) => onSearchChange(parseCuaDriverBenchSearch({ ...search, ...next }));

  const source = { href: CUA_DRIVER_BENCH_SOURCE_URL, label: copy.viewOnSource };

  if (!system) {
    return (
      <div className="space-y-6">
        <BenchmarkHeader logo="cua" title={copy.title} description={copy.description} source={source} />
        <p role="status" className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">{copy.empty}</p>
      </div>
    );
  }

  const nameOf = (row: RankedCuaConfiguration) => `${row.model} · ${row.driver}`;
  const bestTile = (condition: CuaCondition) => {
    const leaders = rankCuaConfigurations(system, condition).filter((row) => row.rank === 1);
    return {
      key: condition,
      label: copy.conditions[condition].name,
      value: formatPercent(leaders[0]?.[condition]?.rate, lang, 0),
      detail: leaders.length > 1 ? copy.stats.tied(nameOf(leaders[0]), leaders.length - 1) : leaders[0] && nameOf(leaders[0]),
      hint: copy.conditions[condition].detail,
    };
  };
  const cheapest = selectCuaConfigurations(ranked, { query: "", driver: undefined, sort: "cost" })[0];
  const note = Object.hasOwn(copy.systemNotes, system.id) ? copy.systemNotes[system.id] : null;
  const modelOf = (row: RankedCuaConfiguration): CatalogueRowModel => ({
    name: row.model,
    logoKey: catalogSlug(row.model),
    creatorSlug: null,
    isOpenWeights: null,
    info: data.catalog[row.model],
  });
  const driverOf = (row: RankedCuaConfiguration) => [row.driver, row.driver_version].filter(Boolean).join(" ");

  return (
    <div className="flex flex-col gap-6">
      <BenchmarkHeader logo="cua" title={copy.title} description={copy.description} source={source} summary={summary}>
        <ComputerUseExamplesJump />
      </BenchmarkHeader>

      <SegmentedControl
        variant="tabs"
        value={system.id}
        onChange={(os) => update({ os, driver: undefined })}
        label={copy.system}
        options={data.systems.map(({ id, name }) => ({ value: id, label: name }))}
      />

      <StatTiles
        tiles={[
          bestTile("foreground"),
          bestTile("background"),
          {
            key: "cheapest",
            label: copy.stats.cheapest,
            value: formatMoney(cheapest?.cost_per_trial_usd, lang),
            detail: cheapest && nameOf(cheapest),
            hint: copy.costHint,
          },
          {
            key: "configurations",
            label: copy.stats.configurations,
            value: formatNumber(system.configurations.length, lang, 0),
            hint: copy.stats.configurationsHint,
          },
        ]}
      />

      <div className="flex flex-col gap-3">
        <dl className="grid gap-x-6 gap-y-3 text-sm md:grid-cols-3">
          {[copy.conditions.foreground, copy.conditions.background, { name: copy.driver, detail: copy.driverDetail }].map(({ name, detail }) => (
            <div key={name}>
              <dt className="font-medium">{name}</dt>
              <dd className="mt-0.5 leading-6 text-muted-foreground">{detail}</dd>
            </div>
          ))}
        </dl>
        {note && <p className="text-sm leading-6 text-muted-foreground">{note}</p>}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <SearchField value={query} onChange={setQuery} placeholder={copy.search} clearLabel={t.compare.clear} className="flex-1" />
        {drivers.length > 1 && (
          <CatalogSelect
            value={driver ?? ALL_DRIVERS}
            onChange={(value) => update({ driver: value === ALL_DRIVERS ? undefined : value })}
            label={copy.driver}
            className="sm:min-w-48"
            options={[{ value: ALL_DRIVERS, label: copy.allDrivers }, ...drivers.map((name) => ({ value: name, label: name }))]}
          />
        )}
        <SegmentedControl
          value={sort}
          onChange={(value) => update({ sort: value })}
          label={copy.sortBy}
          size="sm"
          options={[
            { value: "foreground", label: copy.conditions.foreground.name },
            { value: "background", label: copy.conditions.background.name },
            { value: "cost", label: copy.headers.cost },
          ]}
        />
        <p role="status" className="shrink-0 text-xs text-muted-foreground">
          {rows.length} / {ranked.length} {copy.configurations}
        </p>
      </div>

      {rows.length === 0 ? (
        <p role="status" className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">{t.grid.noResults}</p>
      ) : (
        <>
          <ol className="grid grid-cols-1 gap-2 lg:hidden">
            {rows.map((row) => (
              <li key={row.id} className="surface p-4">
                <div className="flex items-center gap-3">
                  <RankBadge rank={row.rank} />
                  <CatalogueRowIcon model={modelOf(row)} />
                  <div className="min-w-0 flex-1">
                    <CatalogueRowName model={modelOf(row)} openLabel="" />
                    <p className="wrap-break-word text-xs text-muted-foreground">{driverOf(row)}</p>
                  </div>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-4">
                  {CONDITIONS.map((condition) => (
                    <div key={condition} className="min-w-0">
                      <dt className="text-xs text-muted-foreground">{copy.conditions[condition].name}</dt>
                      <dd className="mt-1"><Rate rate={row[condition]?.rate} tally={row[condition]} className="items-start" /></dd>
                    </div>
                  ))}
                </dl>
                <dl className="mt-3 flex flex-wrap gap-x-3 gap-y-1 border-t pt-3 text-xs text-muted-foreground">
                  <RowFigure label={copy.headers.disturbed} colon={colon}>{formatPercent(row.disturbed, lang, 0)}</RowFigure>
                  <RowFigure label={copy.headers.cost} colon={colon} strong={sort === "cost"}>{formatMoney(row.cost_per_trial_usd, lang)}</RowFigure>
                  <RowFigure label={copy.headers.time} colon={colon}>{formatDuration(row.seconds_per_trial, lang)}</RowFigure>
                </dl>
              </li>
            ))}
          </ol>

          <div className="hidden overflow-clip surface lg:block">
            <table className="w-full text-sm">
              <caption className="sr-only">{`${copy.title} · ${system.name}`}</caption>
              <thead>
                <tr className="model-table-head text-xs text-muted-foreground">
                  <th scope="col" className="w-14 py-2 pr-2 pl-5 text-left font-medium">#</th>
                  <th scope="col" className="px-2 py-2 text-left font-medium">{copy.headers.model}</th>
                  {CONDITIONS.map((condition) => (
                    <th key={condition} scope="col" aria-sort={sort === condition ? "descending" : undefined} title={copy.conditions[condition].detail} className="px-3 py-2 text-right font-medium">
                      {copy.conditions[condition].name}
                    </th>
                  ))}
                  <th scope="col" title={copy.disturbedHint} className="px-3 py-2 text-right font-medium">{copy.headers.disturbed}</th>
                  <th scope="col" title={copy.costHint} aria-sort={sort === "cost" ? "ascending" : undefined} className="px-3 py-2 text-right font-medium">{copy.headers.cost}</th>
                  <th scope="col" title={copy.timeHint} className="py-2 pr-5 pl-3 text-right font-medium">{copy.headers.time}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-t border-border/60 transition-colors duration-150 hover:bg-muted/40">
                    <td className="py-3 pr-2 pl-5"><RankBadge rank={row.rank} /></td>
                    <td className="px-2 py-2">
                      <span className="flex min-w-0 items-center gap-2.5">
                        <CatalogueRowIcon model={modelOf(row)} />
                        <span className="min-w-0">
                          <CatalogueRowName model={modelOf(row)} openLabel="" />
                          <span className="block text-xs text-muted-foreground">{driverOf(row)}</span>
                        </span>
                      </span>
                    </td>
                    {CONDITIONS.map((condition) => (
                      <td key={condition} className={cn("px-3 py-2 text-right", sort !== condition && "text-muted-foreground")}>
                        <Rate rate={row[condition]?.rate} tally={row[condition]} className="ml-auto w-28" />
                      </td>
                    ))}
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-muted-foreground">{formatPercent(row.disturbed, lang, 0)}</td>
                    <td className={cn("whitespace-nowrap px-3 py-2 text-right tabular-nums", sort !== "cost" && "text-muted-foreground")}>{formatMoney(row.cost_per_trial_usd, lang)}</td>
                    <td className="whitespace-nowrap py-2 pr-5 pl-3 text-right tabular-nums text-muted-foreground">{formatDuration(row.seconds_per_trial, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <ComputerUseExamples benchmark="cuaDriverBench" />

      <TaskTable system={system} tasks={data.tasks} />

      <BenchmarkDisclosure title={t.benchmarkUi.methodology}>
        <p>{copy.methodDescription}</p>
        <ul className="mt-3 list-disc space-y-1.5 pl-4">
          {Object.values(copy.method).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </BenchmarkDisclosure>
      <p className="text-xs text-muted-foreground">{copy.sourceNote(formatNumber(data.trials, lang, 0))}</p>
    </div>
  );
}

function Rate({ rate, tally, className }: { rate: number | undefined; tally: CuaTally | null; className?: string }) {
  const { t, lang } = useI18n();
  const copy = t.cuaDriverBench;
  if (rate === undefined || !tally) return <span className="text-xs text-muted-foreground">{copy.notMeasured}</span>;
  return (
    <span title={copy.passed(tally.passed, tally.trials)} className="block">
      <ScoreBar value={rate} label={formatPercent(rate, lang, 0)} className={className} />
    </span>
  );
}

/** Les tâches en clair, avec la part des essais que l'ensemble des configurations du système y réussit. */
function TaskTable({ system, tasks }: { system: CuaSystem; tasks: CuaTask[] }) {
  const { t } = useI18n();
  const copy = t.cuaDriverBench;
  const measured = tasks
    .map((task) => ({ task, foreground: cuaTaskTally(system.configurations, task.id, "foreground"), background: cuaTaskTally(system.configurations, task.id, "background") }))
    .filter((row) => row.foreground || row.background);
  return (
    <section aria-labelledby="cua-tasks" className="flex flex-col gap-3">
      <div>
        <h2 id="cua-tasks" className="text-lg font-semibold">{copy.tasksTitle}</h2>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">{copy.tasksDescription(system.name)}</p>
      </div>
      <div className="overflow-clip surface">
        <table className="w-full table-fixed text-sm">
          <thead>
            <tr className="model-table-head text-xs text-muted-foreground">
              <th scope="col" className="px-4 py-2 text-left font-medium sm:px-5">{copy.task}</th>
              {CONDITIONS.map((condition) => (
                <th key={condition} scope="col" className="w-20 px-2 py-2 text-right font-medium last:pr-4 sm:w-40 sm:px-3 sm:last:pr-5">{copy.conditions[condition].name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {measured.map(({ task, ...tallies }, index) => (
              <Fragment key={task.id}>
                {task.family !== measured[index - 1]?.task.family && (
                  <tr className="border-t border-border/60 bg-muted/40">
                    <th scope="colgroup" colSpan={3} className="px-4 py-2 text-left text-xs font-medium text-muted-foreground sm:px-5">{copy.families[task.family]}</th>
                  </tr>
                )}
                <tr className="border-t border-border/60">
                  <th scope="row" className="px-4 py-3 text-left font-normal leading-5 sm:px-5">{Object.hasOwn(copy.tasks, task.id) ? copy.tasks[task.id] : task.title}</th>
                  {CONDITIONS.map((condition) => {
                    const tally = tallies[condition];
                    return (
                      <td key={condition} className="px-2 py-3 text-right last:pr-4 sm:px-3 sm:last:pr-5">
                        <Rate rate={tally ? tally.passed / tally.trials : undefined} tally={tally} className="ml-auto max-w-28" />
                      </td>
                    );
                  })}
                </tr>
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
