import http from "node:http";

const port = process.env.PORT || "3000";
const secret = process.env.CRON_SECRET;
const requestedTimeout = Number(process.env.REFRESH_CACHE_TIMEOUT_MS || 1_800_000);
const timeoutMs = Number.isFinite(requestedTimeout) && requestedTimeout > 0 ? requestedTimeout : 1_800_000;
const jsonOutput = process.argv.includes("--json");
const started = Date.now();
let lastLine = started;
/** @param {string} message */
function log(message) {
  lastLine = Date.now();
  if (!jsonOutput) console.log(`${new Date().toISOString()} [refresh] ${message}`);
}
/** @param {number} ms */
function duration(ms) { return `${Math.round(ms / 1000)}s`; }

if (!secret) {
  console.error("[refresh] FAILED: CRON_SECRET is not configured.");
  process.exit(1);
}

const STREAM_TYPE = "application/x-ndjson";

/**
 * Calls the app and resolves with its JSON result. A streamed answer (the
 * refresh) is one JSON object per line: `{"progress": "..."}` lines are
 * printed as they arrive, and the line with `ok` is the result.
 * @param {string} path
 * @param {"GET" | "POST"} method
 */
function requestLocalApp(path, method) {
  return new Promise((resolve, reject) => {
    const request = http.request({ hostname: "127.0.0.1", port, path, method,
      headers: { authorization: `Bearer ${secret}`, accept: `${STREAM_TYPE}, application/json` },
    }, (response) => {
      const streamed = (response.headers["content-type"] ?? "").includes(STREAM_TYPE);
      let body = "";
      /** @type {unknown} */
      let result;
      /** @param {string} line */
      const readLine = (line) => {
        if (!line.trim()) return;
        let data;
        try { data = JSON.parse(line); } catch { return; }
        if (!data || typeof data !== "object") return;
        if (typeof data.progress === "string") log(data.progress);
        else if ("ok" in data) result = data;
      };
      response.setEncoding("utf8");
      response.on("data", (chunk) => {
        body += chunk;
        if (!streamed) return;
        const lines = body.split("\n");
        body = lines.pop() ?? "";
        lines.forEach(readLine);
      });
      response.on("error", () => reject(new Error("Response interrupted")));
      response.on("end", () => {
        if (!response.statusCode || response.statusCode < 200 || response.statusCode >= 300) {
          reject(new Error(`HTTP ${response.statusCode || 0} from ${path}`));
          return;
        }
        try {
          if (streamed) readLine(body);
          const data = streamed ? result : JSON.parse(body);
          // The app's own words stay in its logs: only a fixed sentence is printed.
          if (data?.ok === false) {
            reject(new Error("Catalogue refresh failed, the previous catalogue is kept. The application logs name the failed stage"));
            return;
          }
          if (data?.ok !== true) throw new Error();
          resolve(data);
        } catch { reject(new Error(`Invalid response from ${path}`)); }
      });
    });
    const deadline = setTimeout(() => {
      // Bun's ClientRequest.destroy does not always emit an error event.
      reject(new Error("Local application request timed out"));
      request.destroy();
    }, timeoutMs);
    request.on("close", () => clearTimeout(deadline));
    request.on("error", () => reject(new Error("Local application unavailable or request timed out")));
    request.end();
  });
}

log("Starting catalogue refresh.");
// Said only when the app has been quiet for a while: a long source is still being read.
const progress = setInterval(() => {
  if (Date.now() - lastLine >= 30_000) log(`Still working (${duration(Date.now() - started)})…`);
}, 5_000);
try {
  const refresh = await requestLocalApp("/api/cron/refresh", "POST");
  if (!Number.isSafeInteger(refresh.count) || refresh.count <= 0) throw new Error("Refresh returned an empty or invalid catalogue");
  log(`Catalogue updated: ${refresh.count} models in ${duration(refresh.durationMs ?? Date.now() - started)}.`);
  const stats = refresh.stats ?? {};
  const labels = {
    apiModels: "Artificial Analysis (language)", mediaModels: "Artificial Analysis (media)",
    cyberIndexModels: "Artificial Analysis Cyber Index",
    openRouterEnrichedModels: "Enriched with OpenRouter", huggingFaceEnrichedModels: "Enriched with Hugging Face",
    modelsDevEnrichedModels: "Enriched with Models.dev", retainedHistoricalModels: "Historical models retained",
    transientRetries: "Upstream retries",
  };
  for (const [key, label] of Object.entries(labels)) if (Number.isFinite(stats[key])) log(`${label}: ${stats[key]}`);
  log("Checking persisted cache…");
  const status = await requestLocalApp("/api/cron/status", "GET");
  if (!status.exists || !status.valid || !status.fresh || status.count !== refresh.count) {
    throw new Error("Cache verification failed: expected a fresh, valid cache with the refreshed model count");
  }
  log(`SUCCESS: cache verified (${status.count} models, refreshed ${status.refreshedAt}). Total ${duration(Date.now() - started)}.`);
  if (jsonOutput) console.log(JSON.stringify({ ok: true, count: refresh.count, stats, durationMs: Date.now() - started, cache: { valid: status.valid, fresh: status.fresh, count: status.count, refreshedAt: status.refreshedAt } }));
} catch (error) {
  const reason = error instanceof Error ? error.message : "Refresh failed";
  console.error(`${new Date().toISOString()} [refresh] FAILED after ${duration(Date.now() - started)}: ${reason}.`);
  process.exitCode = 1;
} finally { clearInterval(progress); }
