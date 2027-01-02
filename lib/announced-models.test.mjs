import assert from "node:assert/strict";
import { required, testModel } from "./test-fixtures.ts";
import test from "node:test";

import { ANNOUNCED_MODELS, announcedModel, mergeAnnouncedModels } from "./announced-models.ts";
import { modelAccessRestriction } from "./model-availability.ts";

const openai = { id: "openai", name: "OpenAI", slug: "openai" };
/** @param {string} slug */
const model = (slug, extra = {}) => ({ ...testModel({ slug }), model_creator: openai, ...extra });

test("adds GPT-Ada by invitation, with no measurement of its own", () => {
  const merged = mergeAnnouncedModels([model("gpt-6-2-astra")]);
  const ada = merged.find((entry) => entry.slug === "gpt-ada");
  assert.ok(ada);
  assert.equal(ada.model_creator, openai);
  assert.equal(modelAccessRestriction(ada), "limited_access");
  assert.ok(Object.values(ada.evaluations).every((value) => value === null));
  assert.equal(ada.pricing.price_1m_input_tokens, null);
});

test("leaves the model to a source that brings it or one of its variants", () => {
  for (const slug of ["gpt-ada", "gpt-ada-xhigh"]) {
    const models = [model(slug)];
    assert.equal(mergeAnnouncedModels(models), models);
  }
});

test("adds nothing for a creator the catalogue does not list", () => {
  assert.deepEqual(mergeAnnouncedModels([]), []);
});

test("finds the announcement of a model and of its variants only", () => {
  assert.equal(announcedModel("gpt-ada-xhigh")?.slug, "gpt-ada");
  assert.equal(announcedModel("gpt-adaptive"), null);
  assert.equal(announcedModel("text-embedding-ada-002"), null);
});

test("every figure is stated in both languages", () => {
  for (const entry of ANNOUNCED_MODELS) {
    const ids = new Set();
    for (const figure of entry.figures) {
      assert.ok(!ids.has(figure.id), figure.id);
      ids.add(figure.id);
      for (const text of [figure.benchmark, figure.measure, figure.value, ...(figure.baselines ?? []).map((b) => b.value)]) {
        if (text === null) continue;
        assert.ok(text.en.trim() && text.fr.trim(), figure.id);
      }
    }
  }
});

test("the text and the examples are given in both languages, from the creator's own servers", () => {
  for (const entry of ANNOUNCED_MODELS) {
    assert.ok(entry.summary.length > 0);
    for (const paragraph of entry.summary) assert.ok(paragraph.en.trim() && paragraph.fr.trim());
    for (const example of entry.examples) {
      const { protocol, hostname } = new URL(example.src);
      assert.equal(protocol, "https:");
      assert.ok(["cdn.openai.com", "images.ctfassets.net", "spacexsi.com"].includes(hostname), hostname);
      assert.ok(example.width > 0 && example.height > 0);
      for (const text of [example.alt, example.caption]) assert.ok(text.en.trim() && text.fr.trim());
      if (example.video?.figure) assert.match(example.video.figure, /^[a-z0-9-]+$/);
    }
  }
});

test("an entry for a model a source lists lends its figures and never adds the model", () => {
  const anthropic = { id: "anthropic", name: "Anthropic", slug: "anthropic" };
  const merged = mergeAnnouncedModels([testModel({ id: "x", name: "x", slug: "claude-fable-5-2", model_creator: anthropic, evaluations: {} })]);
  const slugs = merged.map((entry) => entry.slug);
  assert.ok(slugs.includes("claude-mythos-5-2"));
  assert.ok(slugs.includes("claude-mythos-preview"));
  assert.ok(!slugs.includes("modelsdev-anthropic-claude-mythos-5-1"));
  assert.equal(announcedModel("modelsdev-anthropic-claude-mythos-5-1")?.figuresOnly, true);
});

test("the Voxtral 3.1 family joins as speech models until a source brings each of them", async () => {
  const { modelKind } = await import("./model-kind.ts");
  const mistral = { id: "mistral", name: "Mistral", slug: "mistral" };
  const older = { ...model("voxtral-mini-transcribe-3"), model_creator: mistral };
  const added = mergeAnnouncedModels([older]).filter((entry) => entry.id.startsWith("announced:mistral/voxtral"));
  assert.deepEqual(added.map((entry) => [entry.slug, modelKind(entry)]), [
    ["voxtral-small-transcribe-3-1", "stt"],
    ["voxtral-mini-transcribe-3-1", "stt"],
    ["voxtral-mini-transcribe-realtime-3-1", "stt"],
    ["voxtral-mini-tts-3-1", "tts"],
  ]);
  // Artificial Analysis puts the maker in the name, and so in the slug.
  const measured = { ...model("mistral-voxtral-small-transcribe-3-1"), name: "Mistral Voxtral Small Transcribe 3.1", model_creator: mistral };
  assert.ok(!mergeAnnouncedModels([older, measured]).some((entry) => entry.slug === "voxtral-small-transcribe-3-1"));
  const listed = { ...model("voxtral-mini-tts-3-1"), model_creator: mistral };
  assert.equal(mergeAnnouncedModels([older, listed]).filter((entry) => entry.slug === listed.slug).length, 1);
});

test("the row added for an announcement goes once a source lists the model, even under a variant only", () => {
  const announced = required(mergeAnnouncedModels([model("gpt-6-2-astra")]).find((entry) => entry.slug === "gpt-ada"));
  assert.ok(announced.id.startsWith("announced:"));
  const kept = [model("gpt-6-2-astra"), announced];
  assert.equal(mergeAnnouncedModels(kept), kept);
  const listed = mergeAnnouncedModels([model("gpt-ada-high"), announced]);
  assert.deepEqual(listed.map((entry) => entry.slug).filter((slug) => slug.startsWith("gpt-ada")), ["gpt-ada-high"]);
});

test("Grok 5's announcement reaches its reasoning levels, not another version, and adds no model", () => {
  const entry = required(announcedModel("grok-5"));
  assert.equal(announcedModel("grok-5-high"), entry);
  for (const slug of ["grok-5-1", "grok-5-1-high", "grok-5-fast", "grok-50"]) assert.equal(announcedModel(slug), null, slug);
  const xai = { id: "xai", name: "SpaceXSI", slug: "xai" };
  assert.ok(!mergeAnnouncedModels([{ ...model("grok-4-7"), model_creator: xai }]).some((added) => added.slug === "grok-5"));
  const marathon = required(entry.figures.find(({ id }) => id === "swe-marathon"));
  assert.deepEqual(marathon.value, { en: "85.0%", fr: "85,0 %" });
  assert.deepEqual(marathon.baselines?.map(({ name }) => name), ["Claude Opus 5.5 (Max)", "GPT-6.3 Astra (Max)", "Gemini 4 Neon (Xhigh)"]);
});
