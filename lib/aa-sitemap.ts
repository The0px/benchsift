/** Artificial Analysis routes under /models/ that are not model detail pages. */
const EXCLUDED_SLUGS = new Set([
  "comparisons", "compare", "creators",
  "multilingual", "open-source", "capabilities", "multimodal",
  "caching", "recommend", "leaderboard", "ranking", "benchmark", "releases",
]);

export function isSafeModelSlug(slug: string): boolean {
  return /^[a-z0-9][a-z0-9._-]{1,119}$/.test(slug) && !EXCLUDED_SLUGS.has(slug);
}

/** Match complete model locations, never a prefix of a creator or help page. */
export function extractAAModelSitemapSlugs(xml: string): string[] {
  const slugs = new Set<string>();
  for (const [, location] of xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)) {
    const slug = /^https:\/\/artificialanalysis\.ai\/models\/([a-z0-9][a-z0-9._-]{2,119})\/?$/
      .exec(location)?.[1];
    if (slug && isSafeModelSlug(slug)) slugs.add(slug);
  }
  return [...slugs];
}
