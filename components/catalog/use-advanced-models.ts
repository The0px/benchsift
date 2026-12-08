import { useEffect, useState } from "react";
import type { LLMModel } from "@/lib/model-types";
import { collapseReasoningVariants } from "@/lib/model-reasoning";
import { fetchModels } from "@/lib/server-fns";

/**
 * The full catalogue is heavier than the ranking, so it loads the first time
 * Advanced mode opens and is kept for the rest of the visit.
 */
/** The one request of a visit, shared by whoever asks first, and what it brought back. */
let shared: Promise<LLMModel[]> | null = null;
let kept: LLMModel[] | null = null;
const load = () => (shared ??= fetchModels().then(
  (loaded) => (kept = collapseReasoningVariants(loaded)),
  (error) => { shared = null; throw error; },
));

/** Starts the load as soon as a visitor reaches for Advanced, so the table is there when the mode changes. */
export function preloadAdvancedModels(): void {
  void load().catch(() => undefined);
}

export function useAdvancedModels(enabled: boolean) {
  const [loaded, setModels] = useState<LLMModel[] | null>(null);
  // Already here when the visitor reached for Advanced first: the table is in the very render that asks for it.
  const models = loaded ?? (enabled ? kept : null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled || models) return;
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    load()
      .then((all) => {
        if (!cancelled) setModels(all);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, models, attempt]);

  function retry() {
    setAttempt((value) => value + 1);
  }

  return { models, loading, failed, retry };
}
