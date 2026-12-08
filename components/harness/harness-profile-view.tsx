import type { ReactNode } from "react";
import { ScoreBar, StatTiles, type StatTile } from "@/components/benchmark-page";
import { PageCat } from "@/components/diorama/page-cat";
import { HarnessIcon } from "@/components/harness-icon";
import { Brain, Trophy, type RuneIcon } from "@/components/icons";
import { Link } from "@/components/link";
import { ModelProviderIcon } from "@/components/model-provider-icon";
import { MoreInAdvanced } from "@/components/more-in-advanced";
import { SourceLink } from "@/components/source-link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { modelEffort } from "@/lib/coding-agents";
import { formatDuration, formatMoney, formatNumber, formatPercent, formatTokens } from "@/lib/format";
import { HARNESS_ALL, HARNESS_LEADERBOARD_SOURCE_URL } from "@/lib/harness-leaderboard-data";
import { AA_CODING_AGENTS_URL, type HarnessAgentRun, type HarnessHubRun, type HarnessProfile } from "@/lib/harness-profile";
import { useI18n } from "@/lib/i18n";
import { getModelLogoKey } from "@/lib/provider-map";

type Data = HarnessProfile & { modelPages: string[] };

const HEAD = "px-3 py-2 text-right font-medium";
const CELL = "whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-muted-foreground";

function Section({ icon: Icon, title, hint, action, children }: {
  icon: RuneIcon;
  title: string;
  hint: string;
  action: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="border-b border-border/70">
        <CardTitle className="flex items-center gap-2 text-sm font-medium">
          <Icon aria-hidden="true" className="size-4 text-muted-foreground" />
          <h2>{title}</h2>
        </CardTitle>
        <CardDescription>{hint}</CardDescription>
        <div className="mt-2 flex flex-wrap items-center gap-2">{action}</div>
      </CardHeader>
      <CardContent className="overflow-x-auto px-0">{children}</CardContent>
    </Card>
  );
}

function Effort({ effort }: { effort: string }) {
  return <span className="rounded border bg-muted px-1 font-mono text-[10px] uppercase text-muted-foreground">{effort}</span>;
}

/** The models of one Artificial Analysis configuration, linked when the catalogue has their page. */
function AgentModels({ run, pages }: { run: HarnessAgentRun; pages: ReadonlySet<string> }) {
  const { agent } = run;
  const page = agent.models.length === 1 && pages.has(agent.model_slug) ? `/models/${encodeURIComponent(agent.model_slug)}` : null;
  return (
    <span className="flex flex-col gap-1">
      {agent.models.map((model, index) => {
        const { base, effort } = modelEffort(model);
        return (
          <span key={`${index}-${model.name}`} className="flex min-w-0 items-center gap-2">
            <ModelProviderIcon provider={getModelLogoKey(base.toLowerCase().replace(/\s+/g, "-"), model.creator ?? agent.model_creator_slug)} size={18} />
            {page ? (
              <Link href={page} className="min-w-0 wrap-break-word rounded-sm font-medium underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{base}</Link>
            ) : (
              <span className="min-w-0 wrap-break-word font-medium">{base}</span>
            )}
            {effort && <Effort effort={effort} />}
          </span>
        );
      })}
    </span>
  );
}

export function HarnessProfileView({ data }: { data: Data }) {
  const { t, lang } = useI18n();
  const copy = t.harnessProfile;
  const pages = new Set(data.modelPages);
  const best = data.agents.find((run) => run.agent.coding_agent_index != null) ?? null;
  const overall = data.hub.find((run) => run.model === HARNESS_ALL && run.effort === HARNESS_ALL) ?? data.hub[0] ?? null;
  const cheapest = data.agents.reduce<HarnessAgentRun | null>(
    (low, run) => (run.agent.cost_per_task_usd != null && (low?.agent.cost_per_task_usd == null || run.agent.cost_per_task_usd < low.agent.cost_per_task_usd) ? run : low),
    null,
  );
  const benchmarks = [...new Map(data.agents.flatMap((run) => run.agent.benchmark_scores).map((item) => [item.id, item])).values()];
  const bestModel = best ? best.agent.model_short || best.agent.model_name : null;
  const brief = best && bestModel && best.agent.coding_agent_index != null ? [
    copy.brief.best(bestModel, formatNumber(best.agent.coding_agent_index, lang), data.medians.index == null ? null : formatNumber(data.medians.index, lang), data.medians.index != null && best.agent.coding_agent_index >= data.medians.index),
    best.agent.time_per_task_seconds == null ? null : copy.brief.time(formatDuration(best.agent.time_per_task_seconds, lang), data.medians.time == null ? null : formatDuration(data.medians.time, lang)),
    best.agent.cost_per_task_usd == null ? null : copy.brief.cost(formatMoney(best.agent.cost_per_task_usd, lang), data.medians.cost == null ? null : formatMoney(data.medians.cost, lang)),
    copy.brief.tested(data.agentModels),
  ].filter((line): line is string => line != null) : [];
  const hubSetup = (run: HarnessHubRun) => (run.modelName ?? t.harnessLeaderboard.allModels);

  const tiles: StatTile[] = [
    {
      key: "index",
      label: copy.stats.index,
      value: best ? formatNumber(best.agent.coding_agent_index, lang) : "—",
      detail: best
        ? [best.agent.model_short || best.agent.model_name, best.rank != null ? copy.stats.rankOf(best.rank, data.agentTotal) : null].filter(Boolean).join(" · ")
        : copy.notMeasured,
      hint: t.agents.indexTooltip,
    },
    {
      key: "rate",
      label: copy.stats.rate,
      value: overall ? formatPercent(overall.row.rate, lang) : "—",
      detail: overall ? `${hubSetup(overall)} · ${copy.stats.rankOf(overall.row.rank, overall.total)}` : copy.notMeasured,
      hint: t.harnessLeaderboard.rateHint,
    },
    {
      key: "configs",
      label: copy.stats.configs,
      value: formatNumber(data.agents.length, lang, 0),
      detail: data.hub.length ? copy.stats.configsDetail(data.hub.length) : undefined,
    },
    {
      key: "cost",
      label: copy.stats.cost,
      value: cheapest ? formatMoney(cheapest.agent.cost_per_task_usd, lang) : "—",
      detail: cheapest ? cheapest.agent.model_short || cheapest.agent.model_name : copy.notMeasured,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <header className="relative mt-30 flex flex-col gap-4 rounded-xl border bg-card p-4 sm:flex-row sm:items-start sm:justify-between sm:p-6 lg:mt-40">
        <PageCat kind="harness" className="page-cat-compact absolute bottom-full right-4 sm:right-10" />
        <div className="flex min-w-0 items-start gap-4">
          <span data-subject="logo" className="flex size-14 shrink-0 items-center justify-center rounded-xl border bg-muted">
            <HarnessIcon slug={data.icon.slug} creator={data.icon.creator} size={44} />
          </span>
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">{copy.eyebrow}</p>
            <h1 data-subject="title" className="mt-0.5 break-words text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">{data.name}</h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted-foreground">{copy.description(data.name)}</p>
            {(data.vendor || data.version) && (
              <p className="mt-2 text-xs text-muted-foreground">
                {[data.vendor && copy.by(data.vendor), data.version && copy.version(data.version)].filter(Boolean).join(" · ")}
              </p>
            )}
          </div>
        </div>
      </header>

      <StatTiles tiles={tiles} />

      {brief.length > 0 && (
        <section aria-labelledby="harness-brief" className="rounded-xl border bg-card p-4 sm:p-5">
          <h2 id="harness-brief" className="text-sm font-medium">{t.summary.title}</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">{brief.join(" ")}</p>
        </section>
      )}

      {data.agents.length > 0 && (
        <Section
          icon={Brain}
          title={copy.aaTitle}
          hint={copy.aaHint}
          action={(
            <>
              <Button variant="outline" size="sm" asChild className="touch-target"><Link href="/agents/coding">{copy.openBoard}</Link></Button>
              <SourceLink href={data.agentsUrl ?? AA_CODING_AGENTS_URL} label={t.agents.viewOnAA} />
            </>
          )}
        >
          <table data-essential="3" className="w-full text-sm">
            <caption className="sr-only">{copy.aaTitle}</caption>
            <thead>
              <tr className="text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                <th scope="col" className="w-12 px-4 py-2 text-left font-medium">#</th>
                <th scope="col" className="px-2 py-2 text-left font-medium">{t.agents.headers.model}</th>
                <th scope="col" className={HEAD}>{t.agents.headers.index}</th>
                {benchmarks.map((item) => <th key={item.id} scope="col" className={HEAD}>{item.label}</th>)}
                <th scope="col" className={HEAD}>{t.agents.headers.cost}</th>
                <th scope="col" className={HEAD}>{t.agents.headers.time}</th>
                <th scope="col" className={HEAD}>{copy.headers.input}</th>
                <th scope="col" className={HEAD}>{copy.headers.cached}</th>
                <th scope="col" className={HEAD}>{t.agents.metrics.outputTokens}</th>
                <th scope="col" className={HEAD}>{copy.headers.cacheHit}</th>
                <th scope="col" className={HEAD}>{copy.headers.steps}</th>
              </tr>
            </thead>
            <tbody>
              {data.agents.map((run) => (
                <tr key={run.agent.id} className="border-t transition-colors duration-150 hover:bg-muted/40">
                  <td className="px-4 py-2.5 text-xs tabular-nums text-muted-foreground">{run.rank ?? "—"}</td>
                  <th scope="row" className="px-2 py-2.5 text-left font-normal"><AgentModels run={run} pages={pages} /></th>
                  <td className="px-3 py-2.5 text-right">
                    <ScoreBar value={run.agent.coding_agent_index == null ? null : run.agent.coding_agent_index / 100} label={formatNumber(run.agent.coding_agent_index, lang)} className="ml-auto w-20" />
                  </td>
                  {benchmarks.map((item) => (
                    <td key={item.id} className={CELL}>{formatPercent(run.agent.benchmark_scores.find((score) => score.id === item.id)?.value, lang)}</td>
                  ))}
                  <td className={CELL}>{formatMoney(run.agent.cost_per_task_usd, lang)}</td>
                  <td className={CELL}>{formatDuration(run.agent.time_per_task_seconds, lang)}</td>
                  <td className={CELL}>{formatTokens(run.agent.input_tokens_per_task, lang)}</td>
                  <td className={CELL}>{formatTokens(run.agent.cached_input_tokens_per_task, lang)}</td>
                  <td className={CELL}>{formatTokens(run.agent.output_tokens_per_task, lang)}</td>
                  <td className={CELL}>{formatPercent(run.agent.cache_hit_rate, lang)}</td>
                  <td className={CELL}>{run.agent.steps_per_task == null ? "—" : formatNumber(run.agent.steps_per_task, lang, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}

      {data.hub.length > 0 && (
        <Section
          icon={Trophy}
          title={copy.hubTitle}
          hint={copy.hubHint}
          action={(
            <>
              <Button variant="outline" size="sm" asChild className="touch-target"><Link href="/benchmarks/harness-leaderboard">{copy.openBoard}</Link></Button>
              <SourceLink href={data.runsUrl ?? HARNESS_LEADERBOARD_SOURCE_URL} label={data.runsUrl ? copy.viewRuns : t.harnessLeaderboard.viewOnSource} />
            </>
          )}
        >
          <table data-essential="3" className="w-full text-sm">
            <caption className="sr-only">{copy.hubTitle}</caption>
            <thead>
              <tr className="text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                <th scope="col" className="w-16 px-4 py-2 text-left font-medium">#</th>
                <th scope="col" className="px-2 py-2 text-left font-medium">{copy.setup}</th>
                <th scope="col" title={t.harnessLeaderboard.rateHint} className={HEAD}>{t.harnessLeaderboard.headers.rate}</th>
                {data.hubBenchmarks.map((benchmark) => <th key={benchmark.id} scope="col" className={HEAD}>{benchmark.name}</th>)}
                <th scope="col" className={HEAD}>{t.harnessLeaderboard.headers.cost}</th>
                <th scope="col" className={HEAD}>{t.harnessLeaderboard.headers.tokens}</th>
                <th scope="col" className={HEAD}>{t.harnessLeaderboard.headers.time}</th>
                <th scope="col" title={t.harnessLeaderboard.reliabilityHint} className={HEAD}>{t.harnessLeaderboard.headers.reliability}</th>
              </tr>
            </thead>
            <tbody>
              {data.hub.map((run) => (
                <tr key={`${run.model}|${run.effort}`} className="border-t transition-colors duration-150 hover:bg-muted/40">
                  <td className="whitespace-nowrap px-4 py-2.5 text-xs tabular-nums text-muted-foreground"><span aria-hidden="true">{run.row.rank} / {run.total}</span><span className="sr-only">{copy.stats.rankOf(run.row.rank, run.total)}</span></td>
                  <th scope="row" className="px-2 py-2.5 text-left font-normal">
                    <span className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className="min-w-0 wrap-break-word font-medium">{hubSetup(run)}</span>
                      <Effort effort={run.effort === HARNESS_ALL ? t.harnessLeaderboard.allEfforts : run.effort} />
                    </span>
                  </th>
                  <td className="px-3 py-2.5 text-right">
                    <ScoreBar value={run.row.rate} label={formatPercent(run.row.rate, lang)} interval={run.row.ci && { low: run.row.ci[0], high: run.row.ci[1] }} className="ml-auto w-20" />
                  </td>
                  {data.hubBenchmarks.map((benchmark) => <td key={benchmark.id} className={CELL}>{formatPercent(run.row.benchmarks[benchmark.id]?.rate, lang)}</td>)}
                  <td className={CELL}>{formatMoney(run.row.cost_per_trial_usd, lang)}</td>
                  <td className={CELL}>{formatTokens(run.row.tokens_per_trial, lang)}</td>
                  <td className={CELL}>{formatDuration(run.row.seconds_per_trial, lang)}</td>
                  <td className={CELL}>{formatPercent(run.row.pass_all3, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}

      <MoreInAdvanced />
      <p className="text-xs text-muted-foreground">{copy.sourceNote}</p>
    </div>
  );
}
