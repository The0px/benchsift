import { cn } from "@/lib/utils";

/**
 * Official marks of the organisations behind each benchmark, hosted locally;
 * sources are listed in public/licenses/NOTICE.txt.
 */
export const BENCHMARK_LOGOS = {
  android: { src: "/logos/benchmarks/android.svg", owner: "Google" },
  // La marque du site, pour son propre score : une seule encre, retournée sur fond sombre.
  benchsift: { src: "/logos/benchmarks/benchsift.svg", owner: "BenchSift", monochrome: true },
  artificialAnalysis: { src: "/logos/benchmarks/artificial-analysis.svg", owner: "Artificial Analysis" },
  cognition: { src: "/logos/benchmarks/cognition.svg", owner: "Cognition" },
  cursor: { src: "/logos/artificial-analysis/cursor_small.svg", owner: "Cursor" },
  datacurve: { src: "/logos/benchmarks/datacurve.svg", owner: "Datacurve" },
  epochAi: { src: "/logos/benchmarks/epoch-ai.svg", owner: "Epoch AI" },
  hermesAgent: { src: "/logos/benchmarks/hermes-agent.png", owner: "Nous Research" },
  // The Models.dev drawing of the mark, in one black ink: turned white on a dark page, where it would not show.
  huggingFace: { src: "/logos/models-dev/huggingface.svg", owner: "Hugging Face", monochrome: true },
  arcPrize: { src: "/logos/benchmarks/arc-prize.webp", owner: "ARC Prize Foundation" },
  lmArena: { src: "/logos/benchmarks/lmarena.webp", owner: "Arena" },
  mathArena: { src: "/logos/benchmarks/matharena.webp", owner: "MathArena" },
  terminalBench: { src: "/logos/benchmarks/terminal-bench.png", owner: "Terminal-Bench" },
  davidAi: { src: "/logos/benchmarks/david-ai.png", owner: "David AI", monochrome: true },
  cua: { src: "/logos/benchmarks/cua.svg", owner: "Cua AI", monochrome: true },
  cuaSpeedrun: { src: "/logos/benchmarks/cua-speedrun.svg", owner: "cua-speedrun" },
  osworld: { src: "/logos/benchmarks/osworld.png", owner: "XLANG Lab", monochrome: true },
  valsAi: { src: "/logos/benchmarks/vals-ai.svg", owner: "Vals AI" },
  mteb: { src: "/logos/benchmarks/mteb.webp", owner: "MTEB" },
} as const;

export type BenchmarkLogoKey = keyof typeof BENCHMARK_LOGOS;

/** A benchmark's official logo, decorative next to its name. */
export function BenchmarkLogo({ logo, size = 16, className }: { logo: BenchmarkLogoKey; size?: number; className?: string }) {
  const mark = BENCHMARK_LOGOS[logo];
  return (
    <img
      src={mark.src}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      data-shared="logo"
      decoding="async"
      className={cn("shrink-0 rounded-[3px] object-contain", "monochrome" in mark && "dark:invert", className)}
      style={{ width: size, height: size }}
    />
  );
}
