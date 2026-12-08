import assert from "node:assert/strict";
import { test } from "node:test";
import { PAGE_MOTION, pageThemeOf } from "./page-theme.ts";

test("a benchmark page wears its source's theme, in both languages", () => {
  assert.equal(pageThemeOf("/benchmarks/deepswe"), "datacurve");
  assert.equal(pageThemeOf("/fr/benchmarks/deepswe"), "datacurve");
  assert.equal(pageThemeOf("/benchmarks/robotics"), "aa");
  assert.equal(pageThemeOf("/agents/coding"), "aa");
  assert.equal(pageThemeOf("/benchmarks/android-bench"), "android");
  assert.equal(pageThemeOf("/fr/benchmarks/open-asr"), "huggingface");
  // Each benchmark wears its own source, even when Hugging Face hosts it.
  assert.equal(pageThemeOf("/benchmarks/mteb"), "mteb");
  assert.equal(pageThemeOf("/benchmarks/lmarena"), "lmarena");
  assert.equal(pageThemeOf("/fr/benchmarks/arc-agi"), "arcprize");
  assert.equal(pageThemeOf("/benchmarks/matharena"), "matharena");
});

test("BenchSift's own pages keep its theme, the benchmark hub included", () => {
  for (const path of ["/", "/fr", "/models", "/about", "/compare", "/benchmarks", "/benchmarks/", "/fr/benchmarks", "/fr/benchmarks/"]) {
    assert.equal(pageThemeOf(path), "benchsift", path);
  }
});

test("a model or creator page is tinted, and every theme has its way of arriving", () => {
  assert.equal(pageThemeOf("/models/gpt-5"), "creator");
  assert.equal(pageThemeOf("/fr/creators/anthropic"), "creator");
  // The directory lists models: it is not one model's page.
  assert.equal(pageThemeOf("/models"), "benchsift");
  for (const theme of ["benchsift", "creator", "aa", "epoch", "datacurve", "cognition", "cursor", "android", "nous", "huggingface", "lmarena", "arcprize", "matharena", "mteb"]) assert.ok(PAGE_MOTION[theme], theme);
});
