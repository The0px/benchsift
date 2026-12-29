import assert from "node:assert/strict";
import { required } from "./test-fixtures.ts";
import { readFileSync } from "node:fs";
import test from "node:test";
import { playRecording } from "../server/mascot-audio.ts";

const side = "borrowed-light.mp3";
const source = readFileSync(new URL("../public/mascot/" + side, import.meta.url));
const request = (name = side, headers = {}, method = "GET") =>
  new Request("https://example.test/mascot/play/" + name, { headers, method });
/** @param {string} path */
const read = async (path) => {
  assert.equal(path, "/mascot/" + side);
  return new Response(source, { headers: { "Content-Type": "audio/mpeg" } });
};
const noRead = async () => assert.fail("This request should not read the file");

test("only listed recordings are served and HEAD reports their original byte lengths", async () => {
  for (const file of [side, "needle-and-wing.mp3", "kingfisher-call.mp3", "needle-and-wing.m4a", "borrowed-light.m4a"]) {
    const response = await playRecording(request(file, {}, "HEAD"), noRead);
    assert.equal(response.status, 200);
    assert.equal(response.body, null);
    assert.equal(response.headers.get("Accept-Ranges"), "bytes");
    assert.equal(response.headers.get("Content-Type"), file.endsWith(".m4a") ? "audio/mp4" : "audio/mpeg");
    assert.equal(+required(response.headers.get("Content-Length")), readFileSync(new URL("../public/mascot/" + file, import.meta.url)).length);
  }
  for (const file of ["unknown.mp3", "kingfisher-call.m4a", "borrowed-light.m4a.bak", "kingfisher-perched.webp", "LICENSE.txt", side + ".json"]) {
    assert.equal((await playRecording(request(file), noRead)).status, 404);
  }
  assert.equal((await playRecording(request(side, {}, "POST"), noRead)).status, 405);
});

test("byte probes and seeks return the requested part of the actual recording", async () => {
  const size = source.length;
  for (const [range, start, end] of /** @type {const} */ ([
    ["0-1", 0, 1], ["100000-100020", 100000, 100020],
    ["-42", size - 42, size - 1], ["380157-", 380157, size - 1], ["790000-999999", 790000, size - 1],
  ])) {
    const result = await playRecording(request(side, { Range: "bytes=" + range }), read);
    assert.equal(result.status, 206);
    assert.equal(result.headers.get("Content-Range"), "bytes " + start + "-" + end + "/" + size);
    assert.equal(+required(result.headers.get("Content-Length")), end - start + 1);
    assert.deepEqual(Buffer.from(await result.arrayBuffer()), source.subarray(start, end + 1));
  }
  for (const range of ["-0", size + "-", "9-5"]) {
    const result = await playRecording(request(side, { Range: "bytes=" + range }), noRead);
    assert.equal(result.status, 416);
    assert.equal(result.headers.get("Content-Range"), "bytes */" + size);
  }
});

test("both indexed sides put the seek table before the music and support a probe within it", async () => {
  for (const file of ["needle-and-wing.m4a", "borrowed-light.m4a"]) {
    const data = readFileSync(new URL("../public/mascot/" + file, import.meta.url));
    const at = data.indexOf("moov");
    assert.ok(at > 0 && at < data.indexOf("mdat"));
    const response = await playRecording(request(file, { Range: `bytes=${at}-${at + 3}` }), async (path) => {
      assert.equal(path, "/mascot/" + file);
      return new Response(data, { headers: { "Content-Type": "audio/mp4" } });
    });
    assert.equal(response.status, 206);
    assert.equal(response.headers.get("Content-Type"), "audio/mp4");
    assert.equal(await response.text(), "moov");
  }
});

test("revalidation and stale If-Range requests cannot mix two editions of a track", async () => {
  const full = await playRecording(request(), read);
  assert.equal(full.status, 200);
  assert.deepEqual(Buffer.from(await full.arrayBuffer()), source);
  const etag = full.headers.get("ETag");
  assert.ok(etag);
  const same = await playRecording(request(side, { "If-None-Match": etag }), noRead);
  assert.equal(same.status, 304);
  assert.equal(same.body, null);
  const different = await playRecording(request(side, { "If-Range": '"older"', Range: "bytes=0-1" }), read);
  assert.equal(different.status, 200);
  assert.deepEqual(Buffer.from(await different.arrayBuffer()), source);
  const missing = await playRecording(request(), async () => new Response(null, { status: 404 }));
  assert.equal(missing.status, 404);
});
