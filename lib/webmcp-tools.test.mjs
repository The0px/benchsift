import assert from "node:assert/strict";
import test from "node:test";
import { load } from "cheerio/slim";
import { BENCHMARK_LINKS } from "../components/nav-links.ts";
import { mcpServerCard } from "./agent-discovery.ts";
import { webMcpTools } from "./webmcp-tools.ts";

const origin = "https://example.test";

/** @param {"window" | "document"} name @param {object} value @param {() => void} run */
function withBrowserObject(name, value, run) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis, name, { value, configurable: true });
  try {
    run();
  } finally {
    if (previous) Object.defineProperty(globalThis, name, previous);
    else Reflect.deleteProperty(globalThis, name);
  }
}

test("the optional browser tools register without reading the DOM or navigating", () => {
  const tools = webMcpTools();
  assert.deepEqual(tools.map((tool) => tool.name), [
    "search_visible_models", "open_creator_profile", "open_benchsift_page",
  ]);
  assert.deepEqual(mcpServerCard().capabilities.tools, tools.map(({ name, description }) => ({ name, description })));
  assert.deepEqual(tools[1].execute({ creator: "" }), { error: "invalid_creator" });
});

test("every page advertised to the browser opens its matching BenchSift address", () => {
  const [, creator, pages] = webMcpTools();
  /** @type {string[]} */
  const opened = [];
  /** @type {Pick<Location, "origin" | "pathname" | "assign">} */
  const location = { origin, pathname: "/", assign: (path) => opened.push(String(path)) };
  withBrowserObject("window", { location }, () => {
    const destinations = ["/", "/compare", "/benchmarks", ...BENCHMARK_LINKS.map(({ href }) => href)];
    const advertised = pages.inputSchema.properties.page.enum;
    assert.ok(advertised);
    assert.equal(advertised.length, destinations.length);
    for (const href of destinations) {
      const leaf = href.slice(href.lastIndexOf("/") + 1).replaceAll("-", "_");
      const page = href === "/agents/coding" ? "coding_agents" : leaf || "home";
      assert.ok(advertised.includes(page), href);
      assert.deepEqual(pages.execute({ page }), { url: origin + href });
    }
    assert.deepEqual(opened, destinations);
    assert.deepEqual(creator.execute({ creator: " OpenAI " }), { url: origin + "/creators/openai" });
    assert.equal(opened.at(-1), "/creators/openai");
    location.pathname = "/fr/about";
    assert.deepEqual(pages.execute({ page: "benchsift_score" }), { url: origin + "/fr/benchmarks/benchsift-score" });
    assert.deepEqual(creator.execute({ creator: "openai" }), { url: origin + "/fr/creators/openai" });
    assert.deepEqual(pages.execute({ page: "constructor" }), { url: origin + "/fr" });
    assert.deepEqual(opened.slice(-3), ["/fr/benchmarks/benchsift-score", "/fr/creators/openai", "/fr"]);
  });
});

test("the browser search finds ten distinct model links in either language", () => {
  const [search] = webMcpTools();
  for (const prefix of ["", "/fr"]) {
    const root = prefix + "/models/";
    const $ = load([
      '<a href="/examples">Demo</a>',
      `<a href="${root}0"></a>`,
      ...Array.from({ length: 12 }, (_, i) => `<a href="${root}${i}">Demo   ${i}</a>`.repeat(2)),
    ].join(""));
    const document = {
      /** @param {string} selector */
      querySelectorAll(selector) {
        return $(selector).toArray().map(el => ({
          textContent: $(el).text(), href: origin + $(el).attr("href"),
        }));
      },
    };
    withBrowserObject("document", document, () => {
      assert.deepEqual(search.execute({ query: " DEMO " }), {
        results: Array.from({ length: 10 }, (_, i) => ({ title: "Demo " + i, url: origin + root + i })),
      });
      assert.deepEqual(search.execute({ query: "Demo 11" }), {
        results: [{ title: "Demo 11", url: origin + root + "11" }],
      });
    });
  }
});
