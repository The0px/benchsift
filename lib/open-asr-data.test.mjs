import assert from "node:assert/strict";
import { required } from "./test-fixtures.ts";
import { test } from "node:test";

import {
  EMPTY_OPEN_ASR,
  parseOpenAsr,
  parseOpenAsrModel,
  parseOpenAsrSearch,
  resolveOpenAsrSort,
  selectOpenAsrRows,
} from "./open-asr-data.ts";

const STYLE = 'style="color: var(--link-text-color); text-decoration: underline;"';
/** @param {string} id */
const link = (id, href = `https://huggingface.co/${id}`) => `<a target="_blank" href="${href}" ${STYLE}>${id}</a>`;
const OPEN = ' <span title="Open weights">🤗</span>';
const NEW = '<span title="Added or updated in the last two weeks" style="background:#10b981;">NEW</span>';
const ENSEMBLE = ' <span title="Ensemble: combines multiple models">🧩</span>';
const DICTATION = ' <span title="Powers a dictation app">🎤</span>';

/** @param {string} elem_id @param {string[]} headers @param {unknown[]} data */
const dataframe = (elem_id, headers, data) => ({ id: 1, type: "dataframe", props: { elem_id, value: { headers, data, metadata: null } } });

const ENGLISH = dataframe(
  "leaderboard-table",
  // The datasets sit between the lead columns on purpose: nothing may be read by position.
  ["Rank", "Rank Δ", "AMI-Cleaned", "model", "RTFx ⬆️️", "Average WER ⬇️", "VoiceCodeBench Entity Match ⬆️", "Private (scripted)", "License", "Empty Set"],
  [
    [1, "—", 4.93, link("yoob/asr-pro", "https://yoob.com/speech-to-text/"), null, 4.47, 84.21, 2.56, "mit", null],
    [2, "—", 6.52, link("CohereLabs/cohere-transcribe-2.0") + OPEN + NEW, 8717.57, 4.97, 87.79, 2.38, "apache-2.0", "NA"],
    [3, "▲1", "NA", link("ishiki-labs/ishiki-asr-1.0") + OPEN + ENSEMBLE + NEW, 0, 5.3, null, "7.5", "mit", null],
    [4, "—", 7.1, link("nvidia/parakeet-tdt-0.6b-v3 (fast-gpu-asr)", "https://github.com/SoundsGoodAI/fast-gpu-asr") + OPEN, 27988.46, 6.01, 70, 3, "cc", null],
    [5, "—", 8, link("OtterAI/speech-v3.1", "https://otter.ai/") + DICTATION, null, 6.5, null, 4, "", null],
    // Not results: no id, an id that is not "org/name", a row with no figure, a repeated id.
    [6, "—", 9, "", 100, 7, 50, 5, "", null],
    [7, "—", 9, link("just-a-name"), 100, 7, 50, 5, "", null],
    [8, "—", null, link("empty/row"), null, null, "NA", "—", "mit", null],
    [9, "—", 1, link("yoob/ASR-pro"), 1, 1, 1, 1, "mit", null],
    "not a row",
  ],
);

const MULTILINGUAL = dataframe(
  "multilingual-table",
  ["Rank", "Model", "Average ER ⬇️", "Coverage", "🇫🇷 French", "🇨🇳 Chinese"],
  [
    [1, link("microsoft/azure-speech", "https://learn.microsoft.com/en-us/azure/?tabs=a%2Cb&pivots=rest"), 3.27, "2/2", 3.1, 1.89],
    ["—", link("BuzzASR/french") + OPEN, null, "1/2", 4.4, null],
    [2, link("eesi-ai/nur-v1", "https://eesi.ai/"), 3.38, "2/2", 3.32, 2.12],
    ["—", link("odd/coverage"), null, "3/2", null, 9.9],
  ],
);

const LONGFORM = dataframe(
  "longform-table",
  ["Rank", "Model", "Average WER ⬇️", "RTFx ⬆️️", "Earnings21", "CORAAL"],
  [[1, link("elevenlabs/scribe_v2", "https://elevenlabs.io/speech-to-text"), 8.45, null, 6.19, 9.47]],
);

const CONFIG = {
  version: "6.26.0",
  components: [
    { id: 3, type: "html", props: { elem_id: "last-updated", value: '<div style="text-align: center;">Last updated on 7 December 2026 (v1.18.1)</div>' } },
    { id: 5, type: "dropdown", props: { label: "Version", choices: [["Latest results (v1.18.1)", "latest"], ["(v1.18.1 · 07-12-2026) Add models.", "07-12-2026"]] } },
    ENGLISH,
    MULTILINGUAL,
    LONGFORM,
    dataframe("private-data-table", ["Rank", "Model", "Average WER ⬇️"], [[1, link("left/out"), 1]]),
    null,
    "noise",
  ],
};

test("columns are found by their header, whatever their place and their emoji", () => {
  const { english } = parseOpenAsr(CONFIG).tables;
  // The licence is no error rate, the rank change no dataset, and a column without a figure is dropped.
  assert.deepEqual(english.columns, [{ key: "ami-cleaned", label: "AMI-Cleaned" }, { key: "private-scripted", label: "Private (scripted)" }]);
  assert.deepEqual(english.rows[1], {
    id: "CohereLabs/cohere-transcribe-2.0",
    model: "CohereLabs/cohere-transcribe-2.0",
    note: null,
    url: "https://huggingface.co/CohereLabs/cohere-transcribe-2.0",
    open_weights: true,
    ensemble: false,
    rank: 2,
    average: 4.97,
    rtfx: 8717.57,
    entity_match: 87.79,
    coverage: null,
    scores: [6.52, 2.38],
  });
});

test("a row needs an org/name id and one figure; missing cells are null, a measured zero is kept", () => {
  const { rows } = parseOpenAsr(CONFIG).tables.english;
  assert.deepEqual(rows.map((row) => row.id), ["yoob/asr-pro", "CohereLabs/cohere-transcribe-2.0", "ishiki-labs/ishiki-asr-1.0", "nvidia/parakeet-tdt-0.6b-v3 (fast-gpu-asr)", "OtterAI/speech-v3.1"]);
  const [yoob, , ishiki, parakeet, otter] = rows;
  // An API model has no speed factor: null, never zero.
  assert.equal(yoob.rtfx, null);
  assert.equal(yoob.open_weights, false);
  assert.equal(yoob.url, "https://yoob.com/speech-to-text/");
  // "NA" is null, a numeric string a figure, and a published zero stays a zero.
  assert.deepEqual(ishiki.scores, [null, 7.5]);
  assert.equal(ishiki.rtfx, 0);
  assert.equal(ishiki.entity_match, null);
  assert.equal(ishiki.ensemble, true);
  assert.equal(ishiki.open_weights, true);
  assert.deepEqual([parakeet.model, parakeet.note], ["nvidia/parakeet-tdt-0.6b-v3", "fast-gpu-asr"]);
  // A badge the page does not show changes nothing.
  assert.deepEqual([otter.open_weights, otter.ensemble], [false, false]);
});

test("unranked rows keep a null rank and average, after the ranked ones", () => {
  const { multilingual, longform } = parseOpenAsr(CONFIG).tables;
  assert.deepEqual(multilingual.columns.map((column) => column.label), ["French", "Chinese"]);
  assert.deepEqual(multilingual.rows.map((row) => [row.id, row.rank, row.average]), [
    ["microsoft/azure-speech", 1, 3.27],
    ["eesi-ai/nur-v1", 2, 3.38],
    ["BuzzASR/french", null, null],
    ["odd/coverage", null, null],
  ]);
  assert.deepEqual(multilingual.rows[2].coverage, { covered: 1, total: 2 });
  assert.equal(multilingual.rows[3].coverage, null);
  assert.equal(multilingual.rows[0].url, "https://learn.microsoft.com/en-us/azure/?tabs=a%2Cb&pivots=rest");
  assert.deepEqual(longform.rows[0].scores, [6.19, 9.47]);
  assert.equal(longform.rows[0].rtfx, null);
});

test("the multilingual table's average rank orders the rows and is never read as an error rate", () => {
  const { multilingual } = parseOpenAsr({ components: [dataframe(
    "multilingual-table",
    ["Rank", "Model", "Average Rank ⬇️", "Average ER ⬇️", "Coverage", "🇫🇷 French", "🇨🇳 Chinese"],
    [
      [2, link("steady/second"), 7.1, 8.2, "2/2", 8, 8.4],
      [1, link("steady/first"), 6.82, 8.81, "2/2", 7.9, 9.72],
      ["—", link("partial/row"), null, null, "1/2", 4.4, null],
    ],
  )] }).tables;
  assert.deepEqual(multilingual.columns.map((column) => column.key), ["french", "chinese"]);
  assert.deepEqual(multilingual.rows.map((row) => [row.id, row.rank, row.average]), [["steady/first", 1, 8.81], ["steady/second", 2, 8.2], ["partial/row", null, null]]);
});

test("the version and its date come from the page, then from the version menu", () => {
  const data = parseOpenAsr(CONFIG);
  assert.deepEqual([data.version, data.updated_on], ["1.18.1", "2026-12-07"]);
  const menuOnly = parseOpenAsr({ components: CONFIG.components.slice(1) });
  assert.deepEqual([menuOnly.version, menuOnly.updated_on], ["1.18.1", "2026-12-07"]);
  const neither = parseOpenAsr({ components: [ENGLISH] });
  assert.deepEqual([neither.version, neither.updated_on], [null, null]);
  assert.equal(neither.tables.english.rows.length, 5);
  assert.equal(neither.tables.longform.rows.length, 0);
});

test("a model cell keeps no markup and only an https link", () => {
  assert.deepEqual(parseOpenAsrModel('<a href="javascript:alert(1)">evil/model</a> <span title="OPEN WEIGHTS">x</span>'), {
    id: "evil/model", model: "evil/model", note: null, url: null, open_weights: true, ensemble: false,
  });
  assert.equal(required(parseOpenAsrModel('<a href="http://plain.example/x">plain/http</a>')).url, null);
  assert.equal(required(parseOpenAsrModel('<a href="https://user:secret@host.example/">with/credentials</a>')).url, null);
  assert.equal(required(parseOpenAsrModel(`<a href="https://host.example/${"x".repeat(600)}">long/url</a>`)).url, null);
  // Markup inside the name is dropped; what is left must still be an id.
  assert.equal(parseOpenAsrModel('<a href="https://h.example/"><b>org</b>/<i>name</i><script>alert(1)</script></a>'), null);
  assert.equal(required(parseOpenAsrModel('<a href="https://h.example/"><img src=x onerror=alert(1)>org/name</a>')).id, "org/name");
  assert.equal(parseOpenAsrModel('<a href="https://h.example/">org/name &lt;script&gt;</a>'), null);
  assert.equal(required(parseOpenAsrModel('<a href="https://h.example/">org/name (a "note" &amp; more)</a>')).note, 'a "note" & more');
  // A badge is read after the link only: a title inside it claims nothing.
  assert.equal(required(parseOpenAsrModel('<a title="Open weights" href="https://h.example/">org/name</a>')).open_weights, false);
  assert.equal(required(parseOpenAsrModel("bare/name <span title=\"Open weights\">🤗</span>")).open_weights, true);
  for (const cell of [null, 4, "", "no slash", `${"a".repeat(200)}/b`, "<a>org/name (unclosed</a>"]) assert.equal(parseOpenAsrModel(cell), null);
});

test("a configuration without the tables yields none", () => {
  for (const config of [null, "text", [], {}, { components: "x" }, { components: [{ type: "dataframe", props: { elem_id: "leaderboard-table", value: { headers: ["Rank"], data: [[1]] } } }] }]) {
    assert.deepEqual(parseOpenAsr(config), EMPTY_OPEN_ASR);
  }
});

test("search and the open-weights filter keep the source's order; a sort puts a missing value last", () => {
  const table = parseOpenAsr(CONFIG).tables.english;
  /** @param {Partial<Parameters<typeof selectOpenAsrRows>[1]>} options */
  const ids = (options) => selectOpenAsrRows(table.rows, { query: "", sort: { by: "average" }, openWeights: false, ...options }).map((row) => row.id);
  assert.deepEqual(ids({ query: "FAST-GPU" }), ["nvidia/parakeet-tdt-0.6b-v3 (fast-gpu-asr)"]);
  assert.deepEqual(ids({ query: "catalogue name", searchText: (row) => (row.rank === 5 ? "Catalogue Name" : "") }), ["OtterAI/speech-v3.1"]);
  assert.deepEqual(ids({ openWeights: true }), ["CohereLabs/cohere-transcribe-2.0", "ishiki-labs/ishiki-asr-1.0", "nvidia/parakeet-tdt-0.6b-v3 (fast-gpu-asr)"]);
  // The speed factor and entity match are better higher, an error rate lower.
  assert.deepEqual(ids({ sort: resolveOpenAsrSort(table, "rtfx") }), ["nvidia/parakeet-tdt-0.6b-v3 (fast-gpu-asr)", "CohereLabs/cohere-transcribe-2.0", "ishiki-labs/ishiki-asr-1.0", "yoob/asr-pro", "OtterAI/speech-v3.1"]);
  assert.deepEqual(ids({ sort: resolveOpenAsrSort(table, "entity-match") }).slice(0, 3), ["CohereLabs/cohere-transcribe-2.0", "yoob/asr-pro", "nvidia/parakeet-tdt-0.6b-v3 (fast-gpu-asr)"]);
  assert.deepEqual(ids({ sort: resolveOpenAsrSort(table, "ami-cleaned") }), ["yoob/asr-pro", "CohereLabs/cohere-transcribe-2.0", "nvidia/parakeet-tdt-0.6b-v3 (fast-gpu-asr)", "OtterAI/speech-v3.1", "ishiki-labs/ishiki-asr-1.0"]);
});

test("a sort the table cannot honour falls back to the average", () => {
  const { english, multilingual } = parseOpenAsr(CONFIG).tables;
  assert.deepEqual(resolveOpenAsrSort(english, "private-scripted"), { by: "column", index: 1 });
  assert.deepEqual(resolveOpenAsrSort(english, "french"), { by: "average" });
  assert.deepEqual(resolveOpenAsrSort(english, undefined), { by: "average" });
  // The multilingual table publishes no speed factor.
  assert.deepEqual(resolveOpenAsrSort(multilingual, "rtfx"), { by: "average" });
  assert.deepEqual(resolveOpenAsrSort(multilingual, "french"), { by: "column", index: 0 });
});

test("URL search omits defaults and bounds what it takes", () => {
  assert.deepEqual(parseOpenAsrSearch({ view: "english", sort: "average", q: "  ", open: false }), {});
  assert.deepEqual(parseOpenAsrSearch({ view: "multilingual", sort: "french", q: " whisper ", open: "1" }), { q: "whisper", view: "multilingual", sort: "french", open: true });
  assert.deepEqual(parseOpenAsrSearch({ view: "longform", sort: "rtfx" }), { view: "longform", sort: "rtfx" });
  assert.deepEqual(parseOpenAsrSearch({ view: "private", sort: "Not A Key", open: "yes" }), {});
  assert.deepEqual(parseOpenAsrSearch({ sort: "x".repeat(60) }), {});
  assert.equal(required(parseOpenAsrSearch({ q: "x".repeat(200) }).q).length, 80);
});
