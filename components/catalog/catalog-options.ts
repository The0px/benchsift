import {
  ArrowUpDown,
  AudioLines,
  BarChart3,
  Blocks,
  Boxes,
  Brain,
  Captions,
  DollarSign,
  Eye,
  ImageIcon,
  Mic,
  Play,
  Route,
  Shield,
  SlidersHorizontal,
  Trophy,
  Timer,
  Type,
  Video,
  Zap,
  type RuneIcon,
} from "@/components/icons";
import type { CategoryFilter, ModelKind, NormalRankingKey, SortKey } from "@/lib/model-grid-logic";

/** Each kind's rankings are listed in `KIND_RANKINGS`; this gives every ranking its label and icon. */
export const NORMAL_RANKING_OPTIONS: ReadonlyArray<{
  value: NormalRankingKey;
  label: "general" | "price" | Exclude<NormalRankingKey, "intelligence" | "price_asc">;
  icon: RuneIcon;
}> = [
  { value: "intelligence", label: "general", icon: Blocks },
  { value: "arena", label: "arena", icon: Trophy },
  { value: "coding", label: "coding", icon: BarChart3 },
  { value: "math", label: "math", icon: Brain },
  { value: "arc_agi", label: "arc_agi", icon: Boxes },
  { value: "speed", label: "speed", icon: Zap },
  { value: "price_asc", label: "price", icon: DollarSign },
  { value: "cyber", label: "cyber", icon: Shield },
  { value: "image", label: "image", icon: ImageIcon },
  { value: "image_editing", label: "image_editing", icon: SlidersHorizontal },
  { value: "image_arena", label: "image_arena", icon: Trophy },
  { value: "video", label: "video", icon: Video },
  { value: "image_to_video", label: "image_to_video", icon: Play },
  { value: "video_arena", label: "video_arena", icon: Trophy },
  { value: "tts", label: "tts", icon: AudioLines },
  { value: "stt", label: "stt", icon: Captions },
  { value: "voice", label: "voice", icon: Brain },
  { value: "voice_dynamics", label: "voice_dynamics", icon: AudioLines },
  { value: "voice_agent", label: "voice_agent", icon: Route },
];

export const MODEL_KIND_OPTIONS: ReadonlyArray<{ value: ModelKind; icon: RuneIcon }> = [
  { value: "text", icon: Type },
  { value: "image", icon: ImageIcon },
  { value: "video", icon: Video },
  { value: "tts", icon: AudioLines },
  { value: "stt", icon: Captions },
  { value: "voice", icon: Mic },
];

export type SortGroup = "indices" | "benchmarks" | "performance" | "openrouter" | "pricing" | "general";

export const SORT_OPTIONS: ReadonlyArray<{ value: SortKey; group: SortGroup }> = [
  { value: "intelligence", group: "indices" },
  { value: "coding", group: "indices" },
  { value: "math", group: "indices" },
  { value: "frontiercode", group: "benchmarks" },
  { value: "frontiermath", group: "benchmarks" },
  { value: "frontiermath_t4", group: "benchmarks" },
  { value: "agentic", group: "indices" },
  { value: "cyber", group: "indices" },
  { value: "gpqa", group: "benchmarks" },
  { value: "mmlu_pro", group: "benchmarks" },
  { value: "hle", group: "benchmarks" },
  { value: "livecodebench", group: "benchmarks" },
  { value: "math_500", group: "benchmarks" },
  { value: "aime_25", group: "benchmarks" },
  { value: "speed", group: "performance" },
  { value: "ttft", group: "performance" },
  { value: "openrouter_popular", group: "openrouter" },
  { value: "price", group: "pricing" },
  { value: "input_price", group: "pricing" },
  { value: "output_price", group: "pricing" },
  { value: "cost_per_task", group: "pricing" },
  { value: "context", group: "general" },
  { value: "newest", group: "general" },
  { value: "name", group: "general" },
];

export const CATEGORY_OPTIONS: ReadonlyArray<{ value: CategoryFilter; icon: RuneIcon }> = [
  { value: "all", icon: Blocks },
  { value: "new", icon: Timer },
  { value: "stealth", icon: Eye },
  { value: "text", icon: Type },
  { value: "image", icon: ImageIcon },
  { value: "embeddings", icon: Blocks },
  { value: "audio", icon: AudioLines },
  { value: "video", icon: Video },
  { value: "rerank", icon: ArrowUpDown },
  { value: "speech", icon: Mic },
  { value: "transcription", icon: Captions },
  { value: "voice", icon: AudioLines },
  { value: "decisions", icon: Route },
];
