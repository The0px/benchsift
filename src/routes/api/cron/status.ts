import { createFileRoute } from "@tanstack/react-router";
import { readModelsCacheSummary } from "@/lib/cron-cache";
import { refuseCron } from "@/lib/cron-auth";

function methodNotAllowed(): Response {
  return new Response(JSON.stringify({ error: "method not allowed" }), {
    status: 405,
    headers: {
      "content-type": "application/json",
      "allow": "GET",
    },
  });
}

async function handle(request: Request): Promise<Response> {
  const refusal = refuseCron(request);
  if (refusal) return refusal;

  const summary = await readModelsCacheSummary();
  return Response.json({ ok: true, ...summary });
}

export const Route = createFileRoute("/api/cron/status")({
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
      POST: () => methodNotAllowed(),
    },
  },
});
