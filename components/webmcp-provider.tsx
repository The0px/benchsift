"use client";

import { useEffect } from "react";
import type { WebMcpTool } from "@/lib/webmcp-tools";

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

export function WebMcpProvider() {
  useEffect(() => {
    // The server already imports the same definitions for its discovery card.
    if (import.meta.env.SSR) return;
    const modelContext = navigator.modelContext;
    if (!modelContext?.provideContext) return;

    // The tool definitions are only useful in browsers that expose WebMCP.
    let disposed = false;
    let cleanup: void | (() => void);
    void import("@/lib/webmcp-tools")
      .then(async ({ webMcpTools }) => {
        if (disposed) return;
        const release = await modelContext.provideContext({
          name: "BenchSift",
          version: "0.1.0",
          tools: webMcpTools(),
        });
        if (disposed) release?.();
        else cleanup = release;
      })
      .catch(() => {
        // An optional browser integration must not block navigation.
      });

    return () => {
      disposed = true;
      cleanup?.();
    };
  }, []);

  return null;
}
