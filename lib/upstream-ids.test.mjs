import assert from "node:assert/strict";
import test from "node:test";
import { own } from "./own.ts";
import { huggingFaceRepoIdFromUrl, isHuggingFaceRepoId, isOpenRouterModelId, isUpstreamModelSlug, isUpstreamName } from "./upstream-ids.ts";

test("upstream ids: only the forms that are safe as a path, a key or a link pass", () => {
  assert.ok(isUpstreamModelSlug("QwQ-32B-Preview"));
  for (const slug of ["../admin", "a?b", "a#b", "a/b", "a", ["abc"], 12]) assert.equal(isUpstreamModelSlug(slug), false);
  assert.ok(isHuggingFaceRepoId("meta-llama/Llama-3.1-8B"));
  for (const id of ["../../api/whoami-v2", "org/..", "org/repo/extra", "org/repo?x=1", null]) assert.equal(isHuggingFaceRepoId(id), false);
  assert.ok(isOpenRouterModelId("anthropic/claude-3.5-sonnet:beta"));
  assert.ok(isOpenRouterModelId("~google/gemini-pro-latest"));
  for (const id of ["constructor", "a/../b", "a/b c", "a/b?c"]) assert.equal(isOpenRouterModelId(id), false);
  assert.ok(isUpstreamName("GPT-5 (high)"));
  for (const name of ["", "x".repeat(201), "a\nb"]) assert.equal(isUpstreamName(name), false);
  assert.equal(huggingFaceRepoIdFromUrl("https://huggingface.co/openai/gpt-oss-20b"), "openai/gpt-oss-20b");
  for (const url of ["javascript:alert(1)", "https://huggingface.co.evil.test/a/b", "https://huggingface.co/a"]) assert.equal(huggingFaceRepoIdFromUrl(url), null);
});

test("own: a key inherited from Object.prototype is not a table entry", () => {
  const table = { mistralai: "mistral" };
  assert.equal(own(table, "mistralai"), "mistral");
  for (const key of ["constructor", "__proto__", "toString", "hasOwnProperty"]) assert.equal(own(table, key), undefined);
});
