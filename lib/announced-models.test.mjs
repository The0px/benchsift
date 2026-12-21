import assert from "node:assert/strict";
import test from "node:test";

import { ANNOUNCED_MODELS, announcedModel, mergeAnnouncedModels } from "./announced-models.ts";
import { modelAccessRestriction } from "./model-availability.ts";

const openai = { id: "openai", name: "OpenAI", slug: "openai" };
const model = (slug, extra = {}) => ({ id: slug, name: slug, slug, model_creator: openai, evaluations: {}, ...extra });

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
      assert.ok(["cdn.openai.com", "images.ctfassets.net"].includes(hostname), hostname);
      assert.ok(example.width > 0 && example.height > 0);
      for (const text of [example.alt, example.caption]) assert.ok(text.en.trim() && text.fr.trim());
    }
  }
});

test("an entry for a model a source lists lends its figures and never adds the model", () => {
  const anthropic = { id: "anthropic", name: "Anthropic", slug: "anthropic" };
  const merged = mergeAnnouncedModels([{ id: "x", name: "x", slug: "claude-fable-5-2", model_creator: anthropic, evaluations: {} }]);
  const slugs = merged.map((entry) => entry.slug);
  assert.ok(slugs.includes("claude-mythos-5-2"));
  assert.ok(slugs.includes("claude-mythos-preview"));
  assert.ok(!slugs.includes("modelsdev-anthropic-claude-mythos-5-1"));
  assert.equal(announcedModel("modelsdev-anthropic-claude-mythos-5-1")?.figuresOnly, true);
});
