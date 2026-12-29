import assert from "node:assert/strict";
import test from "node:test";
import { htmlElements } from "./html-elements.ts";

test("htmlElements: reads attributes and content, whatever the case of the tag", () => {
  assert.deepEqual(htmlElements('<TR class="a"><td>1</td></TR><tr>\n<td>2</td></tr><track>', "tr"), [
    { attributes: ' class="a"', inner: "<td>1</td>" },
    { attributes: "", inner: "\n<td>2</td>" },
  ]);
});

test("htmlElements: stops at an element that never closes, and at its limit", () => {
  assert.deepEqual(htmlElements("<td>1</td><td>2", "td"), [{ attributes: "", inner: "1" }]);
  assert.equal(htmlElements("<td></td>".repeat(10), "td", 3).length, 3);
  const started = performance.now();
  assert.deepEqual(htmlElements("<tr class=x>".repeat(200_000), "tr"), []);
  assert.ok(performance.now() - started < 1000);
});
