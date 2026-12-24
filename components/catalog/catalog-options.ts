import {
  ArrowUpDown,
  AudioLines,
  BarChart3,
  Blocks,
  Captions,
  CodeIcon,
  KeyIcon,
  CurveIcon,
  Desktop,
  GaugeIcon,
  PlayCircle,
  PriceTagIcon,
  RoutePath,
  Eye,
  ImageIcon,
  Mic,
  Route,
  Shield,
  SlidersHorizontal,
  Sparkle,
  Timer,
  Type,
  Video,
  type RuneIcon,
} from "@/components/icons";
import type { CategoryFilter, ModelKind, RankingTab, SortKey } from "@/lib/model-grid-logic";

/** Each kind's rankings are listed in `KIND_RANKINGS`; this gives every ranking its label and icon. */
export const NORMAL_RANKING_OPTIONS: ReadonlyArray<{
  value: RankingTab;
  label: "general" | "price" | Exclude<RankingTab, "intelligence" | "price_asc">;
  icon: RuneIcon;
}> = [
  { value: "intelligence", label: "general", icon: Sparkle },
  { value: "coding", label: "coding", icon: CodeIcon },
  { value: "math", label: "math", icon: CurveIcon },
  { value: "speed", label: "speed", icon: GaugeIcon },
  { value: "price_asc", label: "price", icon: PriceTagIcon },
  { value: "cyber", label: "cyber", icon: Shield },
  { value: "computer_use", label: "computer_use", icon: Desktop },
  { value: "special", label: "special", icon: KeyIcon },
  { value: "image", label: "image", icon: ImageIcon },
  { value: "image_editing", label: "image_editing", icon: SlidersHorizontal },
  { value: "video", label: "video", icon: Video },
  { value: "image_to_video", label: "image_to_video", icon: PlayCircle },
  { value: "tts", label: "tts", icon: AudioLines },
  { value: "stt", label: "stt", icon: Captions },
  { value: "voice", label: "voice", icon: Mic },
  { value: "voice_dynamics", label: "voice_dynamics", icon: AudioLines },
  { value: "voice_agent", label: "voice_agent", icon: RoutePath },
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
