import assert from "node:assert/strict";
import test from "node:test";

const { fetchAAMediaModels, mergeAAMediaDuplicateModels, mergeAAMediaModels } = await import("./aa-media.ts");

test("uses supported V2 media endpoints and normalises Pro arena fields", async () => {
  const requested = [];
  const models = await fetchAAMediaModels(async (freeEndpoint, proEndpoint) => {
    requested.push([freeEndpoint, proEndpoint]);
    if (freeEndpoint !== "/media/text-to-image/models/free") return [];
    return [
      {
        id: "image-model-id",
        name: "Image Model",
        slug: "image-model",
        model_creator: {
          id: "e67e56e3-15cd-43db-b679-da4660a69f41",
          name: "OpenAI",
        },
        elo: 1266,
        ci_95: 11,
        rank: 1,
        samples: 4650,
        release_date: "2025-12-16",
        open_weights_url: "https://huggingface.co/example/image-model",
      },
    ];
  });

  assert.deepEqual(requested, [
    ["/media/text-to-image/models/free", "/media/text-to-image/models"],
    ["/media/image-editing/models/free", "/media/image-editing/models"],
    ["/media/text-to-video/models/free", "/media/text-to-video/models"],
    ["/media/image-to-video/models/free", "/media/image-to-video/models"],
    ["/media/text-to-speech/models/free", "/media/text-to-speech/models"],
    ["/media/speech-to-text/models/free", "/media/speech-to-text/models"],
    ["/media/speech-to-speech/models/free", "/media/speech-to-speech/models"],
  ]);
  assert.equal(models.length, 1);
  assert.equal(models[0].model_creator.slug, "openai");
  assert.equal(models[0].release_date, "2025-12-16");
  assert.equal(
    models[0].evaluations.artificial_analysis_media_text_to_image_elo,
    1266,
  );
  assert.equal(
    models[0].evaluations.artificial_analysis_media_text_to_image_rank,
    1,
  );
  assert.equal(
    models[0].evaluations.artificial_analysis_media_text_to_image_appearances,
    4650,
  );
  assert.equal(models[0].is_open_weights, true);
  assert.equal(
    models[0].huggingface_url,
    "https://huggingface.co/example/image-model",
  );
});

test("merges one media product across arena endpoints without dropping metrics", async () => {
  const models = await fetchAAMediaModels(async (freeEndpoint) => {
    if (freeEndpoint === "/media/text-to-image/models/free") {
      return [{
        id: "image-id",
        name: "Vidu Q2",
        slug: "vidu_vidu_q2",
        model_creator: { id: "vidu", name: "Vidu", slug: "vidu" },
        elo: 1100,
      }];
    }
    if (freeEndpoint === "/media/text-to-video/models/free") {
      return [{
        id: "video-id",
        name: "Vidu Q2",
        slug: "vidu-q2",
        model_creator: { id: "vidu", name: "Vidu", slug: "vidu" },
        elo: 1171,
      }];
    }
    return [];
  });

  assert.equal(models.length, 1);
  assert.equal(models[0].slug, "vidu-q2");
  assert.equal(
    models[0].evaluations.artificial_analysis_media_text_to_image_elo,
    1100,
  );
  assert.equal(
    models[0].evaluations.artificial_analysis_media_text_to_video_elo,
    1171,
  );
  assert.deepEqual(models[0].openrouter_output_modalities?.sort(), [
    "image",
    "video",
  ]);
});

test("also merges split media rows loaded from an historical cache", async () => {
  const imageRows = await fetchAAMediaModels(async (freeEndpoint) =>
    freeEndpoint === "/media/text-to-image/models/free"
      ? [{
          id: "image-id",
          name: "Wan 2.5 Preview",
          slug: "wan_wan-2-5-preview",
          model_creator: { id: "wan", name: "Wan", slug: "wan" },
          elo: 1090,
        }]
      : [],
  );
  const videoRows = await fetchAAMediaModels(async (freeEndpoint) =>
    freeEndpoint === "/media/text-to-video/models/free"
      ? [{
          id: "video-id",
          name: "Wan 2.5 Preview",
          slug: "wan-2-5-preview",
          model_creator: { id: "wan", name: "Wan", slug: "wan" },
          elo: 1145,
        }]
      : [],
  );

  const models = mergeAAMediaDuplicateModels([...imageRows, ...videoRows]);

  assert.equal(models.length, 1);
  assert.equal(models[0].slug, "wan-2-5-preview");
  assert.equal(
    models[0].evaluations.artificial_analysis_media_text_to_image_elo,
    1090,
  );
  assert.equal(
    models[0].evaluations.artificial_analysis_media_text_to_video_elo,
    1145,
  );
});

const speechToText = (rows) => fetchAAMediaModels(async (freeEndpoint) =>
  freeEndpoint === "/media/speech-to-text/models/free" ? rows : []);

function catalogueModel(slug, name, creator, overrides = {}) {
  return {
    id: `aa:${slug}`,
    name,
    slug,
    release_date: null,
    model_creator: { id: creator, name: creator, slug: creator },
    evaluations: { artificial_analysis_intelligence_index: null },
    pricing: { price_1m_blended_3_to_1: null, price_1m_input_tokens: null, price_1m_output_tokens: null },
    median_output_tokens_per_second: null,
    median_time_to_first_token_seconds: null,
    median_time_to_first_answer_token: null,
    ...overrides,
  };
}

test("reads Speech to Text rows, which carry no slug and name their creator after a comma", async () => {
  const models = await speechToText([
    { id: "a", name: "Whisper Large v3, OpenAI", model_creator: { id: "00000001-0000-4000-8000-000000000000", name: "OpenAI" }, aa_wer_index: 0.0407 },
    { id: "b", name: "Cohere Transcribe", model_creator: { id: "00000002-0000-4000-8000-000000000000", name: "Cohere" }, aa_wer_index: 0.0457 },
    // Listed by the source but not measured yet: nothing to show.
    { id: "d", name: "Universal Streaming English", model_creator: { id: "00000003-0000-4000-8000-000000000000", name: "AssemblyAI" }, aa_wer_index: null },
    { id: "f", name: "", model_creator: { id: "00000004-0000-4000-8000-000000000000", name: "Nobody" }, aa_wer_index: 0.1 },
  ]);

  assert.deepEqual(models.map((model) => [model.slug, model.name]), [
    ["whisper-large-v3", "Whisper Large v3"],
    ["cohere-transcribe", "Cohere Transcribe"],
  ]);
  assert.equal(models[0].evaluations.artificial_analysis_media_speech_to_text_wer, 0.0407);
  assert.equal(models[0].model_creator.slug, "openai");
  // A transcription model listens and writes: it does not speak.
  assert.equal(models[0].input_modality_speech, true);
  assert.equal(models[0].output_modality_speech, undefined);
  assert.deepEqual(models[0].openrouter_output_modalities, ["transcription"]);
});

test("reads the three Speech to Speech scores and keeps a missing one absent", async () => {
  const models = await fetchAAMediaModels(async (freeEndpoint) =>
    freeEndpoint === "/media/speech-to-speech/models/free"
      ? [
          { id: "a", name: "Voice One", slug: "voice-one", model_creator: { id: "00000005-0000-4000-8000-000000000000", name: "Lab" }, bba_score: 0.9, fdb_score: null, tau_voice_score: 0 },
          { id: "b", name: "Voice Two", slug: "voice-two", model_creator: { id: "00000005-0000-4000-8000-000000000000", name: "Lab" }, bba_score: null, fdb_score: null, tau_voice_score: null },
        ]
      : []);

  assert.equal(models.length, 1);
  const { evaluations } = models[0];
  assert.equal(evaluations.artificial_analysis_media_speech_to_speech_bba, 0.9);
  assert.equal("artificial_analysis_media_speech_to_speech_fdb" in evaluations, false);
  // Zero is a measurement.
  assert.equal(evaluations.artificial_analysis_media_speech_to_speech_tau_voice, 0);
  assert.equal(models[0].output_modality_speech, true);
});

test("a slug derived from a name joins a model only under the same creator and name", async () => {
  const rows = await speechToText([
    { id: "a", name: "Gemini 2.5 Pro, Google", model_creator: { id: "00000004-0000-4000-8000-000000000000", name: "Google" }, aa_wer_index: 0.0286 },
    { id: "b", name: "Gemini 2.5 Flash, Google", model_creator: { id: "00000004-0000-4000-8000-000000000000", name: "Google" }, aa_wer_index: 0.0514 },
    { id: "c", name: "Nova 3", model_creator: { id: "00000006-0000-4000-8000-000000000000", name: "Deepgram" }, aa_wer_index: 0.05 },
  ]);
  const merged = mergeAAMediaModels([
    catalogueModel("gemini-2-5-pro", "Gemini 2.5 Pro", "google", {
      evaluations: { artificial_analysis_intelligence_index: 25.8 },
      output_modality_text: true,
    }),
    // The same slug, but a variant the source does not name.
    catalogueModel("gemini-2-5-flash", "Gemini 2.5 Flash (Non-reasoning)", "google", { output_modality_text: true }),
    // The same slug at another creator.
    catalogueModel("nova-3", "Nova 3", "amazon"),
  ], rows);
  const bySlug = Object.fromEntries(merged.map((model) => [model.slug, model]));

  assert.equal(merged.length, 5);
  assert.equal(bySlug["gemini-2-5-pro"].evaluations.artificial_analysis_media_speech_to_text_wer, 0.0286);
  // The row's empty text benchmarks never erase what the model measured.
  assert.equal(bySlug["gemini-2-5-pro"].evaluations.artificial_analysis_intelligence_index, 25.8);
  assert.equal(bySlug["gemini-2-5-pro"].id, "aa:gemini-2-5-pro");
  assert.equal("artificial_analysis_media_speech_to_text_wer" in bySlug["gemini-2-5-flash"].evaluations, false);
  assert.equal(bySlug["gemini-2-5-flash-speech-to-text"].name, "Gemini 2.5 Flash");
  assert.equal(bySlug["nova-3"].model_creator.slug, "amazon");
  assert.equal(bySlug["nova-3-speech-to-text"].model_creator.slug, "deepgram");
});

test("one model listed twice keeps the other row's slug as an alias and its sourced fields", async () => {
  const [measured] = await speechToText([
    { id: "a", name: "MAI-Transcribe-2", model_creator: { id: "00000007-0000-4000-8000-000000000000", name: "Microsoft" }, aa_wer_index: 0.0204 },
  ]);
  const listed = catalogueModel("mai-transcribe-2.0", "Microsoft: MAI-Transcribe 2", "microsoft", {
    id: "openrouter:microsoft/mai-transcribe-2.0",
    openrouter_output_modalities: ["transcription"],
    pricing: { price_1m_blended_3_to_1: null, price_1m_input_tokens: 6, price_1m_output_tokens: null },
    context_window_tokens: 16_000,
  });

  const models = mergeAAMediaDuplicateModels([listed, measured]);

  assert.equal(models.length, 1);
  assert.equal(models[0].slug, "mai-transcribe-2");
  assert.deepEqual(models[0].alias_slugs, ["mai-transcribe-2.0"]);
  assert.equal(models[0].evaluations.artificial_analysis_media_speech_to_text_wer, 0.0204);
  assert.equal(models[0].pricing.price_1m_input_tokens, 6);
  assert.equal(models[0].context_window_tokens, 16_000);
});
