import { useMemo } from "react";
import { RelatedBenchmarks } from "@/components/benchmark-page";
import type { BenchmarkLogoKey } from "@/components/benchmark-logo";
import { DataSummary } from "@/components/data-summary";
import { LeaderboardView } from "@/components/leaderboard/leaderboard-view";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import type { CatalogRunInfo } from "@/lib/benchmark-run-catalog";
import { leaderboardSummary } from "@/lib/benchmark-summaries";
import type { ComputerUseBenchmark } from "@/lib/computer-use-examples";
import { useI18n, type TakeawayKey } from "@/lib/i18n";
import type { LeaderboardData, LeaderboardSearch, LeaderboardSpec } from "@/lib/leaderboard-data";

/** The pages built on the shared ranked-table view, by the key of their texts. */
export type LeaderboardPageKey = Extract<TakeawayKey, "lmArena" | "mteb" | "arcAgi" | "mathArena" | "terminalBench" | "progressIndex" | "aaArenas" | "dais" | "openTts" | "valsAi" | "osworld" | "cuaSpeedrun">;

/** The whole page of a ranked-table leaderboard: its route only names the source. */
export function LeaderboardPage({
  page,
  path,
  name,
  data,
  spec,
  logo,
  sourceUrl,
  examples,
  search,
  onSearchChange,
}: {
  page: LeaderboardPageKey;
  path: string;
  /** The benchmark's own name, the same in every language. */
  name: string;
  data: LeaderboardData & { catalog: Record<string, CatalogRunInfo> };
  spec: LeaderboardSpec;
  logo: BenchmarkLogoKey;
  sourceUrl: string;
  /** Le benchmark dont des tâches sont montrées sous le classement. */
  examples?: ComputerUseBenchmark;
  search: LeaderboardSearch;
  onSearchChange: (search: LeaderboardSearch) => void;
}) {
  const { t } = useI18n();
  const summary = useMemo(() => leaderboardSummary(name, page, data, spec), [name, page, data, spec]);
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <LeaderboardView
          data={data}
          copy={t[page]}
          spec={spec}
          logo={logo}
          sourceUrl={sourceUrl}
          summary={<DataSummary data={summary} />}
          examples={examples}
          search={search}
          onSearchChange={onSearchChange}
        />
        <RelatedBenchmarks current={path} />
      </main>
      <SiteFooter />
    </div>
  );
}
