import { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import { isCatalogueModelKind, type CatalogueModelKind } from "@/lib/model-kind";

const MAX_COMPARE = 4;
const STORAGE_KEY = "compare-models";
const KIND_STORAGE_KEY = "compare-kind";

type CompareChange = {
  id: number;
  type: "add" | "remove" | "clear";
  slug?: string;
};

interface CompareCtx {
  selected: string[];
  /**
   * The kind of the compared models: models of different kinds share no
   * measure, so the first one chosen sets what may join it. Null while the
   * comparison is empty, or for a selection stored before kinds were kept.
   */
  kind: CatalogueModelKind | null;
  toggle: (slug: string, kind: CatalogueModelKind) => void;
  replace: (slugs: string[], kind?: CatalogueModelKind | null) => void;
  clear: () => void;
  isSelected: (slug: string) => boolean;
  /** Whether a model of this kind may join the current selection. */
  accepts: (kind: CatalogueModelKind) => boolean;
  isFull: boolean;
  lastChange: CompareChange | null;
}

const CompareContext = createContext<CompareCtx>({
  selected: [],
  kind: null,
  toggle: () => {},
  replace: () => {},
  clear: () => {},
  isSelected: () => false,
  accepts: () => true,
  isFull: false,
  lastChange: null,
});

interface CompareState {
  selected: string[];
  kind: CatalogueModelKind | null;
  lastChange: CompareChange | null;
}

function normalizeSelected(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return [...new Set(
    value
      .filter((slug): slug is string => typeof slug === "string")
      .map((slug) => slug.trim())
      .filter(Boolean),
  )].slice(0, MAX_COMPARE);
}

function persistSelected(selected: string[], kind: CatalogueModelKind | null) {
  try {
    if (selected.length === 0) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(selected));
    if (selected.length === 0 || !kind) localStorage.removeItem(KIND_STORAGE_KEY);
    else localStorage.setItem(KIND_STORAGE_KEY, kind);
  } catch {
    // Storage can be unavailable in private or hardened browsing contexts.
    // Comparison still works for the current session.
  }
}

function sameSelection(left: string[], right: string[]) {
  return left.length === right.length && left.every((slug, index) => slug === right[index]);
}

export function CompareProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<CompareState>({ selected: [], kind: null, lastChange: null });

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (stored) {
        const selected = normalizeSelected(JSON.parse(stored));
        const storedKind = localStorage.getItem(KIND_STORAGE_KEY);
        const kind = selected.length && isCatalogueModelKind(storedKind) ? storedKind : null;
        setState({ selected, kind, lastChange: null });
        persistSelected(selected, kind);
      }
    } catch {
      // Remove malformed persisted JSON; storage failures remain best-effort.
      persistSelected([], null);
    }
  }, []);

  const toggle = useCallback((slug: string, kind: CatalogueModelKind) => {
    setState((prevState) => {
      const selected = prevState.selected;
      const exists = selected.includes(slug);
      const allowed = selected.length === 0 || prevState.kind === null || prevState.kind === kind;
      const next = exists
        ? selected.filter((s) => s !== slug)
        : selected.length < MAX_COMPARE && allowed
        ? [...selected, slug]
        : selected;

      if (next === selected) return prevState;

      const nextKind = next.length === 0 ? null : exists ? prevState.kind : prevState.kind ?? kind;
      persistSelected(next, nextKind);
      return {
        selected: next,
        kind: nextKind,
        lastChange: {
          id: Date.now(),
          type: exists ? "remove" : "add",
          slug,
        },
      };
    });
  }, []);

  const replace = useCallback((slugs: string[], kind?: CatalogueModelKind | null) => {
    const next = normalizeSelected(slugs);
    setState((prevState) => {
      const nextKind = next.length === 0 ? null : kind === undefined ? prevState.kind : kind;
      if (sameSelection(prevState.selected, next)) {
        if (prevState.kind === nextKind) return prevState;
        persistSelected(next, nextKind);
        return { ...prevState, kind: nextKind };
      }

      const added = next.find((slug) => !prevState.selected.includes(slug));
      const removed = prevState.selected.find((slug) => !next.includes(slug));
      persistSelected(next, nextKind);

      return {
        selected: next,
        kind: nextKind,
        lastChange: {
          id: Date.now(),
          type: added ? "add" : next.length === 0 ? "clear" : "remove",
          slug: added ?? removed,
        },
      };
    });
  }, []);

  const clear = useCallback(() => {
    setState({
      selected: [],
      kind: null,
      lastChange: { id: Date.now(), type: "clear" },
    });
    persistSelected([], null);
  }, []);

  const selected = state.selected;
  const kind = state.kind;
  const lastChange = state.lastChange;

  const value = useMemo(
    () => ({
      selected,
      kind,
      toggle,
      replace,
      clear,
      isSelected: (s: string) => selected.includes(s),
      accepts: (candidate: CatalogueModelKind) => selected.length === 0 || kind === null || kind === candidate,
      isFull: selected.length >= MAX_COMPARE,
      lastChange,
    }),
    [selected, kind, toggle, replace, clear, lastChange]
  );

  return (
    <CompareContext.Provider value={value}>
      {children}
    </CompareContext.Provider>
  );
}

export function useCompare() {
  return useContext(CompareContext);
}
