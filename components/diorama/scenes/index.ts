import { ERROR_KINDS, type ErrorKind } from "@/lib/error-kind";
import type { Scene } from "../play";

/** Fetches a scene when the page that shows it asks for it. */
export type SceneLoader = () => Promise<{ default: Scene }>;

/* The scene of each page, loaded only by the page that shows it. */
export const SCENES = {
  home: () => import("./home"),
  benchmarks: () => import("./benchmarks"),
  catalog: () => import("./catalog"),
  detail: () => import("./detail"),
  compare: () => import("./compare"),
  about: () => import("./about"),
  reading: () => import("./reading"),
  agents: () => import("./agents"),
  frontiercode: () => import("./frontiercode"),
  hermes: () => import("./hermes"),
  deepswe: () => import("./deepswe"),
  cursorbench: () => import("./cursorbench"),
  frontiermath: () => import("./frontiermath"),
  decision: () => import("./decision"),
  cyber: () => import("./cyber"),
  safety: () => import("./safety"),
  openness: () => import("./openness"),
  personality: () => import("./personality"),
  aa3d: () => import("./aa3d"),
  robotics: () => import("./robotics"),
  android: () => import("./android"),
  openasr: () => import("./openasr"),
  harness: () => import("./harness"),
  lmarena: () => import("./lmarena"),
  mteb: () => import("./mteb"),
  arcagi: () => import("./arcagi"),
  matharena: () => import("./matharena"),
  examples: () => import("./examples"),
} satisfies Record<string, SceneLoader>;

export type SceneKind = keyof typeof SCENES;

/** The scenes of the error pages, which share one file. */
export const ERROR_SCENES = Object.fromEntries(
  ERROR_KINDS.map((kind) => [kind, () => import("./errors").then(({ errorScene }) => ({ default: errorScene(kind) }))]),
) as Record<ErrorKind, SceneLoader>;

/** The footer's wordmark. */
export const WORDMARK: SceneLoader = () => import("./wordmark");
