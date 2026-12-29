import { own } from "./own";
import type { SortDirection } from "./model-grid-logic";
import { compactSearch, searchDirection, searchQuery } from "./view-search";
// Coding Agents (AA Coding Agent Index) — shared types + static metadata.
//
// Client-safe: this module has no server-only dependencies, so both the
// scraping logic in `lib/api.ts` and the `CodingAgentsTable` client component
// can import from it.

export interface CodingAgent {
  id: string; // unique row id from AA
  agent_name: string; // harness name (Claude Code, Cursor CLI…)
  agent_slug: string; // harness slug for icon lookup
  agent_creator_slug: string | null;
  /** `effort` is set when the source states it; older caches leave it undefined. */
  models: Array<{ name: string; creator: string | null; effort?: string | null }>;
  model_name: string; // underlying model name (full)
  model_short: string; // shorter display name
  model_slug: string; // underlying model slug
  model_creator_slug: string; // for provider icon
  release_date: string | null; // ISO date
  coding_agent_index: number | null; // composite 0-100 (× 100 from raw 0-1)
  benchmark_scores: Array<{ id: string; label: string; value: number | null }>;
  cost_per_task_usd: number | null; // USD per task
  time_per_task_seconds: number | null; // wall time per task
  input_tokens_per_task: number | null;
  cached_input_tokens_per_task: number | null;
  output_tokens_per_task: number | null;
  cache_hit_rate: number | null; // 0-1
  steps_per_task: number | null;
}

/** Logo owner of each harness family; versioned slugs match by prefix. */
const HARNESS_PROVIDERS: Record<string, string> = {
  "claude-code": "anthropic",
  claudecode: "anthropic",
  codex: "openai",
  "codex-cli": "openai",
  cursor: "cursor",
  "cursor-cli": "cursor",
  "gemini-cli": "google",
  geminicli: "google",
  antigravity: "google",
  "github-copilot": "github-copilot",
  githubcopilot: "github-copilot",
  copilot: "github-copilot",
  "grok-build": "xai",
  grok: "xai",
  "kimi-code": "moonshotai",
  "kimi-code-cli": "moonshotai",
  kimi: "moonshotai",
  devin: "cognition",
  "deepseek-harness": "deepseek",
  "mistral-vibe": "mistral",
  mirror: "reflection",
  "devin-fusion-cli": "cognition",
  "muse-code": "meta",
  opencode: "opencode",
  hermes: "nousresearch",
  fx: "vercel",
  zcode: "zai",
  "qwen-code": "alibaba",
  "mini-swe-agent": "swe-agent",
  pi: "earendil",
  "openhands-sdk": "openhands",
};

/**
 * The provider whose logo represents a harness. AA versions some harness
 * slugs ("muse-code-102-rc", "antigravity-sdk-v0112"), so the longest known
 * prefix wins; an explicit creator from the source takes precedence.
 */
export function harnessProvider(slug: string, creator?: string | null): string {
  if (creator) return creator;
  const key = slug.toLowerCase();
  const known = own(HARNESS_PROVIDERS, key);
  if (known) return known;
  const prefix = Object.keys(HARNESS_PROVIDERS)
    .filter((candidate) => key.startsWith(`${candidate}-`))
    .sort((a, b) => b.length - a.length)[0];
  return prefix ? HARNESS_PROVIDERS[prefix] : key;
}

const EFFORT = "minimal|low|medium|high|xhigh|max";
// "(Max)" or "(Max, Default Fallback)": the effort leads a parenthesised suffix.
const PAREN_EFFORT = new RegExp(`\\s*\\(\\s*(${EFFORT})\\s*(?:,\\s*([^)]*?)\\s*)?\\)`, "i");
// Compound names ("GPT-6 Astra XHigh + SWE-2 Medium") append a bare effort word to each model.
const BARE_EFFORT = new RegExp(`\\s+(${EFFORT})$`, "i");

/** "Sonnet 5.5 (max)" → { base: "Sonnet 5.5", effort: "max" }; names without an effort keep it null. */
export function splitEffort(name: string): { base: string; effort: string | null } {
  const paren = name.match(PAREN_EFFORT);
  const match = paren ?? name.match(BARE_EFFORT);
  if (!match || match.index == null) return { base: name.trim(), effort: null };
  const rest = paren?.[2] ? ` (${paren[2]})` : "";
  const base = `${name.slice(0, match.index)}${rest}${name.slice(match.index + match[0].length)}`.replace(/\s+/g, " ").trim();
  return { base, effort: match[1].toLowerCase() };
}

/** Name and effort of one model of a configuration, preferring the effort the source stated. */
export function modelEffort(model: { name: string; effort?: string | null }): { base: string; effort: string | null } {
  return model.effort === undefined ? splitEffort(model.name) : { base: model.name, effort: model.effort };
}

/** A column of the table: the index, a fixed measure, or one benchmark of the index. */
export type CodingAgentSort = "index" | "cost" | "time" | "tokens" | `bench:${string}`;

const FIXED_SORTS: readonly string[] = ["cost", "time", "tokens"];
const BENCHMARK_SORT = /^bench:[\w-]{1,64}$/;

/** Scores sort best first; cost, time and tokens sort lowest first. */
export function codingAgentDefaultDirection(sort: CodingAgentSort): SortDirection {
  return FIXED_SORTS.includes(sort) ? "asc" : "desc";
}

/** Page state kept in the URL; defaults are omitted. The page checks a benchmark sort against its columns. */
export interface CodingAgentSearch {
  q?: string;
  sort?: CodingAgentSort;
  dir?: SortDirection;
  x?: "time";
}

export function parseCodingAgentSearch(raw: Record<string, unknown>): CodingAgentSearch {
  const sort = typeof raw.sort === "string" && (FIXED_SORTS.includes(raw.sort) || BENCHMARK_SORT.test(raw.sort))
    ? (raw.sort as CodingAgentSort)
    : undefined;
  return compactSearch<CodingAgentSearch>({
    q: searchQuery(raw.q),
    sort,
    dir: searchDirection(raw.dir, codingAgentDefaultDirection(sort ?? "index")),
    x: raw.x === "time" ? "time" : undefined,
  });
}
