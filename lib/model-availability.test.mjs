import assert from "node:assert/strict";
import { testModel } from "./test-fixtures.ts";
import test from "node:test";

import { buildHomeCatalogData } from "./home-catalog.ts";
import { hasNormalRankingValue } from "./model-grid-logic.ts";
import { accessProgram, extractAAAvailabilityStatus, modelAccessRestriction } from "./model-availability.ts";

test("detects regular and escaped checkered availability entries", () => {
  assert.equal(
    extractAAAvailabilityStatus(
      '{"url":"/models/claude-fable-5","rank":1,"pattern":"checkered"}',
      "claude-fable-5",
    ),
    "not_currently_available",
  );
  assert.equal(
    extractAAAvailabilityStatus(
      String.raw`{\"url\":\"/models/gpt-test\",\"pattern\":\"checkered\"}`,
      "gpt-test",
    ),
    "not_currently_available",
  );
});

test("does not cross object boundaries or interpret slugs as regex", () => {
  const html = [
    '{"url":"/models/available","pattern":"solid"}',
    '{"url":"/models/other","pattern":"checkered"}',
    '{"url":"/models/literal-abc","pattern":"checkered"}',
  ].join("");

  assert.equal(extractAAAvailabilityStatus(html, "available"), null);
  assert.equal(extractAAAvailabilityStatus(html, "literal-.*"), null);
});

test("trusted access and AA's checkered marker both restrict access, trusted access first", () => {
  const unavailable = "not_currently_available";
  const cyber = { version: null, score: 0, safety_block_rate: null, cost_per_task_usd: null, benchmarks: [] };
  const notPublic = testModel({ slug: "unavailable", availability_status: unavailable });
  const trusted = testModel({ slug: "trusted", availability_status: unavailable, cyber_index_result: { ...cyber, access: "trusted" } });
  const open = testModel({ slug: "open", availability_status: null, cyber_index_result: { ...cyber, access: "standard" } });
  assert.equal(modelAccessRestriction(notPublic), "not_public");
  assert.equal(modelAccessRestriction(trusted), "trusted_access");
  assert.equal(modelAccessRestriction(open), null);
  assert.equal(modelAccessRestriction({}), null);

  const { models } = buildHomeCatalogData([notPublic, trusted, open]);
  assert.deepEqual(models.map((row) => row.access_restriction), ["not_public", "trusted_access", undefined]);
  const restricted = models.filter((row) => hasNormalRankingValue(row, "special"));
  assert.deepEqual(restricted.map((row) => row.slug), ["unavailable", "trusted"]);
});

test("ties a closed model to its creator's announcement by family", () => {
  assert.equal(accessProgram("claude-fable-5")?.id, "fable_suspension");
  assert.equal(accessProgram("claude-fable-5-2"), null);
  assert.equal(accessProgram("gpt-ada")?.id, "openai_voyager");
  assert.equal(accessProgram("gpt-ada-xhigh")?.article.fr, "https://openai.com/fr-FR/index/voyager/");
  assert.equal(accessProgram("gpt-adaptive"), null);
  assert.equal(accessProgram("text-embedding-ada-002"), null);
});

test("an invitation-only programme restricts its models, every version of the family", () => {
  for (const slug of ["claude-mythos-preview", "claude-mythos-5", "modelsdev-anthropic-claude-mythos-5-1", "claude-mythos-5-2"]) {
    assert.equal(accessProgram(slug)?.id, "anthropic_mythos", slug);
  }
  assert.equal(accessProgram("modelsdev-openai-gpt-5.6-cyber")?.id, "openai_daybreak");
  assert.equal(accessProgram("modelsdev-openai-gpt-6-cyber")?.id, "openai_daybreak");
  assert.equal(accessProgram("gpt-6-sol"), null);
  assert.equal(accessProgram("gemini-titanium")?.id, "google_fairwind");
  assert.equal(accessProgram("claude-fable-5-1"), null);
  assert.equal(modelAccessRestriction({ slug: "claude-mythos-5" }), "limited_access");
  assert.equal(modelAccessRestriction({ slug: "gpt-ada" }), "limited_access");
  // Un programme qui suspend sans réserver l'accès ne restreint rien à lui seul.
  assert.equal(modelAccessRestriction({ slug: "claude-fable-5" }), null);
});
