import assert from "node:assert/strict";
import { required } from "./test-fixtures.ts";
import test from "node:test";
import { parseOpenness, parseOpennessSearch, selectOpennessRows } from "./openness-data.ts";

/** @param {object} [overrides] */
const listed = (overrides) => ({
  id: "338216fb-62c2-48f1-898a-9166d12fb35e",
  name: "Olmo 3 7B Think",
  creator: { name: "Allen Institute for AI", color: "#F0529C", logo: "/img/logos/ai2.svg" },
  opennessIndex: 88.88888888888889,
  intelligenceIndex: null,
  modelAvailability: 6,
  modelTransparency: 10,
  dataPretrainAccess: 3,
  dataPretrainLicense: 1,
  dataPosttrainAccess: 3,
  dataPosttrainLicense: 1,
  ...overrides,
});

const charted = {
  id: "338216fb-62c2-48f1-898a-9166d12fb35e",
  slug: "olmo-3-7b-think",
  name: "Olmo 3 7B Think",
  isOpenWeights: true,
  creator: { slug: "ai2", name: "Allen Institute for AI" },
  score: 88.88888888888889,
};

// Mirrors the page: the chart's `initialModels`, then the leaderboard's full `models` list.
/** @param {unknown[]} models */
const payload = (models, chart = [charted]) =>
  [
    `5:["$","$L26",null,{"initialModels":${JSON.stringify(chart)},"defaultSlugs":[]}]`,
    `6:["$","$L3c",null,{"models":${JSON.stringify(models)},"messages":{}}]`,
    "",
  ].join("\n");

test("Openness reads every listed model and joins the chart's slug and open-weights flag by id", () => {
  const rows = parseOpenness(payload([
    listed({ id: "e18e5e6a-5a31-4c0b-b80b-ac401392f446", name: "GPT-5 nano (High)", creator: { name: "OpenAI", logo: "/img/logos/openai.svg" }, opennessIndex: 5.555555555555555, intelligenceIndex: 40.2, modelAvailability: 1, modelTransparency: 0, dataPretrainAccess: 0, dataPretrainLicense: 0, dataPosttrainAccess: 0, dataPosttrainLicense: 0 }),
    listed({}),
  ]));
  assert.deepEqual(rows.map((row) => row.name), ["Olmo 3 7B Think", "GPT-5 nano (High)"]);
  assert.deepEqual(rows[0], {
    id: "338216fb-62c2-48f1-898a-9166d12fb35e",
    slug: "olmo-3-7b-think",
    name: "Olmo 3 7B Think",
    creator_slug: "ai2",
    creator_name: "Allen Institute for AI",
    is_open_weights: true,
    index: 88.88888888888889,
    intelligence_index: null,
    availability: 6,
    transparency: 10,
    pretraining: { access: 3, license: 1 },
    posttraining: { access: 3, license: 1 },
  });
  // A model off the chart: no slug, no open-weights flag, its creator named after its logo.
  assert.equal(rows[1].slug, null);
  assert.equal(rows[1].is_open_weights, null);
  assert.equal(rows[1].creator_slug, "openai");
  assert.equal(rows[1].intelligence_index, 40.2);
});

test("Openness keeps a measured zero and drops rows without an id, a name or an index in range", () => {
  const rows = parseOpenness(payload([
    listed({ id: "a0", name: "Zero", opennessIndex: 0 }),
    listed({ id: "a1", name: "No index", opennessIndex: null }),
    listed({ id: "a2", name: "Too high", opennessIndex: 101 }),
    listed({ id: "Bad Id", name: "Bad" }),
    listed({ id: "a3", name: " " }),
    listed({ id: "a0", name: "Duplicate", opennessIndex: 50 }),
    listed({ id: "a4", name: "Out of range parts", modelAvailability: 7, modelTransparency: -1, dataPretrainLicense: 4 }),
  ], []));
  assert.deepEqual(rows.map((row) => row.name), ["Out of range parts", "Zero"]);
  assert.equal(rows[1].index, 0);
  assert.deepEqual([rows[0].availability, rows[0].transparency, rows[0].pretraining.license], [null, null, null]);
});

test("Openness returns nothing when the page has no leaderboard", () => {
  assert.deepEqual(parseOpenness('5:["$","div",null,{"children":"none"}]\n'), []);
  assert.deepEqual(parseOpenness(""), []);
});

test("Openness keeps ranks in index order and sorts by transparency or intelligence, missing values last", () => {
  const rows = parseOpenness(payload([
    listed({ id: "b1", name: "First", opennessIndex: 80, modelTransparency: 8, intelligenceIndex: null }),
    listed({ id: "b2", name: "Second", opennessIndex: 70, modelTransparency: 10, intelligenceIndex: 30 }),
    listed({ id: "b3", name: "Third", opennessIndex: 60, modelTransparency: null, intelligenceIndex: 50, creator: { name: "Mistral" } }),
  ], []));
  /** @param {import("./openness-data.ts").OpennessSort} sort */
  const names = (sort, query = "") => selectOpennessRows(rows, { query, sort }).map((row) => row.name);
  assert.deepEqual(names("index"), ["First", "Second", "Third"]);
  assert.deepEqual(names("transparency"), ["Second", "First", "Third"]);
  assert.deepEqual(names("intelligence"), ["Third", "Second", "First"]);
  assert.deepEqual(names("index", "mistral"), ["Third"]);
});

test("the URL keeps a search and a non-default sort only", () => {
  assert.deepEqual(parseOpennessSearch({ q: "  olmo ", sort: "transparency" }), { q: "olmo", sort: "transparency" });
  assert.deepEqual(parseOpennessSearch({ q: "", sort: "index" }), {});
  assert.deepEqual(parseOpennessSearch({ sort: "price" }), {});
  assert.equal(required(parseOpennessSearch({ q: "x".repeat(200) }).q).length, 80);
});
