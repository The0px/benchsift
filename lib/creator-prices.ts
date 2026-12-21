import type { LLMModel } from "./model-types";

/*
 * API list prices a creator publishes itself, for models no price source
 * covers yet (restricted models above all). They only fill a missing price,
 * never replace one a source gives, and the model page names their page.
 * Dollars per million tokens, as published; a price published in another
 * currency is left out rather than converted.
 */

interface CreatorPrice {
  /** Catalogue slugs, without the "modelsdev-<creator>-" prefix Models.dev adds. */
  slugs: readonly string[];
  input: number;
  output: number;
  cacheHit?: number;
  cacheWrite?: number;
  /** The creator's page that states the price. */
  source: string;
}

const ANTHROPIC_PRICING = "https://platform.claude.com/docs/en/about-claude/pricing";
const OPENAI_PRICING = "https://developers.openai.com/api/docs/pricing";

export const CREATOR_PRICES: readonly CreatorPrice[] = [
  { slugs: ["claude-mythos-preview"], input: 25, output: 125, source: "https://www.anthropic.com/glasswing" },
  { slugs: ["claude-mythos-5"], input: 10, output: 50, cacheHit: 1, cacheWrite: 12.5, source: ANTHROPIC_PRICING },
  { slugs: ["claude-mythos-5-1"], input: 10, output: 50, cacheHit: 0.25, cacheWrite: 12.5, source: ANTHROPIC_PRICING },
  { slugs: ["claude-mythos-5-2"], input: 8, output: 40, cacheHit: 0.2, cacheWrite: 10, source: ANTHROPIC_PRICING },
  // Le tarif jusqu'à 272K jetons d'entrée ; au-delà, OpenAI facture davantage.
  { slugs: ["gpt-6-cyber"], input: 20, output: 100, cacheHit: 2, cacheWrite: 25, source: OPENAI_PRICING },
  { slugs: ["gpt-5.6-cyber", "gpt-5-6-cyber"], input: 12.5, output: 75, cacheHit: 1.25, cacheWrite: 15.625, source: OPENAI_PRICING },
  {
    slugs: ["gemini-titanium"],
    input: 6,
    output: 30,
    source: "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-titanium-frontier-cyber-defense/",
  },
  { slugs: ["muse-spark"], input: 1.25, output: 4.25, cacheHit: 0.15, source: "https://dev.meta.ai/products/meta-model-api/" },
  // Le tarif jusqu'à 256K jetons ; au-delà, Xiaomi le double.
  { slugs: ["mimo-v2-pro"], input: 1, output: 3, cacheHit: 0.2, source: "https://mimo.xiaomi.com/mimo-v2-pro" },
  { slugs: ["mimo-v2-omni"], input: 0.4, output: 2, source: "https://mimo.mi.com/docs/en-US/news/previous-news/v2-omni-release" },
];

/** A reasoning effort the catalogue appends to a slug: the variant is billed as its model. */
const EFFORT_SUFFIX = /-(?:minimal|low|medium|high|xhigh|max)$/;

function baseSlug(slug: string): string {
  return slug.replace(/^modelsdev-[a-z0-9-]+?-(?=claude-|gpt-|gemini-|muse-|mimo-)/, "").replace(EFFORT_SUFFIX, "");
}

const BY_SLUG = new Map(CREATOR_PRICES.flatMap((entry) => entry.slugs.map((slug) => [slug, entry] as const)));

export function creatorPrice(slug: string): CreatorPrice | null {
  return BY_SLUG.get(baseSlug(slug)) ?? null;
}

/** The usual 3:1 input/output mix, the way Artificial Analysis and OpenRouter blend a price. */
export function blendedThreeToOne(input: number | null | undefined, output: number | null | undefined): number | null {
  if (input == null || output == null) return null;
  return (input * 3 + output) / 4;
}

/**
 * Fills missing token prices from the creator's own page, then a missing
 * blended price from the input and output prices the model has.
 */
export function fillPrices(models: LLMModel[]): LLMModel[] {
  return models.map((model) => {
    const { pricing } = model;
    const listed = pricing.price_1m_input_tokens == null && pricing.price_1m_output_tokens == null && !pricing.openrouter_display_prices?.length
      ? creatorPrice(model.slug)
      : null;
    const next = listed
      ? {
          ...pricing,
          price_1m_input_tokens: listed.input,
          price_1m_output_tokens: listed.output,
          price_1m_cache_hit_tokens: pricing.price_1m_cache_hit_tokens ?? listed.cacheHit ?? null,
          price_1m_cache_write_tokens: pricing.price_1m_cache_write_tokens ?? listed.cacheWrite ?? null,
          price_source_url: listed.source,
        }
      : pricing;
    const blended = next.price_1m_blended_3_to_1 ?? blendedThreeToOne(next.price_1m_input_tokens, next.price_1m_output_tokens);
    if (next === pricing && blended === pricing.price_1m_blended_3_to_1) return model;
    return { ...model, pricing: { ...next, price_1m_blended_3_to_1: blended } };
  });
}
