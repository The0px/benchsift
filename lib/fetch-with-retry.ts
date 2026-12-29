const RETRYABLE_STATUSES = new Set([408, 425, 429, 500, 502, 503, 504]);
const RETRYABLE_METHODS = new Set(["GET", "HEAD"]);

const DEFAULT_MAX_ATTEMPTS = 3;
const DEFAULT_BASE_DELAY_MS = 250;
const DEFAULT_MAX_DELAY_MS = 2_000;
const DEFAULT_MAX_BYTES = 16 * 1024 * 1024;
const MAX_REDIRECTS = 5;
// Une source ne redirige que vers son propre site ou le stockage de fichiers du même propriétaire.
const REDIRECT_FAMILIES: readonly (readonly string[])[] = [
  ["huggingface.co", "hf.co", "hf.space"],
  ["github.com", "githubusercontent.com"],
];

type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

interface FetchRetryOptions {
  timeoutMs?: number;
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  maxBytes?: number;
  fetchImpl?: FetchLike;
  sleep?: (delayMs: number) => Promise<void>;
  random?: () => number;
  now?: () => number;
}

let totalRetryCount = 0;

export function getFetchRetryCount(): number {
  return totalRetryCount;
}

function requestMethod(input: string | URL | Request, init: RequestInit): string {
  return (
    init.method ??
    (input instanceof Request ? input.method : "GET")
  ).toUpperCase();
}

function parseRetryAfterMs(
  value: string | null,
  now: () => number,
): number | null {
  if (!value) return null;

  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.round(seconds * 1_000);
  }

  const date = Date.parse(value);
  if (Number.isNaN(date)) return null;
  return Math.max(0, date - now());
}

function retryDelayMs(
  retryNumber: number,
  response: Response | null,
  options: Required<
    Pick<FetchRetryOptions, "baseDelayMs" | "maxDelayMs" | "random" | "now">
  >,
): number {
  const retryAfter = parseRetryAfterMs(
    response?.headers.get("retry-after") ?? null,
    options.now,
  );
  if (retryAfter !== null) {
    return Math.min(options.maxDelayMs, retryAfter);
  }

  const exponential = Math.min(
    options.maxDelayMs,
    options.baseDelayMs * 2 ** Math.max(0, retryNumber - 1),
  );
  const jitter = 0.75 + options.random() * 0.5;
  return Math.min(options.maxDelayMs, Math.round(exponential * jitter));
}

function attemptSignal(
  externalSignal: AbortSignal | null | undefined,
  timeoutMs: number | undefined,
): AbortSignal | undefined {
  if (timeoutMs === undefined) return externalSignal ?? undefined;
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  return externalSignal
    ? AbortSignal.any([externalSignal, timeoutSignal])
    : timeoutSignal;
}

async function defaultSleep(delayMs: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, delayMs));
}

function siteOf(hostname: string): string {
  return hostname.toLowerCase().split(".").slice(-2).join(".");
}

function isAllowedRedirect(from: URL, to: URL): boolean {
  if (to.protocol !== "https:" && to.protocol !== from.protocol) return false;
  const origin = siteOf(from.hostname);
  const target = siteOf(to.hostname);
  if (origin === target) return true;
  return REDIRECT_FAMILIES.some((family) => family.includes(origin) && family.includes(target));
}

function requestUrl(input: string | URL | Request): URL | null {
  try {
    return new URL(input instanceof Request ? input.url : String(input));
  } catch {
    return null;
  }
}

// Chaque saut est vérifié avant d'être demandé : suivre d'abord enverrait déjà la requête.
async function fetchFollowingRedirects(
  fetchImpl: FetchLike,
  input: string | URL | Request,
  init: RequestInit,
): Promise<Response> {
  const start = requestUrl(input);
  if (!start || init.redirect !== undefined) return fetchImpl(input, init);

  let current = start;
  let request: string | URL | Request = input;
  let headers = init.headers;
  for (let hop = 0; ; hop++) {
    const response = await fetchImpl(request, { ...init, headers, redirect: "manual" });
    const location = response.status >= 300 && response.status < 400 ? response.headers.get("location") : null;
    if (!location) return response;
    await response.body?.cancel().catch(() => undefined);
    if (hop >= MAX_REDIRECTS) throw new Error("Too many upstream redirects");
    const next = new URL(location, current);
    if (!isAllowedRedirect(start, next)) throw new Error("Upstream redirect to another site");
    if (next.host !== start.host) {
      const kept = new Headers(headers);
      kept.delete("authorization");
      kept.delete("cookie");
      headers = kept;
    }
    current = next;
    request = next;
  }
}

function limitBody(response: Response, maxBytes: number): Response {
  if (!response.body) return response;
  const declared = Number(response.headers.get("content-length"));
  let seen = Number.isFinite(declared) && declared > maxBytes ? declared : 0;
  const limited = response.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      seen += chunk.byteLength;
      if (seen > maxBytes) controller.error(new Error("Upstream response too large"));
      else controller.enqueue(chunk);
    },
  }));
  return new Response(limited, { status: response.status, statusText: response.statusText, headers: response.headers });
}

/**
 * Retries only idempotent GET/HEAD requests on transient network failures or
 * retryable HTTP statuses. Every attempt receives a fresh timeout signal.
 * A redirect is followed only within the site that was asked, and the body
 * stops at `maxBytes`.
 */
export async function fetchWithRetry(
  input: string | URL | Request,
  init: RequestInit = {},
  options: FetchRetryOptions = {},
): Promise<Response> {
  const requestedAttempts = options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
  const maxAttempts = Number.isFinite(requestedAttempts)
    ? Math.max(
        1,
        Math.min(DEFAULT_MAX_ATTEMPTS, Math.floor(requestedAttempts)),
      )
    : DEFAULT_MAX_ATTEMPTS;
  const requestedBaseDelay = options.baseDelayMs ?? DEFAULT_BASE_DELAY_MS;
  const requestedMaxDelay = options.maxDelayMs ?? DEFAULT_MAX_DELAY_MS;
  const delayOptions = {
    baseDelayMs: Number.isFinite(requestedBaseDelay)
      ? Math.max(0, requestedBaseDelay)
      : DEFAULT_BASE_DELAY_MS,
    maxDelayMs: Number.isFinite(requestedMaxDelay)
      ? Math.max(0, requestedMaxDelay)
      : DEFAULT_MAX_DELAY_MS,
    random: options.random ?? Math.random,
    now: options.now ?? Date.now,
  };
  const fetchImpl = options.fetchImpl ?? fetch;
  const requestedMaxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const maxBytes = Number.isFinite(requestedMaxBytes) && requestedMaxBytes > 0 ? requestedMaxBytes : DEFAULT_MAX_BYTES;
  const sleep = options.sleep ?? defaultSleep;
  const canRetry = RETRYABLE_METHODS.has(requestMethod(input, init));

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let response: Response | null = null;
    try {
      response = await fetchFollowingRedirects(fetchImpl, input, {
        ...init,
        signal: attemptSignal(init.signal, options.timeoutMs),
      });

      const shouldRetry =
        canRetry &&
        RETRYABLE_STATUSES.has(response.status) &&
        attempt < maxAttempts;
      if (!shouldRetry) return limitBody(response, maxBytes);
    } catch (error) {
      const externalAbort = init.signal?.aborted === true;
      if (!canRetry || externalAbort || attempt >= maxAttempts) throw error;
    }

    const delayMs = retryDelayMs(attempt, response, delayOptions);
    totalRetryCount += 1;
    await response?.body?.cancel().catch(() => undefined);
    await sleep(delayMs);
  }

  throw new Error("Retry loop completed without a response");
}
