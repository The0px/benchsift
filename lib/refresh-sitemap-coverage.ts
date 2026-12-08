const CORE_AA_COUNTS = ["apiModels", "mediaModels", "sitemapSlugs", "apiModelsInSitemap"] as const;
const MIN_PRIOR_COVERAGE = 0.9;

type CoreAACounts = Record<(typeof CORE_AA_COUNTS)[number], number>;
type Coverage = "accept" | "degraded" | "reject";

/** Keep the usual coverage check, with a narrow exception for an isolated missing page. */
export function checkPartialSitemapCoverage(
  built: number,
  expected: number,
  current: CoreAACounts,
  previous: Record<string, number> | undefined,
): Coverage {
  if (built >= expected * 0.5) return "accept";

  // A snapshot from a prior cron (not the API-only cold-start cache) supplies
  // a baseline. Core sources must still be close to that baseline. The
  // caller's history merge preserves the old row if the missing model had one.
  if (built !== 0 || expected !== 1 || !previous) return "reject";
  const coreHealthy = CORE_AA_COUNTS.every((key) => {
    const baseline = previous[key];
    return Number.isFinite(baseline) && baseline > 0
      && current[key] >= baseline * MIN_PRIOR_COVERAGE;
  });
  return coreHealthy ? "degraded" : "reject";
}
