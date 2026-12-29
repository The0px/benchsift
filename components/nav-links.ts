import type { BenchmarkLogoKey } from "@/components/benchmark-logo";
import { BENCHMARK_HUB_GROUPS, type BenchmarkHubGroup, type BenchmarkHubHref } from "@/lib/benchmark-hub";
import type { Translations } from "@/lib/i18n";

export interface BenchmarkLink {
  href: BenchmarkHubHref;
  logo: BenchmarkLogoKey;
  label: (t: Translations) => string;
}

const LINKS: Record<BenchmarkHubHref, Omit<BenchmarkLink, "href">> = {
  "/benchmarks/benchsift-score": { logo: "benchsift", label: (t) => t.nav.benchsiftScore },
  "/agents/coding": { logo: "artificialAnalysis", label: (t) => t.nav.codingAgents },
  "/benchmarks/deepswe": { logo: "datacurve", label: (t) => t.nav.deepSwe },
  "/benchmarks/frontiercode": { logo: "cognition", label: (t) => t.nav.frontierCode },
  "/benchmarks/frontiermath": { logo: "epochAi", label: (t) => t.nav.frontierMath },
  "/benchmarks/cursorbench": { logo: "cursor", label: (t) => t.nav.cursorBench },
  "/benchmarks/hermes-index": { logo: "hermesAgent", label: (t) => t.nav.hermesIndex },
  "/benchmarks/android-bench": { logo: "android", label: (t) => t.nav.androidBench },
  "/benchmarks/aa-3d": { logo: "artificialAnalysis", label: (t) => t.nav.aa3d },
  "/benchmarks/decision-index": { logo: "artificialAnalysis", label: (t) => t.nav.decisionIndex },
  "/benchmarks/cyber": { logo: "artificialAnalysis", label: (t) => t.nav.cyber },
  "/benchmarks/safety": { logo: "artificialAnalysis", label: (t) => t.nav.safety },
  "/benchmarks/openness": { logo: "artificialAnalysis", label: (t) => t.nav.openness },
  "/benchmarks/robotics": { logo: "artificialAnalysis", label: (t) => t.nav.robotics },
  "/benchmarks/personality": { logo: "artificialAnalysis", label: (t) => t.nav.personality },
  "/benchmarks/open-asr": { logo: "huggingFace", label: (t) => t.nav.openAsr },
  "/benchmarks/open-tts": { logo: "huggingFace", label: (t) => t.nav.openTts },
  "/benchmarks/harness-leaderboard": { logo: "huggingFace", label: (t) => t.nav.harnessLeaderboard },
  "/benchmarks/lmarena": { logo: "lmArena", label: (t) => t.nav.lmArena },
  "/benchmarks/vals-ai": { logo: "valsAi", label: (t) => t.nav.valsAi },
  "/benchmarks/mteb": { logo: "mteb", label: (t) => t.nav.mteb },
  "/benchmarks/arc-agi": { logo: "arcPrize", label: (t) => t.nav.arcAgi },
  "/benchmarks/matharena": { logo: "mathArena", label: (t) => t.nav.mathArena },
  "/benchmarks/terminal-bench": { logo: "terminalBench", label: (t) => t.nav.terminalBench },
  "/benchmarks/cua-driver-bench": { logo: "cua", label: (t) => t.nav.cuaDriverBench },
  "/benchmarks/osworld": { logo: "osworld", label: (t) => t.nav.osworld },
  "/benchmarks/cua-speedrun": { logo: "cuaSpeedrun", label: (t) => t.nav.cuaSpeedrun },
  "/benchmarks/progress-index": { logo: "artificialAnalysis", label: (t) => t.nav.progressIndex },
  "/benchmarks/aa-arenas": { logo: "artificialAnalysis", label: (t) => t.nav.aaArenas },
  "/benchmarks/dais": { logo: "davidAi", label: (t) => t.nav.dais },
};

/** Les pages de benchmark par catégorie : toute liste complète les présente ainsi. */
export const BENCHMARK_LINK_GROUPS: ReadonlyArray<{ key: BenchmarkHubGroup; links: BenchmarkLink[] }> = BENCHMARK_HUB_GROUPS.map(({ key, hrefs }) => ({
  key,
  links: hrefs.map((href) => ({ href, ...LINKS[href] })),
}));

/** Les mêmes pages, à plat et dans le même ordre. */
export const BENCHMARK_LINKS: ReadonlyArray<BenchmarkLink> = BENCHMARK_LINK_GROUPS.flatMap((group) => group.links);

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
