import { Suspense, use } from "react";
import { BenchmarkLogo } from "@/components/benchmark-logo";
import { Check } from "@/components/icons";
import { Link } from "@/components/link";
import { RankNote } from "@/components/model-detail/detail-primitives";
import { BENCHMARK_LINKS } from "@/components/nav-links";
import { useI18n } from "@/lib/i18n";
import {
  formatBenchmarkScore,
  lowerIsBetter,
  MODEL_BENCHMARK_PAGES,
  type ModelBenchmarkEntry,
  type ModelBenchmarkResult,
} from "@/lib/model-benchmark-results";
import type { LLMModel } from "@/lib/model-types";
import { cn } from "@/lib/utils";

type Results = Record<string, ModelBenchmarkResult[]>;

/**
 * The compared models on the standalone benchmark pages, streamed after the
 * comparison: each model's best configuration there and its leaderboard place.
 */
export function ComparisonBenchmarks({ models, promise }: { models: LLMModel[]; promise: Promise<Results> }) {
  return (
    <Suspense fallback={null}>
      <BenchmarkRows models={models} promise={promise} />
    </Suspense>
  );
}

interface Row {
  result: ModelBenchmarkResult;
  link: (typeof BENCHMARK_LINKS)[number] | undefined;
  /** Best configuration of each compared model, in column order. */
  cells: Array<ModelBenchmarkEntry | null>;
  best: number | null;
}

function BenchmarkRows({ models, promise }: { models: LLMModel[]; promise: Promise<Results> }) {
  const { t, lang } = useI18n();
  const copy = t.compareWorkspace;
  const results = use(promise);
  const rows = MODEL_BENCHMARK_PAGES.flatMap(({ key }): Row[] => {
    const found = models.map((model) => results[model.slug]?.find((result) => result.key === key) ?? null);
    const result = found.find((item) => item !== null);
    if (!result) return [];
    const cells = found.map((item) => item?.entries[0] ?? null);
    const scores = cells.flatMap((cell) => (cell ? [cell.score] : []));
    return [{
      result,
      link: BENCHMARK_LINKS.find((link) => link.href === result.href),
      cells,
      // A best mark needs two measured models to mean anything.
      best: scores.length > 1 ? (lowerIsBetter(result.scale) ? Math.min : Math.max)(...scores) : null,
    }];
  });
  if (!rows.length) return null;

  const name = (row: Row) => (row.link ? row.link.label(t) : row.result.href);
  const score = (row: Row, cell: ModelBenchmarkEntry | null, align: "start" | "end") => {
    if (!cell) return <span className="text-muted-foreground">{copy.noBenchmarkResult}</span>;
    const winner = row.best !== null && cell.score === row.best;
    return (
      <span className={cn("flex min-w-0 flex-col gap-0.5", align === "end" && "items-end")}>
        <span className="flex items-baseline gap-1.5 tabular-nums">
          {winner && (
            <>
              <Check aria-hidden="true" className="size-3.5 shrink-0 self-center text-chart-1" />
              <span className="sr-only">{t.compare.best}: </span>
            </>
          )}
          <span className={cn(winner && "font-semibold")}>{formatBenchmarkScore(cell.score, row.result.scale, lang)}</span>
          <RankNote rank={{ rank: cell.rank, total: row.result.total }} />
        </span>
        {cell.detail && <span title={cell.detail} className="max-w-full truncate font-mono text-[11px] text-muted-foreground">{cell.detail}</span>}
      </span>
    );
  };
  const benchmark = (row: Row) => (
    <Link href={row.result.href} className="flex min-w-0 items-center gap-2 rounded-sm font-medium underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {row.link && <BenchmarkLogo logo={row.link.logo} size={16} />}
      <span className="truncate">{name(row)}</span>
    </Link>
  );

  return (
    <section aria-labelledby="compare-benchmarks" className="flex flex-col gap-3">
      <div>
        <h2 id="compare-benchmarks" className="text-base font-semibold tracking-tight">{copy.benchmarks}</h2>
        <p className="mt-1 max-w-3xl text-xs leading-5 text-muted-foreground">{copy.benchmarksHint}</p>
      </div>

      <div className="hidden overflow-hidden rounded-xl border bg-card sm:block">
        <table className="w-full table-fixed text-sm">
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th scope="col" className="w-[26%] px-4 py-2.5 font-medium">{copy.benchmark}</th>
              {models.map((model) => (
                <th key={model.slug} scope="col" className="truncate px-4 py-2.5 font-medium text-foreground" title={model.name}>{model.name}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {rows.map((row) => (
              <tr key={row.result.key}>
                <th scope="row" className="px-4 py-3 text-left font-normal">{benchmark(row)}</th>
                {row.cells.map((cell, index) => (
                  <td key={models[index].slug} className="min-w-0 px-4 py-3 align-top">{score(row, cell, "start")}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-border/70 rounded-xl border bg-card sm:hidden">
        {rows.map((row) => (
          <li key={row.result.key} className="flex flex-col gap-2 p-3 text-sm">
            {benchmark(row)}
            <dl className="grid gap-1.5">
              {row.cells.map((cell, index) => (
                <div key={models[index].slug} className="flex min-w-0 items-start justify-between gap-3">
                  <dt className="min-w-0 truncate text-xs text-muted-foreground">{models[index].name}</dt>
                  <dd className="min-w-0 max-w-[62%] text-right">{score(row, cell, "end")}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </section>
  );
}
