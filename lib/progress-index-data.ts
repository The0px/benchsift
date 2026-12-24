import { findFlightElementProps, parseFlightRecords } from "./aa-flight";
import { formatDate, formatNumber } from "./format";
import { barWithinBoard, finite, rankByScore, record, text, uniqueRows, type Board, type BoardRow, type LeaderboardSpec } from "./leaderboard-data";

/*
 * Artificial Analysis Progress Index: every language model it measured since
 * 2022 on one scale, fitted by item response theory over its current and
 * retired evaluations. The page sends one record per configuration.
 */

export const PROGRESS_INDEX_SOURCE_URL = "https://artificialanalysis.ai/evaluations/artificial-analysis-progress-index";

/** The catalogue key of the index, by board id. Written for the BenchSift score. */
export const PROGRESS_INDEX_EVALUATION_KEYS = { v1: "aa_progress_index" } as const;

const SLUG_PATTERN = /^[a-z0-9][a-z0-9._-]{0,119}$/;

/** Reads the models. A row needs a slug, a name and an index; the source gives no rank, so rows are ordered by index. */
export function parseProgressIndex(payload: string): Board[] {
  const [props] = findFlightElementProps(parseFlightRecords(payload), ({ models }) =>
    Array.isArray(models) && models.some((model) => record(model)?.progressIndex !== undefined));
  if (!props) return [];
  const rows = (props.models as unknown[]).flatMap((raw): Array<Omit<BoardRow, "rank">> => {
    const model = record(raw);
    const slug = typeof model?.slug === "string" && SLUG_PATTERN.test(model.slug) ? model.slug : null;
    const name = text(model?.name);
    const score = finite(model?.progressIndex);
    if (!slug || !name || score === null) return [];
    const released = typeof model?.releaseDate === "string" ? Date.parse(model.releaseDate) : Number.NaN;
    return [{
      id: slug,
      name,
      organisation: text(record(model?.creator)?.name),
      score,
      interval: null,
      cost_usd: null,
      values: { released: Number.isFinite(released) ? released : null },
      note: null,
      url: null,
    }];
  });
  return rows.length ? [{ id: "v1", rows: rankByScore(uniqueRows(rows)), updated_at: null }] : [];
}

export const PROGRESS_INDEX_SPEC: LeaderboardSpec = {
  formatScore: (score, lang) => formatNumber(score, lang, 1),
  bar: barWithinBoard,
  columns: [{ key: "released", format: (value, lang) => formatDate(new Date(value).toISOString(), lang) }],
};
