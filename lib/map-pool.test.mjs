import assert from "node:assert/strict";
import { test } from "node:test";

import { mapPool } from "./map-pool.ts";

/** @param {number} ms */
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test("results keep the items' order, a failed task gives null and progress is counted", async () => {
  /** @type {number[]} */
  const seen = [];
  const results = await mapPool([30, 1, 10, 5], 2, async (ms, index) => {
    await wait(ms);
    if (index === 2) throw new Error("down");
    return ms * 2;
  }, (done) => seen.push(done));
  assert.deepEqual(results, [60, 2, null, 10]);
  assert.deepEqual(seen, [1, 2, 3, 4]);
});

test("never runs more tasks than the limit, and refills a freed place at once", async () => {
  let active = 0;
  let peak = 0;
  /** @type {number[]} */
  const started = [];
  const { promise: slow, resolve: release } = Promise.withResolvers();
  const all = mapPool([0, 1, 2, 3, 4], 2, async (item) => {
    started.push(item);
    peak = Math.max(peak, ++active);
    await (item === 0 ? slow : wait(1));
    active--;
  });
  await wait(30);
  assert.deepEqual(started, [0, 1, 2, 3, 4], "a slow item holds one place only");
  release(undefined);
  await all;
  assert.equal(peak, 2);
});

test("an empty list gives an empty result", async () => {
  assert.deepEqual(await mapPool([], 4, async () => 1), []);
});
