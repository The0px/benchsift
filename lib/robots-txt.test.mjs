import assert from "node:assert/strict";
import test from "node:test";
import { robotsTxt } from "./robots-txt.ts";
import { SITE_URL } from "./seo.ts";

test("robots.txt keeps crawl rules and declares the absolute sitemap URL", () => {
  const body = robotsTxt();
  assert.match(body, /User-agent: \*\r?\nContent-Signal: search=yes, ai-input=yes, ai-train=no/);
  assert.match(body, /^Disallow: \/api\/$/m);
  assert.equal(
    body
      .split("\n")
      .find((line) => line.startsWith("Sitemap:")),
    `Sitemap: ${SITE_URL}/sitemap.xml`,
  );
});