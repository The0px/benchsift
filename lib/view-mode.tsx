import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { changeDetail } from "./motion-detail";

/*
 * How much the whole site shows. Normal is the simple reading, for a visitor
 * who is not technical: the figures most people look for, in plain rows.
 * Advanced adds every benchmark, specification and control. The choice is
 * kept in a functional cookie so the server renders the page the visitor
 * asked for, and is written on <html> (`data-view-mode`) so the stylesheet
 * can leave out what a mode does not show (`.advanced-only`, `.normal-only`)
 * while it stays in the document for search engines.
 */

export type ViewMode = "normal" | "advanced";

export const VIEW_MODE_COOKIE = "benchsift_view";
/** Where the home catalogue kept the mode before it applied to the whole site. */
const LEGACY_STORAGE_KEY = "benchsift-model-view-mode";

export function parseViewMode(value: unknown): ViewMode {
  return value === "advanced" ? "advanced" : "normal";
}

interface ViewModeCtx {
  mode: ViewMode;
  /** What the visitor last asked for: the control shows it at once, the page follows (lib/motion-detail.ts). */
  choice: ViewMode;
  advanced: boolean;
  setMode: (mode: ViewMode) => void;
}

const ViewModeContext = createContext<ViewModeCtx>({ mode: "normal", choice: "normal", advanced: false, setMode: () => {} });

function remember(mode: ViewMode) {
  document.documentElement.dataset.viewMode = mode;
  try {
    document.cookie = `${VIEW_MODE_COOKIE}=${mode};path=/;max-age=31536000;SameSite=Lax`;
  } catch {
    // The choice still applies to this visit.
  }
}

export function ViewModeProvider({ initialMode = "normal", children }: { initialMode?: ViewMode; children: React.ReactNode }) {
  const [mode, setModeState] = useState<ViewMode>(initialMode);
  const [choice, setChoice] = useState<ViewMode>(initialMode);

  // A visitor who chose Advanced on the home page before the mode had a cookie keeps it.
  useEffect(() => {
    try {
      const stored = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (stored === null) return;
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      if ((stored === "advanced" || stored === "nerd") && !document.cookie.includes(`${VIEW_MODE_COOKIE}=`)) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setModeState("advanced");
        setChoice("advanced");
        remember("advanced");
      }
    } catch {
      // Normal mode stays available when storage is blocked.
    }
  }, []);

  const setMode = useCallback((next: ViewMode) => {
    setChoice(next);
    // The page is the other reading by the end of the update: where things stand can be read before and after.
    changeDetail(() => {
      flushSync(() => setModeState(next));
      remember(next);
    }, next === "advanced");
  }, []);

  const value = useMemo(() => ({ mode, choice, advanced: mode === "advanced", setMode }), [mode, choice, setMode]);
  return <ViewModeContext.Provider value={value}>{children}</ViewModeContext.Provider>;
}

/** What a page gets ready when a visitor reaches for the other mode, before choosing it. */
const reached = new Set<() => void>();

/** Tells the page a visitor is about to change the level of detail (pointer over the control, or focus in it). */
export function reachForViewMode(): void {
  for (const prepare of reached) prepare();
}

/** Runs `prepare` each time a visitor reaches for the control, while the caller is on the page. */
export function useViewModeReach(prepare: () => void): void {
  useEffect(() => {
    reached.add(prepare);
    return () => { reached.delete(prepare); };
  }, [prepare]);
}

export function useViewMode() {
  return useContext(ViewModeContext);
}
