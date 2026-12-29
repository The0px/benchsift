/*
 * The profile of a coding-agent harness: what Artificial Analysis's Coding
 * Agent Index and harness-hub's Harness Leaderboard each measured for it,
 * side by side, never blended. The two sources name some harnesses
 * differently; a harness has one address here. Client-safe.
 */

import { modelEffort, type CodingAgent } from "./coding-agents";
import { HARNESS_ALL, type HarnessBenchmark, type HarnessLeaderboardData, type HarnessRow } from "./harness-leaderboard-data";
import { own } from "./own";

const SLUG_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;

/** Source spellings of a harness that has another address here. */
const HARNESS_ALIASES: Record<string, string> = {
  "antigravity-cli": "antigravity",
  "kimi-code-cli": "kimi-code",
  // Artificial Analysis's page of `copilot-cli` is titled "GitHub Copilot": one harness under three slugs.
  "github-copilot-cli": "copilot-cli",
  "github-copilot": "copilot-cli",
  "codex-cli": "codex",
  claudecode: "claude-code",
};

/** The address of a harness, from the slug a source gives it; null when the slug is unusable. */
export function harnessSlug(sourceSlug: string): string | null {
  const slug = sourceSlug.trim().toLowerCase();
  if (!SLUG_PATTERN.test(slug)) return null;
  return own(HARNESS_ALIASES, slug) ?? slug;
}

/** One Artificial Analysis configuration of the harness: a model at an effort. */
export interface HarnessAgentRun {
  agent: CodingAgent;
  /** Rank by Coding Agent Index among every configuration of every harness. */
  rank: number | null;
}

/** One harness-hub table the harness appears in: a model at an effort, or an aggregate. */
export interface HarnessHubRun {
  /** Hugging Face id of the model, or `HARNESS_ALL`. */
  model: string;
  /** Name of the model as the source gives it; null for the aggregate. */
  modelName: string | null;
  /** Reasoning effort, or `HARNESS_ALL`. */
  effort: string;
  row: HarnessRow;
  /** Harnesses ranked in that table. */
  total: number;
}

export interface HarnessProfile {
  slug: string;
  name: string;
  vendor: string | null;
  /** Version harness-hub pinned for its runs. */
  version: string | null;
  /** Slug and creator the logo is found by. */
  icon: { slug: string; creator: string | null };
  /** Artificial Analysis configurations, best index first. */
  agents: HarnessAgentRun[];
  /** Configurations of every harness in the Coding Agent Index. */
  agentTotal: number;
  /** Artificial Analysis's own page of this harness; null when it does not list it. */
  agentsUrl: string | null;
  /** Models Artificial Analysis ran this harness with. */
  agentModels: number;
  /** Medians over every configuration of every harness, to read this one's figures against. */
  medians: { index: number | null; cost: number | null; time: number | null };
  /** harness-hub tables, the source's overall aggregate first. */
  hub: HarnessHubRun[];
  hubBenchmarks: HarnessBenchmark[];
  /** harness-hub's page of this harness's runs. */
  runsUrl: string | null;
}

export const AA_CODING_AGENTS_URL = "https://artificialanalysis.ai/agents/coding-agents";

/** Where Artificial Analysis keeps the page of a harness its rows name under several slugs. */
const AA_PAGE_SLUGS: Record<string, string> = { "copilot-cli": "copilot-cli" };

/** Median of the published values; null when none is. */
function median(values: Array<number | null | undefined>): number | null {
  const sorted = values.filter((value): value is number => typeof value === "number" && Number.isFinite(value)).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function byIndex(a: CodingAgent, b: CodingAgent): number {
  return (b.coding_agent_index ?? -1) - (a.coding_agent_index ?? -1);
}

/** The aggregates first (all models, then a model over its efforts), then by rank. */
function hubOrder(a: HarnessHubRun, b: HarnessHubRun): number {
  const weight = (run: HarnessHubRun) => (run.model === HARNESS_ALL ? 0 : 2) + (run.effort === HARNESS_ALL ? 0 : 1);
  return weight(a) - weight(b) || a.row.rank - b.row.rank || b.row.rate - a.row.rate;
}

/** Every harness either source measured, by address. */
export function harnessIndex(agents: CodingAgent[], hub: HarnessLeaderboardData): Array<{ slug: string; name: string }> {
  const names = new Map<string, string>();
  for (const view of hub.views) {
    for (const row of view.rows) {
      const slug = harnessSlug(row.id);
      if (slug && !names.has(slug)) names.set(slug, row.name);
    }
  }
  for (const agent of agents) {
    const slug = harnessSlug(agent.agent_slug);
    if (slug && agent.agent_name && !names.has(slug)) names.set(slug, agent.agent_name);
  }
  return [...names].map(([slug, name]) => ({ slug, name })).sort((a, b) => a.name.localeCompare(b.name, "en"));
}

/** The profile at `slug`, or null when neither source measured that harness. */
export function harnessProfile(agents: CodingAgent[], hub: HarnessLeaderboardData, slug: string): HarnessProfile | null {
  const target = harnessSlug(slug);
  if (!target) return null;

  const ranked = [...agents].sort(byIndex);
  const ranks = new Map(ranked.map((agent, index) => [agent.id, agent.coding_agent_index == null ? null : index + 1]));
  const own = ranked.filter((agent) => harnessSlug(agent.agent_slug) === target);

  const modelNames = new Map(hub.models.map((model) => [model.id, model.name]));
  const runs = hub.views
    .flatMap((view): HarnessHubRun[] => {
      const row = view.rows.find((candidate) => harnessSlug(candidate.id) === target);
      return row ? [{ model: view.model, modelName: view.model === HARNESS_ALL ? null : modelNames.get(view.model) ?? view.model, effort: view.effort, row, total: view.rows.length }] : [];
    })
    .sort(hubOrder);

  const hubRow = runs[0]?.row ?? null;
  const agent = own[0] ?? null;
  const name = hubRow?.name ?? agent?.agent_name ?? null;
  // Artificial Analysis keeps one page per harness: under the slug its rows share, or the one listed here.
  const aaSlugs = [...new Set(own.map((entry) => entry.agent_slug))];
  const aaPage = AA_PAGE_SLUGS[target] ?? (aaSlugs.length === 1 && SLUG_PATTERN.test(aaSlugs[0]) ? aaSlugs[0] : null);
  if (!name) return null;

  return {
    slug: target,
    name,
    vendor: hubRow?.vendor ?? null,
    version: hubRow?.version ?? null,
    icon: { slug: agent?.agent_slug ?? hubRow?.id ?? target, creator: agent?.agent_creator_slug ?? null },
    agents: own.map((entry) => ({ agent: entry, rank: ranks.get(entry.id) ?? null })),
    agentTotal: ranked.filter((entry) => entry.coding_agent_index != null).length,
    agentsUrl: aaPage ? `${AA_CODING_AGENTS_URL}/${encodeURIComponent(aaPage)}` : null,
    agentModels: new Set(own.map((entry) => entry.models.map((model) => modelEffort(model).base).join(" + "))).size,
    medians: {
      index: median(agents.map((entry) => entry.coding_agent_index)),
      cost: median(agents.map((entry) => entry.cost_per_task_usd)),
      time: median(agents.map((entry) => entry.time_per_task_seconds)),
    },
    hub: runs,
    hubBenchmarks: runs.length ? hub.benchmarks : [],
    runsUrl: hubRow?.runs_url ?? null,
  };
}
