import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

import { createServer } from "vite";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
let server;
let examples;

before(async () => {
  server = await createServer({
    configFile: false,
    root: projectRoot,
    logLevel: "silent",
    resolve: { alias: { "@": projectRoot } },
    server: { middlewareMode: true },
  });
  examples = await server.ssrLoadModule("/lib/model-examples.ts");
});

after(async () => {
  await server?.close();
});

test("every example set is pinned to a commit of one official repository", () => {
  const { MODEL_EXAMPLE_SETS } = examples;
  assert.ok(MODEL_EXAMPLE_SETS.length > 0);
  const repos = MODEL_EXAMPLE_SETS.map((set) => set.repo.toLowerCase());
  assert.equal(new Set(repos).size, repos.length, "a repository is listed once");
  const slugs = MODEL_EXAMPLE_SETS.flatMap((set) => set.slugs ?? []);
  assert.equal(new Set(slugs).size, slugs.length, "a slug names one set");
  for (const set of MODEL_EXAMPLE_SETS) {
    assert.match(set.repo, /^[A-Za-z0-9][\w.-]*\/[A-Za-z0-9][\w.-]*$/, set.repo);
    // A branch name would let the repository change what the page shows.
    assert.match(set.revision, /^[0-9a-f]{40}$/, `${set.repo} is pinned to a commit`);
    assert.ok(set.license && set.license !== "other", `${set.repo} names its licence`);
    assert.ok(set.items.length > 0, `${set.repo} has items`);
  }
});

test("every example is a described file inside the repository, and a set stays within its weight", () => {
  const { MODEL_EXAMPLE_SETS, EXAMPLE_SET_BUDGET_BYTES } = examples;
  for (const set of MODEL_EXAMPLE_SETS) {
    const paths = set.items.map((item) => item.path);
    assert.equal(new Set(paths).size, paths.length, `${set.repo} lists a file once`);
    for (const item of set.items) {
      assert.match(item.path, /^[\w.-]+(?:\/[\w.-]+)*\.(?:jpg|jpeg|png|webp|wav|mp3|flac)$/, `${set.repo}/${item.path}`);
      assert.ok(!item.path.split("/").includes(".."), `${set.repo}/${item.path} stays in the repository`);
      assert.ok(Number.isInteger(item.bytes) && item.bytes > 0, `${item.path} states its size`);
      for (const lang of ["fr", "en"]) assert.ok(item.alt[lang]?.trim().length > 10, `${item.path} is described in ${lang}`);
      if (item.kind === "image") {
        // The page reserves the picture's place before it loads.
        assert.ok(item.width > 0 && item.height > 0, `${item.path} states its dimensions`);
        assert.equal(item.text, undefined);
      } else {
        assert.equal(item.kind, "audio");
      }
    }
    const weight = set.items.reduce((sum, item) => sum + item.bytes, 0);
    assert.ok(weight <= EXAMPLE_SET_BUDGET_BYTES, `${set.repo} weighs ${weight} bytes`);
  }
});

test("a model finds its examples by its repository or by a listed slug, at the pinned commit", () => {
  const { modelExamples } = examples;
  const byRepo = modelExamples({ slug: "anything", huggingface_id: "black-forest-labs/flux.2-klein-4b" });
  assert.equal(byRepo.repo, "black-forest-labs/FLUX.2-klein-4B");
  assert.equal(byRepo.repoUrl, "https://huggingface.co/black-forest-labs/FLUX.2-klein-4B/tree/e7b7dc27f91deacad38e78976d1f2b499d76a294");
  assert.equal(byRepo.items[0].url, "https://huggingface.co/black-forest-labs/FLUX.2-klein-4B/resolve/e7b7dc27f91deacad38e78976d1f2b499d76a294/realism.jpg");

  const bySlug = modelExamples({ slug: "kokoro-82m-v1-0", huggingface_id: null });
  assert.equal(bySlug.repo, "hexgrad/Kokoro-82M");
  assert.equal(bySlug.items[0].kind, "audio");
  assert.ok(bySlug.items[0].url.endsWith("/samples/HEARME.wav"));

  const byAlias = modelExamples({ slug: "renamed", alias_slugs: ["hidream-i1-dev"] });
  assert.equal(byAlias.repo, "HiDream-ai/HiDream-I1-Dev");

  assert.equal(modelExamples({ slug: "gpt-5", alias_slugs: [], huggingface_id: null }), null);
  // Another repository of the same creator is not this model's.
  assert.equal(modelExamples({ slug: "flux-2-dev", huggingface_id: "black-forest-labs/FLUX.2-dev" }), null);
});

test("the gallery lists one catalogue model per set, in the order of the list", () => {
  const { exampleModels } = examples;
  const model = (slug, huggingface_id) => ({ slug, name: slug, huggingface_id, model_creator: { name: "Creator", slug: "creator" } });
  const listed = exampleModels([
    model("kokoro-82m-v1-0", "hexgrad/Kokoro-82M"),
    model("unrelated", "someone/else"),
    model("flux-a", "black-forest-labs/FLUX.2-klein-4B"),
    model("flux-b", "black-forest-labs/flux.2-klein-4b"),
  ]);
  assert.deepEqual(listed.map((entry) => entry.slug), ["flux-a", "kokoro-82m-v1-0"]);
  assert.equal(listed[0].examples.repo, "black-forest-labs/FLUX.2-klein-4B");
  assert.deepEqual(exampleModels([model("unrelated", null)]), []);
});
