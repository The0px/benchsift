/* Plain text read from a server-rendered page, for parsers of external HTML. */

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—" };

function codePoint(value: number, entity: string): string {
  return Number.isInteger(value) && value > 0 && value <= 0x10ffff ? String.fromCodePoint(value) : entity;
}

const MAX_CELL_LENGTH = 20_000;

/** Text outside angle brackets; the brackets themselves never reach the result. */
function textOutsideTags(html: string): string {
  if (html.length > MAX_CELL_LENGTH) html = html.slice(0, MAX_CELL_LENGTH);
  let text = "";
  let inTag = false;
  for (const char of html) {
    if (char === "<") inTag = true;
    else if (char === ">") inTag = false;
    else if (!inTag) text += char;
  }
  return text;
}

/**
 * Plain text of a table cell. Markup is dropped, and so is any angle bracket
 * an entity decodes to: a cell holds a model name or a figure, never markup.
 */
export function cellText(html: string): string {
  return textOutsideTags(html)
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, code: string) => {
      if (code.startsWith("#x") || code.startsWith("#X")) return codePoint(Number.parseInt(code.slice(2), 16), entity);
      if (code.startsWith("#")) return codePoint(Number(code.slice(1)), entity);
      return ENTITIES[code.toLowerCase()] ?? entity;
    })
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
