// Bounded, single-flight cache for server data. Rejected fetches are never cached.
//
// With `serveStale`, an expired value is still served for one more lifetime
// while a fresh one loads in the background: a visitor never waits on a slow
// source just because the previous answer turned six hours old. Past that
// window, or with nothing cached yet, the read waits for the source. Without
// it (the catalogue's own sources, which a refresh must read fresh), an expired
// value is dropped.
interface Entry<T> {
  value: T;
  /** Served without a refresh until then. */
  expires: number;
  /** Served while a refresh runs until then; dropped after. */
  staleUntil: number;
}
const memory = new Map<string, Entry<unknown>>();
const pending = new Map<string, Promise<unknown>>();
const MAX_ENTRIES = 128;
/** After a failed background refresh, the stale value is served this long before the source is tried again. */
const STALE_RETRY_MS = 30_000;
let expiryTimer: ReturnType<typeof setTimeout> | undefined;

/** Told when a labelled cache finished loading from its source, or failed to. */
type LoadListener = (label: string, ok: boolean) => void;
const loadListeners = new Set<LoadListener>();

export function watchLoads(listener: LoadListener): () => void {
  loadListeners.add(listener);
  return () => { loadListeners.delete(listener); };
}

/** Settles once every load running now has finished, failed ones included. */
export async function waitForLoads(): Promise<void> {
  await Promise.allSettled(pending.values());
}

function notifyLoad(label: string | undefined, ok: boolean) {
  if (!label) return;
  for (const listener of loadListeners) {
    try { listener(label, ok); } catch { /* A listener never changes what the cache returns. */ }
  }
}

function scheduleExpiry() {
  clearTimeout(expiryTimer);
  if (!memory.size) return;
  const nextExpiry = Math.min(...Array.from(memory.values(), (entry) => entry.staleUntil));
  expiryTimer = setTimeout(() => {
    const now = Date.now();
    for (const [key, entry] of memory) {
      if (entry.staleUntil <= now) memory.delete(key);
    }
    scheduleExpiry();
  }, Math.min(2_147_483_647, Math.max(1, nextExpiry - Date.now())));
  expiryTimer.unref();
}

export function cached<Args extends unknown[], T>(
  fn: (...args: Args) => Promise<T>,
  keyParts: string[],
  options: {
    revalidate: number;
    serveStale?: boolean;
    /** A name a person would recognise, given to `watchLoads` listeners. */
    label?: string;
  },
): (...args: Args) => Promise<T> {
  const lifetime = options.revalidate * 1000;
  const staleWindow = options.serveStale ? lifetime : 0;

  const load = (key: string, args: Args): Promise<T> => {
    const active = pending.get(key);
    if (active) return active as Promise<T>;
    const request = Promise.resolve()
      .then(() => fn(...args))
      .then((value) => {
        notifyLoad(options.label, true);
        // Zero TTL shares concurrent work without retaining a second catalogue.
        if (lifetime <= 0) return value;
        memory.delete(key);
        if (memory.size >= MAX_ENTRIES)
          memory.delete(memory.keys().next().value!);
        const now = Date.now();
        memory.set(key, { value, expires: now + lifetime, staleUntil: now + lifetime + staleWindow });
        scheduleExpiry();
        return value;
      }, (error: unknown) => {
        notifyLoad(options.label, false);
        throw error;
      })
      .finally(() => pending.delete(key));
    pending.set(key, request);
    return request;
  };

  return async (...args: Args): Promise<T> => {
    const key = JSON.stringify([keyParts, args]);
    const entry = memory.get(key) as Entry<T> | undefined;
    const now = Date.now();
    if (entry && entry.staleUntil > now) {
      // Promote hits so frequently used data survives a burst of detail requests.
      memory.delete(key);
      memory.set(key, entry);
      if (entry.expires <= now && !pending.has(key)) {
        load(key, args).catch(() => {
          // The source is down: keep serving what it last said, and try again later.
          if (memory.get(key) === entry) entry.expires = Date.now() + STALE_RETRY_MS;
        });
      }
      return entry.value;
    }
    memory.delete(key);
    return load(key, args);
  };
}
