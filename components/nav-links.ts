import type { BenchmarkLogoKey } from "@/components/benchmark-logo";
import type { Translations } from "@/lib/i18n";

/** Benchmark pages, in the order the header menu and the mobile sheet list them. */
export const BENCHMARK_LINKS: ReadonlyArray<{ href: string; logo: BenchmarkLogoKey; label: (t: Translations) => string }> = [
  { href: "/benchmarks/benchsift-score", logo: "benchsift", label: (t) => t.nav.benchsiftScore },
  { href: "/agents/coding", logo: "artificialAnalysis", label: (t) => t.nav.codingAgents },
  { href: "/benchmarks/deepswe", logo: "datacurve", label: (t) => t.nav.deepSwe },
  { href: "/benchmarks/frontiercode", logo: "cognition", label: (t) => t.nav.frontierCode },
  { href: "/benchmarks/frontiermath", logo: "epochAi", label: (t) => t.nav.frontierMath },
  { href: "/benchmarks/cursorbench", logo: "cursor", label: (t) => t.nav.cursorBench },
  { href: "/benchmarks/hermes-index", logo: "hermesAgent", label: (t) => t.nav.hermesIndex },
  { href: "/benchmarks/android-bench", logo: "android", label: (t) => t.nav.androidBench },
  { href: "/benchmarks/aa-3d", logo: "artificialAnalysis", label: (t) => t.nav.aa3d },
  { href: "/benchmarks/decision-index", logo: "artificialAnalysis", label: (t) => t.nav.decisionIndex },
  { href: "/benchmarks/cyber", logo: "artificialAnalysis", label: (t) => t.nav.cyber },
  { href: "/benchmarks/safety", logo: "artificialAnalysis", label: (t) => t.nav.safety },
  { href: "/benchmarks/openness", logo: "artificialAnalysis", label: (t) => t.nav.openness },
  { href: "/benchmarks/robotics", logo: "artificialAnalysis", label: (t) => t.nav.robotics },
  { href: "/benchmarks/personality", logo: "artificialAnalysis", label: (t) => t.nav.personality },
  { href: "/benchmarks/open-asr", logo: "huggingFace", label: (t) => t.nav.openAsr },
  { href: "/benchmarks/harness-leaderboard", logo: "huggingFace", label: (t) => t.nav.harnessLeaderboard },
  { href: "/benchmarks/lmarena", logo: "lmArena", label: (t) => t.nav.lmArena },
  { href: "/benchmarks/vals-ai", logo: "valsAi", label: (t) => t.nav.valsAi },
  { href: "/benchmarks/mteb", logo: "mteb", label: (t) => t.nav.mteb },
  { href: "/benchmarks/arc-agi", logo: "arcPrize", label: (t) => t.nav.arcAgi },
  { href: "/benchmarks/matharena", logo: "mathArena", label: (t) => t.nav.mathArena },
  { href: "/benchmarks/terminal-bench", logo: "terminalBench", label: (t) => t.nav.terminalBench },
  { href: "/benchmarks/cua-driver-bench", logo: "cua", label: (t) => t.nav.cuaDriverBench },
  { href: "/benchmarks/osworld", logo: "osworld", label: (t) => t.nav.osworld },
  { href: "/benchmarks/cua-speedrun", logo: "cuaSpeedrun", label: (t) => t.nav.cuaSpeedrun },
  { href: "/benchmarks/progress-index", logo: "artificialAnalysis", label: (t) => t.nav.progressIndex },
  { href: "/benchmarks/aa-arenas", logo: "artificialAnalysis", label: (t) => t.nav.aaArenas },
  { href: "/benchmarks/dais", logo: "davidAi", label: (t) => t.nav.dais },
];

export const DATA_SOURCE_LINKS: ReadonlyArray<{ href: string; label: (t: Translations) => string }> = [
  { href: "https://artificialanalysis.ai", label: (t) => t.nav.source },
  { href: "https://openrouter.ai", label: () => "OpenRouter" },
  { href: "https://models.dev/", label: () => "Models.dev" },
  { href: "https://huggingface.co", label: (t) => t.nav.huggingFace },
];

/** The hub, a benchmark page, or a page reached from one (a harness). */
export function isBenchmarkPath(pathname: string): boolean {
  return pathname.startsWith("/benchmarks") || pathname.startsWith("/agents") || pathname.startsWith("/harnesses");
}
