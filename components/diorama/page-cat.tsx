import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import type { SceneTheme } from "./creator-tint";
import { Diorama } from "./diorama";
import { SCENES, type SceneKind } from "./scenes";

/*
 * The scene on each page: a small 3D set built for the page's subject, with
 * the cat in it (scenes/). A benchmark's scene takes the colour of the site
 * that publishes it, a model's or a creator's the colour of its creator.
 */

export type PageCatKind = SceneKind;

/** Whose hue each scene is built in (globals.css, `hue-*`): BenchSift's blue ramp, or the colour of the site that publishes the benchmark. */
type Hue = "ramp" | "tint" | "aa" | "datacurve" | "cognition" | "epoch" | "cursor" | "nous" | "android" | "huggingface" | "lmarena" | "arcprize" | "matharena" | "mteb";

const HUES: Partial<Record<string, Hue>> = {
  deepswe: "datacurve", frontiercode: "cognition", frontiermath: "epoch", cursorbench: "cursor", hermes: "nous", android: "android",
  agents: "aa", decision: "aa", cyber: "aa", safety: "aa", openness: "aa", personality: "aa", aa3d: "aa", robotics: "aa", openasr: "huggingface", harness: "huggingface", mteb: "mteb", lmarena: "lmarena", arcagi: "arcprize", matharena: "matharena",
};

/** Decorative; position it from the caller. */
export function PageCat({ kind, className, theme }: {
  kind: PageCatKind;
  className?: string;
  /** A creator's colour, for the scene of a model or creator page. */
  theme?: SceneTheme;
}) {
  const hue = theme ? "tint" : HUES[kind] ?? "ramp";
  return <Diorama load={SCENES[kind]} className={cn("page-cat", `hue-${hue}`, className)} style={{ "--tint": theme?.tint } as CSSProperties} />;
}
