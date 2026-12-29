import type { LLMModel } from "@/lib/api";
import { mapPool } from "./map-pool";
import { fetchWithRetry } from "@/lib/fetch-with-retry";
import { own } from "./own";
import { huggingFaceRepoIdFromUrl, isHuggingFaceRepoId, isUpstreamName } from "./upstream-ids";

const HF_BASE = "https://huggingface.co";
const HF_API_BASE = `${HF_BASE}/api/models`;
const HF_API_TIMEOUT_MS = 5_000;
const OPEN_LICENSE_TAGS = new Set([
  "apache-2.0",
  "mit",
  "bsd-2-clause",
  "bsd-3-clause",
  "cc-by-4.0",
  "cc-by-sa-4.0",
  "cc0-1.0",
  "openrail",
  "bigscience-openrail-m",
  "creativeml-openrail-m",
  "gemma",
  "llama2",
  "llama3",
  "llama3.1",
  "llama3.2",
  "llama3.3",
  "qwen-research",
  "other",
]);

interface HuggingFaceModelInfo {
  id?: string;
  private?: boolean;
  gated?: boolean | string;
  disabled?: boolean;
  downloads?: number;
  likes?: number;
  pipeline_tag?: string;
  library_name?: string;
  tags?: string[];
  createdAt?: string;
  lastModified?: string;
  inferenceProviderMapping?: Record<string, {
    status?: string;
    providerId?: string;
    task?: string;
  }>;
  cardData?: {
    license?: string;
    license_name?: string;
    license_link?: string;
    pipeline_tag?: string;
    library_name?: string;
  };
}

interface HuggingFaceEnrichmentOptions {
  apiKey?: string;
}

function fetchWithTimeout(
  input: string | URL | Request,
  init: RequestInit = {},
  timeoutMs = HF_API_TIMEOUT_MS,
): Promise<Response> {
  return fetchWithRetry(input, init, {
    timeoutMs,
  });
}

function huggingFaceHeaders(apiKey?: string): HeadersInit {
  return {
    ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
  };
}

function huggingFaceModelApiUrl(repoId: string): string {
  const fields = [
    "inferenceProviderMapping",
    "downloads",
    "likes",
    "pipeline_tag",
    "library_name",
    "tags",
    "cardData",
    "private",
    "gated",
    "disabled",
    "createdAt",
    "lastModified",
  ];
  const params = new URLSearchParams();
  fields.forEach((field) => params.append("expand[]", field));
  return `${HF_API_BASE}/${repoId.split("/").map(encodeURIComponent).join("/")}?${params}`;
}

async function getHuggingFaceProfileAvatar(owner: string): Promise<string | null> {
  if (!/^[a-z0-9][a-z0-9._-]{0,95}$/i.test(owner)) return null;
  try {
    const res = await fetchWithTimeout(`${HF_BASE}/${encodeURIComponent(owner)}`);
    if (!res.ok) return null;
    const html = await res.text();
    const raw =
      html.match(/class="h-full w-full rounded-lg object-cover" src="([^"]+)"/)?.[1] ??
      html.match(/&quot;avatarUrl&quot;:&quot;([^&]+)&quot;/)?.[1] ??
      null;
    if (!raw) return null;
    const url = new URL(raw.replaceAll("&amp;", "&"), HF_BASE);
    if (
      url.protocol !== "https:" ||
      !["huggingface.co", "cdn-avatars.huggingface.co"].includes(url.hostname)
    ) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

function normaliseLicense(value: string | null | undefined): string | null {
  if (!value) return null;
  return value.trim().toLowerCase();
}

function tagLicense(tags: string[] | undefined): string | null {
  const licenseTag = tags?.find((tag) => tag.startsWith("license:"));
  return normaliseLicense(licenseTag?.replace(/^license:/, ""));
}

function inferOpenSource(info: HuggingFaceModelInfo, license: string | null): boolean | undefined {
  if (info.private || info.disabled) return false;
  if (info.gated === "manual" || info.gated === true) return false;
  if (!license) return undefined;
  if (OPEN_LICENSE_TAGS.has(license)) return true;
  return undefined;
}

async function getHuggingFaceModelInfo(
  repoId: string,
  officialOrgs: Set<string>,
  apiKey?: string,
): Promise<Partial<LLMModel>> {
  if (!isHuggingFaceRepoId(repoId)) return {};
  const requestedOrg = repoId.split("/")[0]?.toLowerCase();
  const requestedOfficial = Boolean(requestedOrg && officialOrgs.has(requestedOrg));
  try {
    let res = await fetchWithTimeout(
      huggingFaceModelApiUrl(repoId),
      { headers: huggingFaceHeaders(apiKey) },
    );
    // Une clé expirée répond 401 à tout : sans elle un dépôt public répond encore, et seul un refus qui persiste retire le lien.
    if (res.status === 401 && apiKey) {
      res = await fetchWithTimeout(huggingFaceModelApiUrl(repoId), { headers: huggingFaceHeaders() });
    }
    // Un quota épuisé ou une panne ne dit rien du dépôt : seul un refus net retire le lien officiel.
    if (!res.ok && ![401, 403, 404].includes(res.status)) return {};
    if (!res.ok) {
      return {
        huggingface_id: repoId,
        huggingface_url: null,
        huggingface_official: false,
      };
    }

    const info = (await res.json()) as HuggingFaceModelInfo;
    const license =
      normaliseLicense(info.cardData?.license) ??
      normaliseLicense(info.cardData?.license_name) ??
      tagLicense(info.tags);
    const verifiedId = isHuggingFaceRepoId(info.id) ? info.id : repoId;
    const verifiedOrg = verifiedId.split("/")[0]?.toLowerCase();
    const inferenceProviders = Object.entries(info.inferenceProviderMapping ?? {})
      .filter(([, provider]) => provider?.status === "live")
      .map(([provider]) => provider)
      .sort();
    const official = Boolean(
      requestedOfficial &&
      verifiedOrg &&
      officialOrgs.has(verifiedOrg),
    );

    return {
      huggingface_id: verifiedId,
      huggingface_url: official ? `${HF_BASE}/${verifiedId}` : null,
      huggingface_official: official,
      huggingface_license: license,
      huggingface_downloads: typeof info.downloads === "number" ? info.downloads : null,
      huggingface_likes: typeof info.likes === "number" ? info.likes : null,
      huggingface_pipeline_tag: info.pipeline_tag ?? info.cardData?.pipeline_tag ?? null,
      huggingface_library_name: info.library_name ?? info.cardData?.library_name ?? null,
      huggingface_tags: info.tags?.slice(0, 24) ?? undefined,
      huggingface_gated: typeof info.gated === "string" ? info.gated : info.gated === true ? "gated" : null,
      huggingface_private: info.private ?? null,
      huggingface_inference_providers: inferenceProviders,
      huggingface_created_at: info.createdAt ?? null,
      huggingface_last_modified: info.lastModified ?? null,
      is_open_weights: inferOpenSource(info, license),
    };
  } catch {
    return {};
  }
}

function mergeDefinedModel(model: LLMModel, patch: Partial<LLMModel>): LLMModel {
  const next = { ...model };
  for (const [key, value] of Object.entries(patch)) {
    if (key === "is_open_weights" && model.is_open_weights === true && value === false) {
      continue;
    }
    if (value !== undefined && (value !== null || key.startsWith("huggingface_"))) {
      (next as Record<string, unknown>)[key] = value;
    }
  }
  return next;
}

// Creators we trust to publish their weights on the Hub. Open-weight models
// always search Hugging Face; this set only covers likely-open models before
// AA exposes an explicit open-weights badge.
const OPEN_SOURCE_CREATOR_SLUGS = new Set([
  "google", "meta", "meta-llama", "mistral", "mistralai", "qwen", "alibaba",
  "deepseek", "deepseek-ai", "ai21", "anthropic-research", "01-ai", "01ai",
  "yi", "cohere", "cohereforai", "ibm", "ibm-granite", "nvidia", "snowflake",
  "tii", "tiiuae", "microsoft", "stability", "stabilityai", "perplexity",
  "moonshot", "moonshotai", "zhipu", "zhipuai", "thudm", "baichuan",
  "huggingface", "huggingfaceh4", "openchat", "nous", "nousresearch",
  "minimax", "minimaxai", "internlm", "shanghaiailab", "bigcode",
  "salesforce", "allenai", "ai2", "olm", "lg-ai", "lgai", "kakaobrain",
  "xai", "x-ai", "elutherai", "eleutherai", "bigscience", "mosaicml",
  "databricks", "smol", "smollm", "openpipe", "ainstein", "amazon",
  "openai",
]);

interface HuggingFaceSearchHit {
  id?: string;
  downloads?: number;
  likes?: number;
  private?: boolean;
  gated?: boolean | string;
}

function normaliseForCompare(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function dottedVersionSlug(value: string): string {
  return value.replace(/-(\d)-(\d)(?=-|$)/g, "-$1.$2");
}

function huggingFaceSearchSlugs(modelSlug: string, modelName?: string): string[] {
  const slugs = new Set<string>();
  const baseSlug = modelSlug.replace(/-(?:low|medium|high)$/i, "");
  slugs.add(modelSlug);
  slugs.add(baseSlug);
  slugs.add(dottedVersionSlug(modelSlug));
  slugs.add(dottedVersionSlug(baseSlug));
  if (modelName) {
    slugs.add(modelName);
    slugs.add(modelName.replace(/\s+/g, "-"));
  }
  return [...slugs].filter(Boolean);
}

// Indexé par le slug canonique du créateur (`getCanonicalCreatorSlug`) : une autre clé ne serait jamais lue.
const OFFICIAL_ORG_ALIASES: Record<string, string[]> = {
  meta: ["meta-llama"],
  mistral: ["mistralai"],
  deepseek: ["deepseek-ai"],
  alibaba: ["Qwen"],
  qwen: ["Qwen"],
  stability: ["stabilityai"],
  cohere: ["CohereForAI", "CohereLabs"],
  moonshotai: ["moonshotai"],
  ibm: ["ibm-granite", "ibm"],
  nvidia: ["nvidia"],
  yi: ["01-ai"],
  "01ai": ["01-ai"],
  zai: ["zai-org", "THUDM"],
  minimax: ["MiniMaxAI"],
  minimaxai: ["MiniMaxAI"],
  openai: ["openai"],
};

const ORG_READ_TTL_MS = 24 * 60 * 60_000;
const MAX_ORG_READS = 2000;
export interface HuggingFaceOrg { verified: boolean; name: string | null }
const orgReads = new Map<string, HuggingFaceOrg & { at: number }>();

/**
 * What Hugging Face says of an organisation: whether it marks it verified and
 * the name it displays, or null when it could not be read. An account that is
 * not an organisation is not verified.
 */
export async function readOrg(org: string, apiKey?: string, now = Date.now()): Promise<HuggingFaceOrg | null> {
  const key = org.toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{0,95}$/.test(key)) return { verified: false, name: null };
  const known = orgReads.get(key);
  if (known && now - known.at < ORG_READ_TTL_MS) return known;
  try {
    const res = await fetchWithTimeout(`${HF_BASE}/api/organizations/${encodeURIComponent(key)}/overview`, { headers: huggingFaceHeaders(apiKey) });
    if (!res.ok && res.status !== 404) return known ?? null;
    const overview = res.ok ? await res.json() as { isVerified?: unknown; fullname?: unknown } : {};
    const name = typeof overview.fullname === "string" ? overview.fullname.trim() : "";
    const read = { verified: overview.isVerified === true, name: isUpstreamName(name) ? name : null, at: now };
    if (orgReads.size >= MAX_ORG_READS) orgReads.delete(orgReads.keys().next().value!);
    orgReads.set(key, read);
    return read;
  } catch {
    return known ?? null;
  }
}

async function readOrgVerified(org: string, apiKey?: string): Promise<boolean | null> {
  return (await readOrg(org, apiKey))?.verified ?? null;
}

// Un espace de noms égal au slug du créateur peut appartenir à n'importe qui : il ne compte que si Hugging Face a vérifié l'organisation.
function officialOrgsForCreator(creatorSlug: string): Set<string> {
  const candidateOrgs = new Set<string>(own(OFFICIAL_ORG_ALIASES, creatorSlug) ?? []);
  if (orgReads.get(creatorSlug.toLowerCase())?.verified) candidateOrgs.add(creatorSlug);
  return new Set([...candidateOrgs].map((org) => org.toLowerCase()));
}

/** A repository under the creator's own slug whose organisation Hugging Face has not answered for yet: nothing is concluded. */
function isUnreadCreatorOrg(creatorSlug: string, repoId: string): boolean {
  const org = repoId.split("/")[0].toLowerCase();
  return org === creatorSlug && !orgReads.has(org) && !officialOrgsForCreator(creatorSlug).has(org);
}

function knownOfficialRepo(model: LLMModel): string | null {
  const creatorSlug = model.model_creator.slug.toLowerCase();
  const baseSlug = model.slug.replace(/-(?:low|medium|high)$/i, "");

  if (creatorSlug === "openai") {
    const match = baseSlug.match(/^gpt-oss-(20b|120b)$/i);
    if (match) return `openai/gpt-oss-${match[1].toLowerCase()}`;
  }

  return null;
}

export function attachOfficialHuggingFaceHints(models: LLMModel[]): LLMModel[] {
  return models.map((model) => {
    const creatorSlug = model.model_creator.slug.toLowerCase();
    const officialOrgs = officialOrgsForCreator(creatorSlug);
    const repoId = model.huggingface_id ?? huggingFaceRepoIdFromUrl(model.huggingface_url) ?? knownOfficialRepo(model);
    if (!isHuggingFaceRepoId(repoId) || isUnreadCreatorOrg(creatorSlug, repoId)) return model;

    const repoOrg = repoId.split("/")[0]?.toLowerCase();
    const official = Boolean(repoOrg && officialOrgs.has(repoOrg));
    return {
      ...model,
      huggingface_id: repoId,
      huggingface_url: official ? `${HF_BASE}/${repoId}` : null,
      huggingface_official: official,
      huggingface_source: official
        ? model.huggingface_source ?? "official_hint"
        : model.huggingface_source,
    };
  });
}

async function searchHuggingFaceRepo(
  creatorSlug: string,
  modelSlug: string,
  modelName?: string,
  apiKey?: string,
): Promise<string | null> {
  const candidateOrgs = officialOrgsForCreator(creatorSlug);
  const candidateSlugs = huggingFaceSearchSlugs(modelSlug, modelName);

  for (const org of candidateOrgs) {
    for (const slug of candidateSlugs) {
      try {
        const url = `${HF_API_BASE}?search=${encodeURIComponent(`${org}/${slug}`)}&limit=8`;
        const res = await fetchWithTimeout(url, { headers: huggingFaceHeaders(apiKey) }, HF_API_TIMEOUT_MS);
        if (!res.ok) continue;
        const hits = (await res.json()) as HuggingFaceSearchHit[];
        const normalizedTarget = normaliseForCompare(slug);
        // Rank: prefer exact-name match in correct org, then any contains-match, then highest downloads.
        const scored = hits
          .filter((h) => typeof h.id === "string" && h.id.length > 0)
          .map((hit) => {
            const id = hit.id as string;
            const [hitOrg, ...rest] = id.split("/");
            if (hitOrg.toLowerCase() !== org.toLowerCase()) return null;
            const repoName = rest.join("/");
            const normalizedRepo = normaliseForCompare(repoName);
            let score = 0;
            if (normalizedRepo === normalizedTarget) score += 100;
            else if (normalizedRepo.startsWith(normalizedTarget)) score += 60;
            else if (normalizedRepo.includes(normalizedTarget)) score += 30;
            // Boost popular repos as a tiebreaker.
            if (typeof hit.downloads === "number") score += Math.min(20, Math.log10(hit.downloads + 1) * 5);
            return { id, score };
          })
          .filter((row): row is { id: string; score: number } => row !== null)
          .filter((row) => row.score >= 60)
          .sort((a, b) => b.score - a.score);
        if (scored.length > 0) return scored[0].id;
      } catch {
        // try next candidate
      }
    }
  }
  return null;
}

function shouldSearchHuggingFace(model: LLMModel): boolean {
  const creatorSlug = model.model_creator.slug.toLowerCase();
  const officialOrgs = officialOrgsForCreator(creatorSlug);
  const existingOrg = model.huggingface_id?.split("/")[0]?.toLowerCase();
  const hasOfficialRepo = Boolean(existingOrg && officialOrgs.has(existingOrg));

  if (model.is_open_weights === true) return !hasOfficialRepo;
  if (model.huggingface_id) return false;
  return OPEN_SOURCE_CREATOR_SLUGS.has(creatorSlug);
}

/** Hub requests in flight at the same time: searches weigh more on its rate limit than reads. */
const SEARCH_CONCURRENCY = 4;
const READ_CONCURRENCY = 8;

export async function enrichModelsWithHuggingFace(
  models: LLMModel[],
  options: HuggingFaceEnrichmentOptions = {},
): Promise<LLMModel[]> {
  const creators = [...new Set(models.map((model) => model.model_creator.slug.toLowerCase()))];
  await mapPool(creators, READ_CONCURRENCY, (creator) => readOrgVerified(creator, options.apiKey));
  const hintedModels = attachOfficialHuggingFaceHints(models);

  // Phase 1 — every open-weight model without an official HF repo gets a Hub
  // search. For models without the AA badge yet, fall back to trusted creators.
  const searchable = hintedModels
    .map((model, index) => ({ model, index }))
    .filter(({ model }) => shouldSearchHuggingFace(model));

  const inferredIds = new Map<number, string>();
  await mapPool(searchable, SEARCH_CONCURRENCY, async ({ model, index }) => {
    const repo = await searchHuggingFaceRepo(model.model_creator.slug.toLowerCase(), model.slug, model.name, options.apiKey);
    if (repo) inferredIds.set(index, repo);
  });

  // Apply the inferred ids before phase 2 so the metadata fetch picks them up.
  const modelsWithInferred = hintedModels.map((model, index) => {
    const inferred = inferredIds.get(index);
    if (!inferred) return model;
    return {
      ...model,
      huggingface_id: inferred,
      huggingface_url: `${HF_BASE}/${inferred}`,
      huggingface_source: "official_search",
    };
  });

  // Phase 2 — fetch metadata (license, downloads, gated, open-weights) for every
  // model that now has a known HF id (whether from OpenRouter or our search).
  const repoOfficialOrgs = new Map<string, Set<string>>();
  for (const model of modelsWithInferred) {
    if (!model.huggingface_id) continue;
    const creatorSlug = model.model_creator.slug.toLowerCase();
    if (isUnreadCreatorOrg(creatorSlug, model.huggingface_id)) continue;
    const orgs = officialOrgsForCreator(creatorSlug);
    const existing = repoOfficialOrgs.get(model.huggingface_id);
    if (existing) {
      orgs.forEach((org) => existing.add(org));
    } else {
      repoOfficialOrgs.set(model.huggingface_id, orgs);
    }
  }

  const repos = [...repoOfficialOrgs.keys()];
  if (repos.length === 0) return modelsWithInferred;

  const patches = new Map<string, Partial<LLMModel>>();
  await mapPool(repos, READ_CONCURRENCY, async (repo) => {
    patches.set(repo, await getHuggingFaceModelInfo(repo, repoOfficialOrgs.get(repo) ?? new Set(), options.apiKey));
  });

  const enrichedModels = modelsWithInferred.map((model) => {
    const patch = model.huggingface_id ? patches.get(model.huggingface_id) : undefined;
    return patch ? mergeDefinedModel(model, patch) : model;
  });

  // Phase 3 — resolve one Hub avatar per verified official owner. Hugging Face
  // exposes authors in the model API, while the public profile page contains
  // the avatar URL. This is intentionally best-effort: bundled provider logos
  // remain the primary source and the UI has a monogram fallback.
  const ownerByCreator = new Map<string, string>();
  for (const model of enrichedModels) {
    if (model.huggingface_official !== true || !model.huggingface_id) continue;
    const owner = model.huggingface_id.split("/")[0];
    if (owner) ownerByCreator.set(model.model_creator.slug.toLowerCase(), owner);
  }

  const avatarByCreator = new Map<string, string>();
  const verifiedByOwner = new Map<string, boolean>();
  await mapPool([...ownerByCreator], READ_CONCURRENCY, async ([creator, owner]) => {
    const [avatar, verified] = await Promise.all([getHuggingFaceProfileAvatar(owner), readOrgVerified(owner, options.apiKey)]);
    if (avatar) avatarByCreator.set(creator, avatar);
    if (verified !== null) verifiedByOwner.set(owner.toLowerCase(), verified);
  });

  return enrichedModels.map((model) => ({
    ...model,
    ...(model.huggingface_official === true && model.huggingface_id
      ? { huggingface_org_verified: verifiedByOwner.get(model.huggingface_id.split("/")[0].toLowerCase()) ?? model.huggingface_org_verified ?? null }
      : { huggingface_org_verified: null }),
    provider_icon_url:
      avatarByCreator.get(model.model_creator.slug.toLowerCase()) ??
      model.provider_icon_url ??
      null,
  }));
}
