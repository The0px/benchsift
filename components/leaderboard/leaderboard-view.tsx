import { useMemo, useState, type ReactNode } from "react";
import { ExternalLink } from "@/components/icons";
import { SearchField } from "@/components/search-field";
import { useUrlQuery } from "@/components/use-url-query";
import { BenchmarkDisclosure, BenchmarkHeader, ScoreBar, StatTiles, type StatTile } from "@/components/benchmark-page";
import type { BenchmarkLogoKey } from "@/components/benchmark-logo";
import { CatalogSelect } from "@/components/catalog-select";
import { PageCat, type PageCatKind } from "@/components/diorama/page-cat";
import { Link } from "@/components/link";
import { ModelProviderIcon } from "@/components/model-provider-icon";
import { SegmentedControl } from "@/components/segmented-control";
import { Button } from "@/components/ui/button";
import type { CatalogRunInfo } from "@/lib/benchmark-run-catalog";
import {
  parseLeaderboardSearch,
  selectBoard,
  selectBoardRows,
  type BoardRow,
  type LeaderboardData,
  type LeaderboardSearch,
  type LeaderboardSpec,
} from "@/lib/leaderboard-data";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";
import { useI18n, type LeaderboardCopy } from "@/lib/i18n";
import { getModelLogoKey } from "@/lib/provider-map";
import { cn } from "@/lib/utils";

/** Past this many boards a row of buttons no longer fits a phone: a list takes over. */
const MAX_SEGMENTS = 4;
/** Rows shown before the visitor asks for the rest: a board of several hundred would weigh on every visit. */
const FIRST_ROWS = 100;

/**
 * A leaderboard published as ranked tables. Ranks are the source's: a search
 * or the cost order never renumbers them. The board, the order and the search
 * live in the URL.
 */
export function LeaderboardView({
  data,
  copy,
  spec,
  logo,
  scene,
  sourceUrl,
  summary,
  search,
  onSearchChange,
}: {
  data: LeaderboardData & { catalog: Record<string, CatalogRunInfo> };
  copy: LeaderboardCopy;
  spec: LeaderboardSpec;
  logo: BenchmarkLogoKey;
  /** The 3D scene of the page. */
  scene: PageCatKind;
  sourceUrl: string;
  summary?: ReactNode;
  search: LeaderboardSearch;
  onSearchChange: (search: LeaderboardSearch) => void;
}) {
  const { t, lang } = useI18n();
  const shared = t.leaderboard;
  const colon = lang === "fr" ? " : " : ": ";
  const board = useMemo(() => selectBoard(data, search.board), [data, search.board]);
  const allRows = board?.rows ?? [];
  const priced = allRows.some((row) => row.cost_usd !== null);
  const sort = search.sort === "cost" && priced ? "cost" : "rank";
  const names = useMemo(() => Object.fromEntries(Object.entries(data.catalog).map(([id, info]) => [id, info.name])), [data.catalog]);
  const [query, setQuery] = useUrlQuery(search, onSearchChange, parseLeaderboardSearch);
  const found = useMemo(() => selectBoardRows(allRows, { query: search.q ?? "", sort, names }), [allRows, search.q, sort, names]);
  // Asked board by board: another board starts short again.
  const [unfolded, setUnfolded] = useState<string | null>(null);
  const rows = unfolded === board?.id ? found : found.slice(0, FIRST_ROWS);

  const source = { href: sourceUrl, label: copy.viewOnSource };

  if (!board) {
    return (
      <div className="space-y-6">
        <BenchmarkHeader scene={<PageCat kind={scene} />} logo={logo} title={copy.title} description={copy.description} source={source} />
        <p role="status" className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">{copy.empty}</p>
      </div>
    );
  }

  const shownName = (row: BoardRow) => data.catalog[row.id]?.name ?? row.name;
  const leaders = allRows.filter((row) => row.rank === allRows[0].rank);
  // Rows come in rank order: the cheapest is picked among the better half, or a failed run at no cost would win.
  const cheapest = allRows.slice(0, Math.ceil(allRows.length / 2)).reduce<BoardRow | null>(
    (best, row) => (row.cost_usd !== null && (best === null || row.cost_usd < best.cost_usd!) ? row : best),
    null,
  );
  const columns = spec.columns.filter((column) => allRows.some((row) => row.values[column.key] != null));
  const boardName = (id: string) => copy.boards[id] ?? id;
  const boardOptions = data.boards.map((entry) => ({ value: entry.id, label: boardName(entry.id) }));
  const selectBoardId = (value: string) =>
    onSearchChange(parseLeaderboardSearch({ ...search, board: value === data.boards[0].id ? undefined : value }));
  const cell = (row: BoardRow, key: string) => {
    const value = row.values[key];
    return value == null ? "—" : spec.columns.find((column) => column.key === key)!.format(value, lang);
  };
  const score = (row: BoardRow, className: string) => (
    <ScoreBar
      value={spec.bar(row.score, board)}
      label={spec.formatScore(row.score, lang)}
      interval={row.interval && { low: spec.bar(row.interval[0], board), high: spec.bar(row.interval[1], board) }}
      className={className}
    />
  );

  const tiles: StatTile[] = [
    { key: "entries", label: shared.stats.entries, value: formatNumber(allRows.length, lang, 0), hint: copy.entriesHint },
    {
      key: "best",
      label: shared.stats.best,
      value: spec.formatScore(leaders[0].score, lang),
      detail: leaders.length > 1 ? shared.stats.tied(shownName(leaders[0]), leaders.length - 1) : shownName(leaders[0]),
      hint: copy.scoreHint,
    },
    ...(cheapest
      ? [{ key: "cheapest", label: shared.stats.cheapest, value: formatMoney(cheapest.cost_usd, lang), detail: `${shownName(cheapest)} · ${spec.formatScore(cheapest.score, lang)}`, hint: [copy.costHint, shared.stats.cheapestHint].filter(Boolean).join(" ") }]
      : data.boards.length > 1
        ? [{ key: "boards", label: shared.stats.boards, value: formatNumber(data.boards.length, lang, 0), detail: boardName(board.id) }]
        : []),
    ...(board.updated_at ? [{ key: "updated", label: shared.stats.updated, value: formatDate(board.updated_at, lang) }] : []),
  ];

  return (
    <div className="flex flex-col gap-6">
      <BenchmarkHeader scene={<PageCat kind={scene} />} logo={logo} title={copy.title} description={copy.description} source={source} summary={summary} />

      <StatTiles tiles={tiles} />

      <div className="flex flex-col gap-3">
        {data.boards.length > 1 &&
          (data.boards.length > MAX_SEGMENTS ? (
            <CatalogSelect value={board.id} onChange={selectBoardId} label={shared.board} className="sm:max-w-xs" options={boardOptions} />
          ) : (
            <SegmentedControl value={board.id} onChange={selectBoardId} label={shared.board} options={boardOptions} className="self-start" />
          ))}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <SearchField value={query} onChange={setQuery} placeholder={shared.search} clearLabel={t.compare.clear} className="flex-1" />
          {priced && (
            <SegmentedControl
              value={sort}
              onChange={(value) => onSearchChange(parseLeaderboardSearch({ ...search, sort: value }))}
              label={shared.sortBy}
              options={[
                { value: "rank", label: copy.score },
                { value: "cost", label: shared.cost },
              ]}
            />
          )}
          <p role="status" className="shrink-0 text-xs text-muted-foreground">
            {found.length} / {allRows.length} {shared.entries}
          </p>
        </div>
      </div>

      {rows.length === 0 ? (
        <p role="status" className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">{t.grid.noResults}</p>
      ) : (
        <>
          <ol className="grid grid-cols-1 gap-2 lg:hidden">
            {rows.map((row) => (
              <li key={row.id} className="rounded-xl border bg-card p-4">
                <div className="flex items-start gap-3">
                  <span className="w-7 shrink-0 pt-1 text-xs font-semibold tabular-nums text-muted-foreground">#{row.rank}</span>
                  <RowIcon row={row} info={data.catalog[row.id]} size={28} />
                  <div className="min-w-0 flex-1">
                    <RowName row={row} info={data.catalog[row.id]} note={row.note && (copy.notes?.[row.note] ?? row.note)} onSource={shared.onSource} />
                  </div>
                  {score(row, "w-20")}
                </div>
                {(columns.length > 0 || priced) && (
                  <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t pt-3 text-xs text-muted-foreground">
                    {columns.map((column) => (
                      <span key={column.key}>{copy.columns[column.key] ?? column.key}{colon}<span className="font-medium tabular-nums text-foreground">{cell(row, column.key)}</span></span>
                    ))}
                    {priced && <span>{shared.cost}{colon}<span className="font-medium tabular-nums text-foreground">{formatMoney(row.cost_usd, lang)}</span></span>}
                  </p>
                )}
              </li>
            ))}
          </ol>

          <div className="hidden lg:block">
            <table className="w-full text-sm">
              <caption className="sr-only">{`${copy.title} · ${boardName(board.id)}`}</caption>
              <thead>
                <tr className="text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                  <th scope="col" className="w-10 px-2 py-2 text-left font-medium">#</th>
                  <th scope="col" className="px-2 py-2 text-left font-medium">{shared.model}</th>
                  <th scope="col" aria-sort={sort === "rank" ? "descending" : undefined} title={copy.scoreHint} className="px-3 py-2 text-right font-medium">{copy.score}</th>
                  {columns.map((column) => (
                    <th key={column.key} scope="col" className="px-3 py-2 text-right font-medium">{copy.columns[column.key] ?? column.key}</th>
                  ))}
                  {priced && <th scope="col" aria-sort={sort === "cost" ? "ascending" : undefined} title={copy.costHint} className="px-3 py-2 text-right font-medium">{shared.cost}</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-t transition-colors duration-150 hover:bg-muted/50">
                    <td className="px-2 py-2 text-xs tabular-nums text-muted-foreground">{row.rank}</td>
                    <td className="px-2 py-2">
                      <span className="flex min-w-0 items-center gap-2.5">
                        <RowIcon row={row} info={data.catalog[row.id]} size={22} />
                        <span className="min-w-0">
                          <RowName row={row} info={data.catalog[row.id]} note={row.note && (copy.notes?.[row.note] ?? row.note)} onSource={shared.onSource} />
                        </span>
                      </span>
                    </td>
                    <td className={cn("px-3 py-2", sort !== "rank" && "text-muted-foreground")}>{score(row, "ml-auto w-20")}</td>
                    {columns.map((column) => (
                      <td key={column.key} className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-muted-foreground">{cell(row, column.key)}</td>
                    ))}
                    {priced && <td className={cn("whitespace-nowrap px-3 py-2 text-right tabular-nums", sort !== "cost" && "text-muted-foreground")}>{formatMoney(row.cost_usd, lang)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length < found.length && (
            <Button variant="outline" className="mx-auto" onClick={() => setUnfolded(board.id)}>
              {shared.showAll(found.length)}
            </Button>
          )}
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
      <p className="text-xs text-muted-foreground">{copy.sourceNote(board.updated_at ? formatDate(board.updated_at, lang) : null)}</p>
    </div>
  );
}

/** The catalogue model's mark when the row matched one, otherwise its organisation's. */
function RowIcon({ row, info, size }: { row: BoardRow; info: CatalogRunInfo | undefined; size: number }) {
  const organisation = (row.organisation ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return <ModelProviderIcon provider={getModelLogoKey(info?.slug ?? row.name, info?.creatorSlug ?? organisation)} iconUrl={info?.iconUrl} size={size} />;
}

/**
 * The catalogue name leads to the model's page and keeps the source's own name
 * under it; an unmatched row keeps the source's name and its link.
 */
function RowName({ row, info, note, onSource }: { row: BoardRow; info: CatalogRunInfo | undefined; note: string | null; onSource: (name: string) => string }) {
  const linked = "rounded-sm font-medium underline-offset-2 [overflow-wrap:anywhere] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  const second = [info && info.name.toLowerCase() !== row.name.toLowerCase() ? row.name : null, info ? info.creatorName : row.organisation, note].filter(Boolean).join(" · ");
  return (
    <>
      <span className="block min-w-0">
        {info ? (
          <Link href={`/models/${encodeURIComponent(info.slug)}`} className={linked}>{info.name}</Link>
        ) : row.url ? (
          <a href={row.url} target="_blank" rel="noopener noreferrer" aria-label={onSource(row.name)} className={linked}>
            {row.name}
            <ExternalLink aria-hidden="true" className="ml-1 inline size-3 align-baseline text-muted-foreground" />
          </a>
        ) : (
          <span className="font-medium [overflow-wrap:anywhere]">{row.name}</span>
        )}
      </span>
      {second && <span className="mt-0.5 block text-xs text-muted-foreground [overflow-wrap:anywhere]">{second}</span>}
    </>
  );
}
