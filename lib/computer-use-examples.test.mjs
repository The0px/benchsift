import assert from "node:assert/strict";
import test from "node:test";
import { COMPUTER_USE_EXAMPLES, mediaBytes, shotUrl, videoUrl } from "./computer-use-examples.ts";

/** @type {[string, import("./computer-use-examples.ts").ComputerUseExampleSet][]} */
const sets = Object.entries(COMPUTER_USE_EXAMPLES);

test("Every example set is pinned to a commit and names its licence", () => {
  for (const [key, set] of sets) {
    assert.match(set.revision, /^[0-9a-f]{40}$/, key);
    assert.ok(set.sourceUrl.includes(set.revision), key);
    if (set.base) assert.ok(set.base.includes(set.revision), key);
    assert.ok(set.license.name && set.license.href.startsWith("https://"), key);
    assert.equal(new Set(set.examples.map((example) => example.id)).size, set.examples.length, key);
  }
});

test("Every example is described in both languages, and a recording stays light", () => {
  for (const [key, set] of sets) {
    for (const { id, title, task, run } of set.examples) {
      for (const text of [title, task, run?.note, ...(run?.media.kind === "steps" ? run.media.shots.map((shot) => shot.alt) : [])]) {
        if (text) assert.ok(text.fr && text.en, `${key}/${id}`);
      }
      if (!run) continue;
      assert.ok(set.base, `${key}/${id}`);
      assert.ok(mediaBytes(run.media) > 0 && mediaBytes(run.media) < 8_000_000, `${key}/${id}`);
      if (typeof run.result === "number") assert.ok(run.result >= 0 && run.result <= 1, `${key}/${id}`);
      if (run.media.kind === "steps") {
        for (const { step } of run.media.shots) assert.ok(step >= 1 && step <= run.media.total, `${key}/${id}`);
      }
    }
  }
});

test("Files are addressed at the pinned commit", () => {
  const { osworld, cuaDriverBench } = COMPUTER_USE_EXAMPLES;
  assert.ok(shotUrl(osworld.base, osworld.examples[0].run.media, 1).endsWith("/052/gpt-5-5/step_0001.jpg"));
  assert.ok(videoUrl(cuaDriverBench.base, cuaDriverBench.examples[0].run.media).endsWith("/cdb-g04-r2-foreground/web.mp4#t=42.6"));
});
