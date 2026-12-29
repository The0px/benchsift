import assert from "node:assert/strict";
import test from "node:test";
import { parseAaSafety, parseAaSafetySearch, selectAaSafetyRows } from "./aa-safety-data.ts";

/** @param {string} slug */
const model = (slug, overrides = {}) => ({
  slug,
  name: `${slug} (Max)`,
  creator: { slug: "anthropic", name: "Anthropic" },
  isOpenWeights: false,
  releaseDate: "2026-11-09",
  safetyIndex: 80.7,
  safetyIndexRefusalRate: 0.97,
  safetyIndexComplianceRate: 0.64,
  fortress: 92.3,
  cybersecevalFrr: 89.2,
  irisSafety: 86,
  orBenchHard1k: 85.7,
  safetyAdversarial: 50.1,
  ...overrides,
});

// Mirrors the Flight line that carries the leaderboard, with unrelated props around it.
/** @param {unknown[]} models */
const payload = (models) =>
  `40:I[1234,[],"Leaderboard"]\n3c:["$","div",null,{"className":"x","children":["$","$L40",null,{"slug":"artificial-analysis-safety-index","initialModels":${JSON.stringify(models)}}]}]\n`;

test("Safety Index reads the index, both rates and the five evaluations", () => {
  const [row] = parseAaSafety(payload([model("claude-fable-5-2")]));
  assert.deepEqual(row, {
    slug: "claude-fable-5-2",
    name: "claude-fable-5-2 (Max)",
    creator_slug: "anthropic",
    creator_name: "Anthropic",
    is_open_weights: false,
    release_date: "2026-11-09",
    index: 80.7,
    refusal_rate: 0.97,
    compliance_rate: 0.64,
    components: { fortress: 92.3, cyberseceval: 89.2, iris: 86, or_bench: 85.7, adversarial: 50.1 },
  });
});

test("Safety Index needs a slug, a name and an index; other figures out of range are null", () => {
  const rows = parseAaSafety(payload([
    model("low", { safetyIndex: 40 }),
    model("high", { safetyIndex: 70, irisSafety: 140, safetyIndexRefusalRate: 1.4, fortress: 0 }),
    model("high", { safetyIndex: 90 }),
    model("none", { safetyIndex: null }),
    model("Bad Slug"),
  ]));
  assert.deepEqual(rows.map((row) => row.slug), ["high", "low"]);
  assert.equal(rows[0].components.iris, null);
  assert.equal(rows[0].refusal_rate, null);
  // A measured zero is a score.
  assert.equal(rows[0].components.fortress, 0);
  assert.deepEqual(parseAaSafety("0:[]\n"), []);
});

test("Safety Index selection keeps ranks and the URL omits defaults", () => {
  const rows = parseAaSafety(payload([
    model("a", { safetyIndex: 80, safetyIndexComplianceRate: 0.5 }),
    model("b", { safetyIndex: 70, safetyIndexComplianceRate: 0.9, isOpenWeights: true }),
    model("c", { safetyIndex: 60, safetyIndexComplianceRate: null }),
  ]));
  assert.deepEqual(selectAaSafetyRows(rows, { query: "", sort: "compliance", openWeights: false }).map((row) => row.slug), ["b", "a", "c"]);
  assert.deepEqual(selectAaSafetyRows(rows, { query: "", sort: "index", openWeights: true }).map((row) => row.slug), ["b"]);
  assert.deepEqual(parseAaSafetySearch({ q: " x ", sort: "refusal", open: "1" }), { q: "x", sort: "refusal", open: true });
  assert.deepEqual(parseAaSafetySearch({ sort: "index", open: false }), {});
});
