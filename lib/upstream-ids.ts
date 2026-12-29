// Les identifiants d'une source deviennent des chemins d'URL, des clés et des liens : seules ces formes passent.
const MAX_UPSTREAM_NAME_LENGTH = 200;

export function isUpstreamModelSlug(value: unknown): value is string {
  return typeof value === "string" && /^[a-z0-9][a-z0-9._-]{1,119}$/i.test(value);
}

export function isUpstreamName(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= MAX_UPSTREAM_NAME_LENGTH && !/[\u0000-\u001f\u007f]/.test(value);
}

export function isHuggingFaceRepoId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9][\w.-]{0,95}\/[A-Za-z0-9][\w.-]{0,95}$/.test(value);
}

export function isOpenRouterModelId(value: unknown): value is string {
  return typeof value === "string" && /^~?[a-z0-9][\w.-]{0,79}\/[\w.:-]{1,120}$/i.test(value);
}

/** The repository id of a `https://huggingface.co/<owner>/<name>` address, or null for any other address. */
export function huggingFaceRepoIdFromUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value.startsWith("https://huggingface.co/")) return null;
  const id = value.slice("https://huggingface.co/".length).replace(/\/$/, "");
  return isHuggingFaceRepoId(id) ? id : null;
}
