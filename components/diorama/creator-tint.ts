import { getCanonicalCreatorSlug } from "@/lib/provider-map";

/*
 * The colour of a creator's page scene: its brand colour when it is well known,
 * otherwise a hue derived from its slug, so every creator keeps the same one.
 * Decoration only; nothing here is data.
 */

const BRAND: Record<string, string> = {
  anthropic: "#d97757",
  openai: "#10a37f",
  google: "#4285f4",
  deepmind: "#4285f4",
  meta: "#0866ff",
  mistral: "#fa500f",
  deepseek: "#4d6bfe",
  xai: "#6b6b78",
  alibaba: "#615ced",
  qwen: "#615ced",
  microsoft: "#00a4ef",
  nvidia: "#76b900",
  amazon: "#ff9900",
  aws: "#ff9900",
  cohere: "#39594d",
  moonshotai: "#1f6feb",
  moonshot: "#1f6feb",
  kimi: "#1f6feb",
  zai: "#3859ff",
  zhipu: "#3859ff",
  minimax: "#f23f5d",
  ibm: "#0f62fe",
  baidu: "#2932e1",
  bytedance: "#325ab4",
  nousresearch: "#2626e8",
  perplexity: "#20808d",
  ai2: "#f0529c",
  stepfun: "#005aff",
  xiaomimimo: "#ff6900",
  liquidai: "#7a3cff",
  upstage: "#805cfb",
  tii: "#b48c3c",
  lg: "#a50034",
  snowflake: "#29b5e8",
  databricks: "#ff3621",
  stability: "#9b5cf6",
};

function hash(text: string): number {
  let value = 2166136261;
  for (const char of text) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return value >>> 0;
}

export interface SceneTheme {
  tint: string;
  /** Picks the puzzle and the cat's mood, so each model gets its own. */
  seed: number;
}

export function creatorTheme(creatorSlug: string, modelSlug?: string): SceneTheme {
  const creator = getCanonicalCreatorSlug(creatorSlug);
  return {
    tint: BRAND[creator] ?? `oklch(0.68 0.16 ${hash(creator) % 360})`,
    seed: hash(modelSlug ?? creator),
  };
}
