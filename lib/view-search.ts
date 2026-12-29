// Ce que l'adresse d'une page porte de sa vue : la recherche, un choix, un sens de tri.
// Une valeur par défaut ou inconnue n'y figure pas, pour qu'une vue n'ait qu'une adresse.

import type { SortDirection } from "./model-grid-logic";

const MAX_QUERY_LENGTH = 80;

/** The search box of a page, bounded since it comes from the address. */
export function searchQuery(raw: unknown): string | undefined {
  const q = typeof raw === "string" ? raw.trim().slice(0, MAX_QUERY_LENGTH) : "";
  return q || undefined;
}

/** One of a page's choices; the default and anything unknown are left out. */
export function searchChoice<const T extends string, const D extends T>(raw: unknown, values: readonly T[], fallback: D): Exclude<T, D> | undefined {
  return typeof raw === "string" && raw !== fallback && (values as readonly string[]).includes(raw) ? (raw as Exclude<T, D>) : undefined;
}

/** A sort direction, kept only when it is not the default one of the sorted column. */
export function searchDirection(raw: unknown, fallback: SortDirection): SortDirection | undefined {
  return (raw === "asc" || raw === "desc") && raw !== fallback ? raw : undefined;
}

/** Drops what is undefined, so a default never shows in the address. */
export function compactSearch<T extends object>(search: T): T {
  return Object.fromEntries(Object.entries(search).filter(([, value]) => value !== undefined)) as T;
}
