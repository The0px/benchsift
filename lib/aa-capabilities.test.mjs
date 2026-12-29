import assert from "node:assert/strict";
import { required } from "./test-fixtures.ts";
import test from "node:test";

import {
  extractAACapabilities,
  extractAAPartialModelData,
  extractJsonNumber,
  extractJsonString,
} from "./aa-capabilities.ts";

test("extracts primitives from regular and escaped JSON-like HTML", () => {
  assert.equal(extractJsonNumber('"score" : 42.5', "score"), 42.5);
  assert.equal(
    extractJsonNumber(String.raw`{\"score\":17.25}`, "score"),
    17.25,
  );
  assert.equal(extractJsonString('"name":"Luna"', "name"), "Luna");
  assert.equal(
    extractJsonString(String.raw`{\"name\":\"Terra\"}`, "name"),
    "Terra",
  );
  assert.equal(extractJsonNumber('"score":"not-a-number"', "score"), null);
  assert.equal(extractJsonNumber('"score":null "score":64', "score"), 64);
  assert.equal(extractJsonString('"name":null "name":"Sol"', "name"), "Sol");
});

test("parses structured Artificial Analysis capability fields", () => {
  const html = [
    '"context_window_tokens": 128000',
    '"totalParameters":null',
    String.raw`\"totalParameters\":\"1.5T\"`,
    '"activeParameters":"750M"',
    '"reasoning_model":null "reasoning_model":true',
    String.raw`\"isOpenWeights\":false`,
    '"inputModalityText":true',
    '"output_modality_text":true',
    '"knowledge_cutoff_date":"2025-01-31"',
    '"openness":{"opennessIndex":42.5}',
    '"intelligence_index_token_counts":{"output_tokens":76000000}',
    '"intelligence_index_cost":{"total_cost":910.37,"cost_per_task":{"total_cost":2.14}}',
    '"end_to_end_response_time_metrics":{"total_time":3.25}',
  ].join(" ");

  assert.deepEqual(extractAACapabilities(html), {
    context_window_tokens: 128000,
    total_parameters_b: 1500,
    active_parameters_b: 0.75,
    reasoning_model: true,
    reasoning_properties: null,
    is_open_weights: false,
    input_modality_text: true,
    input_modality_image: undefined,
    input_modality_speech: undefined,
    input_modality_video: undefined,
    output_modality_text: true,
    output_modality_image: undefined,
    output_modality_speech: undefined,
    output_modality_video: undefined,
    knowledge_cutoff: "2025-01-31",
    openness_index: 42.5,
    intelligence_index_tokens: 76000000,
    intelligence_index_cost_usd: 910.37,
    intelligence_index_cost_per_task_usd: 2.14,
    // A figure that stands in no model's record belongs to no model for sure.
    end_to_end_response_time_seconds: null,
  });
});

test("keeps text fallbacks and unit conversions", () => {
  const html = [
    "This model has a context window of 1.5M tokens.",
    "Total parameters are roughly 7 B.",
    "Active parameters are roughly 350 M.",
    "Knowledge cutoff July 2024.",
    "When evaluating the Intelligence Index, it generated 76M tokens.",
    "It cost $1,234.50 to evaluate.",
    '"median_end_to_end_response_time_seconds":2.75',
  ].join(" ");
  const capabilities = extractAACapabilities(html);

  assert.equal(capabilities.context_window_tokens, 1_500_000);
  assert.equal(capabilities.total_parameters_b, 7);
  assert.equal(capabilities.active_parameters_b, 0.35);
  assert.equal(capabilities.knowledge_cutoff, "July 2024");
  assert.equal(capabilities.intelligence_index_tokens, 76_000_000);
  assert.equal(capabilities.intelligence_index_cost_usd, 1_234.5);
  assert.equal(capabilities.end_to_end_response_time_seconds, null);
});

test("builds the base partial-model data from one HTML payload", () => {
  const html = [
    '"model_creator_slug":"openai"',
    '"model_creator_name":"OpenAI"',
    '"model_name":"GPT Test 20b"',
    '"release_date":"2026-07-01"',
    '"price_1m_blended_3_to_1":1.25',
    '"price_1m_input_tokens":0.5',
    '"price_1m_output_tokens":3.5',
    '"intelligence_index":48.2',
    '"coding_index":51.1',
    '"median_output_tokens_per_second":125',
  ].join(" ");
  const model = extractAAPartialModelData(html, "gpt-test-20b");

  assert.ok(model != null);
  assert.equal(model.name, "GPT Test 20b");
  assert.equal(model.release_date, "2026-07-01");
  assert.deepEqual(model.model_creator, {
    id: "openai",
    name: "OpenAI",
    slug: "openai",
  });
  assert.equal(model.pricing.price_1m_blended_3_to_1, 1.25);
  assert.equal(model.evaluations.artificial_analysis_intelligence_index, 48.2);
  assert.equal(model.evaluations.artificial_analysis_coding_index, 51.1);
  // A page names the earlier medians, not the v3 means the API publishes.
  assert.equal(model.median_output_tokens_per_second, null);

  const fallback = extractAAPartialModelData("", "nvidia-nemotron-3-nano-30b");
  assert.ok(fallback != null);
  assert.equal(fallback.name, "Nvidia Nemotron 3 Nano 30B");
  assert.equal(fallback.model_creator.name, "Nvidia");
});

test("reads the current creator name from AA metadata when JSON fields are absent", () => {
  const html = [
    '<meta name="description" content="Analysis of Anthropic&#x27;s Claude Fable 5',
    'and comparison to other AI models.">',
    '<title>Claude Fable 5 (with fallback) - Intelligence &amp; Price Analysis</title>',
  ].join(" ");
  const model = extractAAPartialModelData(html, "claude-fable-5");

  assert.ok(model != null);
  assert.equal(model.name, "Claude Fable 5 (with fallback)");
  assert.deepEqual(model.model_creator, {
    id: "anthropic",
    name: "Anthropic",
    slug: "anthropic",
  });
});

test("prefers structured scripts and survives reordered or nested HTML", () => {
  const html = `
    <!doctype html>
    <html>
      <head>
        <meta
          content="Analysis of Example Labs&apos;s Atlas and comparison to other AI models."
          name="description"
        >
        <title><span>Ignored title wrapper</span></title>
        <script type="application/json">
          {
            "release_date": "2026-07-20",
            "context_window_tokens": 256000,
            "isOpenWeights": true,
            "totalParameters": "72B"
          }
        </script>
      </head>
      <body>
        <h1>
          Atlas <span>72B</span> Intelligence, Performance &amp; Price Analysis
        </h1>
        <p>Knowledge cutoff March 2025.</p>
        <p aria-hidden="true">"context_window_tokens": 1</p>
      </body>
    </html>
  `;

  const model = extractAAPartialModelData(html, "atlas-72b");
  const capabilities = extractAACapabilities(html);

  assert.ok(model != null);
  assert.equal(model.name, "Atlas 72B");
  assert.equal(model.release_date, "2026-07-20");
  assert.deepEqual(model.model_creator, {
    id: "example-labs",
    name: "Example Labs",
    slug: "example-labs",
  });
  assert.equal(capabilities.context_window_tokens, 256_000);
  assert.equal(capabilities.total_parameters_b, 72);
  assert.equal(capabilities.is_open_weights, true);
  assert.equal(capabilities.knowledge_cutoff, "March 2025");
});

test("reads parameters from the page model object, not neighbouring models", () => {
  /** @param {string} id @param {string} slug @param {number | "null"} total @param {number | "null"} active */
  const object = (id, slug, total, active) =>
    String.raw`{\"id\":\"${id}\",\"slug\":\"${slug}\",\"release\":{\"slug\":\"${slug}\"},\"parameters\":${total},\"inferenceParametersActiveBillions\":${active},\"contextWindowTokens\":131072}`;
  const html = String.raw`self.__next_f.push([1,"{\"initialModels\":[` +
    object("00000000-0000-4000-8000-000000000001", "other-model", 999, 99) + "," +
    object("00000000-0000-4000-8000-000000000002", "gpt-oss-120b", 117, 5.1) + "," +
    object("00000000-0000-4000-8000-000000000003", "closed-model", "null", "null") +
    String.raw`]}"])`;

  const open = extractAACapabilities(html, "gpt-oss-120b");
  assert.equal(open.total_parameters_b, 117);
  assert.equal(open.active_parameters_b, 5.1);
  const closed = extractAACapabilities(html, "closed-model");
  assert.equal(closed.total_parameters_b, null);
  assert.equal(closed.active_parameters_b, null);
});

test("reads flags from the page model record, not the first model embedded in the page", () => {
  /**
   * @param {string} id
   * @param {string} slug
   * @param {boolean} open
   * @param {boolean} image
   * @param {string} creator
   */
  const object = (id, slug, open, image, creator) =>
    String.raw`{\"id\":\"${id}\",\"slug\":\"${slug}\",\"name\":\"${slug} (Max, \\\"quoted\\\")\",\"isReasoning\":true,\"isOpenWeights\":${open},\"contextWindowTokens\":1000000,\"creator\":{\"id\":\"00000000-0000-4000-8000-0000000000ff\",\"slug\":\"${creator}\"},\"inputModalityText\":true,\"inputModalityImage\":${image}}`;
  const html = String.raw`self.__next_f.push([1,"{\"models\":[` +
    object("00000000-0000-4000-8000-000000000001", "open-model", true, false, "lab") + "," +
    object("00000000-0000-4000-8000-000000000002", "closed-model", false, true, "anthropic") +
    String.raw`]}"])`;

  const closed = extractAACapabilities(html, "closed-model");
  assert.equal(closed.is_open_weights, false);
  assert.equal(closed.input_modality_image, true);
  assert.equal(closed.context_window_tokens, 1_000_000);
  assert.equal(closed.output_modality_text, undefined);
  assert.equal(extractAACapabilities(html, "open-model").is_open_weights, true);

  const plain = `<script>{"models":[{"id":"00000000-0000-4000-8000-000000000003","slug":"plain-model","isOpenWeights":false}]}</script>`;
  assert.equal(extractAACapabilities(plain, "plain-model").is_open_weights, false);
});

test("reads a model from its own record and nothing from the other models on its page", () => {
  const other = '{"id":"11111111-1111-4111-8111-111111111111","slug":"other-model","name":"Other","gpqa":0.99,"hle":0.9,"intelligenceIndex":70,"price1mInputTokens":50,"creator":{"slug":"other","name":"Other Labs"}}';
  const own = '{"id":"22222222-2222-4222-8222-222222222222","slug":"atlas-5","name":"Atlas 5","releaseDate":"2026-09-18","intelligenceIndex":28.5,"omniscience":16.4,"omniscienceAccuracy":0.36,"gdpval":1593.15,"hle":0.46,"gpqa":null,"aime25":0,"terminalBench41":0.34,"price1mInputTokens":1,"price1mOutputTokens":2.7,"price1mBlended0To3To1":1.425,"creator":{"slug":"example-labs","name":"Example Labs"}}';
  const labels = '{"columns":{"modelName":"Model Name","modelCreator":"Model Creator"}}';
  const html = `<h1>Atlas 5: Intelligence, Performance &amp; Price Analysis</h1><script>${labels}</script><script>{"initialModels":[${other},${own}]}</script>`;
  const model = extractAAPartialModelData(html, "atlas-5");

  assert.ok(model != null);
  assert.equal(model.name, "Atlas 5");
  assert.equal(model.release_date, "2026-09-18");
  assert.deepEqual(model.model_creator, { id: "example-labs", name: "Example Labs", slug: "example-labs" });
  assert.equal(model.evaluations.artificial_analysis_intelligence_index, 28.5);
  assert.equal(model.evaluations.hle, 0.46);
  assert.equal(model.evaluations.gpqa, null);
  // A measured zero is kept; the net Omniscience Index is not the accuracy the catalogue stores.
  assert.equal(model.evaluations.aime_25, 0);
  assert.equal(model.evaluations.omniscience, 0.36);
  assert.equal(model.evaluations.gdpval, 1593.15);
  assert.equal(model.evaluations.terminalbench_v4_1, 0.34);
  assert.deepEqual(model.pricing, { price_1m_blended_3_to_1: 1.425, price_1m_input_tokens: 1, price_1m_output_tokens: 2.7, price_1m_cache_hit_tokens: null, price_1m_blended_7_2_1: null });
  assert.equal(model.median_output_tokens_per_second, null);
});

test("a page that lists models but has no record of its own is not a model", () => {
  const member = '{"id":"33333333-3333-4333-8333-333333333333","slug":"gpt-35-turbo","name":"GPT-3.5 Turbo","hle":0.61,"release":{"slug":"gpt-3-5-turbo","name":"GPT-3.5 Turbo"},"creator":{"slug":"openai","name":"OpenAI"}}';
  const labels = '{"columns":{"modelName":"Model Name"}}';
  const html = `<title>GPT-3.5 Turbo - Intelligence, Performance &amp; Price Analysis</title><script>${labels}</script><script>{"initialModels":[${member}]}</script>`;
  assert.equal(extractAAPartialModelData(html, "gpt-3-5-turbo"), null);
  // The same holds for the escaped form Next.js Flight scripts carry.
  const flight = `<script>self.__next_f.push([1,${JSON.stringify(`{"initialModels":[${member}]}`)}])</script>`;
  assert.equal(extractAAPartialModelData(flight, "releases"), null);
  // A record without a name or a creator is not pieced together from the page.
  const nameless = '{"id":"44444444-4444-4444-8444-444444444444","slug":"ghost","name":"","creator":{"slug":"x","name":"X"}}';
  assert.equal(extractAAPartialModelData(`<h1>Ghost</h1><script>${nameless}</script>`, "ghost"), null);
});

test("a label of the page's table is never taken for the model's name", () => {
  const html = '<h1>Atlas Old: Intelligence, Performance &amp; Price Analysis</h1><script>{"columns":{"modelName":"Model Name"}}</script>';
  assert.equal(required(extractAAPartialModelData(html, "atlas-old")).name, "Atlas Old");
});

/** @param {...string} records */
const page = (...records) => `<h1>Atlas 5</h1><script>{"initialModels":[${records.join(",")}]}</script>`;
/** @param {string} id @param {string} slug */
const pageModel = (id, slug, fields = "") =>
  `{"id":"${id}","slug":"${slug}","name":"${slug}","intelligenceIndexTimePerTask":2476.5,"creator":{"slug":"example-labs","name":"Example Labs"}${fields && `,${fields}`}}`;
const OTHER_ID = "11111111-1111-4111-8111-111111111111";
const OWN_ID = "22222222-2222-4222-8222-222222222222";
const RESPONSE_TIME = '"end_to_end_response_time_metrics":{"input_time":0.4,"total_time":3.25}';

test("keeps the 500-token response time of the page's own model", () => {
  const html = page(
    pageModel(OTHER_ID, "other-model", '"end_to_end_response_time_metrics":{"total_time":9.9}'),
    pageModel(OWN_ID, "atlas-5", RESPONSE_TIME),
  );
  assert.equal(extractAACapabilities(html, "atlas-5").end_to_end_response_time_seconds, 3.25);
  assert.equal(required(extractAAPartialModelData(html, "atlas-5")).end_to_end_response_time_seconds, 3.25);
  assert.equal(extractAACapabilities(html, "other-model").end_to_end_response_time_seconds, 9.9);

  const escaped = String.raw`self.__next_f.push([1,"{\"models\":[` +
    pageModel(OWN_ID, "atlas-5", '"medianEndToEndResponseTimeSeconds":4.5').replaceAll('"', String.raw`\"`) +
    String.raw`]}"])`;
  assert.equal(extractAACapabilities(escaped, "atlas-5").end_to_end_response_time_seconds, 4.5);
});

test("leaves the 500-token response time unknown when only another model has it", () => {
  const html = page(pageModel(OTHER_ID, "other-model", RESPONSE_TIME), pageModel(OWN_ID, "atlas-5"));
  const capabilities = extractAACapabilities(html, "atlas-5");
  // Neither the other model's figure nor the model's own time per task (2476.5 s) stands in.
  assert.equal(capabilities.end_to_end_response_time_seconds, null);
  assert.equal(required(extractAAPartialModelData(html, "atlas-5")).end_to_end_response_time_seconds, null);

  // The same figure outside every record, or on a page without the model's record.
  const loose = `${page(pageModel(OWN_ID, "atlas-5"))}<script>{"chart":{${RESPONSE_TIME},"median_end_to_end_response_time_seconds":2.75}}</script>`;
  assert.equal(extractAACapabilities(loose, "atlas-5").end_to_end_response_time_seconds, null);
  assert.equal(extractAACapabilities(page(pageModel(OTHER_ID, "other-model", RESPONSE_TIME)), "atlas-5").end_to_end_response_time_seconds, null);
  // Zero is the source's "not measured".
  assert.equal(extractAACapabilities(page(pageModel(OWN_ID, "atlas-5", '"end_to_end_response_time_metrics":{"total_time":0}')), "atlas-5").end_to_end_response_time_seconds, null);
});

test("reads the Openness Index of the page model only, never a neighbour's", () => {
  /** @param {string} id @param {string} slug @param {string} extra */
  const object = (id, slug, extra) => `{"id":"${id}","slug":"${slug}","isOpenWeights":false${extra}}`;
  const html = `<script>{"models":[${[
    object("00000000-0000-4000-8000-000000000001", "listed-first", ',"openness":{"opennessIndex":44.4}'),
    object("00000000-0000-4000-8000-000000000002", "with-index", ',"openness":{"opennessIndex":38.9,"modelAvailability":6}'),
    object("00000000-0000-4000-8000-000000000003", "without-index", ""),
  ].join(",")}]}</script>`;
  assert.equal(extractAACapabilities(html, "with-index").openness_index, 38.9);
  assert.equal(extractAACapabilities(html, "without-index").openness_index, null);
});
