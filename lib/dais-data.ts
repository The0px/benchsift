import { findFlightElementProps, parseFlightRecords } from "./aa-flight";
import { formatNumber, formatPercent } from "./format";
import { finite, record, text, type Board, type BoardRow, type LeaderboardSpec } from "./leaderboard-data";

/*
 * DAIS-2 (David AI): speech recognition on real, unscripted conversations in
 * 21 languages. The page sends every measurement; a board takes the figure and
 * the order of the page's own default tables: all recordings, both halves of
 * the set, systems by average rank.
 */

export const DAIS_SOURCE_URL = "https://research.withdavid.ai/blog/dais";

const ID_PATTERN = /^[a-z0-9][a-z0-9_-]{0,79}$/;
const LANGUAGE_PATTERN = /^[a-z]{2}$/;

/** Error rates of one board, 0–1, by system: the published overall figure and each language's. */
type Rates = Map<string, { overall: number | null; languages: Map<string, number> }>;

function ratesOf(rates: Rates, id: string) {
  const own = rates.get(id) ?? { overall: null, languages: new Map<string, number>() };
  rates.set(id, own);
  return own;
}

/** The figures of one metric; `overall` names the metric that sums it up when it is another one. */
function metricRates(results: readonly unknown[], metrics: readonly string[], channel: string, overall: string): Rates {
  const rates: Rates = new Map();
  for (const raw of results) {
    const result = record(raw);
    const score = finite(result?.score);
    if (typeof result?.model !== "string" || result.channel !== channel || score === null || score < 0) continue;
    if (result.language === "all") {
      if (result.metric === overall) ratesOf(rates, result.model).overall = score / 100;
    } else if (typeof result.language === "string" && LANGUAGE_PATTERN.test(result.language) && metrics.includes(result.metric as string)) {
      ratesOf(rates, result.model).languages.set(result.language, score / 100);
    }
  }
  return rates;
}

/** Errors that change the meaning, over the words of the reference; the overall figure is the mean over languages, as the page computes it. */
function semanticRates(cells: readonly unknown[]): Rates {
  const rates: Rates = new Map();
  for (const raw of cells) {
    const cell = record(raw);
    const critical = finite(cell?.critical);
    const reference = finite(cell?.reference);
    if (typeof cell?.model !== "string" || cell.audio !== "all" || cell.split !== "all" || typeof cell.language !== "string" || !LANGUAGE_PATTERN.test(cell.language)) continue;
    if (critical === null || critical < 0 || reference === null || reference <= 0) continue;
    ratesOf(rates, cell.model).languages.set(cell.language, critical / reference);
  }
  for (const own of rates.values()) {
    own.overall = [...own.languages.values()].reduce((sum, rate) => sum + rate, 0) / own.languages.size;
  }
  return rates;
}

/** The mean of a system's ranks over the languages; one it does not support counts as the place after the last system. */
function averageRanks(rates: Rates): Map<string, number> {
  const languages = new Set([...rates.values()].flatMap((own) => [...own.languages.keys()]));
  const sorted = new Map([...languages].map((language) =>
    [language, [...rates.values()].flatMap((own) => own.languages.get(language) ?? []).sort((a, b) => a - b)] as const));
  return new Map([...rates].map(([id, own]) => {
    let sum = 0;
    for (const language of languages) {
      const rate = own.languages.get(language);
      sum += rate === undefined ? rates.size + 1 : 1 + lowerCount(sorted.get(language) ?? [], rate);
    }
    return [id, sum / languages.size];
  }));
}

/** How many values of an ascending list are below `value`. */
function lowerCount(ascending: readonly number[], value: number): number {
  let low = 0;
  let high = ascending.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (ascending[middle] < value) low = middle + 1;
    else high = middle;
  }
  return low;
}

function boardOf(id: string, title: string | null, names: ReadonlyMap<string, string>, rates: Rates): Board | null {
  for (const [model, own] of rates) if (!names.has(model) || own.overall === null || !own.languages.size) rates.delete(model);
  const ranks = averageRanks(rates);
  const ordered = [...rates].sort((a, b) => ranks.get(a[0])! - ranks.get(b[0])! || a[1].overall! - b[1].overall!);
  let rank = 0;
  const rows = ordered.map(([model, own], index): BoardRow => {
    if (index === 0 || ranks.get(model) !== ranks.get(ordered[index - 1][0])) rank = index + 1;
    return {
      id: model,
      name: names.get(model)!,
      organisation: null,
      rank,
      score: own.overall!,
      interval: null,
      cost_usd: null,
      values: {
        average_rank: ranks.get(model)!,
        languages: own.languages.size,
        en: own.languages.get("en") ?? null,
        fr: own.languages.get("fr") ?? null,
      },
      note: null,
      url: null,
    };
  });
  return rows.length ? { id, title, rows, updated_at: null } : null;
}

/** Reads the three rankings. A row needs an id, a name, an overall error rate and at least one language. */
const MAX_SYSTEMS = 1000;

export function parseDais(payload: string): Board[] {
  const elements = findFlightElementProps(parseFlightRecords(payload), (props) => Array.isArray(record(props.initialData)?.results) || record(props.criticalErrors) !== null);
  const data = elements.map((props) => record(props.initialData)).find((value) => Array.isArray(value?.results));
  if (!data || !Array.isArray(data.systems) || data.systems.length > MAX_SYSTEMS) return [];
  const names = new Map(data.systems.flatMap((raw): Array<[string, string]> => {
    const system = record(raw);
    const name = text(system?.name);
    return typeof system?.id === "string" && ID_PATTERN.test(system.id) && name ? [[system.id, name]] : [];
  }));
  const extra = elements.find((props) => record(props.criticalErrors));
  const cells = record(extra?.criticalErrors)?.cells;
  const version = text(record(extra?.versions)?.latest);
  const title = version ? `DAIS ${version}` : null;
  const results = data.results as unknown[];
  return [
    boardOf("transcription", title, names, metricRates(results, ["wer", "cer"], "dual", "primary")),
    boardOf("semantic", title, names, semanticRates(Array.isArray(cells) ? cells : [])),
    boardOf("diarization", title, names, metricRates(results, ["der"], "mono", "der")),
  ].filter((board) => board !== null);
}

const rate: LeaderboardSpec["formatScore"] = (value, lang) => formatPercent(value, lang, 2);

export const DAIS_SPEC: LeaderboardSpec = {
  formatScore: rate,
  // An error rate fills the bar with what was right.
  bar: (score) => Math.max(0, 1 - score),
  columns: [
    { key: "average_rank", format: (value, lang) => formatNumber(value, lang, 2) },
    { key: "languages", format: (value, lang) => formatNumber(value, lang, 0) },
    { key: "en", format: rate },
    { key: "fr", format: rate },
  ],
  sourceOrder: true,
};
