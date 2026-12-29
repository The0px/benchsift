import assert from 'node:assert/strict';
import test from 'node:test';
import { cached, readAndSettle, watchLoads } from './revalidate-cache.ts';

test('deduplicates concurrent misses and caches only successful responses', async () => {
  let calls = 0;
  const read = cached(async () => { calls++; await new Promise(r => setTimeout(r, 10)); return calls; }, ['singleflight-test'], { revalidate: 60 });
  assert.deepEqual(await Promise.all([read(), read(), read()]), [1, 1, 1]);
  assert.equal(await read(), 1);
  assert.equal(calls, 1);
});
test('failed loads are retried and argument boundaries do not collide', async () => {
  let calls = 0;
  const read = cached(async (...args) => { if (++calls === 1) throw Error('offline'); return args; }, ['retry-test'], { revalidate: 60 });
  await assert.rejects(read('x'));
  assert.deepEqual(await read('x'), ['x']);
  assert.deepEqual(await read('a:b', 'c'), ['a:b', 'c']);
  assert.deepEqual(await read('a', 'b:c'), ['a', 'b:c']);
});
test('a stale value is served while it reloads, and kept when the reload fails', async () => {
  let calls = 0;
  let fail = false;
  const read = cached(async () => { calls++; if (fail) throw Error('offline'); await new Promise(r => setTimeout(r, 10)); return calls; }, ['stale-while-revalidate'], { revalidate: .05, serveStale: true });
  assert.equal(await read(), 1);
  await new Promise(r => setTimeout(r, 60));
  assert.equal(await read(), 1, 'the expired value answers at once');
  assert.equal(await read(), 1, 'one reload runs at a time');
  await new Promise(r => setTimeout(r, 20));
  assert.equal(await read(), 2);
  assert.equal(calls, 2);
  fail = true;
  await new Promise(r => setTimeout(r, 60));
  assert.equal(await read(), 2);
  await new Promise(r => setTimeout(r, 5));
  assert.equal(await read(), 2, 'a failed reload keeps the last value');
  assert.equal(calls, 3, 'and waits before trying again');
});

test('past its stale window a value is reloaded before answering', async () => {
  let calls = 0;
  const read = cached(async () => ++calls, ['stale-window'], { revalidate: .02, serveStale: true });
  assert.equal(await read(), 1);
  await new Promise(r => setTimeout(r, 50));
  assert.equal(await read(), 2);
});

test('expiry starts after a slow fetch completes', async () => {
  let calls = 0;
  const read = cached(async () => { calls++; await new Promise(r => setTimeout(r, 30)); return calls; }, ['completion-ttl'], { revalidate: .02 });
  await read();
  assert.equal(await read(), 1);
  await new Promise(r => setTimeout(r, 25));
  assert.equal(await read(), 2);
});

test('bounds retained entries and promotes recently read values', async () => {
  let calls = 0;
  const read = cached(async (id) => ({ id, call: ++calls }), ['bounded-lru'], { revalidate: 60 });
  const first = await read(0);
  const second = await read(1);
  for (let id = 2; id < 128; id++) await read(id);
  assert.equal(await read(0), first);
  await read(128);
  assert.equal(await read(0), first);
  assert.notEqual(await read(1), second);
});

test('zero TTL shares only in-flight work and releases completed source snapshots', async () => {
  let calls = 0;
  const read = cached(async () => ++calls, ['transient-source'], { revalidate: 0 });
  assert.deepEqual(await Promise.all([read(), read()]), [1, 1]);
  assert.equal(await read(), 2);
});

test('labelled loads are reported, a background reload included, and can be awaited', async () => {
  let fail = false;
  const read = cached(async () => { if (fail) throw Error('offline'); await new Promise(r => setTimeout(r, 10)); return 1; }, ['labelled'], { revalidate: .03, serveStale: true, label: 'Demo' });
  const unlabelled = cached(async () => 1, ['unlabelled'], { revalidate: 60 });
  /** @type {[string, boolean][]} */
  const seen = [];
  const stop = watchLoads((label, ok) => seen.push([label, ok]));
  await read();
  await unlabelled();
  fail = true;
  await new Promise(r => setTimeout(r, 40));
  let slowDone = false;
  const slow = cached(async () => { await new Promise(r => setTimeout(r, 60)); slowDone = true; }, ['other-source'], { revalidate: 60 })();
  await readAndSettle(read);
  assert.equal(slowDone, false, 'the load of another source is not waited for');
  stop();
  assert.equal(await read(), 1);
  assert.deepEqual(seen, [['Demo', true], ['Demo', false]]);
  await slow;
});

test('another copy of the module, as the build makes for the server plugins, shares the cache', async () => {
  const url = new URL('./revalidate-cache.ts?copy', import.meta.url);
  /** @type {typeof import('./revalidate-cache.ts')} */
  const copy = await import(url.href);
  assert.notEqual(copy.cached, cached);
  let calls = 0;
  const load = async () => ++calls;
  assert.equal(await copy.cached(load, ['shared-state'], { revalidate: 60 })(), 1);
  assert.equal(await cached(load, ['shared-state'], { revalidate: 60 })(), 1);
  assert.equal(calls, 1);
});
test('a cache keyed by arguments never evicts the entries of another cache', async () => {
  let singleton = 0;
  const source = cached(async () => ++singleton, ['quota-singleton'], { revalidate: 60 });
  let loads = 0;
  const perSlug = cached(async (slug) => { loads++; return slug; }, ['quota-per-slug'], { revalidate: 60, maxEntries: 3 });
  assert.equal(await source(), 1);
  for (let i = 0; i < 300; i++) await perSlug(`slug-${i}`);
  assert.equal(await source(), 1, 'the singleton survives 300 visitor-chosen keys');
  assert.equal(await perSlug('slug-299'), 'slug-299');
  assert.equal(loads, 300, 'the newest entries of the cache are kept');
  await perSlug('slug-0');
  assert.equal(loads, 301, 'the oldest left when the quota was reached');
});
