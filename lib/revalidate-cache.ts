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
const MAX_ENTRIES = 128;
/** After a failed background refresh, the stale value is served this long before the source is tried again. */
const STALE_RETRY_MS = 30_000;
/** Told when a labelled cache finished loading from its source, or failed to. */
type LoadListener = (label: string, ok: boolean) => void;

interface CacheState {
  memory: Map<string, Entry<unknown>>;
  pending: Map<string, Promise<unknown>>;
  // Les arguments d'un cache viennent parfois du visiteur : chaque cache a son quota, pour qu'il n'évince jamais ceux des autres sources.
  namespaces: Map<string, Set<string>>;
  loadListeners: Set<LoadListener>;
  expiryTimer?: ReturnType<typeof setTimeout>;
}
// Le build place les plugins Nitro et le rendu des pages dans deux bundles, chacun avec sa copie de ce module :
// l'état passe par globalThis pour que le préchauffage au démarrage remplisse le cache que lisent les pages.
const STATE_KEY = Symbol.for("benchsift.revalidate-cache");
const runtime = globalThis as typeof globalThis & { [STATE_KEY]?: CacheState };
const state: CacheState = runtime[STATE_KEY] ??= { memory: new Map(), pending: new Map(), namespaces: new Map(), loadListeners: new Set() };
const { memory, pending, namespaces, loadListeners } = state;

export function watchLoads(listener: LoadListener): () => void {
  loadListeners.add(listener);
  return () => { loadListeners.delete(listener); };
}

/**
 * Calls `read` and settles once the load it started has finished, failed or
 * in the background; the loads of other sources are not waited for.
 */
export async function readAndSettle(read: () => Promise<unknown>): Promise<void> {
  const before = new Set(pending.values());
  // A cached read starts its load before its first `await`, so what is new here is its own.
  const reading = read();
  const own = [...pending.values()].filter((load) => !before.has(load));
  await Promise.allSettled([reading, ...own]);
}

function notifyLoad(label: string | undefined, ok: boolean) {
  if (!label) return;
  for (const listener of loadListeners) {
    try { listener(label, ok); } catch { /* A listener never changes what the cache returns. */ }
  }
}

function scheduleExpiry() {
  clearTimeout(state.expiryTimer);
  if (!memory.size) return;
  const nextExpiry = Math.min(...Array.from(memory.values(), (entry) => entry.staleUntil));
  state.expiryTimer = setTimeout(() => {
    const now = Date.now();
    for (const [key, entry] of memory) {
      if (entry.staleUntil <= now) memory.delete(key);
    }
    scheduleExpiry();
  }, Math.min(2_147_483_647, Math.max(1, nextExpiry - Date.now())));
  state.expiryTimer.unref();
}

export function cached<Args extends unknown[], T>(
  fn: (...args: Args) => Promise<T>,
  keyParts: string[],
  options: {
    revalidate: number;
    serveStale?: boolean;
    /** A name a person would recognise, given to `watchLoads` listeners. */
    label?: string;
    maxEntries?: number;
  },
): (...args: Args) => Promise<T> {
  const lifetime = options.revalidate * 1000;
  const staleWindow = options.serveStale ? lifetime : 0;
  const maxEntries = Math.max(1, options.maxEntries ?? MAX_ENTRIES);
  const namespace = JSON.stringify(keyParts);
  const keys = namespaces.get(namespace) ?? new Set<string>();
  namespaces.set(namespace, keys);
  const forget = (key: string) => {
    keys.delete(key);
    memory.delete(key);
  };

  const load = (key: string, args: Args): Promise<T> => {
    const active = pending.get(key);
    if (active) return active as Promise<T>;
    const request = Promise.resolve()
      .then(() => fn(...args))
      .then((value) => {
        notifyLoad(options.label, true);
        // Zero TTL shares concurrent work without retaining a second catalogue.
        if (lifetime <= 0) return value;
        forget(key);
        for (const stored of keys) {
          if (!memory.has(stored)) keys.delete(stored);
        }
        for (const stored of keys) {
          if (keys.size < maxEntries) break;
          forget(stored);
        }
        const now = Date.now();
        keys.add(key);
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
      keys.delete(key);
      keys.add(key);
      if (entry.expires <= now && !pending.has(key)) {
        load(key, args).catch(() => {
          // The source is down: keep serving what it last said, and try again later.
          if (memory.get(key) === entry) entry.expires = Date.now() + STALE_RETRY_MS;
        });
      }
      return entry.value;
    }
    forget(key);
    return load(key, args);
  };
}
