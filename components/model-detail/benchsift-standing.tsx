import { SourceLevels } from "@/components/benchsift-score/source-levels";
import { BrandMark } from "@/components/brand-mark";
import { Link } from "@/components/link";
import type { BenchSiftScore } from "@/lib/benchsift-score";
import { formatNumber } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { RankNote } from "./detail-primitives";

/** Le score BenchSift du modèle : son rang général et la place que chaque source lui donne. */
export function BenchSiftStanding({ standing }: { standing: BenchSiftScore | null }) {
  const { t, lang } = useI18n();
  if (!standing) return null;
  const copy = t.benchsiftScore;
  return (
    <section aria-labelledby="benchsift-standing" className="surface flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:gap-6 sm:p-5">
      <div className="shrink-0">
        <h2 id="benchsift-standing" className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="icon-chip size-7" aria-hidden="true"><BrandMark className="size-4" /></span>
          {copy.standingTitle}
        </h2>
        <p className="figure mt-2 text-3xl font-semibold tracking-tight">{formatNumber(standing.score, lang)}</p>
        <RankNote rank={{ rank: standing.rank, total: standing.total }} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="mb-3 text-sm leading-6 text-muted-foreground">{copy.standingHint}</p>
        <SourceLevels parts={standing.parts} />
        <Link href="/benchmarks/benchsift-score" className="mt-3 inline-flex min-h-6 items-center rounded-sm text-sm font-medium text-[color:var(--link)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11">{copy.fullRanking}</Link>
      </div>
    </section>
  );
}
