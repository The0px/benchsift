import assert from "node:assert/strict";
import test from "node:test";
import { resolveFlightReferences } from "./aa-flight.ts";

test("resolveFlightReferences: resolves shared records, and refuses a payload that unfolds without end", () => {
  const small = new Map([["1", ["$2", "$2"]], ["2", { a: 1 }]]);
  assert.deepEqual(resolveFlightReferences("$1", small), [{ a: 1 }, { a: 1 }]);

  const wide = Array.from({ length: 100 }, () => "x");
  const bomb = new Map(Array.from({ length: 8 }, (_, level) =>
    [(level + 1).toString(16), level === 7 ? wide : Array.from({ length: 100 }, () => `$${(level + 2).toString(16)}`)]));
  assert.throws(() => resolveFlightReferences("$1", bomb), /too large/);
});
