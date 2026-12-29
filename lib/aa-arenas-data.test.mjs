import assert from "node:assert/strict";
import { required, testModel } from "./test-fixtures.ts";
import test from "node:test";
import { parseAaArena } from "./aa-arenas-data.ts";
import { matchAAArenaModels, mergeAAArenaModels } from "./aa-media.ts";
import { modelKind } from "./model-kind.ts";
import { createEmptyEvaluations } from "./model-metrics.ts";

/** @param {string} id @param {string} name @param {string} creator @param {number | null} elo */
const values = (id, name, creator, elo, extra = {}) => ({ id, name, creator: { name: creator }, elo, rank: 0, storedRank: 1, ciLower: elo === null ? null : elo - 10, ciUpper: elo === null ? null : elo + 10, appearances: 500, releaseDate: "2026-09-09", ...extra });
/** @param {object} props */
const element = (props) => `1:${JSON.stringify(["$", "div", null, props])}\n`;
/** @param {ReturnType<typeof values>[]} rows */
const music = (rows) => element({ title: "AA-Music-Vocal v1.1", initialData: rows.map((row) => ({ values: row })) });

test("a music arena reads its ranked rows and skips one without an Elo", () => {
  const board = parseAaArena("music_vocals", music([
    values("b", "Two", "Acme", 1000, { storedRank: 2, releaseDate: null }),
    values("a", "One", "Acme", 1100),
    values("c", "Three", "Acme", null),
  ]));
  assert.ok(board != null);
  assert.equal(board.title, "AA-Music-Vocal v1.1");
  assert.deepEqual(board.rows.map((row) => [row.id, row.rank, row.score, row.interval, row.values.votes]), [["a", 1, 1100, [1090, 1110], 500], ["b", 2, 1000, [990, 1010], 500]]);
  assert.equal(board.rows[1].values.released, null);
  assert.equal(parseAaArena("music_vocals", ""), null);
});

test("video editing reads the entry of the map that covers every kind of edit", () => {
  const payload = element({ title: "AA-Video-Editing v1.2", withAudioData: "$Q66" }) + `66:${JSON.stringify([
    ["object-editing", [{ values: values("a", "One", "Acme", 900) }]],
    [null, [{ values: values("a", "One", "Acme", 1200, { storedRank: null, pricePerMinute: 9.6, openWeightsUrl: "https://huggingface.co/acme/one" }) }]],
  ])}\n`;
  const [row] = required(parseAaArena("video_editing", payload)).rows;
  assert.deepEqual([row.score, row.rank, row.values.price, row.url], [1200, 1, 9.6, "https://huggingface.co/acme/one"]);
});

test("arena rows add music models once and measure a listed video model without renaming it", () => {
  /** @param {string} slug @param {string} name @param {string} output */
  const model = (slug, name, output) => testModel({ slug, name, model_creator: { id: "acme", slug: "acme", name: "Acme" }, openrouter_output_modalities: [output] });
  const models = [model("clip-2-hd", "Clip 2", "video"), { ...model("song", "Song", "text"), model_creator: { id: "other", slug: "other", name: "Other" } }];
  const data = { boards: [
    required(parseAaArena("music_vocals", music([values("s", "Song", "Acme", 1100)]))),
    required(parseAaArena("music_instrumental", music([values("s", "Song", "Acme", 1050)]))),
    required(parseAaArena("video_editing", element({ title: "V", withAudioData: "$Q66" }) + `66:${JSON.stringify([[null, [{ values: values("v", "Clip 2", "Acme", 1200) }]]])}\n`)),
  ] };
  const merged = mergeAAArenaModels(models, data);
  assert.equal(merged.length, 3);
  const clip = merged.find((entry) => entry.slug === "clip-2-hd");
  assert.ok(clip != null);
  assert.equal(clip.evaluations.artificial_analysis_media_video_editing_elo, 1200);
  // Another creator's model of the same name keeps its slug and takes no music score.
  assert.deepEqual(required(merged.find((entry) => entry.slug === "song")).evaluations, createEmptyEvaluations());
  const song = merged.find((entry) => modelKind(entry) === "music");
  assert.ok(song != null);
  assert.deepEqual([song.evaluations.artificial_analysis_media_music_vocals_elo, song.evaluations.artificial_analysis_media_music_instrumental_elo], [1100, 1050]);
  assert.deepEqual(Object.values(matchAAArenaModels(merged, data)).map((info) => info.slug).sort(), ["clip-2-hd", song.slug].sort());
  assert.equal(mergeAAArenaModels(merged, data).length, 3);
});
