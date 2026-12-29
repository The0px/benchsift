import assert from "node:assert/strict";
import { required } from "./test-fixtures.ts";
import { test } from "node:test";

import { boardInGroup } from "./leaderboard-data.ts";
import { OPEN_TTS_SPEC, parseGradioEvents, parseOpenTtsConfig, parseOpenTtsStreaming, parseOpenTtsVoice } from "./open-tts-data.ts";

/** @param {string} id */
const link = (id) => `<a target="_blank" href="https://huggingface.co/x">${id}</a><span title="Pareto frontier">PARETO</span><sup>¹</sup>`;
/** @param {string[]} headers @param {unknown[]} data */
const table = (headers, data) => ({ __type__: "update", datatype: [], value: { headers, data } });
const CONFIG = { languages: ["🇬🇧 English", "🇨🇳 Chinese", "🇬🇷 Greek"], updated_on: "2026-12-23" };
const ALL = [
  table(["Rank", "Model", "Coverage", "Average RTFx ⬆️", "UTMOS (en) ⬆️", "Average SIM ⬆️", "🇬🇧 WER", "🇬🇧 samples", "🇨🇳 CER", "🇬🇷 WER", "🇫🇷 WER", "Size (B)"], [
    [null, link("org/slow"), "2/3", 4, null, 70.12, 2.5, "<span>▶</span>", 0, null, 1, 1.5],
    [null, link("org/fast (Mini)"), "1/3", 90, null, null, 1.07, "", null, null, 1, null],
    [null, link("org/tied"), "1/3", 90, null, null, 1.07, "", null, null, 1, null],
    [null, link("org/fast (mini)"), "1/3", 90, null, null, 0.5, "", null, null, 1, null],
    [null, link("no-organisation"), "1/3", 90, null, null, 1, "", null, null, 1, null],
    "not a row",
  ]),
  { __type__: "update", value: "¹ org/slow — Evaluated on CPU (1 thread).\n\n² org/fast (Mini) — Evaluated on H200 GPU." },
];
const ENGLISH = [table(["Rank", "Model", "Average RTFx ⬆️", "UTMOS (en) ⬆️", "Average SIM ⬆️"], [[1, link("org/slow"), 5, 4.4, 58.62]])];
const STREAM = [table(["Rank", "Model", "TTFA p95 (ms) ⬇️", "TTFA p50 (ms) ⬇️", "RTFx ⬆️", "Streaming API", "Size (B)"], [
  [2, link("org/b"), 20, 10, 5, "✅", null], [1, link("org/a (audio.cpp)"), 11.9, 5.1, 112.68, "—", 0.12], [3, link("org/c"), null, 1, 1, "", 1],
])];

test("a completed event is read, a bare NaN as null and the word in a name as it is", () => {
  assert.deepEqual(parseGradioEvents('event: complete\ndata: [NaN, "a NaN \\" b", 1.5]\n\n'), [null, 'a NaN " b', 1.5]);
  assert.equal(parseGradioEvents("event: error\ndata: null\n\n"), null);
  assert.equal(parseGradioEvents("event: complete\ndata: {oops\n\n"), null);
});

test("the configuration gives the day of the last version and what a call may ask for", () => {
  /** @param {string} type @param {string} label @param {object} props */
  const component = (type, label, props) => ({ type, props: { label, ...props } });
  const config = parseOpenTtsConfig({ components: [
    component("dropdown", "📅 Results version", { choices: [["Latest results (v1.11.1)", "latest"], ["(v1.11.1 · 23-12-2026) Add a model", "a"], ["(v1.11.0 · 22-12-2026) Older", "b"]] }),
    component("checkboxgroup", "Languages", { choices: CONFIG.languages.map((label) => [label, label]) }),
    component("checkboxgroup", "Datasets", { choices: [["MiniMax (🇬🇧)", "MiniMax"]] }),
    component("slider", "Max size (B params)", { maximum: 35.3 }),
  ] });
  assert.deepEqual(config, { ...CONFIG, datasets: ["MiniMax"], max_size: 35.3 });
  assert.deepEqual(parseOpenTtsConfig(null), { updated_on: null, languages: [], datasets: [], max_size: null });
});

test("each known language with a result is a board, ranked by its published rate", () => {
  const boards = parseOpenTtsVoice("cloning", ALL, ENGLISH, CONFIG);
  // Greek has no figure, and the configuration does not list French.
  assert.deepEqual(boards.map(({ id, title }) => [id, title]), [["cloning-english", "English"], ["cloning-chinese", "Chinese"]]);
  const [english, chinese] = boards;
  assert.deepEqual(english.rows.map(({ id, rank, score }) => [id, rank, score]), [["org/fast (Mini)", 1, 0.0107], ["org/tied", 1, 0.0107], ["org/slow", 3, 0.025]]);
  assert.deepEqual([english.rows[0].name, english.rows[0].organisation, english.rows[0].url], ["fast (Mini)", "org", "https://huggingface.co/org/fast"]);
  // A measured zero stays a result.
  assert.equal(chinese.rows[0].score, 0);
});

test("English takes its own averages, another language says its own cover them all", () => {
  const [english, chinese] = parseOpenTtsVoice("cloning", ALL, ENGLISH, CONFIG);
  const slow = english.rows.find((row) => row.id === "org/slow");
  assert.ok(slow != null);
  assert.deepEqual(slow.values, { parameters: 1.5, similarity: 0.5862, naturalness: 4.4, rtfx: 5 });
  assert.deepEqual(chinese.rows[0].values, { parameters: 1.5, similarity_all: 0.7012, rtfx_all: 4 });
  assert.equal(english.rows[0].values.naturalness, null);
});

test("only a footnote that names a processor marks the speed", () => {
  const [english] = parseOpenTtsVoice("fixed", ALL, ENGLISH, CONFIG);
  assert.deepEqual(english.rows.map(({ id, note }) => [id, note]), [["org/fast (Mini)", null], ["org/tied", null], ["org/slow", "cpu"]]);
});

test("a delay needs its 95th percentile and reads in milliseconds", () => {
  const [board] = parseOpenTtsStreaming("A100", STREAM, CONFIG);
  assert.deepEqual([board.id, board.rows.map(({ id, rank }) => [id, rank])], ["streaming-a100", [["org/a (audio.cpp)", 1], ["org/b", 2]]]);
  assert.equal(OPEN_TTS_SPEC.formatScore(11.9, "en", board), "11.9 ms");
  assert.equal(OPEN_TTS_SPEC.formatScore(0.0107, "en"), "1.07%");
  assert.equal(OPEN_TTS_SPEC.bar(11.9, board), 1);
  assert.deepEqual(parseOpenTtsStreaming("CPU", [], CONFIG), []);
});

test("another kind of voice keeps the language, delays open on their first board", () => {
  const boards = [...parseOpenTtsVoice("fixed", ALL, ENGLISH, CONFIG), ...parseOpenTtsVoice("cloning", ALL, ENGLISH, CONFIG), ...parseOpenTtsStreaming("A100", STREAM, CONFIG)];
  assert.equal(required(boardInGroup(boards, boards[1], "cloning")).id, "cloning-chinese");
  assert.equal(required(boardInGroup(boards, boards[1], "streaming")).id, "streaming-a100");
  assert.equal(boardInGroup(boards, boards[1], "other"), null);
});
