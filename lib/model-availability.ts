/**
 * "not_currently_available": Artificial Analysis draws the model with its
 * checkered pattern. "limited_access": its creator opens it by invitation only.
 */
export type ModelAvailabilityStatus = "not_currently_available" | "limited_access";

/** A creator's announcement that explains why a model is closed to the public. */
export type AccessProgram = "fable_suspension" | "openai_voyager" | "anthropic_mythos" | "openai_daybreak" | "google_fairwind";

const ACCESS_PROGRAMS: ReadonlyArray<{
  id: AccessProgram;
  matches: (slug: string) => boolean;
  article: { en: string; fr: string };
  /** Le créateur réserve le modèle à des organisations choisies : son accès est limité. */
  restricts?: true;
}> = [
  {
    id: "fable_suspension",
    matches: (slug) => slug === "claude-fable-5",
    article: {
      en: "https://www.anthropic.com/news/fable-mythos-access",
      fr: "https://www.anthropic.com/news/fable-mythos-access",
    },
  },
  {
    id: "openai_voyager",
    matches: (slug) => /^gpt-ada(?:-|$)/.test(slug),
    restricts: true,
    article: {
      en: "https://openai.com/index/voyager/",
      fr: "https://openai.com/fr-FR/index/voyager/",
    },
  },
  {
    // Anthropic réserve toute la lignée Mythos (Preview, 5, 5.1, 5.2) à des
    // organisations vérifiées par ses programmes d'accès.
    id: "anthropic_mythos",
    matches: (slug) => /^(?:modelsdev-anthropic-)?claude-mythos(?:-|$)/.test(slug),
    article: { en: "https://www.anthropic.com/claude/mythos", fr: "https://www.anthropic.com/claude/mythos" },
    restricts: true,
  },
  {
    // Les modèles -Cyber d'OpenAI ne s'ouvrent qu'aux organisations approuvées de Daybreak.
    id: "openai_daybreak",
    matches: (slug) => /^(?:modelsdev-openai-)?gpt-\d[\d.-]*-cyber(?:-|$)/.test(slug),
    article: { en: "https://openai.com/daybreak/", fr: "https://openai.com/daybreak/" },
    restricts: true,
  },
  {
    // Gemini Titanium : le palier Beacon du programme Fairwind, sur approbation de Google.
    id: "google_fairwind",
    matches: (slug) => /^(?:modelsdev-google-)?gemini-titanium(?:-|$)/.test(slug),
    article: {
      en: "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-titanium-frontier-cyber-defense/",
      fr: "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-titanium-frontier-cyber-defense/",
    },
    restricts: true,
  },
];

export function accessProgram(slug: string): (typeof ACCESS_PROGRAMS)[number] | null {
  return ACCESS_PROGRAMS.find((program) => program.matches(slug)) ?? null;
}

const CHECKERED_PATTERN_MARKERS = [
  '"pattern":"checkered"',
  '\\"pattern\\":\\"checkered\\"',
] as const;

function hasCheckeredPatternAfterUrl(html: string, urlMarker: string): boolean {
  let searchFrom = 0;
  while (searchFrom < html.length) {
    const urlIndex = html.indexOf(urlMarker, searchFrom);
    if (urlIndex < 0) return false;

    const valueEnd = urlIndex + urlMarker.length;
    const nextObjectBoundary = html.slice(valueEnd).search(/[{}]/);
    const objectRemainder = html.slice(
      valueEnd,
      nextObjectBoundary < 0 ? html.length : valueEnd + nextObjectBoundary,
    );
    if (CHECKERED_PATTERN_MARKERS.some((marker) => objectRemainder.includes(marker))) {
      return true;
    }
    searchFrom = valueEnd;
  }
  return false;
}

/**
 * Artificial Analysis marks unavailable chart entries with a checkered pattern.
 * Model pages embed the chart data in their RSC HTML, so this remains tied to
 * AA's live status and clears automatically when AA removes the marker.
 */
export function extractAAAvailabilityStatus(
  html: string,
  slug: string,
): ModelAvailabilityStatus | null {
  const modelPath = `/models/${slug}`;
  const urlMarkers = [
    `"url":"${modelPath}"`,
    `\\"url\\":\\"${modelPath}\\"`,
  ];
  return urlMarkers.some((marker) => hasCheckeredPatternAfterUrl(html, marker))
    ? "not_currently_available"
    : null;
}

export function isModelCurrentlyUnavailable(model: {
  availability_status?: ModelAvailabilityStatus | null;
}): boolean {
  return model.availability_status === "not_currently_available";
}

/** AA article introducing trusted-access models in its Cyber Index. */
export const AA_TRUSTED_ACCESS_ARTICLE =
  "https://artificialanalysis.ai/articles/trusted-access-models-cyber-index";

/**
 * Why Artificial Analysis lists a model the public cannot use: a Cyber Index
 * trusted-access configuration, or any model AA draws with its checkered
 * "Not publicly available" pattern.
 */
export type ModelAccessRestriction = "trusted_access" | "limited_access" | "not_public";

export function modelAccessRestriction(model: {
  slug?: string;
  availability_status?: ModelAvailabilityStatus | null;
  cyber_index_result?: { access?: string | null } | null;
}): ModelAccessRestriction | null {
  if (model.cyber_index_result?.access === "trusted") return "trusted_access";
  if (model.availability_status === "limited_access") return "limited_access";
  if (model.slug && accessProgram(model.slug)?.restricts) return "limited_access";
  return isModelCurrentlyUnavailable(model) ? "not_public" : null;
}

/** "public" hides restricted models; it does not assert that the rest are public. */
export type AvailabilityFilter = "all" | "public" | "restricted";

export function matchesAvailability(
  restriction: ModelAccessRestriction | null | undefined,
  filter: AvailabilityFilter,
): boolean {
  if (filter === "all") return true;
  return filter === "restricted" ? restriction != null : restriction == null;
}
