interface HtmlElement {
  attributes: string;
  inner: string;
}

const asciiLower = (text: string) => text.replace(/[A-Z]+/g, (letters) => letters.toLowerCase());

/**
 * The elements of one tag, in order, read in a single pass: a page of opening
 * tags that never close costs a lazy regular expression the square of its length.
 * Nested elements of the same tag are not supported, as with such an expression.
 */
export function htmlElements(html: string, tag: string, limit = 5000): HtmlElement[] {
  const source = asciiLower(html);
  const open = `<${tag}`;
  const close = `</${tag}>`;
  const found: HtmlElement[] = [];
  let from = 0;
  while (found.length < limit) {
    const start = source.indexOf(open, from);
    if (start < 0) break;
    const after = source[start + open.length];
    if (after !== ">" && after !== " " && after !== "\n" && after !== "\t" && after !== "\r") {
      from = start + open.length;
      continue;
    }
    const tagEnd = source.indexOf(">", start);
    if (tagEnd < 0) break;
    const end = source.indexOf(close, tagEnd);
    if (end < 0) break;
    found.push({ attributes: html.slice(start + open.length, tagEnd), inner: html.slice(tagEnd + 1, end) });
    from = end + close.length;
  }
  return found;
}
