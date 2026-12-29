import assert from "node:assert/strict";
import test from "node:test";

import { fetchWithRetry } from "./fetch-with-retry.ts";

test("retries transient GET responses and then returns the success", async () => {
  let calls = 0;
  /** @type {number[]} */
  const delays = [];
  const response = await fetchWithRetry(
    "https://example.com/models",
    {},
    {
      fetchImpl: async () => {
        calls += 1;
        return calls === 1
          ? new Response("temporary", { status: 503 })
          : Response.json({ ok: true });
      },
      sleep: async (delayMs) => {
        delays.push(delayMs);
      },
      random: () => 0.5,
      baseDelayMs: 100,
    },
  );

  assert.equal(response.status, 200);
  assert.equal(calls, 2);
  assert.deepEqual(delays, [100]);
});

test("honors Retry-After while keeping the delay bounded", async () => {
  /** @type {number[]} */
  const delays = [];
  let calls = 0;
  await fetchWithRetry(
    "https://example.com/models",
    {},
    {
      fetchImpl: async () => {
        calls += 1;
        return calls === 1
          ? new Response(null, {
              status: 429,
              headers: { "retry-after": "9" },
            })
          : new Response(null, { status: 204 });
      },
      sleep: async (delayMs) => {
        delays.push(delayMs);
      },
      maxDelayMs: 2_000,
    },
  );

  assert.deepEqual(delays, [2_000]);
});

test("does not retry permanent responses or non-idempotent methods", async () => {
  let getCalls = 0;
  const notFound = await fetchWithRetry(
    "https://example.com/missing",
    {},
    {
      fetchImpl: async () => {
        getCalls += 1;
        return new Response(null, { status: 404 });
      },
      sleep: async () => {},
    },
  );

  let postCalls = 0;
  const unavailable = await fetchWithRetry(
    "https://example.com/refresh",
    { method: "POST" },
    {
      fetchImpl: async () => {
        postCalls += 1;
        return new Response(null, { status: 503 });
      },
      sleep: async () => {},
    },
  );

  assert.equal(notFound.status, 404);
  assert.equal(unavailable.status, 503);
  assert.equal(getCalls, 1);
  assert.equal(postCalls, 1);
});

test("retries network failures up to the configured attempt limit", async () => {
  let calls = 0;
  /** @type {number[]} */
  const delays = [];

  await assert.rejects(
    fetchWithRetry(
      "https://example.com/models",
      {},
      {
        maxAttempts: 3,
        fetchImpl: async () => {
          calls += 1;
          throw new TypeError("fetch failed");
        },
        sleep: async (delayMs) => {
          delays.push(delayMs);
        },
        random: () => 0.5,
        baseDelayMs: 50,
      },
    ),
    /fetch failed/,
  );

  assert.equal(calls, 3);
  assert.deepEqual(delays, [50, 100]);
});

test("fetchWithRetry: a body past the byte limit fails instead of filling memory", async () => {
  const big = () => new Response("x".repeat(5000));
  const within = await fetchWithRetry("https://example.com/a", {}, { fetchImpl: async () => big(), maxBytes: 5000 });
  assert.equal((await within.text()).length, 5000);
  const over = await fetchWithRetry("https://example.com/a", {}, { fetchImpl: async () => big(), maxBytes: 4999 });
  await assert.rejects(over.text());
  const declared = await fetchWithRetry("https://example.com/a", {}, {
    fetchImpl: async () => new Response("small", { headers: { "content-length": "999999" } }), maxBytes: 100,
  });
  await assert.rejects(declared.text());
});

test("fetchWithRetry: follows a redirect on the same site only, and keeps the key on the first host", async () => {
  /** @type {Array<[string, string | null, RequestRedirect | undefined]>} */
  const seen = [];
  /** @param {string | URL | Request} input @param {RequestInit} [init] */
  const fetchImpl = async (input, init) => {
    const url = String(input);
    seen.push([url, new Headers(init?.headers).get("authorization"), init?.redirect]);
    if (url === "https://huggingface.co/file") return new Response(null, { status: 302, headers: { location: "https://cdn-lfs.hf.co/blob" } });
    if (url === "https://example.com/start") return new Response(null, { status: 302, headers: { location: "http://169.254.169.254/latest" } });
    return new Response("ok");
  };
  const res = await fetchWithRetry("https://huggingface.co/file", { headers: { Authorization: "Bearer k" } }, { fetchImpl });
  assert.equal(await res.text(), "ok");
  assert.deepEqual(seen, [["https://huggingface.co/file", "Bearer k", "manual"], ["https://cdn-lfs.hf.co/blob", null, "manual"]]);
  seen.length = 0;
  await assert.rejects(fetchWithRetry("https://example.com/start", {}, { fetchImpl, maxAttempts: 1 }), /another site/);
  assert.equal(seen.length, 1, "the other site is never asked");
});
