import assert from "node:assert/strict";
import type { DecisionIndexRow } from "./decision-index-data";
import { createEmptyEvaluations } from "./model-metrics";
import type { Evaluations, LLMModel, ModelCreator, Pricing } from "./model-types";

export const languages = ["en", "fr"] as const;

export function decisionRow(
  host: string,
  slug: string,
  index: number,
  extra: Partial<DecisionIndexRow> = {},
): DecisionIndexRow {
  return {
    id: `${host}_${slug}`,
    model_slug: slug,
    name: slug,
    kind: "llm",
    host_name: null,
    creator_slug: null,
    creator_name: null,
    index,
    scores: { paperclip: null, symmetry: null, omniscience: null, hle_multichoice: null, evalsafe_onet: null, when2call: null },
    cost_per_task_usd: null,
    time_per_task_seconds: null,
    ...extra,
  };
}

/** Unwrap a required result without treating zero, false or an empty string as absent. */
export function required<T>(value: T): NonNullable<T> {
  assert.ok(value != null, "Expected a result");
  return value;
}

type ModelFixture = Partial<Omit<LLMModel, "model_creator" | "evaluations" | "pricing">> & {
  slug: string;
  model_creator?: Partial<ModelCreator>;
  evaluations?: Partial<Evaluations>;
  pricing?: Partial<Pricing>;
};

/** A catalogue row without invented measurements. Parser inputs stay raw. */
export function testModel({
  slug,
  model_creator: creator,
  evaluations,
  pricing,
  ...fields
}: ModelFixture): LLMModel {
  const lab = creator?.slug ?? "lab";
  return {
    id: slug,
    slug,
    name: slug,
    release_date: null,
    model_creator: { id: lab, name: lab, slug: lab, ...creator },
    evaluations: { ...createEmptyEvaluations(), ...evaluations },
    pricing: {
      price_1m_blended_3_to_1: null,
      price_1m_input_tokens: null,
      price_1m_output_tokens: null,
      ...pricing,
    },
    median_output_tokens_per_second: null,
    median_time_to_first_token_seconds: null,
    median_time_to_first_answer_token: null,
    ...fields,
  };
}
