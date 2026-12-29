// Manual refresh trigger. In Dokploy, schedule an external cron job to call
// this endpoint with `Authorization: Bearer <CRON_SECRET>`.
import { createFileRoute } from "@tanstack/react-router";
import { refreshModelsCache } from "@/lib/api";
import { expireHtmlCache } from "@/lib/html-cache";
import { warmBenchmarkCaches } from "@/lib/benchmark-warmup";
import { watchProgress } from "@/lib/refresh-progress";
import { refuseCron } from "@/lib/cron-auth";

/** Asked for by `scripts/refresh-cache.mjs`: one JSON object per line, as the refresh goes. */
const STREAM_TYPE = "application/x-ndjson";

function methodNotAllowed(): Response {
  return new Response(JSON.stringify({ error: "method not allowed" }), {
    status: 405,
    headers: {
      "content-type": "application/json",
      "allow": "POST",
    },
  });
}

async function handle(request: Request): Promise<Response> {
  const refusal = refuseCron(request);
  if (refusal) return refusal;

  if ((request.headers.get("accept") ?? "").includes(STREAM_TYPE)) return streamRefresh();
  const result = await refresh();
  // Benchmark sources whose six hours ran out refresh in the background, before a visitor asks.
  if (result.ok) void warmBenchmarkCaches();
  return Response.json(result, { status: result.ok ? 200 : 500 });
}

type RefreshResult = { ok: true; durationMs: number } & Awaited<ReturnType<typeof refreshModelsCache>>
  | { ok: false; error: string; durationMs: number };

async function refresh(): Promise<RefreshResult> {
  const started = Date.now();
  try {
    const result = await refreshModelsCache();
    // Cached model pages render again with the new catalogue on their next visit.
    await expireHtmlCache();
    return { ok: true, ...result, durationMs: Date.now() - started };
  } catch {
    return {
      ok: false,
      error: "Catalogue refresh failed. See the application logs for the last completed stage.",
      durationMs: Date.now() - started,
    };
  }
}

/**
 * The refresh's progress lines (`{"progress": "..."}`) as they happen, then
 * its result, then the benchmark sources' updates. The status stays 200 once
 * streaming starts: the result line says whether the refresh succeeded.
 */
function streamRefresh(): Response {
  const encoder = new TextEncoder();
  let stop = () => {};
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (line: object) => {
        try { controller.enqueue(encoder.encode(`${JSON.stringify(line)}\n`)); } catch { /* The caller left. */ }
      };
      stop = watchProgress((message) => send({ progress: message }));
      try {
        const result = await refresh();
        send(result);
        if (result.ok) await warmBenchmarkCaches();
      } finally {
        stop();
        try { controller.close(); } catch { /* Already closed by the caller. */ }
      }
    },
    cancel() { stop(); },
  });
  return new Response(body, { headers: { "content-type": STREAM_TYPE, "cache-control": "no-store" } });
}

export const Route = createFileRoute("/api/cron/refresh")({
  server: {
    handlers: {
      GET: () => methodNotAllowed(),
      POST: ({ request }) => handle(request),
    },
  },
});
