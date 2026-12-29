import { describe, expect, test } from "bun:test";
import { parseAa3dSearch } from "./aa3d-data.ts";
import { parseCodingAgentSearch } from "./coding-agents.ts";
import { parseDecisionIndexSearch } from "./decision-index-data.ts";
import { parseDeepSweSearch } from "./deepswe-data.ts";
import { parseFrontierCodeSearch } from "./frontiercode-data.ts";
import { searchChoice, searchDirection, searchQuery } from "./view-search.ts";

describe("view state carried by the address", () => {
  test("a query is trimmed and bounded, an empty one is left out", () => {
    expect(searchQuery("  gpt  ")).toBe("gpt");
    expect(searchQuery("   ")).toBeUndefined();
    expect(searchQuery(["gpt"])).toBeUndefined();
    expect(searchQuery("x".repeat(200))).toHaveLength(80);
  });

  test("a choice keeps neither its default nor an unknown value", () => {
    expect(searchChoice("tokens", ["cost", "tokens"], "cost")).toBe("tokens");
    expect(searchChoice("cost", ["cost", "tokens"], "cost")).toBeUndefined();
    expect(searchChoice("constructor", ["cost", "tokens"], "cost")).toBeUndefined();
    expect(searchDirection("asc", "desc")).toBe("asc");
    expect(searchDirection("desc", "desc")).toBeUndefined();
    expect(searchDirection("up", "desc")).toBeUndefined();
  });

  test("DeepSWE omits its defaults and keeps a direction only against the column's own", () => {
    expect(parseDeepSweSearch({ v: "v1.1", sort: "score", dir: "desc", efforts: "best", x: "cost" })).toEqual({ v: "v1.1" });
    expect(parseDeepSweSearch({ v: "v9", q: " claude ", efforts: "all", sort: "cost", dir: "asc", x: "time" }))
      .toEqual({ q: "claude", efforts: "all", sort: "cost", x: "time" });
    expect(parseDeepSweSearch({ sort: "cost", dir: "desc" })).toEqual({ sort: "cost", dir: "desc" });
    expect(parseDeepSweSearch({ sort: "__proto__", dir: "asc" })).toEqual({ dir: "asc" });
  });

  test("the coding agents accept a fixed column or a benchmark id, nothing else", () => {
    expect(parseCodingAgentSearch({ sort: "bench:deep_swe", dir: "asc" })).toEqual({ sort: "bench:deep_swe", dir: "asc" });
    expect(parseCodingAgentSearch({ sort: "tokens", dir: "asc" })).toEqual({ sort: "tokens" });
    expect(parseCodingAgentSearch({ sort: "index", dir: "desc", x: "cost" })).toEqual({});
    expect(parseCodingAgentSearch({ sort: "bench:<script>" })).toEqual({});
  });

  test("AA 3D, FrontierCode and the Decision Index keep only what differs from the default", () => {
    expect(parseAa3dSearch({ weights: "open", sort: "release", x: "turns" })).toEqual({ weights: "open", sort: "release", x: "turns" });
    expect(parseAa3dSearch({ weights: "all", sort: "elo", x: "time" })).toEqual({});
    expect(parseFrontierCodeSearch({ sort: "score", x: "tokens", q: "o3" })).toEqual({ q: "o3", x: "tokens" });
    expect(parseFrontierCodeSearch({ x: "turns" })).toEqual({});
    expect(parseDecisionIndexSearch({ kind: "llm", x: "time" })).toEqual({ kind: "llm", x: "time" });
    expect(parseDecisionIndexSearch({ kind: "all", x: "cost" })).toEqual({});
  });
});
