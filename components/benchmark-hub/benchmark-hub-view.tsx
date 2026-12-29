import { BenchmarkLogo, BENCHMARK_LOGOS } from "@/components/benchmark-logo";
import { ArrowRight } from "@/components/icons";
import { Link } from "@/components/link";
import { BENCHMARK_LINKS } from "@/components/nav-links";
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
  "/benchmarks/benchsift-score": (t) => t.benchsiftScore.description,
  "/benchmarks/safety": (t) => t.safety.description,
  "/benchmarks/cyber": (t) => t.cyber.description,
  "/benchmarks/openness": (t) => t.openness.description,
  "/benchmarks/aa-3d": (t) => t.aa3d.description,
  "/benchmarks/robotics": (t) => t.robotics.description,
  "/benchmarks/personality": (t) => t.personality.description,
  "/benchmarks/open-asr": (t) => t.openAsr.description,
  "/benchmarks/open-tts": (t) => t.openTts.description,
  "/benchmarks/harness-leaderboard": (t) => t.harnessLeaderboard.description,
  "/benchmarks/lmarena": (t) => t.lmArena.description,
  "/benchmarks/mteb": (t) => t.mteb.description,
  "/benchmarks/arc-agi": (t) => t.arcAgi.description,
  "/benchmarks/matharena": (t) => t.mathArena.description,
  "/benchmarks/terminal-bench": (t) => t.terminalBench.description,
  "/benchmarks/progress-index": (t) => t.progressIndex.description,
  "/benchmarks/aa-arenas": (t) => t.aaArenas.description,
  "/benchmarks/dais": (t) => t.dais.description,
  "/benchmarks/vals-ai": (t) => t.valsAi.description,
  "/benchmarks/cua-driver-bench": (t) => t.cuaDriverBench.description,
  "/benchmarks/osworld": (t) => t.osworld.description,
  "/benchmarks/cua-speedrun": (t) => t.cuaSpeedrun.description,
};

export function BenchmarkHubView({ entries }: { entries: BenchmarkHubEntry[] }) {
  const { t } = useI18n();
  const copy = t.benchmarkHub;
  const byHref = new Map(entries.map((entry) => [entry.href, entry]));
  return (
    <div className="flex flex-col gap-8">
      <header className="max-w-2xl min-w-0">
        <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">{copy.title}</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground sm:text-base">{copy.description}</p>
      </header>
      {BENCHMARK_HUB_GROUPS.map((group) => (
        <section key={group.key} aria-labelledby={`hub-${group.key}`} className="flex flex-col gap-3">
          <div className="flex flex-col gap-0.5 px-1 sm:flex-row sm:items-baseline sm:gap-3">
            <h2 id={`hub-${group.key}`} className="text-base font-semibold tracking-tight">{copy.groups[group.key].title}</h2>
            <p className="text-xs text-muted-foreground">{copy.groups[group.key].description}</p>
          </div>
          <ul className="surface overflow-hidden">
            {group.hrefs.map((href) => <HubRow key={href} href={href} entry={byHref.get(href) ?? null} />)}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Une ligne par classement : de quoi il s'agit à gauche, qui le mène à droite. */
function HubRow({ href, entry }: { href: BenchmarkHubHref; entry: BenchmarkHubEntry | null }) {
  const { t, lang } = useI18n();
  const copy = t.benchmarkHub;
  const link = BENCHMARK_LINKS.find((candidate) => candidate.href === href);
  if (!link) return null;
  const name = link.label(t);
  const count = entry && entry.count > 0 ? formatNumber(entry.count, lang, 0) : null;
  const facts = [
    BENCHMARK_LOGOS[link.logo].owner,
    count && (entry?.leader ? copy.count(count, entry.unit) : copy.rated(count)),
  ].filter(Boolean).join(" · ");
  return (
    <li className="group relative grid grid-cols-[2.75rem_minmax(0,1fr)_1rem] items-center gap-3 border-b border-border/60 px-4 py-3 transition-colors last:border-b-0 hover:bg-muted/40 sm:gap-4 sm:px-5 md:grid-cols-[2.75rem_minmax(0,1fr)_minmax(0,18rem)_1rem]">
      <span className="flex size-11 items-center justify-center rounded-xl border border-border/70 bg-background">
        <BenchmarkLogo logo={link.logo} size={22} />
      </span>
      <div className="min-w-0">
        <h3 className="text-[15px] font-medium leading-5">
          <Link
            href={href}
            aria-label={copy.open(name)}
            className="rounded-sm after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
          >
            {name}
          </Link>
        </h3>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">{facts}</p>
        <p className="mt-1 hidden truncate text-xs text-muted-foreground/80 lg:block" title={DESCRIPTIONS[href](t)}>{DESCRIPTIONS[href](t)}</p>
      </div>
      <div className="col-span-3 col-start-2 min-w-0 text-sm md:col-span-1 md:col-start-auto md:text-right">
        {entry?.leader ? (
          <p className="flex min-w-0 items-baseline gap-2 md:justify-end">
            <span className="shrink-0 text-xs text-muted-foreground">{copy.leader}</span>
            {entry.leader.href ? (
              <Link href={entry.leader.href} title={entry.leader.name} className="relative z-10 min-w-0 truncate font-medium underline-offset-4 hover:underline">{entry.leader.name}</Link>
            ) : (
              <span title={entry.leader.name} className="min-w-0 truncate font-medium">{entry.leader.name}</span>
            )}
            <span className="figure shrink-0 font-semibold text-[color:var(--link)]">{entry.leader.score[lang]}</span>
          </p>
        ) : entry && href === "/benchmarks/personality" ? (
          <p className="text-xs text-muted-foreground">{copy.noLeader}</p>
        ) : null}
        {entry?.updatedAt && <p className="mt-0.5 text-xs text-muted-foreground">{copy.updated(formatDate(entry.updatedAt, lang))}</p>}
      </div>
      <ArrowRight aria-hidden="true" className="row-start-1 col-start-3 size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 md:col-start-4" />
    </li>
  );
}
