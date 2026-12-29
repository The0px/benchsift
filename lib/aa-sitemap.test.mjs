import { test } from "bun:test";
import assert from "node:assert/strict";
import { extractAAModelSitemapSlugs, isSafeModelSlug } from "./aa-sitemap";

const origin = "https://artificialanalysis.ai";
/** @param {string[]} paths */
const sitemap = (paths) => `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  ${paths.map((path) => `<url><loc>\n${origin}${path}\n</loc></url>`).join("\n")}
</urlset>`;

test("never turns a creator or other nested page into a model candidate", () => {
  const xml = sitemap([
    "/models/creators/xai", "/models/creators/longcat", "/models/creators",
    "/models/releases", "/models/compare", "/models/deepseek-v3/providers",
    "/models/grok-4", "/models/deepseek-v3",
  ]);
  assert.deepEqual(extractAAModelSitemapSlugs(xml), ["grok-4", "deepseek-v3"]);
  assert.equal(isSafeModelSlug("creators"), false);
});

test("accepts direct, canonical model locations only, keeping order and deduplicating trailing slashes", () => {
  const xml = sitemap([
    "/models/glm-5.3/", "/models/glm-5.3", "/models/model_2",
    "/models/m0", "/models/fake?view=all", "/models/fake#summary",
  ]).replace("</urlset>", `<loc>https://unrelated.example/models/foreign-model</loc>
  <alternate href="${origin}/models/not-a-loc"/>
  <image:loc>${origin}/models/embedded-image</image:loc></urlset>`);
  assert.deepEqual(extractAAModelSitemapSlugs(xml), ["glm-5.3", "model_2"]);
});
