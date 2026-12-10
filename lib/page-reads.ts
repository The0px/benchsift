/*
 * Remembers what reading a page gave, by slug, and says when each page is due
 * again: after half to all of `maxAgeMs`, the share set by the slug, so pages
 * read together fall due across several refreshes rather than all at once. A
 * failed read is not recorded: the previous one stays, and the page stays due.
 */
export interface PageReads<T> {
  due(slug: string, now: number): boolean;
  /** Records a read; null (a failed read) records nothing. */
  record(slug: string, value: T | null, now: number): void;
  get(slug: string): T | undefined;
  /** Forgets every page not in `slugs`. */
  keepOnly(slugs: Iterable<string>): void;
}

/** A stable number in [0, 1) for a slug (FNV-1a). */
export function slugFraction(slug: string): number {
  let hash = 2166136261;
  for (let i = 0; i < slug.length; i++) hash = Math.imul(hash ^ slug.charCodeAt(i), 16777619);
  return (hash >>> 0) / 4294967296;
}

export function createPageReads<T>(maxAgeMs: number): PageReads<T> {
  const reads = new Map<string, { at: number; value: T }>();
  return {
    due(slug, now) {
      const read = reads.get(slug);
      return !read || now - read.at >= maxAgeMs * (0.5 + slugFraction(slug) / 2);
    },
    record(slug, value, now) {
      if (value !== null) reads.set(slug, { at: now, value });
    },
    get(slug) {
      return reads.get(slug)?.value;
    },
    keepOnly(slugs) {
      const keep = new Set(slugs);
      for (const slug of reads.keys()) if (!keep.has(slug)) reads.delete(slug);
    },
  };
}
