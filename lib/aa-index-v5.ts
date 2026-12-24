import type { Evaluations, LLMModel } from "./model-types";
import { findFlightElementProps, parseFlightRecords } from "./aa-flight";

/*
 * Benchmarks published on the Artificial Analysis Intelligence Index page, read
 * from the `initialModels` prop of the `/evaluations/artificial-analysis-intelligence-index`
 * RSC payload. AA lists only the configurations its page charts, so these
 * fill gaps in the API evaluations and never replace a value the API sent.
 */

/**
 * Catalogue evaluation key for each benchmark and the AA fields it comes from:
 * the current name first, then the names earlier payloads used. A dot steps
 * into a nested object.
 */
export const AA_INDEX_V5_FIELDS = {
  frontiercode_2_0: ["frontiercode20", "frontierCode20"],
  terminalbench_science: ["terminalBenchScience"],
  hle_diamond: ["hleDiamond"],
  critpt_v2_hard: ["critptAgenticHard"],
  critpt_v2: ["critptAgentic"],
  // A versioned key follows a change of method: the key without a version holds the earlier scores.
  automationbench_aa_v1_5: ["automationbenchPartialScore"],
  gdp_pdf_v1_1: ["gdpPdfAllPass"],
  aa_briefcase: ["briefcaseBreakdown.overall.elo", "briefcaseElo"],
  // Intelligence Index v5.0.2 scores Terminal-Bench 4.1; 4.0 stays for older results.
  terminalbench_v4_1: ["terminalBench41"],
  terminalbench_v4_0: ["terminalBench40"],
  mmmu_pro: ["mmmuPro"],
  critpt: ["critpt"],
  frontiercode_v1_1: ["frontiercode", "frontierCode"],
  // v2 (22 December 2026) scores 211 tasks, v1 the 161 public ones.
  vials_aa_v2: ["vials"],
  apex_agents: ["apexAgents"],
  itbench_aa: ["itBenchSre", "itbenchSre"],
  gdpval: ["gdpval"],
  // `omniscience` on the page is the net Omniscience Index; the catalogue key is the accuracy.
  omniscience: ["omniscienceAccuracy", "omniscienceBreakdown.accuracy"],
  harvey_lab_aa_v1_1: ["harveyLab"],
  mlcr_aa: ["mlcrOverall"],
  healthbench: ["healthbench"],
  healthbench_professional: ["healthbenchProfessional"],
  analyst_agent_aa: ["analystAgent"],
  enterprise_ops_gym_aa: ["enterpriseOpsGym"],
  code2video_aa: ["code2videoElo"],
  mka_aa: ["mkaClimbWsr"],
  frontierphysics: ["frontierphysics"],
  calendarbench_aa: ["calendarbench"],
  inboxbench_aa: ["inboxbench"],
  atlas_finance_aa: ["atlasFinance"],
  tinkerbench_aa: ["tinkerbench"],
  // The API publishes these two for more models; the page fills its gaps.
  tau_banking: ["tauBanking"],
  terminalbench_v2_1: ["terminalBench21"],
} as const satisfies Record<string, readonly string[]>;

export type AAIndexV5Key = keyof typeof AA_INDEX_V5_FIELDS;

/** Every benchmark here is a 0–1 fraction except these Elo ratings. */
const ELO_KEYS: ReadonlySet<AAIndexV5Key> = new Set(["aa_briefcase", "gdpval", "code2video_aa"]);

export interface AAIndexV5Entry {
  aa_id: string | null;
  slug: string;
  scores: Partial<Record<AAIndexV5Key, number>>;
}

const SLUG_PATTERN = /^[a-z0-9][a-z0-9._-]{0,119}$/;

type Props = Record<string, unknown>;

function isProps(value: unknown): value is Props {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function field(model: Props, path: string): unknown {
  let value: unknown = model;
  for (const part of path.split(".")) {
    if (!isProps(value)) return undefined;
    value = value[part];
  }
  return value;
}

function score(key: AAIndexV5Key, value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  return ELO_KEYS.has(key) || value <= 1 ? value : null;
}

/** The scores one Artificial Analysis model record publishes, by catalogue key. */
export function aaIndexV5Scores(model: Record<string, unknown>): AAIndexV5Entry["scores"] {
  const scores: AAIndexV5Entry["scores"] = {};
  for (const [key, paths] of Object.entries(AA_INDEX_V5_FIELDS) as [AAIndexV5Key, readonly string[]][]) {
    for (const path of paths) {
      const value = score(key, field(model, path));
      if (value === null) continue;
      scores[key] = value;
      break;
    }
  }
  return scores;
}

/**
 * Parses the published scores. A configuration needs a valid slug and at least
 * one score; a measured zero is kept and duplicates keep their first occurrence.
 */
export function parseAAIndexV5(payload: string): AAIndexV5Entry[] {
  const [props] = findFlightElementProps(parseFlightRecords(payload), (props) => Array.isArray(props.initialModels));
  if (!props) return [];
  const seen = new Set<string>();
  return (props.initialModels as unknown[]).flatMap((model): AAIndexV5Entry[] => {
    if (!isProps(model)) return [];
    const slug = text(model.slug);
    if (!slug || !SLUG_PATTERN.test(slug) || seen.has(slug)) return [];
    const scores = aaIndexV5Scores(model);
    if (!Object.keys(scores).length) return [];
    seen.add(slug);
    return [{ aa_id: text(model.id), slug, scores }];
  });
}

/**
 * The evaluation page each key is read from, and the field of its records that
 * holds the key's value. Since December 2026 the Intelligence Index page sends
 * only the index, while each evaluation page sends its own charted models with
 * their `score`, a 0–1 fraction or an Elo unless `outOf` gives its scale. CritPt v2's hard subset and HealthBench's consumer score have
 * no page of their own: the API alone supplies them.
 */
export const AA_EVALUATION_PAGES: Partial<Record<AAIndexV5Key, { page: string; field: string; outOf?: number }>> = {
  frontiercode_2_0: { page: "frontiercode-2-0", field: "score" },
  terminalbench_science: { page: "terminal-bench-science", field: "score" },
  hle_diamond: { page: "hle-diamond", field: "score" },
  critpt_v2: { page: "critpt-v2", field: "score" },
  automationbench_aa_v1_5: { page: "automationbench-aa", field: "score" },
  gdp_pdf_v1_1: { page: "gdp-pdf", field: "score" },
  aa_briefcase: { page: "aa-briefcase", field: "score" },
  terminalbench_v4_1: { page: "terminalbench-4-1", field: "score" },
  terminalbench_v4_0: { page: "terminalbench-4-0", field: "score" },
  mmmu_pro: { page: "mmmu-pro", field: "score" },
  critpt: { page: "critpt", field: "score" },
  frontiercode_v1_1: { page: "frontiercode", field: "score" },
  vials_aa_v2: { page: "vials-aa", field: "score" },
  apex_agents: { page: "apex-agents-aa", field: "score" },
  itbench_aa: { page: "itbench-aa", field: "score" },
  gdpval: { page: "gdpval-aa", field: "score" },
  // The page's `score` is the net Omniscience Index; the catalogue key is the accuracy.
  omniscience: { page: "omniscience", field: "accuracy" },
  harvey_lab_aa_v1_1: { page: "harvey-lab-aa", field: "score" },
  mlcr_aa: { page: "mlcr-aa", field: "score" },
  healthbench_professional: { page: "healthbench", field: "score" },
  analyst_agent_aa: { page: "aa-analyst-agent", field: "score" },
  enterprise_ops_gym_aa: { page: "enterprise-ops-gym-aa", field: "score" },
  code2video_aa: { page: "code2video-aa", field: "score" },
  mka_aa: { page: "mka", field: "score" },
  frontierphysics: { page: "frontierphysics", field: "score" },
  calendarbench_aa: { page: "aa-calendarbench", field: "score" },
  inboxbench_aa: { page: "aa-inboxbench", field: "score" },
  atlas_finance_aa: { page: "atlas-finance-aa", field: "score" },
  tinkerbench_aa: { page: "tinkerbench-aa", field: "score", outOf: 100 },
  tau_banking: { page: "tau3-banking", field: "score" },
  terminalbench_v2_1: { page: "terminalbench-2-1", field: "score" },
};

/**
 * Parses one evaluation page for one key. A configuration needs a valid slug
 * and a value in the key's range; a measured zero is kept and duplicates keep
 * their first occurrence.
 */
export function parseAAEvaluationPage(key: AAIndexV5Key, payload: string): AAIndexV5Entry[] {
  const source = AA_EVALUATION_PAGES[key];
  if (!source) return [];
  const [props] = findFlightElementProps(parseFlightRecords(payload), (props) => Array.isArray(props.initialModels));
  if (!props) return [];
  const seen = new Set<string>();
  return (props.initialModels as unknown[]).flatMap((model): AAIndexV5Entry[] => {
    if (!isProps(model)) return [];
    const slug = text(model.slug);
    const raw = model[source.field];
    const value = score(key, source.outOf && typeof raw === "number" ? raw / source.outOf : raw);
    if (!slug || !SLUG_PATTERN.test(slug) || seen.has(slug) || value === null) return [];
    seen.add(slug);
    return [{ aa_id: text(model.id), slug, scores: { [key]: value } }];
  });
}

/**
 * Keys whose cached scores may come from either of two versions of the method:
 * they were still filled for a while after AA changed it. A refresh drops them
 * rather than carry them over under a version's label.
 */
const AMBIGUOUS_VERSION_KEYS: ReadonlySet<string> = new Set(["automationbench_aa", "gdp_pdf", "harvey_lab_aa", "vials_aa"]);

export function withoutAmbiguousVersions(evaluations: Evaluations): Evaluations {
  return Object.fromEntries(Object.entries(evaluations).filter(([key]) => !AMBIGUOUS_VERSION_KEYS.has(key))) as Evaluations;
}

/** Joins the entries of several pages into one per configuration, by AA id, then slug; a first value wins. */
export function combineAAIndexV5Entries(lists: readonly (readonly AAIndexV5Entry[])[]): AAIndexV5Entry[] {
  const combined: AAIndexV5Entry[] = [];
  const byKey = new Map<string, AAIndexV5Entry>();
  for (const entry of lists.flat()) {
    let target = (entry.aa_id ? byKey.get(`id:${entry.aa_id}`) : undefined) ?? byKey.get(`slug:${entry.slug}`);
    if (target) {
      for (const [key, value] of Object.entries(entry.scores) as [AAIndexV5Key, number][]) target.scores[key] ??= value;
      target.aa_id ??= entry.aa_id;
    } else {
      target = { aa_id: entry.aa_id, slug: entry.slug, scores: { ...entry.scores } };
      combined.push(target);
    }
    byKey.set(`slug:${entry.slug}`, target);
    if (target.aa_id) byKey.set(`id:${target.aa_id}`, target);
  }
  return combined;
}

/**
 * Adds the scores to AA catalogue models, matched by AA id, then slug. A key
 * the API already filled, zero included, keeps the API value.
 */
export function mergeAAIndexV5(
  models: LLMModel[],
  entries: AAIndexV5Entry[],
): { models: LLMModel[]; matched: number } {
  const aaModels = models.filter((model) => !/^(?:openrouter|modelsdev):/.test(model.id));
  const byId = new Map(aaModels.map((model) => [model.id, model]));
  const bySlug = new Map(aaModels.map((model) => [model.slug, model]));
  const scores = new Map<LLMModel, AAIndexV5Entry["scores"]>();
  for (const entry of entries) {
    const model = (entry.aa_id ? byId.get(entry.aa_id) : undefined) ?? bySlug.get(entry.slug);
    if (model && !scores.has(model)) scores.set(model, entry.scores);
  }
  return {
    matched: scores.size,
    models: models.map((model) => {
      const found = scores.get(model);
      if (!found) return model;
      const evaluations = { ...model.evaluations };
      for (const [key, value] of Object.entries(found)) {
        if (typeof evaluations[key] !== "number") evaluations[key] = value;
      }
      return { ...model, evaluations };
    }),
  };
}
