import type { Element } from "domhandler";
import { findAll, findOne, getParent, prevElementSibling, textContent } from "domutils";
import { parseDocument } from "htmlparser2";
import type { StealthIdentity } from "./model-identity";
import { ANNOUNCED_STEALTH_MODELS, isOpenRouterStealthEntry } from "./openrouter-model-filter";

export function safeOpenRouterModelId(value: string): string | null {
  return /^[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._-]*$/i.test(value) && value.length <= 105
    ? value.toLowerCase() : null;
}

type Nodes = Parameters<typeof findAll>[1];
const elements = (nodes: Nodes, name: string) => findAll((element) => element.name === name, nodes);

export function discoverStealthPageIds(html: string): string[] {
  return [...new Set(elements(parseDocument(html).children, "a").flatMap((link) => link.attribs.href?.replace(/^\//, "") ?? [])
    .filter((id) => /^(stealth|openrouter)\//.test(id) && safeOpenRouterModelId(id)))];
}

/** Read the page's own structured model/FAQ, never related-model cards. */
export function parseStealthPage(html: string, id: string): StealthIdentity | null {
  if (!safeOpenRouterModelId(id)) return null;
  const root = parseDocument(html).children;
  const documents: Record<string, any>[] = [];
  for (const script of elements(root, "script")) {
    if (script.attribs.type !== "application/ld+json") continue;
    try {
      const raw = JSON.parse(textContent(script));
      documents.push(...(Array.isArray(raw) ? raw : [raw]));
    } catch { /* An invalid block is not evidence. */ }
  }
  const url = `https://openrouter.ai/${id}`;
  const model = documents.find((row) => row?.["@type"] === "SoftwareApplication" && row.url === url);
  if (!model || typeof model.name !== "string" || typeof model.description !== "string" ||
    !isOpenRouterStealthEntry({ id, description: model.description })) return null;
  const answers = documents.filter((row) => row?.["@type"] === "FAQPage")
    .flatMap((row) => Array.isArray(row.mainEntity) ? row.mainEntity : [])
    .filter((row) => row?.name === `What model was ${model.name}?`)
    .map((row) => row.acceptedAnswer?.text)
    .filter((text): text is string => typeof text === "string");
  const targets = new Set<string>();
  const isReveal = (text: string) => text.length <= 4000 && /\b(?:revealed (?:to be|as|on .+? as)|has been revealed|was an early (?:testing version|snapshot) of)\b/i.test(text);
  const addTarget = (href: string) => {
    try {
      const link = new URL(href, "https://openrouter.ai");
      if (link.origin !== "https://openrouter.ai" || link.search || link.hash) return;
      const target = safeOpenRouterModelId(link.pathname.slice(1).replace(/\.+$/, "").replace(/:free$/, ""));
      if (target && target !== id && !/^(stealth|openrouter|terms|docs)\//.test(target)) targets.add(target);
    } catch { /* Not a source model URL. */ }
  };
  for (const text of [model.description, ...answers]) {
    if (!isReveal(text)) continue;
    for (const match of text.matchAll(/https:\/\/openrouter\.ai\/[a-z0-9._:/-]+/gi)) addTarget(match[0]);
    for (const match of text.matchAll(/\]\((\/[a-z0-9._/-]+(?::free)?)\)/gi)) addTarget(match[1]);
  }
  // Reveal notices precede this model's hero and can be newer than JSON-LD.
  // Restrict the scope to the header with the exact API ID, never related cards.
  const heading = elements(root, "h1").find((element) => textContent(element).trim() === model.name);
  let hero: Element | null = null;
  for (let parent = heading ? getParent(heading) : null; parent && !hero; parent = getParent(parent)) {
    if ("name" in parent && findOne((element) => element.name === "p", parent.children)) hero = parent;
  }
  const identifier = hero && elements(hero.children, "h3").filter((element) => element.attribs.title === "Model identifier for use in the API");
  const notice = hero && prevElementSibling(hero);
  if (notice && identifier?.map((element) => textContent(element)).join("").trim() === id) {
    for (const paragraph of elements(notice.children, "p")) {
      if (!isReveal(textContent(paragraph))) continue;
      for (const link of elements(paragraph.children, "a")) if (link.attribs.href) addTarget(link.attribs.href);
    }
  }
  return {
    id, name: model.name, sourceUrl: url,
    ...(ANNOUNCED_STEALTH_MODELS[id] ? { announcementUrl: ANNOUNCED_STEALTH_MODELS[id] } : {}),
    listedAt: /^\d{4}-\d{2}-\d{2}$/.test(model.datePublished) && Number.isFinite(Date.parse(model.datePublished)) ? model.datePublished : null,
    firstSeenAt: null,
    ...(targets.size === 1 ? { revealedAs: [...targets][0] } : {}),
  };
}
