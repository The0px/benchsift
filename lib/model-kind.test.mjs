import assert from "node:assert/strict";
import { testModel } from "./test-fixtures.ts";
import test from "node:test";
import * as kinds from "./model-kind.ts";
import * as profiles from "./creator-profile.ts";

/** @param {string[]} output */
const model = (output, input = ["text"]) => testModel({
  slug: "m", name: "M", model_creator: { name: "C", slug: "c" },
  openrouter_input_modalities: input, openrouter_output_modalities: output,
});

test("a model's kind is what it produces", () => {
  assert.equal(kinds.modelKind(model(["text"])), "text");
  assert.equal(kinds.modelKind(model(["text", "image"])), "text");
  assert.equal(kinds.modelKind(model(["image"])), "image");
  assert.equal(kinds.modelKind(model(["video"], ["text", "image"])), "video");
  assert.equal(kinds.modelKind(model(["embeddings"])), "embeddings");
});

test("a model that writes text and something else is what it was measured as", () => {
  const banana = testModel({ ...model(["image", "text"]), evaluations: { artificial_analysis_media_text_to_image_elo: 1143 } });
  assert.equal(kinds.modelKind(banana), "image");
  // Measured as a text model too: it stays one.
  assert.equal(kinds.modelKind({ ...banana, evaluations: { ...banana.evaluations, artificial_analysis_intelligence_index: 40 } }), "text");
  // No measure says otherwise: a model that writes text is a text model.
  assert.equal(kinds.modelKind(model(["image", "text"])), "text");
});

test("speech read from text is not a conversation held out loud", () => {
  assert.equal(kinds.modelKind(model(["speech"], ["text"])), "tts");
  assert.equal(kinds.modelKind(model(["speech"], ["audio"])), "voice");
  assert.equal(kinds.modelKind(model(["transcription"], ["audio"])), "stt");
});

test("only a known kind is accepted from outside", () => {
  assert.equal(kinds.isCatalogueModelKind("stt"), true);
  assert.equal(kinds.isCatalogueModelKind("audio"), false);
  assert.equal(kinds.isCatalogueModelKind(null), false);
});

test("a creator's models are listed kind by kind, in the catalogue's order of kinds", () => {
  /** @param {string} slug @param {import("./model-kind.ts").CatalogueModelKind} kind */
  const entry = (slug, kind) => ({ slug, kind });
  const groups = profiles.creatorModelsByKind([entry("a", "stt"), entry("b", "text"), entry("c", "stt"), entry("d", "image")]);
  assert.deepEqual(groups.map((group) => [group.kind, group.models.map((item) => item.slug)]), [["text", ["b"]], ["image", ["d"]], ["stt", ["a", "c"]]]);
});
