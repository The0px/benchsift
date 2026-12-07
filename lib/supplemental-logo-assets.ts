// Lobe Icons brand SVGs, pinned source and license in public/licenses/NOTICE.txt.
export const supplementalLogoAssets = new Set(["reve","ideogram","fal","briaai","midjourney","stability","runway","pixverse","skywork","pika","haiper","voyage","aionlabs","relace","baai","morph","sakana","reka"]);

/**
 * Model family marks, keyed by family; `file` is relative to /logos/. Most come
 * from the pinned Lobe Icons commit; see public/licenses/NOTICE.txt for the rest.
 */
export const modelFamilyLogoAssets: Readonly<Record<string, { file: string; monochrome: boolean }>> = {
  // Lobe Icons still ships Qwen's former mark; this is the current one from Qwen Chat.
  qwen: { file: "qwen/qwen.svg", monochrome: false },
  gemini: { file: "lobe/gemini-color.svg", monochrome: false },
  gemma: { file: "lobe/gemma-color.svg", monochrome: false },
  palm: { file: "lobe/palm-color.svg", monochrome: false },
  claude: { file: "lobe/claude-color.svg", monochrome: false },
  grok: { file: "lobe/grok.svg", monochrome: true },
  hunyuan: { file: "lobe/hunyuan-color.svg", monochrome: false },
  ernie: { file: "lobe/wenxin-color.svg", monochrome: false },
  nova: { file: "lobe/nova-color.svg", monochrome: false },
  mimo: { file: "lobe/xiaomimimo.svg", monochrome: true },
  hailuo: { file: "lobe/hailuo-color.svg", monochrome: false },
  sora: { file: "lobe/sora-color.svg", monochrome: false },
};

/**
 * Marks OpenRouter shows for creators with no other bundled artwork; `file` is
 * relative to /logos/. Sources are listed in public/licenses/NOTICE.txt.
 */
export const openRouterLogoAssets: Readonly<Record<string, { file: string; monochrome: boolean }>> = {
  // OpenRouter's mark for anonymous previews (stealth/*) until the creator is revealed.
  stealth: { file: "openrouter/stealth.svg", monochrome: false },
  moondream: { file: "openrouter/moondream.png", monochrome: false },
};

/**
 * Marks hosted under their own file name, keyed by creator, organisation or
 * harness: colour marks from Lobe Icons, the logos the Harness Leaderboard
 * publishes for its harnesses, and the avatar an account shows on Hugging
 * Face. Sources in public/licenses/NOTICE.txt.
 */
export const hostedLogoAssets: Readonly<Record<string, { file: string; monochrome: boolean }>> = {
  assemblyai: { file: "lobe/assemblyai-color.svg", monochrome: false },
  "ant-group": { file: "lobe/antgroup-color.svg", monochrome: false },
  adobe: { file: "lobe/adobe.svg", monochrome: true },
  huawei: { file: "lobe/huawei-color.svg", monochrome: false },
  essentialai: { file: "lobe/essentialai-color.svg", monochrome: false },
  "aleph-alpha": { file: "lobe/alephalpha.svg", monochrome: true },
  baichuan: { file: "lobe/baichuan-color.svg", monochrome: false },
  perceptron: { file: "lobe/perceptron.svg", monochrome: true },
  openhands: { file: "lobe/openhands-color.svg", monochrome: false },
  openclaw: { file: "lobe/openclaw-color.svg", monochrome: false },
  cline: { file: "lobe/cline.svg", monochrome: true },
  "oh-my-pi": { file: "harness-hub/oh-my-pi.svg", monochrome: false },
  reasonix: { file: "harness-hub/reasonix.svg", monochrome: false },
  thedrummer: { file: "huggingface/thedrummer.webp", monochrome: false },
  sao10k: { file: "huggingface/sao10k.webp", monochrome: false },
  thenlper: { file: "huggingface/thenlper.webp", monochrome: false },
  undi95: { file: "huggingface/undi95.webp", monochrome: false },
  gryphe: { file: "huggingface/gryphe.webp", monochrome: false },
  jaredpalmer: { file: "huggingface/jaredpalmer.webp", monochrome: false },
  "anthracite-org": { file: "huggingface/anthracite-org.webp", monochrome: false },
  canopylabs: { file: "huggingface/canopylabs.webp", monochrome: false },
  "prism-ml": { file: "huggingface/prism-ml.webp", monochrome: false },
  writer: { file: "huggingface/writer.webp", monochrome: false },
  "playground-ai": { file: "huggingface/playground-ai.webp", monochrome: false },
  lightonai: { file: "huggingface/lightonai.webp", monochrome: false },
  mixedbread: { file: "huggingface/mixedbread.webp", monochrome: false },
  ricursiveai: { file: "huggingface/ricursiveai.webp", monochrome: false },
  aisingapore: { file: "huggingface/aisingapore.webp", monochrome: false },
  trendyol: { file: "huggingface/trendyol.webp", monochrome: false },
  opendatalab: { file: "huggingface/opendatalab.webp", monochrome: false },
  nlpearl: { file: "huggingface/nlpearl.webp", monochrome: false },
  opengvlab: { file: "huggingface/opengvlab.webp", monochrome: false },
  genmo: { file: "huggingface/genmo.webp", monochrome: false },
  "ishiki-labs": { file: "huggingface/ishiki-labs.webp", monochrome: false },
  otterai: { file: "huggingface/otterai.webp", monochrome: false },
  p99lab: { file: "huggingface/p99lab.webp", monochrome: false },
  banafo: { file: "huggingface/banafo.webp", monochrome: false },
  oruk: { file: "huggingface/oruk.webp", monochrome: false },
  thestageai: { file: "huggingface/thestageai.webp", monochrome: false },
  "fluidvoice-labs": { file: "huggingface/fluidvoice-labs.webp", monochrome: false },
  edge0: { file: "huggingface/edge0.webp", monochrome: false },
  "openmoss-team": { file: "huggingface/openmoss-team.webp", monochrome: false },
  fonada: { file: "huggingface/fonada.webp", monochrome: false },
  fermionresearch: { file: "huggingface/fermionresearch.webp", monochrome: false },
  speedaudio261119: { file: "huggingface/speedaudio261119.webp", monochrome: false },
  funaudiollm: { file: "huggingface/funaudiollm.webp", monochrome: false },
  "openllm-france": { file: "huggingface/openllm-france.webp", monochrome: false },
  espnet: { file: "huggingface/espnet.webp", monochrome: false },
  "futo-org": { file: "huggingface/futo-org.webp", monochrome: false },
  "abr-ai": { file: "huggingface/abr-ai.webp", monochrome: false },
  buzzasr: { file: "huggingface/buzzasr.webp", monochrome: false },
  ai4bharat: { file: "huggingface/ai4bharat.webp", monochrome: false },
  "artpark-iisc": { file: "huggingface/artpark-iisc.webp", monochrome: false },
  bharatgenai: { file: "huggingface/bharatgenai.webp", monochrome: false },
  udgamlabs: { file: "huggingface/udgamlabs.webp", monochrome: false },
  freetranscribe: { file: "huggingface/freetranscribe.webp", monochrome: false },
  "distil-whisper": { file: "huggingface/distil-whisper.webp", monochrome: false },
  "codefuse-ai": { file: "huggingface/codefuse-ai.webp", monochrome: false },
  octen: { file: "huggingface/octen.webp", monochrome: false },
  jinaai: { file: "huggingface/jinaai.webp", monochrome: false },
  bidirlm: { file: "huggingface/bidirlm.webp", monochrome: false },
  "alibaba-nlp": { file: "huggingface/alibaba-nlp.webp", monochrome: false },
  gritlm: { file: "huggingface/gritlm.webp", monochrome: false },
  "nomic-ai": { file: "huggingface/nomic-ai.webp", monochrome: false },
  zeroentropy: { file: "huggingface/zeroentropy.webp", monochrome: false },
  novasearch: { file: "huggingface/novasearch.webp", monochrome: false },
  minishlab: { file: "huggingface/minishlab.webp", monochrome: false },
  "mixedbread-ai": { file: "huggingface/mixedbread-ai.webp", monochrome: false },
  mteb: { file: "huggingface/mteb.webp", monochrome: false },
  "kingsoft-llm": { file: "huggingface/kingsoft-llm.webp", monochrome: false },
  "opensearch-project": { file: "huggingface/opensearch-project.webp", monochrome: false },
  ieityuan: { file: "huggingface/ieityuan.webp", monochrome: false },
  "kalm-embedding": { file: "huggingface/kalm-embedding.webp", monochrome: false },
  "linq-ai-research": { file: "huggingface/linq-ai-research.webp", monochrome: false },
  "tarka-air": { file: "huggingface/tarka-air.webp", monochrome: false },
  kitefishai: { file: "huggingface/kitefishai.webp", monochrome: false },
  "mcgill-nlp": { file: "huggingface/mcgill-nlp.webp", monochrome: false },
  "hit-tmg": { file: "huggingface/hit-tmg.webp", monochrome: false },
  vplabs: { file: "huggingface/vplabs.webp", monochrome: false },
  lajavaness: { file: "huggingface/lajavaness.webp", monochrome: false },
  "lco-embedding": { file: "huggingface/lco-embedding.webp", monochrome: false },
  deepvk: { file: "huggingface/deepvk.webp", monochrome: false },
  ordalietech: { file: "huggingface/ordalietech.webp", monochrome: false },
  bigscience: { file: "huggingface/bigscience.webp", monochrome: false },
  "encord-team": { file: "huggingface/encord-team.webp", monochrome: false },
  deeppavlov: { file: "huggingface/deeppavlov.webp", monochrome: false },
};
