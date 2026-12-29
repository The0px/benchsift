import "@tanstack/react-start/server-only";

import { createHash, timingSafeEqual } from "node:crypto";
import { logEvent } from "./logger";

const MIN_SECRET_LENGTH = 32;
let warnedShortSecret = false;

function unauthorized(reason: string): Response {
  return new Response(JSON.stringify({ error: reason }), {
    status: 401,
    headers: { "content-type": "application/json" },
  });
}

const digest = (value: string) => createHash("sha256").update(value).digest();

const FAILURE_WINDOW_MS = 10 * 60_000;
const MAX_FAILURES = 10;
let failures: number[] = [];

// Le planificateur appelle 127.0.0.1 sans passer par le proxy : seules les requêtes venues du domaine public sont comptées, pour qu'un attaquant ne puisse pas le bloquer.
function isForwarded(request: Request): boolean {
  return ["x-forwarded-for", "x-forwarded-host", "cf-connecting-ip", "forwarded"].some((name) => request.headers.has(name));
}

function tooManyAttempts(): Response {
  return new Response(JSON.stringify({ error: "too many attempts" }), {
    status: 429,
    headers: { "content-type": "application/json", "retry-after": String(FAILURE_WINDOW_MS / 1000) },
  });
}

/** Null when the request carries `Authorization: Bearer <CRON_SECRET>`, the refusal otherwise. */
export function refuseCron(request: Request): Response | null {
  const expected = process.env.CRON_SECRET;
  if (!expected) return unauthorized("CRON_SECRET not configured");
  if (expected.length < MIN_SECRET_LENGTH && !warnedShortSecret) {
    warnedShortSecret = true;
    logEvent("warn", "cron.secret_short", { minimum: MIN_SECRET_LENGTH });
  }

  const forwarded = isForwarded(request);
  const now = Date.now();
  failures = failures.filter((at) => now - at < FAILURE_WINDOW_MS);
  if (forwarded && failures.length >= MAX_FAILURES) return tooManyAttempts();

  const header = request.headers.get("authorization") ?? "";
  const provided = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (provided && timingSafeEqual(digest(provided), digest(expected))) return null;
  if (forwarded) failures.push(now);
  return unauthorized("invalid token");
}
