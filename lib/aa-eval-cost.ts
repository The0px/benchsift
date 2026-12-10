/*
 * Per-task figures of Artificial Analysis's agentic evaluation pages. AA now
 * publishes each model's totals over the whole task set (`tokenCounts`,
 * `evalCost`) and its time per task (`evalTimePerTask`); its pages divide the
 * totals by the task count. Before, a page sent token counts
 * (`canonicalEvalTokenCounts[<evaluation>]`), prices, cache hit rate and output
 * speed, and AA computed the figures from those; that layout is still read.
 */

type Props = Record<string, unknown>;

function isProps(value: unknown): value is Props {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function count(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

export interface AaEvalPerTask {
  /** Answer plus reasoning tokens per task. */
  output_tokens: number | null;
  cost_usd: number | null;
  /** Time per task as AA publishes it, or, in the older layout, decode time: output tokens over output speed. */
  time_seconds: number | null;
}

/**
 * Figures of a model record in either layout: the published totals when the
 * record carries them, the older token counts and prices otherwise.
 */
export function aaEvalFigures(model: Props, evaluation: string, tasks: number): AaEvalPerTask {
  return "tokenCounts" in model || "evalCost" in model || "evalTimePerTask" in model
    ? aaPublishedPerTask(model, tasks)
    : aaEvalPerTask(model, evaluation, tasks);
}

/**
 * Per-task figures from the totals AA publishes, divided as its pages do:
 * output tokens only when some were counted, cost from the total evaluation
 * cost, time as published.
 */
export function aaPublishedPerTask(model: Props, tasks: number): AaEvalPerTask {
  const tokens = isProps(model.tokenCounts) ? model.tokenCounts : {};
  const output = count(tokens.outputTokens);
  const total = isProps(model.evalCost) ? count(model.evalCost.total) : null;
  return {
    output_tokens: output ? output / tasks : null,
    cost_usd: total === null ? null : total / tasks,
    time_seconds: count(model.evalTimePerTask),
  };
}

/**
 * Per-task figures as AA computes them. Output tokens need both published
 * halves. Cost needs prices and a cache hit rate: cache hits are billed at the
 * cache-hit price, every other input token at the cache-write price (the input
 * price when there is none), output at the output price. AA shows no cost for
 * a model without a hit rate or priced at zero, so neither does this.
 */
export function aaEvalPerTask(model: Props, evaluation: string, tasks: number): AaEvalPerTask {
  const counts = isProps(model.canonicalEvalTokenCounts) ? model.canonicalEvalTokenCounts[evaluation] : null;
  const tokens = isProps(counts) ? counts : {};
  const answer = count(tokens.answer);
  const reasoning = count(tokens.reasoning);
  const output = answer === null || reasoning === null ? null : answer + reasoning;
  if (output === null) return { output_tokens: null, cost_usd: null, time_seconds: null };

  const speed = count(model.medianCanonicalAnswerOutputSpeed);
  const input = count(tokens.input);
  const cacheable = tokens.cacheableInput == null ? 0 : count(tokens.cacheableInput);
  const inputPrice = count(model.price1mInputTokens);
  const outputPrice = count(model.price1mOutputTokens);
  const hitPrice = count(model.cacheHitPrice);
  const writePrice = model.cacheWritePrice == null ? inputPrice : count(model.cacheWritePrice);
  const hitRate = count(model.cacheHitRate);
  const hits = cacheable !== null && hitRate !== null && hitRate <= 1 ? cacheable * hitRate : null;
  const priced = inputPrice !== null && outputPrice !== null && inputPrice + outputPrice > 0;
  const cost =
    priced && input !== null && hits !== null && hits <= input && writePrice !== null && (hits === 0 || hitPrice !== null)
      ? ((input - hits) * writePrice + hits * (hitPrice ?? 0) + output * outputPrice) / 1e6
      : null;
  return {
    output_tokens: output / tasks,
    cost_usd: cost === null ? null : cost / tasks,
    time_seconds: speed ? output / tasks / speed : null,
  };
}
