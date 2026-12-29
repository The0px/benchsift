import { catalogSlug } from "./catalog-slug";
import { formatNumber, formatPercent } from "./format";
import { cellText } from "./html-text";
import { record, type Board, type BoardRow, type Json, type LeaderboardSpec } from "./leaderboard-data";

/*
 * The Hugging Face Open TTS Leaderboard (text to speech), read from the public
 * Gradio API of its Space: the result dataset behind it is private and the
 * Space's configuration carries empty tables. Generated speech is transcribed
 * and compared with the text: a board ranks the models of one language by that
 * error rate, in the model's own voice or in a cloned one. Three more boards
 * rank the delay before the first sound, one per hardware.
 */

export const OPEN_TTS_SOURCE_URL = "https://huggingface.co/spaces/hf-audio/open_tts_leaderboard";

export const OPEN_TTS_VOICES = ["fixed", "cloning"] as const;
type OpenTtsVoice = (typeof OPEN_TTS_VOICES)[number];
const STREAMING = "streaming";
export const OPEN_TTS_HARDWARE = ["A100", "H200", "CPU"] as const;

/** The board the page opens on, and the one whose rates the catalogue keeps. */
export const OPEN_TTS_MAIN_BOARD = "fixed-english";
const ENGLISH = "english";

const ID_PATTERN = /^([\w.-]+)\/([\w.-]+)(?: \([^()]{1,80}\))?$/;
const MAX_ID_LENGTH = 140;
const MAX_LANGUAGES = 80;
const LANGUAGE_PATTERN = /^[a-z][a-z-]{0,31}$/;
const FLAG = /[\u{1F1E6}-\u{1F1FF}]{2}/u;

/** A published figure. The source writes a missing one as NaN, read as null. */
function figure(cell: unknown): number | null {
  return typeof cell === "number" && Number.isFinite(cell) && cell >= 0 ? cell : null;
}

/** A percentage with two decimals as a fraction, without the binary tail a division leaves. */
const fraction = (value: number) => Math.round(value * 1e4) / 1e6;

/** A component's value, which the API returns bare or wrapped in an update. */
function outputValue(output: unknown): unknown {
  const wrapped = record(output);
  return wrapped && "value" in wrapped ? wrapped.value : output;
}

/**
 * The outputs of a call, from the event stream the API answers with; null when
 * the call failed or never completed. Python writes a missing number as a bare
 * NaN, which JSON does not have: outside a string it reads as null.
 */
const isWordChar = (char: string | undefined) => char !== undefined && /\w/.test(char);

/** A bare NaN outside a string becomes null, in one pass over the text. */
function nanAsNull(json: string): string {
  let out = "";
  let from = 0;
  let inString = false;
  for (let i = 0; i < json.length; i++) {
    const char = json[i];
    if (inString) {
      if (char === "\\") i++;
      else if (char === '"') inString = false;
    } else if (char === '"') {
      inString = true;
    } else if (char === "N" && json.startsWith("NaN", i) && !isWordChar(json[i - 1]) && !isWordChar(json[i + 3])) {
      out += `${json.slice(from, i)}null`;
      from = i + 3;
      i += 2;
    }
  }
  return out + json.slice(from);
}

export function parseGradioEvents(stream: string): unknown[] | null {
  const event = stream.replace(/\r\n/g, "\n").split("\n\n").find((block) => /^event: complete$/m.test(block));
  const data = event?.split("\n").find((line) => line.startsWith("data: "))?.slice(6);
  if (!data) return null;
  try {
    const outputs: unknown = JSON.parse(nanAsNull(data));
    return Array.isArray(outputs) ? outputs : null;
  } catch {
    return null;
  }
}

interface OpenTtsConfig {
  /** Day of the version the Space serves, e.g. "2026-12-23". */
  updated_on: string | null;
  /** The languages one can tick, flag included: what a call sends back. */
  languages: string[];
  datasets: string[];
  /** Upper end of the size filter: a call that sends it filters nothing out. */
  max_size: number | null;
}

/** What the Space's configuration says a call may ask for. */
export function parseOpenTtsConfig(config: unknown): OpenTtsConfig {
  const components = record(config)?.components;
  const props = (type: string, label: RegExp): Json | undefined =>
    (Array.isArray(components) ? components : [])
      .flatMap((component) => {
        const own = record(record(component)?.props);
        return own && record(component)?.type === type && typeof own.label === "string" && label.test(own.label) ? [own] : [];
      })[0];
  const choices = (found: Json | undefined): Array<[label: string, value: string]> =>
    (Array.isArray(found?.choices) ? found.choices : []).flatMap((choice) =>
      Array.isArray(choice) && typeof choice[0] === "string" && typeof choice[1] === "string" ? [[choice[0], choice[1]] as [string, string]] : []);
  // The menu opens on "Latest results", then dates every version, the last one first.
  const day = choices(props("dropdown", /results version/i))
    .map(([label]) => label.match(/^\(v\d[\d.]*\s*·\s*(\d{2})-(\d{2})-(\d{4})\)/))
    .find((found) => found !== null);
  const updated_on = day ? `${day[3]}-${day[2]}-${day[1]}` : null;
  return {
    updated_on: updated_on && Number.isFinite(Date.parse(updated_on)) ? updated_on : null,
    languages: choices(props("checkboxgroup", /^languages$/i)).map(([, value]) => value).slice(0, MAX_LANGUAGES),
    datasets: choices(props("checkboxgroup", /^datasets$/i)).map(([, value]) => value),
    max_size: figure(props("slider", /size/i)?.maximum),
  };
}

/** The models the source's footnotes say ran on a processor, whose speed compares with no graphics card's. */
function processorModels(outputs: readonly unknown[]): Set<string> {
  const notes = outputs.map(outputValue).filter((value): value is string => typeof value === "string" && /^[⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(value));
  return new Set(notes.flatMap((value) => value.split(/\n{2,}/)).filter((note) => note.length <= 600).flatMap((note) => {
    const read = note.trim().match(/^[⁰¹²³⁴⁵⁶⁷⁸⁹]+\s+(\S+\/\S+(?: \([^()]+\))?)\s+—\s+([\s\S]+)$/);
    return read && /\bCPU\b/.test(read[2]) ? [read[1]] : [];
  }));
}

type TableModel = Pick<BoardRow, "id" | "name" | "organisation" | "url">;

/** Reads the model cell: a link, then badges and a footnote mark that are not part of the name. */
function parseModel(cell: unknown): TableModel | null {
  if (typeof cell !== "string" || cell.length > 4_000) return null;
  const id = cellText(cell.match(/<a\b[^>]*>([\s\S]*?)<\/a>/i)?.[1] ?? cell.split(/<(?:span|sup)\b/i)[0]);
  const named = id.length <= MAX_ID_LENGTH ? id.match(ID_PATTERN) : null;
  if (!named) return null;
  // What stands in brackets tells two voices, checkpoints or engines of one repository apart.
  return { id, name: id.slice(id.indexOf("/") + 1), organisation: named[1], url: `https://huggingface.co/${named[1]}/${named[2]}` };
}

/** The table among a call's outputs, its columns found by what their header says. */
function readTable(outputs: readonly unknown[]) {
  const table = outputs.map(outputValue).map(record).find((value) => Array.isArray(value?.headers) && Array.isArray(value.data));
  const headers = (table?.headers as unknown[] | undefined ?? []).map((header) => (typeof header === "string" ? cellText(header) : ""));
  const at = (pattern: RegExp) => headers.findIndex((header) => pattern.test(header));
  const model = at(/^model$/i);
  const seen = new Set<string>();
  const rows = (model < 0 ? [] : (table!.data as unknown[])).flatMap((cells) => {
    const named = Array.isArray(cells) ? parseModel(cells[model]) : null;
    if (!named || seen.has(named.id.toLowerCase())) return [];
    seen.add(named.id.toLowerCase());
    return [{ model: named, cells: cells as unknown[] }];
  });
  return { headers, at, rows };
}

/** Lowest first; two equal figures share a rank, as the source orders them on decimals it does not publish. */
function ranked(rows: ReadonlyArray<Omit<BoardRow, "rank">>): BoardRow[] {
  const ordered = [...rows].sort((a, b) => a.score - b.score);
  let rank = 0;
  return ordered.map((row, index) => {
    if (index === 0 || row.score !== ordered[index - 1].score) rank = index + 1;
    return { ...row, rank };
  });
}

/**
 * One board per language of a voice. `all` is the source's table with every
 * language ticked, `english` the one with English alone: speed, likeness and
 * naturalness are averages over the languages ticked, so the English board
 * takes its own and the others say theirs cover all the languages of a model.
 */
export function parseOpenTtsVoice(
  voice: OpenTtsVoice,
  all: readonly unknown[],
  english: readonly unknown[],
  config: Pick<OpenTtsConfig, "languages" | "updated_on">,
): Board[] {
  const names = new Map(config.languages.flatMap((label) => {
    const flag = label.match(FLAG)?.[0];
    const title = label.replace(FLAG, "").trim();
    const key = catalogSlug(title);
    return flag && LANGUAGE_PATTERN.test(key) ? [[flag, { key, title }] as const] : [];
  }));
  const table = readTable(all);
  const alone = readTable(english);
  const onProcessor = processorModels(all);
  const measures = ({ at }: typeof table) => ({ rtfx: at(/\bRTFx\b/), similarity: at(/\bSIM\b/), naturalness: at(/^UTMOS\b/), parameters: at(/^Size \(B\)$/i) });
  const [columns, own] = [measures(table), measures(alone)];
  const englishCells = new Map(alone.rows.map(({ model, cells }) => [model.id, cells]));

  return table.headers.flatMap((header, index): Board[] => {
    const language = names.get(header.match(/^(\S+)\s+(?:WER|CER)\b/)?.[1] ?? "");
    if (!language) return [];
    const rows = table.rows.flatMap(({ model, cells }): Array<Omit<BoardRow, "rank">> => {
      const rate = figure(cells[index]);
      if (rate === null) return [];
      const alike = englishCells.get(model.id) ?? [];
      const percent = (value: number | null) => (value === null ? null : fraction(value));
      return [{
        ...model,
        score: fraction(rate),
        interval: null,
        cost_usd: null,
        values: {
          parameters: figure(cells[columns.parameters]),
          ...(language.key === ENGLISH
            ? { similarity: percent(figure(alike[own.similarity])), naturalness: figure(alike[own.naturalness]), rtfx: figure(alike[own.rtfx]) }
            : { similarity_all: percent(figure(cells[columns.similarity])), rtfx_all: figure(cells[columns.rtfx]) }),
        },
        note: onProcessor.has(model.id) ? "cpu" : null,
      }];
    });
    return rows.length ? [{ id: `${voice}-${language.key}`, group: voice, title: language.title, rows: ranked(rows), updated_at: config.updated_on }] : [];
  });
}

/** The delay before the first sound on one hardware, ranked by its 95th percentile as on the source. */
export function parseOpenTtsStreaming(hardware: string, outputs: readonly unknown[], config: Pick<OpenTtsConfig, "updated_on">): Board[] {
  const { at, rows: read } = readTable(outputs);
  const columns = { p95: at(/^TTFA p95\b/i), median: at(/^TTFA p50\b/i), rtfx: at(/\bRTFx\b/), parameters: at(/^Size \(B\)$/i) };
  const rows = read.flatMap(({ model, cells }): Array<Omit<BoardRow, "rank">> => {
    const score = figure(cells[columns.p95]);
    if (score === null) return [];
    return [{
      ...model,
      score,
      interval: null,
      cost_usd: null,
      values: { parameters: figure(cells[columns.parameters]), median: figure(cells[columns.median]), rtfx: figure(cells[columns.rtfx]) },
      note: null,
    }];
  });
  return rows.length ? [{ id: `${STREAMING}-${hardware.toLowerCase()}`, group: STREAMING, title: hardware, rows: ranked(rows), updated_at: config.updated_on }] : [];
}

const milliseconds = (value: number, lang: Parameters<LeaderboardSpec["formatScore"]>[1]) => `${formatNumber(value, lang, value < 100 ? 1 : 0)} ms`;

export const OPEN_TTS_SPEC: LeaderboardSpec = {
  formatScore: (score, lang, board) => (board?.group === STREAMING ? milliseconds(score, lang) : formatPercent(score, lang, 2)),
  // An error rate fills the bar with what was right, a delay with how close it comes to the shortest.
  bar: (score, board) => (board.group === STREAMING ? (score > 0 ? board.rows[0].score / score : 1) : Math.max(0, 1 - score)),
  columns: [
    { key: "similarity", format: (value, lang) => formatPercent(value, lang, 1) },
    { key: "similarity_all", format: (value, lang) => formatPercent(value, lang, 1) },
    { key: "naturalness", format: (value, lang) => formatNumber(value, lang, 2) },
    { key: "median", format: milliseconds },
    { key: "rtfx", format: (value, lang) => formatNumber(value, lang, 1) },
    { key: "rtfx_all", format: (value, lang) => formatNumber(value, lang, 1) },
    // In millions: the smallest models of the leaderboard hold about a hundred thousand.
    { key: "parameters", format: (value, lang) => formatNumber(value * 1000, lang, value < 0.01 ? 1 : 0) },
  ],
  sourceOrder: true,
};
