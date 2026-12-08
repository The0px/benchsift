/*
 * The theme of each page: BenchSift's blue on its own pages, the colours of
 * the benchmark's own site (or of its mark) on a benchmark page, and the creator's colour on a model
 * or creator page. One home for the page's colour tokens (globals.css,
 * `data-page-theme`), which its 3D scene and the footer wordmark are painted
 * with, and for how its cards arrive (`data-page-motion`). Client-safe.
 */

export type PageTheme = "benchsift" | "aa" | "datacurve" | "cognition" | "epoch" | "cursor" | "nous" | "android" | "huggingface" | "lmarena" | "arcprize" | "matharena" | "mteb" | "creator";

/** How cards arrive: dropped, risen, slid in from the left, popped, or flickered on like a screen. */
export type PageMotion = "fall" | "rise" | "slide" | "pop" | "flicker";

const BY_PATH: ReadonlyArray<readonly [prefix: string, theme: PageTheme]> = [
  ["/benchmarks/deepswe", "datacurve"],
  ["/benchmarks/frontiercode", "cognition"],
  ["/benchmarks/frontiermath", "epoch"],
  ["/benchmarks/cursorbench", "cursor"],
  ["/benchmarks/hermes-index", "nous"],
  ["/benchmarks/android-bench", "android"],
  ["/benchmarks/open-asr", "huggingface"],
  ["/benchmarks/harness-leaderboard", "huggingface"],
  ["/benchmarks/mteb", "mteb"],
  ["/benchmarks/lmarena", "lmarena"],
  ["/benchmarks/arc-agi", "arcprize"],
  ["/benchmarks/matharena", "matharena"],
  ["/benchmarks/", "aa"],
  ["/agents/", "aa"],
  ["/models/", "creator"],
  ["/creators/", "creator"],
];

/**
 * The theme of the page at `pathname`, with or without its `/fr` prefix. The
 * router names an index page with a closing slash (`/benchmarks/`): the hub is
 * BenchSift's own page, not one of the benchmarks listed under it.
 */
export function pageThemeOf(pathname: string): PageTheme {
  const path = (pathname.replace(/^\/fr(?=\/|$)/, "") || "/").replace(/(.)\/$/, "$1");
  return BY_PATH.find(([prefix]) => path.startsWith(prefix))?.[1] ?? "benchsift";
}

/** Each source's site moves in its own way; its page's cards arrive the same way. */
export const PAGE_MOTION: Record<PageTheme, PageMotion> = {
  benchsift: "fall",
  creator: "fall",
  aa: "rise",
  epoch: "rise",
  datacurve: "slide",
  cognition: "slide",
  cursor: "slide",
  android: "pop",
  huggingface: "rise",
  lmarena: "rise",
  matharena: "rise",
  mteb: "pop",
  arcprize: "flicker",
  nous: "flicker",
};
