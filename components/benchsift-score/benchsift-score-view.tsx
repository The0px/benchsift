import { useState } from "react";
import { BenchmarkHeader, RankBadge, StatTiles } from "@/components/benchmark-page";
import { BenchmarkLogo, type BenchmarkLogoKey } from "@/components/benchmark-logo";
import { Link } from "@/components/link";
import { ModelProviderIcon } from "@/components/model-provider-icon";
import { BENCHSIFT_SCORE_SOURCES, type BenchSiftScoreData, type BenchSiftScoreSource } from "@/lib/benchsift-score";
import { formatNumber } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { getModelLogoKey } from "@/lib/provider-map";

const PAGE_SIZE = 50;

/** Nom court et logo de chaque classement combiné, dans l'ordre de BENCHSIFT_SCORE_SOURCES. */
const SOURCE_DISPLAY: Record<BenchSiftScoreSource, { name: string; short: string; logo: BenchmarkLogoKey }> = {
  artificial_analysis_intelligence_index: { name: "Artificial Analysis Intelligence Index", short: "AA", logo: "artificialAnalysis" },
  lmarena_text: { name: "Arena Text", short: "Arena", logo: "lmArena" },
  frontiermath_tiers_1_3: { name: "FrontierMath Tiers 1–3", short: "FM", logo: "epochAi" },
  arc_agi_2: { name: "ARC-AGI-2", short: "ARC", logo: "arcPrize" },
  vals_index_v2: { name: "Vals Index", short: "Vals", logo: "valsAi" },
  epoch_gpqa_diamond: { name: "GPQA Diamond (Epoch AI)", short: "GPQA", logo: "epochAi" },
};

export function BenchSiftScoreView({ data }: { data: BenchSiftScoreData }) {
  const { t, lang } = useI18n();
  const copy = t.benchsiftScore;
  const [shown, setShown] = useState(PAGE_SIZE);
  const leader = data.rows[0];
  const sources = BENCHSIFT_SCORE_SOURCES.filter(({ key }) => data.measured[key] > 0);

  return (
    <div className="flex flex-col gap-6">
      <BenchmarkHeader logo="benchsift" title={copy.title} description={copy.description}>
        <p className="mt-3 max-w-3xl rounded-xl border border-dashed px-3.5 py-2.5 text-sm leading-6">
          {copy.notBenchmark}{" "}
          <a href="#methode" className="font-medium text-[color:var(--link)] underline underline-offset-4">{copy.methodLink}</a>
        </p>
      </BenchmarkHeader>

      <StatTiles
        tiles={[
          { key: "models", label: copy.tiles.models, value: formatNumber(data.rows.length, lang, 0) },
          { key: "sources", label: copy.tiles.sources, value: String(sources.length) },
          ...(leader ? [{ key: "leader", label: copy.tiles.leader, value: leader.name, detail: copy.tiles.leaderDetail(formatNumber(leader.score, lang)) }] : []),
        ]}
      />

      <section id="methode" aria-labelledby="methode-title" className="surface scroll-mt-24 p-5 sm:p-6">
        <h2 id="methode-title" className="text-lg font-semibold">{copy.methodTitle}</h2>
        <ol className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {copy.steps.map((step, index) => (
            <li key={step.title} className="flex flex-col gap-2 rounded-xl bg-muted/50 p-4">
              <span className="figure flex size-7 items-center justify-center rounded-full bg-chart-1-soft text-xs font-semibold text-[color:var(--link)]" aria-hidden="true">{index + 1}</span>
              <h3 className="text-sm font-semibold">{step.title}</h3>
              <p className="text-sm leading-6 text-muted-foreground">{step.body}</p>
            </li>
          ))}
        </ol>

        <h3 className="mt-6 text-sm font-semibold">{copy.sourcesTitle}</h3>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {BENCHSIFT_SCORE_SOURCES.map((source) => {
            const display = SOURCE_DISPLAY[source.key];
            return (
              <li key={source.key} className="flex min-w-0 items-center gap-3 rounded-xl border px-3.5 py-3">
                <BenchmarkLogo logo={display.logo} size={22} />
                <span className="min-w-0 flex-1">
                  <Link href={source.href} className="block truncate text-sm font-medium underline-offset-4 hover:underline">{display.name}</Link>
                  <span className="block text-xs text-muted-foreground">{data.measured[source.key] > 0 ? copy.measured(formatNumber(data.measured[source.key], lang, 0)) : copy.notYet} · {copy.weight(source.weight)}</span>
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-xs leading-5 text-muted-foreground">{copy.announcedNote}</p>
      </section>

      <section aria-labelledby="score-ranking" className="surface overflow-hidden">
        <h2 id="score-ranking" className="px-5 pt-5 text-lg font-semibold sm:px-6">{copy.leaderboard}</h2>
        {data.rows.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">{copy.empty}</p>
        ) : (
          <>
            <table className="mt-3 w-full text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr className="border-b">
                  <th scope="col" className="w-12 py-2 pl-4 text-left font-medium sm:pl-6"><span className="sr-only">#</span></th>
                  <th scope="col" className="py-2 text-left font-medium">{copy.model}</th>
                  <th scope="col" className="hidden py-2 text-left font-medium md:table-cell">{copy.places}</th>
                  <th scope="col" className="w-28 py-2 pr-4 text-right font-medium sm:w-40 sm:pr-6">{copy.score}</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.slice(0, shown).map((row, index) => (
                  <tr key={row.slug} className="border-b border-border/60 last:border-0">
                    <td className="py-3 pl-4 sm:pl-6"><RankBadge rank={index + 1} /></td>
                    <td className="min-w-0 py-3 pr-3">
                      <span className="flex min-w-0 items-center gap-3">
                        <ModelProviderIcon provider={getModelLogoKey(row.slug, row.creatorSlug)} iconUrl={row.iconUrl} size={28} />
                        <span className="min-w-0">
                          <Link href={`/models/${encodeURIComponent(row.slug)}`} className="block truncate font-medium underline-offset-4 hover:underline">{row.name}</Link>
                          <span className="block truncate text-xs text-muted-foreground">{row.creatorName}</span>
                        </span>
                      </span>
                    </td>
                    <td className="hidden py-3 pr-3 md:table-cell">
                      <ul className="flex flex-wrap gap-1.5">
                        {row.parts.map((part) => {
                          const display = SOURCE_DISPLAY[part.key];
                          const percentile = formatNumber(part.percentile, lang, 0);
                          return (
                            <li key={part.key} title={copy.percentileOf(display.name, formatNumber(part.place, lang, 0), formatNumber(part.measured, lang, 0), percentile)} className="figure inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs">
                              <span className="text-muted-foreground">{display.short}</span>
                              <span className="font-medium">{percentile}</span>
                            </li>
                          );
                        })}
                      </ul>
                    </td>
                    <td className="py-3 pr-4 sm:pr-6">
                      <span className="flex flex-col items-end gap-1">
                        <span className="figure font-semibold">{formatNumber(row.score, lang)}</span>
                        <span className="h-1.5 w-full max-w-28 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                          <span className="block h-full rounded-full bg-chart-1" style={{ width: `${row.score}%` }} />
                        </span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {shown < data.rows.length && (
              <div className="border-t p-4 text-center">
                <button
                  type="button"
                  onClick={() => setShown((count) => count + PAGE_SIZE)}
                  className="inline-flex min-h-9 items-center rounded-full border bg-background px-4 text-sm font-medium hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11"
                >
                  {copy.showMore(Math.min(PAGE_SIZE, data.rows.length - shown))}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
