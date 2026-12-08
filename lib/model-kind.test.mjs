import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
let server;
let kinds;
let profiles;

before(async () => {
  server = await createServer({ configFile: false, root: projectRoot, logLevel: "silent", resolve: { alias: { "@": projectRoot } }, server: { middlewareMode: true } });
  kinds = await server.ssrLoadModule("/lib/model-kind.ts");
  profiles = await server.ssrLoadModule("/lib/creator-profile.ts");
});
after(async () => { await server?.close(); });

const model = (output, input = ["text"]) => ({
  id: "m", slug: "m", name: "M", model_creator: { id: "c", name: "C", slug: "c" }, evaluations: {}, pricing: {},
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
  const banana = { ...model(["image", "text"]), evaluations: { artificial_analysis_media_text_to_image_elo: 1143 } };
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
  const entry = (slug, kind) => ({ slug, kind });
  const groups = profiles.creatorModelsByKind([entry("a", "stt"), entry("b", "text"), entry("c", "stt"), entry("d", "image")]);
  assert.deepEqual(groups.map((group) => [group.kind, group.models.map((item) => item.slug)]), [["text", ["b"]], ["image", ["d"]], ["stt", ["a", "c"]]]);
});
