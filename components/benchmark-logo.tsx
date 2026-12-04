import { cn } from "@/lib/utils";

/**
 * Official marks of the organisations behind each benchmark, hosted locally;
 * sources are listed in public/licenses/NOTICE.txt.
 */
export const BENCHMARK_LOGOS = {
  android: { src: "/logos/benchmarks/android.svg", owner: "Google" },
  artificialAnalysis: { src: "/logos/benchmarks/artificial-analysis.svg", owner: "Artificial Analysis" },
  cognition: { src: "/logos/benchmarks/cognition.svg", owner: "Cognition" },
  cursor: { src: "/logos/artificial-analysis/cursor_small.svg", owner: "Cursor" },
  datacurve: { src: "/logos/benchmarks/datacurve.svg", owner: "Datacurve" },
  epochAi: { src: "/logos/benchmarks/epoch-ai.svg", owner: "Epoch AI" },
  hermesAgent: { src: "/logos/benchmarks/hermes-agent.png", owner: "Nous Research" },
} as const;

export type BenchmarkLogoKey = keyof typeof BENCHMARK_LOGOS;

/** A benchmark's official logo, decorative next to its name. */
export function BenchmarkLogo({ logo, size = 16, className }: { logo: BenchmarkLogoKey; size?: number; className?: string }) {
  return (
    <img
      src={BENCHMARK_LOGOS[logo].src}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      decoding="async"
      className={cn("shrink-0 rounded-[3px] object-contain", className)}
      style={{ width: size, height: size }}
    />
  );
}
