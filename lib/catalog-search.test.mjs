import assert from "node:assert/strict";
import test from "node:test";

import {
  catalogStateFromSearch,
  parseCatalogSearch,
  sameCatalogSearch,
  searchFromCatalogState,
} from "./catalog-search.ts";

test("catalogue search keeps only known values and omits defaults", () => {
  assert.deepEqual(
    parseCatalogSearch({ q: "  claude  ", rank: "coding", provider: "anthropic", weights: "open", junk: "x" }),
    { q: "claude", rank: "coding", provider: "anthropic", weights: "open" },
  );
  assert.deepEqual(parseCatalogSearch({ rank: "intelligence", provider: "../etc", weights: "maybe" }), {});
});

test("catalogue state round-trips through the URL", () => {
  for (const search of /** @type {const} */ ([{}, { rank: "special" }, { rank: "computer_use" }, { rank: "computer_use_osworld2" }, { rank: "image_to_video", q: "veo" }, { rank: "cyber", provider: "openai", weights: "closed" }])) {
    const round = searchFromCatalogState(catalogStateFromSearch(search));
    assert.ok(sameCatalogSearch(round, search), JSON.stringify(search));
  }
});

test("links from the former full table open the ranking", () => {
  assert.deepEqual(parseCatalogSearch({ view: "table", sort: "speed", dir: "asc", min: 40, type: "image" }), { rank: "speed" });
  assert.deepEqual(parseCatalogSearch({ view: "advanced", sort: "price_asc" }), { rank: "price_asc" });
  assert.deepEqual(parseCatalogSearch({ view: "table", sort: "context" }), {});
  assert.deepEqual(parseCatalogSearch({ sort: "price", rank: "math" }), { rank: "math" });
  for (const sort of ["constructor", "__proto__", "toString", "valueOf"]) assert.deepEqual(parseCatalogSearch({ sort }), {});
});
