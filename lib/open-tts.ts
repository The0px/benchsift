import "@tanstack/react-start/server-only";

import { fetchWithRetry } from "./fetch-with-retry";
import { leaderboardSource } from "./leaderboard-source";
import { OPEN_TTS_HARDWARE, OPEN_TTS_MAIN_BOARD, parseGradioEvents, parseOpenTtsConfig, parseOpenTtsStreaming, parseOpenTtsVoice } from "./open-tts-data";

const SPACE_URL = "https://hf-audio-open-tts-leaderboard.hf.space";
const HEADERS = { "User-Agent": "BenchSift/1.0 (+https://benchsift.nxtaigen.com)" };
const FETCH_TIMEOUT_MS = 20_000;

const unavailable = () => new Error("Open TTS Leaderboard source unavailable");

/** One call of the Space's public API: a POST opens it, an event stream then carries its outputs. */
async function call(endpoint: string, data: unknown[]): Promise<unknown[]> {
  const url = `${SPACE_URL}/gradio_api/call/${endpoint}`;
  const opened = await fetchWithRetry(
    url,
    { method: "POST", headers: { ...HEADERS, "Content-Type": "application/json" }, body: JSON.stringify({ data }) },
    { timeoutMs: FETCH_TIMEOUT_MS },
  );
  const id = opened.ok ? ((await opened.json()) as { event_id?: unknown }).event_id : null;
  if (typeof id !== "string" || !/^[\w-]{1,80}$/.test(id)) throw unavailable();
  // The stream is read once: a second request for the same call would find nothing.
  const res = await fetchWithRetry(`${url}/${id}`, { headers: HEADERS }, { timeoutMs: FETCH_TIMEOUT_MS, maxAttempts: 1 });
  const outputs = res.ok ? parseGradioEvents(await res.text()) : null;
  if (!outputs) throw unavailable();
  return outputs;
}

export const getOpenTtsData = leaderboardSource("open-tts-data", "Open TTS Leaderboard", async () => {
  const res = await fetchWithRetry(`${SPACE_URL}/config`, { headers: { ...HEADERS, Accept: "application/json" } }, { timeoutMs: FETCH_TIMEOUT_MS, maxAttempts: 2 });
  if (!res.ok) throw unavailable();
  const config = parseOpenTtsConfig(await res.json());
  const english = config.languages.filter((label) => /\bEnglish$/.test(label));
  if (!english.length || !config.datasets.length || config.max_size === null) throw unavailable();
  // Version, search, largest size, bars drawn, languages, datasets, cloning, highlighted models, sample seed, kind of prompt.
  const table = (languages: string[], cloning: boolean) =>
    call("_refresh_leaderboard", ["latest", "", config.max_size, 1, languages, config.datasets, cloning, [], null, "all"]);
  const [fixed, fixedEnglish, cloning, cloningEnglish, ...streaming] = await Promise.all([
    table(config.languages, false),
    table(english, false),
    table(config.languages, true),
    table(english, true),
    ...OPEN_TTS_HARDWARE.map((hardware) => call("_refresh_streaming", [hardware, "latest", "", 1, []])),
  ]);
  const boards = [
    ...parseOpenTtsVoice("fixed", fixed, fixedEnglish, config),
    ...parseOpenTtsVoice("cloning", cloning, cloningEnglish, config),
    ...OPEN_TTS_HARDWARE.flatMap((hardware, index) => parseOpenTtsStreaming(hardware, streaming[index], config)),
  ];
  // The page opens on this board and the catalogue reads it: without it the snapshot is not one.
  return boards[0]?.id === OPEN_TTS_MAIN_BOARD ? boards : [];
});
