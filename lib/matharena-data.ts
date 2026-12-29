import { formatPercent } from "./format";
import { byRank, text, uniqueRows, type BoardRow, type LeaderboardData, type LeaderboardSpec } from "./leaderboard-data";
import { htmlElements } from "./html-elements";

/*
 * MathArena (ETH Zurich) prints its overall ranking as one HTML table: a row
 * per model with its expected performance over the site's maths competitions,
 * the interval around it and what a problem is expected to cost.
 */

export const MATHARENA_SOURCE_URL = "https://matharena.ai/models";

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'", nbsp: " " };

/** The text of a cell: tags dropped, the few entities a name can hold decoded. */
function cellText(html: string): string {
  return html.slice(0, 4000).replace(/<[^>]*>/g, " ").replace(/&(amp|lt|gt|quot|#39|apos|nbsp);/g, (_, name: string) => ENTITIES[name]).replace(/\s+/g, " ").trim();
}

function number(value: string | undefined): number | null {
  const parsed = value === undefined ? Number.NaN : Number(value.replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Reads the table. A row needs a name, a rank and an expected performance:
 * the systems the site lists without a figure are skipped.
 */
export function parseMathArena(html: string): LeaderboardData {
  const rows: BoardRow[] = [];
  for (const { attributes, inner } of htmlElements(html, "tr")) {
    if (!attributes.startsWith(' class="model-row"')) continue;
    const cells = htmlElements(inner, "td", 40).map((cell) => cellText(cell.inner));
    if (cells.length < 5) continue;
    const name = text(cells[1]);
    const rank = /^\d+$/.test(cells[0]) ? Number(cells[0]) : null;
    const performance = number(/^(\d+(?:\.\d+)?)%/.exec(cells[3])?.[1]);
    if (!name || rank === null || rank < 1 || performance === null || performance > 100) continue;
    const margin = number(/±\s*(\d+(?:\.\d+)?)%/.exec(cells[3])?.[1]);
    const path = /data-href="(\/models\/[A-Za-z0-9._-]+)"/.exec(attributes)?.[1];
    const score = performance / 100;
    rows.push({
      id: path?.slice("/models/".length) ?? name,
      name,
      organisation: text(cells[2]),
      rank,
      score,
      interval: margin !== null ? [Math.max(0, score - margin / 100), Math.min(1, score + margin / 100)] : null,
      cost_usd: number(/^\$\s*([\d,]+(?:\.\d+)?)/.exec(cells[4])?.[1]),
      values: {},
      note: null,
      url: path ? `https://matharena.ai${path}` : null,
    });
  }
  if (!rows.length) return { boards: [] };
  return { boards: [{ id: "overall", rows: uniqueRows(rows).sort(byRank), updated_at: null }] };
}

export const MATHARENA_SPEC: LeaderboardSpec = {
  formatScore: (score, lang) => formatPercent(score, lang),
  bar: (score) => score,
  columns: [],
};
