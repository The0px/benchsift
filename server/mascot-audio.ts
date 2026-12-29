import { readFile } from "node:fs/promises";
import { defineHandler, serverFetch } from "nitro";
import { files } from "../docs/mascot-export.json";

// Only reviewed audio files have a playback URL. The in-process GET
// reads a fixed public asset, never a path or a host supplied by a visitor.
const audioType = (name: string) => name.endsWith(".m4a") ? "audio/mp4" : "audio/mpeg";
const tracks = new Map(Object.entries(files)
  .filter(([name]) => name.endsWith(".m4a") || name.endsWith(".mp3"))
  .map(([name, meta]) => ["/mascot/play/" + name, {
    ...meta, path: "/mascot/" + name, type: audioType(name),
  }]));

export async function playRecording(request: Request, read: (path: string) => Promise<Response>) {
  const track = tracks.get(new URL(request.url).pathname);
  if (!track) return new Response(null, { status: 404 });
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  const size = track.bytes;
  const etag = '"' + track.sha256 + '"';
  const headers = new Headers({
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=0, must-revalidate",
    "Content-Type": track.type,
    ETag: etag,
  });
  if (request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers });
  }
  if (request.method === "HEAD") {
    headers.set("Content-Length", String(size));
    return new Response(null, { headers });
  }

  // Safari probes the first two bytes. Chrome requests the end of side B
  // when the listener jumps to the star. Ignore unsupported multipart ranges.
  const validator = request.headers.get("if-range");
  const range = validator && validator !== etag ? null
    : /^bytes=(\d*)-(\d*)$/i.exec(request.headers.get("range") ?? "");
  const partial = range && (range[1] || range[2]);
  let start = 0, end = size - 1;
  if (range && partial) {
    if (!range[1]) start = Math.max(0, size - Number(range[2]));
    else {
      start = Number(range[1]);
      if (range[2]) end = Math.min(end, Number(range[2]));
    }
    if (start > end) {
      headers.set("Content-Range", "bytes */" + size);
      return new Response(null, { status: 416, headers });
    }
    headers.set("Content-Range", "bytes " + start + "-" + end + "/" + size);
  }
  const source = await read(track.path);
  if (source.status !== 200 || !source.headers.get("content-type")?.startsWith("audio/")) {
    return new Response(null, { status: 404 });
  }
  const body = await source.blob();
  if (body.size !== size) return new Response(null, { status: 503 });
  headers.set("Content-Length", String(end - start + 1));
  return new Response(partial ? body.slice(start, end + 1) : body, { status: partial ? 206 : 200, headers });
}

async function publicAudio(path: string) {
  // During development Vite owns public/. Nitro has no built server entry
  // from which to resolve its in-process public asset paths yet.
  if (process.env.NODE_ENV !== "development") return serverFetch(path);
  const bytes = await readFile("public" + path);
  return new Response(bytes, { headers: { "Content-Type": audioType(path) } });
}

export default defineHandler((event) => playRecording(event.req, publicAudio));
