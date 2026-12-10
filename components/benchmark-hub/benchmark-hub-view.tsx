import { BenchmarkLogo, BENCHMARK_LOGOS } from "@/components/benchmark-logo";
import { Odometer } from "@/components/odometer";
import { ArrowRight } from "@/components/icons";
import { Link } from "@/components/link";
import { BENCHMARK_LINKS } from "@/components/nav-links";
import { PageCat } from "@/components/diorama/page-cat";
import { TitleLetters } from "@/components/title-letters";
import { BENCHMARK_HUB_GROUPS, type BenchmarkHubEntry, type BenchmarkHubHref } from "@/lib/benchmark-hub";
import { formatDate, formatNumber } from "@/lib/format";
import { useI18n, type Translations } from "@/lib/i18n";

/** What each page measures, from the page's own description. */
const DESCRIPTIONS: Record<BenchmarkHubHref, (t: Translations) => string> = {
  "/agents/coding": (t) => t.agents.description,
  "/benchmarks/deepswe": (t) => t.deepSwe.description,
  "/benchmarks/frontiercode": (t) => t.frontierCode.description,
  "/benchmarks/cursorbench": (t) => t.cursorBench.description,
  "/benchmarks/android-bench": (t) => t.androidBench.description,
  "/benchmarks/frontiermath": (t) => t.frontierMath.description,
  "/benchmarks/hermes-index": (t) => t.hermesIndex.description,
  "/benchmarks/decision-index": (t) => t.decisionIndex.description,
  "/benchmarks/safety": (t) => t.safety.description,
  "/benchmarks/cyber": (t) => t.cyber.description,
  "/benchmarks/openness": (t) => t.openness.description,
  "/benchmarks/aa-3d": (t) => t.aa3d.description,
  "/benchmarks/robotics": (t) => t.robotics.description,
  "/benchmarks/personality": (t) => t.personality.description,
  "/benchmarks/open-asr": (t) => t.openAsr.description,
  "/benchmarks/harness-leaderboard": (t) => t.harnessLeaderboard.description,
  "/benchmarks/lmarena": (t) => t.lmArena.description,
  "/benchmarks/mteb": (t) => t.mteb.description,
  "/benchmarks/arc-agi": (t) => t.arcAgi.description,
  "/benchmarks/matharena": (t) => t.mathArena.description,
};

export function BenchmarkHubView({ entries }: { entries: BenchmarkHubEntry[] }) {
  const { t } = useI18n();
  const copy = t.benchmarkHub;
  const byHref = new Map(entries.map((entry) => [entry.href, entry]));
  return (
    <div className="flex flex-col gap-10 sm:gap-12">
      <header className="flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-end sm:justify-between sm:gap-6 sm:pb-8">
        <div className="max-w-2xl min-w-0">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl"><TitleLetters text={copy.title} /></h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">{copy.description}</p>
        </div>
        <PageCat kind="benchmarks" className="page-cat-hero shrink-0 self-end max-sm:order-first sm:-mb-8" />
      </header>
      {BENCHMARK_HUB_GROUPS.map((group) => (
        <section key={group.key} aria-labelledby={`hub-${group.key}`} className="relative">
          <div className="mb-3 flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-3">
            <h2 id={`hub-${group.key}`} className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-foreground">{copy.groups[group.key].title}</h2>
            <p className="text-xs text-muted-foreground">{copy.groups[group.key].description}</p>
          </div>
          {/* Cells draw their right and bottom rules; the frame hides the outer ones. */}
          <div className="overflow-hidden rounded-xl border bg-card">
            <ul className="-mr-px -mb-px grid sm:grid-cols-2 lg:grid-cols-3">
              {group.hrefs.map((href) => <HubCell key={href} href={href} entry={byHref.get(href) ?? null} />)}
            </ul>
          </div>
        </section>
      ))}
    </div>
  );
}

function HubCell({ href, entry }: { href: BenchmarkHubHref; entry: BenchmarkHubEntry | null }) {
  const { t, lang } = useI18n();
  const copy = t.benchmarkHub;
  const link = BENCHMARK_LINKS.find((candidate) => candidate.href === href);
  if (!link) return null;
  const name = link.label(t);
  const count = entry && entry.count > 0 ? formatNumber(entry.count, lang, 0) : null;
  return (
    <li className="fall-in group relative flex min-w-0 flex-col gap-3 border-r border-b p-4 transition-colors hover:bg-muted/40 sm:p-5">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <BenchmarkLogo logo={link.logo} size={18} />
        <span className="truncate">{BENCHMARK_LOGOS[link.logo].owner}</span>
      </div>
      <h3 className="text-base font-semibold tracking-tight">
        <Link
          href={href}
          aria-label={copy.open(name)}
          className="rounded-sm after:absolute after:inset-0 after:rounded-none focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
        >
          {name}
        </Link>
      </h3>
      <p className="line-clamp-3 text-sm leading-6 text-muted-foreground">{DESCRIPTIONS[href](t)}</p>
      <div className="mt-auto flex flex-col gap-1 border-t border-dashed pt-3 text-xs">
        {entry?.leader ? (
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="font-mono text-[0.6875rem] uppercase tracking-wider text-muted-foreground">{copy.leader}</span>
            <p className="flex min-w-0 items-baseline gap-2 text-sm">
              {entry.leader.href ? (
                <Link href={entry.leader.href} title={entry.leader.name} className="relative z-10 min-w-0 truncate font-medium text-foreground underline-offset-4 hover:underline">{entry.leader.name}</Link>
              ) : (
                <span title={entry.leader.name} className="min-w-0 truncate font-medium text-foreground">{entry.leader.name}</span>
              )}
              <span className="ml-auto shrink-0 font-semibold tabular-nums text-foreground"><Odometer text={entry.leader.score[lang]} /></span>
            </p>
          </div>
        ) : entry && href === "/benchmarks/personality" ? (
          <p className="text-muted-foreground">{copy.noLeader}</p>
        ) : null}
        <p className="flex items-center gap-1.5 text-muted-foreground">
          {count && <span className="tabular-nums">{entry?.leader ? copy.count(count, entry.unit) : copy.rated(count)}</span>}
          {count && entry?.updatedAt && <span aria-hidden="true">·</span>}
          {entry?.updatedAt && <span>{copy.updated(formatDate(entry.updatedAt, lang))}</span>}
          <ArrowRight aria-hidden="true" className="ml-auto size-3.5 shrink-0 text-foreground" />
        </p>
      </div>
    </li>
  );
}
