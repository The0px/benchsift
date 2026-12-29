import { BENCHMARK_LINKS } from "@/components/nav-links";
import { localeFromPath, localizedPath } from "./locale";

export type WebMcpTool = {
  name: string;
  description: string;
  inputSchema: {
    type: "object";
    properties: Record<string, { type: "string"; description?: string; pattern?: string; enum?: string[] }>;
    required: string[];
    additionalProperties: false;
  };
  execute: (input: Record<string, unknown>) => unknown | Promise<unknown>;
};

const creatorSlug = /^[a-z0-9][a-z0-9._-]{0,79}$/;
const paths = new Map([["home", "/"], ["compare", "/compare"], ["benchmarks", "/benchmarks"]]);
for (const { href } of BENCHMARK_LINKS) {
  const id = href === "/agents/coding" ? "coding_agents" : href.slice("/benchmarks/".length).replaceAll("-", "_");
  paths.set(id, href);
}

function openPage(path: string) {
  const { pathname, origin } = window.location;
  const href = localizedPath(path, localeFromPath(pathname));
  window.location.assign(href);
  return { url: new URL(href, origin).href };
}

function modelLinks(query: string) {
  const term = query.trim().toLowerCase();
  const results: { title: string; url: string }[] = [];
  const seen = new Set<string>();
  const anchors = document.querySelectorAll<HTMLAnchorElement>('a[href^="/models/"], a[href^="/fr/models/"]');
  for (const anchor of anchors) {
    const title = anchor.textContent?.replace(/\s+/g, " ").trim();
    if (!title || !title.toLowerCase().includes(term) || seen.has(anchor.href)) continue;
    seen.add(anchor.href);
    results.push({ title, url: anchor.href });
    if (results.length === 10) break;
  }
  return results;
}

export function webMcpTools(): WebMcpTool[] {
  return [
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
            pattern: creatorSlug.source,
          },
        },
        required: ["creator"],
        additionalProperties: false,
      },
      execute: ({ creator }) => {
        const slug = typeof creator === "string" ? creator.trim().toLowerCase() : "";
        if (!creatorSlug.test(slug)) return { error: "invalid_creator" };
        return openPage(`/creators/${slug}`);
      },
    },
    {
      name: "open_benchsift_page",
      description:
        "Open the BenchSift rankings, model comparison, benchmark hub or a specific benchmark in the current language.",
      inputSchema: {
        type: "object",
        properties: {
          page: {
            type: "string",
            enum: [...paths.keys()],
          },
        },
        required: ["page"],
        additionalProperties: false,
      },
      execute: ({ page }) => openPage(typeof page === "string" ? paths.get(page) ?? "/" : "/"),
    },
  ];
}
