import { describe, expect, test } from "bun:test";
import { required } from "./test-fixtures.ts";
import { harnessIndex, harnessProfile, harnessSlug } from "./harness-profile.ts";
import { HARNESS_ALL } from "./harness-leaderboard-data.ts";

/**
 * @param {string} id
 * @param {string} slug
 * @param {string} name
 * @param {number | null} index
 * @param {number | null} [cost]
 */
const agent = (id, slug, name, index, cost = null) => ({
  id, agent_slug: slug, agent_name: name, agent_creator_slug: null, models: [{ name: `Model ${id}`, creator: null }],
  model_slug: `m-${id}`, model_name: "Model", model_short: "Model", model_creator_slug: "x",
  display_label: name, release_date: null, coding_agent_index: index, benchmark_scores: [],
  deep_swe: null, terminal_bench_v2: null, swe_atlas_qna: null, cost_per_task_usd: cost,
  time_per_task_seconds: null, input_tokens_per_task: null, cached_input_tokens_per_task: null,
  output_tokens_per_task: null, total_tokens_per_task: null, cache_hit_rate: null, steps_per_task: null,
});
/** @param {string} id @param {string} name @param {number} rank @param {number} rate */
const row = (id, name, rank, rate) => ({
  id, name, vendor: "V", version: "1.0", rank, group: rank, rate, ci: null,
  cost_per_trial_usd: null, tokens_per_trial: null, seconds_per_trial: null,
  pass_all3: null, pass_any3: null, benchmarks: {}, runs_url: null,
});
const hub = {
  views: [
    { model: "org/m", effort: "high", rows: [row("kimi-code", "Kimi Code", 1, 0.6), row("pi", "Pi", 2, 0.5)] },
    { model: HARNESS_ALL, effort: HARNESS_ALL, rows: [row("pi", "Pi", 1, 0.55), row("kimi-code", "Kimi Code", 2, 0.5)] },
  ],
  models: [{ id: "org/m", name: "M", org: "org" }],
  benchmarks: [{ id: "tb", name: "Terminal-Bench", url: null }],
  version: null,
  generated_at: null,
};
const agents = [agent("a", "kimi-code-cli", "Kimi Code CLI", 40, 2), agent("b", "codex", "Codex", 60), agent("c", "kimi-code-cli", "Kimi Code CLI", null)];

describe("harnessSlug", () => {
  test("gives a source's spelling the harness's one address", () => {
    expect(harnessSlug("kimi-code-cli")).toBe("kimi-code");
    expect(harnessSlug("Claude-Code")).toBe("claude-code");
  });
  test("refuses a slug that cannot be an address", () => {
    expect(harnessSlug("../etc")).toBeNull();
    expect(harnessSlug("")).toBeNull();
  });
});

describe("harnessProfile", () => {
  test("joins both sources under one address without blending them", () => {
    const profile = required(harnessProfile(agents, hub, "kimi-code-cli"));
    expect(profile.slug).toBe("kimi-code");
    expect(profile.name).toBe("Kimi Code");
    expect(profile.agents.map((run) => [run.agent.id, run.rank])).toEqual([["a", 2], ["c", null]]);
    expect(profile.agentTotal).toBe(2);
    // The source's own page of the harness, under the source's spelling.
    expect(profile.agentsUrl).toBe("https://artificialanalysis.ai/agents/coding-agents/kimi-code-cli");
    expect(profile.agentModels).toBe(2);
    // Medians read every configuration of every harness; an unpublished value is left out.
    expect(profile.medians).toEqual({ index: 50, cost: 2, time: null });
    // The source's overall aggregate comes first.
    expect(profile.hub.map((run) => [run.model, run.row.rank, run.total])).toEqual([[HARNESS_ALL, 2, 2], ["org/m", 1, 2]]);
    expect(profile.hub[1].modelName).toBe("M");
  });
  test("keeps a harness only one source measured, and its benchmarks empty", () => {
    const profile = required(harnessProfile(agents, hub, "codex"));
    expect(profile.hub).toEqual([]);
    expect(profile.hubBenchmarks).toEqual([]);
    expect(profile.agents[0].rank).toBe(1);
  });
  test("is null for a harness neither source measured", () => {
    expect(harnessProfile(agents, hub, "nobody")).toBeNull();
  });
});

test("harnessIndex lists each harness once", () => {
  expect(harnessIndex(agents, hub).map((entry) => entry.slug)).toEqual(["codex", "kimi-code", "pi"]);
});
