import { useEffect, useRef, useState } from "react";
import {
  catalogStateFromSearch,
  sameCatalogSearch,
  searchFromCatalogState,
  type CatalogSearch,
  type CatalogState,
} from "@/lib/catalog-search";

const URL_QUERY_DELAY_MS = 300;

/**
 * Catalogue controls mirrored in the URL. Typing waits briefly before writing
 * the query; any other change is written at once with history replacement,
 * and an external URL change (such as a link back to "/") resets the controls.
 */
export function useCatalogState(search: CatalogSearch, onSearchChange: (search: CatalogSearch) => void) {
  const [state, setState] = useState<CatalogState>(() => catalogStateFromSearch(search));
  const [urlQuery, setUrlQuery] = useState(state.query);
  const written = useRef(search);

  useEffect(() => {
    if (sameCatalogSearch(search, written.current)) return;
    written.current = search;
    const next = catalogStateFromSearch(search);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(next);
    setUrlQuery(next.query);
  }, [search]);

  useEffect(() => {
    const timer = window.setTimeout(() => setUrlQuery(state.query), URL_QUERY_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [state.query]);

  useEffect(() => {
    const next = searchFromCatalogState({ ...state, query: urlQuery });
    if (sameCatalogSearch(next, written.current)) return;
    written.current = next;
    onSearchChange(next);
    // `state.query` is written through the debounced `urlQuery` instead.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlQuery, state.ranking, state.provider, state.weights, onSearchChange]);

  function update<K extends keyof CatalogState>(key: K, value: CatalogState[K]) {
    setState((current) => ({ ...current, [key]: value }));
  }

  /** Clears the filters; the filter sheet also restores the default ranking, the results bar the search. */
  function resetFilters({ query = false, ordering = false }: { query?: boolean; ordering?: boolean } = {}) {
    setState((current) => ({
      ...current,
      query: query ? "" : current.query,
      provider: "all",
      weights: "all",
      ranking: ordering ? "intelligence" : current.ranking,
    }));
  }

  const activeFilterCount = [state.provider, state.weights].filter((value) => value !== "all").length;

  return { state, update, resetFilters, activeFilterCount };
}
