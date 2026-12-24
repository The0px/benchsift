"use client";

import { useEffect } from "react";

type WebMcpTool = {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (input: Record<string, unknown>) => unknown | Promise<unknown>;
};

type WebMcpContext = {
  name: string;
  version: string;
  tools: WebMcpTool[];
};

declare global {
  interface Navigator {
    modelContext?: {
      provideContext: (
        context: WebMcpContext,
      ) => void | (() => void) | Promise<void | (() => void)>;
    };
  }
}

function modelLinks(query: string) {
  const normalizedQuery = query.trim().toLowerCase();
  const anchors = Array.from(
    document.querySelectorAll<HTMLAnchorElement>('a[href^="/models/"]'),
  );

  return anchors
    .map((anchor) => ({
      title: anchor.textContent?.replace(/\s+/g, " ").trim() ?? "",
      url: new URL(anchor.getAttribute("href") ?? "", window.location.origin).href,
    }))
    .filter((item, index, items) => {
      if (!item.title || !item.url) return false;
      if (items.findIndex((candidate) => candidate.url === item.url) !== index) {
        return false;
      }
      return !normalizedQuery || item.title.toLowerCase().includes(normalizedQuery);
    })
    .slice(0, 10);
}

export function WebMcpProvider() {
  useEffect(() => {
    const modelContext = navigator.modelContext;
    if (!modelContext?.provideContext) return;

    let cleanup: void | (() => void);
    const tools: WebMcpTool[] = [
      {
        name: "search_visible_models",
        description:
          "Search model links currently visible on the BenchSift page and return matching URLs.",
        inputSchema: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "Model or provider text to search for.",
            },
          },
          required: ["query"],
          additionalProperties: false,
        },
        execute: ({ query }) => ({
          results: modelLinks(typeof query === "string" ? query : ""),
        }),
      },
      {
        name: "open_creator_profile",
        description:
          "Open the BenchSift profile of an AI model creator: its models, best scores and ranks, prices, open-weights models and capabilities.",
        inputSchema: {
          type: "object",
          properties: {
            creator: {
              type: "string",
              description: "Creator slug as BenchSift lists it, for example google, openai or anthropic.",
              pattern: "^[a-z0-9][a-z0-9._-]{0,79}$",
            },
          },
          required: ["creator"],
          additionalProperties: false,
        },
        execute: ({ creator }) => {
          const slug = typeof creator === "string" ? creator.trim().toLowerCase() : "";
          if (!/^[a-z0-9][a-z0-9._-]{0,79}$/.test(slug)) return { error: "invalid_creator" };
          const path = `/creators/${slug}`;
          window.location.assign(path);
          return { url: new URL(path, window.location.origin).href };
        },
      },
      {
        name: "open_benchsift_page",
        description:
          "Navigate to a primary BenchSift page for model discovery, comparison, the benchmark hub, coding benchmarks, FrontierMath, CursorBench, the Hermes Index, Android Bench, AA-3D, the Decision Index, the BenchSift score, the Cyber Index, the Safety Index, the Openness Index, AA-Robotics, AA-PersonalityBench, the Open ASR Leaderboard, the Harness Leaderboard, Terminal-Bench, the AA Progress Index, the AA music and video editing arenas, DAIS-2 (speech recognition), the Vals AI indexes, Cua Driver Bench, OSWorld 2.0, or cua-speedrun (computer use).",
        inputSchema: {
          type: "object",
          properties: {
            page: {
              type: "string",
              enum: ["home", "compare", "benchmarks", "coding_agents", "deepswe", "frontiercode", "frontiermath", "cursorbench", "hermes_index", "android_bench", "aa_3d", "decision_index", "benchsift_score", "cyber", "safety", "openness", "robotics", "personality", "open_asr", "harness_leaderboard", "lmarena", "mteb", "arc_agi", "matharena", "terminal_bench", "progress_index", "aa_arenas", "dais", "vals_ai", "cua_driver_bench", "osworld", "cua_speedrun"],
            },
          },
          required: ["page"],
          additionalProperties: false,
        },
        execute: ({ page }) => {
          const paths: Record<string, string> = {
            home: "/",
            compare: "/compare",
            benchmarks: "/benchmarks",
            coding_agents: "/agents/coding",
            deepswe: "/benchmarks/deepswe",
            frontiercode: "/benchmarks/frontiercode",
            frontiermath: "/benchmarks/frontiermath",
            cursorbench: "/benchmarks/cursorbench",
            hermes_index: "/benchmarks/hermes-index",
            android_bench: "/benchmarks/android-bench",
            aa_3d: "/benchmarks/aa-3d",
            decision_index: "/benchmarks/decision-index",
            benchsift_score: "/benchmarks/benchsift-score",
            cyber: "/benchmarks/cyber",
            safety: "/benchmarks/safety",
            openness: "/benchmarks/openness",
            robotics: "/benchmarks/robotics",
            personality: "/benchmarks/personality",
            open_asr: "/benchmarks/open-asr",
            harness_leaderboard: "/benchmarks/harness-leaderboard",
            lmarena: "/benchmarks/lmarena",
            mteb: "/benchmarks/mteb",
            arc_agi: "/benchmarks/arc-agi",
            matharena: "/benchmarks/matharena",
            terminal_bench: "/benchmarks/terminal-bench",
            progress_index: "/benchmarks/progress-index",
            aa_arenas: "/benchmarks/aa-arenas",
            dais: "/benchmarks/dais",
            vals_ai: "/benchmarks/vals-ai",
            cua_driver_bench: "/benchmarks/cua-driver-bench",
            osworld: "/benchmarks/osworld",
            cua_speedrun: "/benchmarks/cua-speedrun",
          };
          const path = paths[typeof page === "string" ? page : ""] ?? "/";
          window.location.assign(path);
          return { url: new URL(path, window.location.origin).href };
        },
      },
    ];

    Promise.resolve(
      modelContext.provideContext({
        name: "BenchSift",
        version: "0.1.0",
        tools,
      }),
    )
      .then((result) => {
        cleanup = result;
      })
      .catch(() => {
        cleanup = undefined;
      });

    return () => {
      if (cleanup) cleanup();
    };
  }, []);

  return null;
}

