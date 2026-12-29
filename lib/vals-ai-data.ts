import type { ReasoningEffort } from "./model-reasoning";
import { formatDuration, formatPercent } from "./format";
import { cellText } from "./html-text";
import { byRank, finite, isoDate, record, text, type Board, type BoardRow, type Json, type LeaderboardData, type LeaderboardSpec } from "./leaderboard-data";
import { htmlElements } from "./html-elements";

/*
 * Vals AI's four indexes, read from their public pages. The page renders the
 * ranking as a table and gives its charts the figures of every model as Astro
 * island properties; a JSON file it names adds the score of each component
 * and the reasoning effort each one was run at.
 */

export const VALS_AI_ORIGIN = "https://www.vals.ai";
export const VALS_AI_SOURCE_URL = `${VALS_AI_ORIGIN}/benchmarks/vals_index`;

/** The indexes read, by board id: their page, and the components shown as columns. */
export const VALS_AI_BOARDS = [
  { id: "index", slug: "vals_index", components: [] },
  { id: "finance", slug: "finance_index", components: ["finance_agent", "emb", "tax_agent_bench"] },
  { id: "legal", slug: "legal_index", components: ["legal_research", "legal_agent_benchmark", "tax_agent_bench"] },
  { id: "science", slug: "science_index", components: ["biomysterybench", "mysterymechanism", "terminal_bench_science"] },
] as const;
export type ValsAiBoard = (typeof VALS_AI_BOARDS)[number];

/** The sectors of the Vals Index, by the label its page gives them. */
const SECTORS: Readonly<Record<string, string>> = { Finance: "sector_finance", Coding: "sector_coding", Legal: "sector_legal", Tax: "sector_tax" };

/** The board whose score the catalogue stores, under the version it holds: another major version needs a key of its own. */
export const VALS_AI_EVALUATION_KEYS = { index: "vals_index_v2" } as const;

/** Whether the board the catalogue stores is there, in the version its key names. */
export function hasStoredValsIndex(data: LeaderboardData): boolean {
  return data.boards.some((board) => Object.hasOwn(VALS_AI_EVALUATION_KEYS, board.id) && /\bv2(?:\.\d+)*$/.test(board.title ?? ""));
}

/** Prefixes of Vals's model keys that name who served the model, not who made it. */
const HOSTS: ReadonlySet<string> = new Set(["baseten", "fireworks", "together", "bedrock", "openrouter"]);

const EFFORTS: ReadonlySet<string> = new Set<ReasoningEffort>(["minimal", "low", "medium", "high", "xhigh", "max"]);
const MODEL_SLUG = /^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/;

/** Astro writes each property as `[0, value]`, or `[1, items]` for a list. */
function decodeAstro(value: unknown): unknown {
  if (!Array.isArray(value)) return undefined;
  const [kind, inner] = value;
  if (kind === 1 && Array.isArray(inner)) return inner.map(decodeAstro);
  if (kind !== 0) return undefined;
  const object = record(inner);
  return object ? Object.fromEntries(Object.entries(object).map(([key, entry]) => [key, decodeAstro(entry)])) : inner;
}

const ATTRIBUTE_ENTITIES: Record<string, string> = { "&quot;": '"', "&#34;": '"', "&#39;": "'", "&#x27;": "'", "&lt;": "<", "&gt;": ">", "&amp;": "&" };

/** The properties of the first island of a component, decoded. */
function islandProps(html: string, component: string): Json | null {
  for (const [island] of html.matchAll(/<astro-island\b[^>]*>/g)) {
    if (!new RegExp(`component-url="/_astro/${component}\\.`).test(island)) continue;
    const props = island.match(/\sprops="([^"]*)"/)?.[1];
    if (!props) continue;
    try {
      const raw = record(JSON.parse(props.replace(/&(?:quot|#34|#39|#x27|lt|gt|amp);/g, (entity) => ATTRIBUTE_ENTITIES[entity])));
      if (raw) return Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, decodeAstro(value)]));
    } catch {
      continue;
    }
  }
  return null;
}

/** The address of the JSON file a page's charts load, on Vals AI's own site only. */
export function valsAiDetailUrl(html: string): string | null {
  const path = islandProps(html, "BenchmarkViewLoader")?.benchmarkViewUrl;
  return typeof path === "string" && /^\/_astro\/benchmark_view_[a-z0-9_]+\.[A-Za-z0-9_-]+\.json$/.test(path) ? `${VALS_AI_ORIGIN}${path}` : null;
}

const percent = (value: unknown) => {
  const figure = finite(value);
  return figure !== null && figure >= 0 && figure <= 100 ? figure / 100 : null;
};
const positive = (value: unknown) => {
  const figure = finite(value);
  return figure !== null && figure > 0 ? figure : null;
};

/** The effort of every component when they all ran at the same one: an index over several efforts states none. */
function sharedEffort(tasks: Json | null, key: string): ReasoningEffort | null {
  const efforts = new Set<unknown>();
  for (const [task, results] of Object.entries(tasks ?? {})) {
    const run = record(record(results)?.[key]);
    if (task !== "overall" && run) efforts.add(run.compute_effort ?? run.reasoning_effort ?? null);
  }
  const [effort] = efforts;
  return efforts.size === 1 && typeof effort === "string" && EFFORTS.has(effort) ? (effort as ReasoningEffort) : null;
}

/** The sector scores of the Vals Index, by model slug. */
function sectorScores(html: string): Map<string, Record<string, number | null>> {
  const items = islandProps(html, "ValsIndexSection")?.regularLeaderboardItems;
  return new Map((Array.isArray(items) ? items : []).flatMap((raw): Array<[string, Record<string, number | null>]> => {
    const item = record(raw);
    if (typeof item?.slug !== "string" || !Array.isArray(item.sections)) return [];
    const scores = item.sections.flatMap((entry): Array<[string, number | null]> => {
      const section = record(entry);
      const label = typeof section?.label === "string" && Object.hasOwn(SECTORS, section.label) ? SECTORS[section.label] : null;
      return label ? [[label, percent(section?.score)]] : [];
    });
    return [[item.slug, Object.fromEntries(scores)]];
  }));
}

/**
 * Reads one index. The table gives the ranking and the names, the chart the
 * figures; a row needs both. `detail` is the JSON file of the page, null when
 * it could not be read: the ranking then stands without components or efforts.
 */
const MAX_ROW_LENGTH = 50_000;

export function parseValsAiIndex(board: ValsAiBoard, html: string, detail: unknown): Board | null {
  const view = record(islandProps(html, "ScatterGraph")?.benchmarkView);
  const metadata = record(view?.metadata);
  const overall = record(record(view?.tasks)?.overall);
  const table = htmlElements(html, "table", 50).find(({ attributes }) => attributes === ' aria-labelledby="benchmark-leaderboard-title"')?.inner;
  const name = text(metadata?.benchmark);
  if (!overall || !table || !name) return null;
  const figures = new Map(Object.entries(overall).map(([key, value]) => [key.replaceAll("/", "_"), { key, run: record(value) }]));
  const tasks = record(record(detail)?.tasks);
  const sectors = board.id === "index" ? sectorScores(html) : null;

  const seen = new Set<string>();
  const rows = htmlElements(table, "tr").flatMap(({ inner: tr }): BoardRow[] => {
    if (tr.length > MAX_ROW_LENGTH) return [];
    const rank = Number(tr.match(/<td\b[^>]*>\s*(\d{1,4})\s*<\/td>/)?.[1]);
    const link = tr.match(/<a\b[^>]*href="\/models\/([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
    const slug = link?.[1];
    const model = text(cellText(link?.[2] ?? ""));
    if (!slug || !MODEL_SLUG.test(slug) || !model || !(rank >= 1) || seen.has(slug)) return [];
    const entry = figures.get(slug);
    const score = percent(entry?.run?.accuracy);
    if (!entry?.run || score === null) return [];
    seen.add(slug);
    const error = finite(entry.run.stderr);
    const maker = entry.key.split("/")[0].toLowerCase();
    const effort = sharedEffort(tasks, entry.key);
    return [{
      id: slug,
      name: effort ? `${model} (${effort})` : model,
      organisation: HOSTS.has(maker) ? null : maker,
      rank,
      score,
      interval: error !== null && error >= 0 ? [Math.max(0, score - error / 100), Math.min(1, score + error / 100)] : null,
      cost_usd: positive(entry.run.cost_per_test),
      values: {
        ...sectors?.get(slug),
        ...Object.fromEntries(board.components.map((component) => [component, percent(record(record(tasks?.[component])?.[entry.key])?.accuracy)])),
        duration: positive(entry.run.latency),
      },
      note: null,
      url: null,
    }];
  });
  const version = text(metadata?.version);
  return rows.length
    ? { id: board.id, title: version ? `${name} v${version}` : name, rows: rows.sort(byRank), updated_at: isoDate(metadata?.updated) }
    : null;
}

const share = (key: string) => ({ key, format: formatPercent });

export const VALS_AI_SPEC: LeaderboardSpec = {
  formatScore: (score, lang) => formatPercent(score, lang),
  bar: (score) => score,
  columns: [
    ...Object.values(SECTORS).map(share),
    ...["finance_agent", "emb", "legal_research", "legal_agent_benchmark", "tax_agent_bench", "biomysterybench", "mysterymechanism", "terminal_bench_science"].map(share),
    { key: "duration", format: formatDuration },
  ],
};
