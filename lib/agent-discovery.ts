import { DEFAULT_DESCRIPTION, SITE_NAME, SITE_URL, absoluteUrl } from "@/lib/seo";
import { webMcpTools } from "./webmcp-tools";

const API_CATALOG_PATH = "/.well-known/api-catalog";
const OPENAPI_PATH = "/.well-known/openapi.json";
const AGENT_SKILLS_INDEX_PATH = "/.well-known/agent-skills/index.json";
const MCP_SERVER_CARD_PATH = "/.well-known/mcp/server-card.json";
const API_DOCS_PATH = "/docs/api";
const AUTH_MD_PATH = "/auth.md";
export const LLMS_TXT_PATH = "/llms.txt";
export const LLMS_FULL_TXT_PATH = "/llms-full.txt";

/** The site's main pages, as agents and language models are told about them. */
export const SITE_PAGES: ReadonlyArray<{ path: string; title: string; description: string }> = [
  { path: "/", title: "AI model ranking", description: "Every catalogue model ranked by the Artificial Analysis Intelligence Index, with price, output speed, latency and context window. Image, video and speech models (text to speech, transcription, voice conversation) have rankings of their own." },
  { path: "/models", title: "All models", description: "Directory of the indexed model pages, grouped by creator." },
  { path: "/compare", title: "Compare models", description: "Up to four models side by side: benchmarks, prices, speed, latency, context window and capabilities." },
  { path: "/benchmarks", title: "All benchmarks", description: "Every independent benchmark BenchSift follows, grouped by coding, reasoning, safety and beyond, with each leaderboard's current leader and size." },
  { path: "/agents/coding", title: "Coding agents", description: "Artificial Analysis Coding Agent Index: agent and model configurations by score, cost and time per task." },
  { path: "/benchmarks/deepswe", title: "DeepSWE", description: "Datacurve's long software engineering tasks with program-based verifiers: pass@1, cost and duration per task." },
  { path: "/benchmarks/frontiercode", title: "FrontierCode", description: "Agentic coding in real open-source repositories, scored on whether a maintainer would accept the change." },
  { path: "/benchmarks/frontiermath", title: "FrontierMath", description: "Epoch AI's unpublished, research-level mathematics problems: FrontierMath v2 scores for Tiers 1–3 and Tier 4, with standard errors." },
  { path: "/benchmarks/cursorbench", title: "CursorBench", description: "Cursor's ambiguous, multi-file coding tasks from real Cursor sessions: score, cost, tokens and agent steps per task." },
  { path: "/benchmarks/hermes-index", title: "Hermes Index", description: "Nous Research's agentic index run inside Hermes Agent: score and cost per task on Hermes Bench, TerminalBench 4, TerminalBench Science and SkillsBench." },
  { path: "/benchmarks/android-bench", title: "Android Bench", description: "Google's Android development benchmark: long-horizon tasks run in each model's coding agent, with pass rate, completion rate, latency and cost per full run, and the earlier 1.0 task set." },
  { path: "/benchmarks/aa-3d", title: "AA-3D", description: "Interactive three.js scenes ranked by an Elo from blind human votes, with cost per scene." },
  { path: "/benchmarks/benchsift-score", title: "BenchSift score", description: "BenchSift's overall ranking of text models: each model's place at Artificial Analysis, Arena, Epoch AI, ARC Prize and Vals AI, combined on one 0–100 scale. Not a benchmark: it runs no test." },
  { path: "/benchmarks/decision-index", title: "Decision Index", description: "Decision models and language models on document reading, consistency, tool calling, knowledge and reasoning." },
  { path: "/benchmarks/cyber", title: "Cyber Index", description: "Cybersecurity tasks: successes, safety blocks, failures and cost per task, with trusted-access models marked." },
  { path: "/benchmarks/openness", title: "Openness Index", description: "Artificial Analysis Openness Index: how open a model is, from its availability (API, open weights, licence) to the transparency of its method and training data." },
  { path: "/benchmarks/safety", title: "Safety Index", description: "Artificial Analysis Safety Index: how reliably models refuse harmful requests without over-refusing harmless ones, across five safety evaluations." },
  { path: "/benchmarks/robotics", title: "AA-Robotics", description: "Language models driving a robot arm on tabletop tasks, compared with a human baseline." },
  { path: "/benchmarks/personality", title: "AA-PersonalityBench", description: "30 personality traits rated with an Elo per model; an Elo measures how strongly a trait shows, not quality." },
  { path: "/benchmarks/harness-leaderboard", title: "Harness Leaderboard", description: "harness-hub's leaderboard of agent harnesses (Claude Code, Codex, OpenClaw, Hermes Agent and others) with the model held fixed: resolve rate on Terminal-Bench and DeepSWE with its confidence interval, cost, tokens and time per trial, and three-attempt reliability." },
  { path: "/benchmarks/lmarena", title: "LMArena", description: "Arena (LMArena) ratings from blind pairwise human votes, with confidence intervals and vote counts: text, vision, web development, search, document, image and video arenas." },
  { path: "/benchmarks/mteb", title: "MTEB", description: "The Massive Text Embedding Benchmark leaderboard: embedding models by mean score over all tasks, on the multilingual, English and retrieval (RTEB) benchmarks, with size and vector dimensions." },
  { path: "/benchmarks/arc-agi", title: "ARC-AGI", description: "ARC Prize Foundation results on the semi-private sets of ARC-AGI-1, ARC-AGI-2 and ARC-AGI-3: score and cost per task of each model and reasoning setting." },
  { path: "/benchmarks/matharena", title: "MathArena", description: "MathArena's overall ranking on recent mathematics competitions: expected performance with its 95% interval and expected cost per problem." },
  { path: "/benchmarks/terminal-bench", title: "Terminal-Bench", description: "The official Terminal-Bench leaderboard: share of terminal tasks each model resolves in its agent, with its 95% interval, the cost of the full run and its tokens." },
  { path: "/benchmarks/progress-index", title: "AA Progress Index", description: "Artificial Analysis Progress Index: the language models released since 2022 on one scale that stays the same over time, with their release date." },
  { path: "/benchmarks/aa-arenas", title: "AA Music & Video Arenas", description: "Artificial Analysis arena ratings from blind votes: music with vocals, instrumental music and video editing, with confidence intervals and vote counts." },
  { path: "/benchmarks/dais", title: "DAIS-2", description: "David AI's speech recognition leaderboard on real conversations in 21 languages: transcription error rate, errors that change the meaning, and diarization error rate." },
  { path: "/benchmarks/vals-ai", title: "Vals AI", description: "Vals AI's indexes of professional work: the Vals Index (finance, coding, legal and tax, weighted by share of US GDP) and its finance, legal and science indexes, with cost and time per task." },
  { path: "/benchmarks/cua-driver-bench", title: "Cua Driver Bench", description: "Computer-use agents on macOS, Windows, Linux and Omarchy desktops, by model and driver: pass rate with the desktop to themselves and while a person types in another window, how often they disturb that person, cost and time per trial. Run by earakely-scale on AgentEnv, not Cua's own results." },
  { path: "/benchmarks/osworld", title: "OSWorld 2.0", description: "XLANG Lab's official computer-use leaderboard on 108 long desktop workflows: share of tasks fully completed, partial score and cost per task, one ranking per task release." },
  { path: "/benchmarks/cua-speedrun", title: "cua-speedrun", description: "Carnegie Mellon's runs of computer-use agents on identical machines, over 50 OSWorld and 52 OSWorld 2.0 tasks: score, time and model cost per task, by reasoning effort." },
  { path: "/benchmarks/open-asr", title: "Open ASR Leaderboard", description: "Hugging Face's speech recognition leaderboard: average word error rate (lower is better) and speed factor of open and proprietary models, on English short-form, multilingual and long-form audio." },
  { path: "/benchmarks/open-tts", title: "Open TTS Leaderboard", description: "Hugging Face's speech synthesis leaderboard: error rate of the transcribed speech (lower is better) per language, with a built-in or a cloned voice, speaker similarity, speed and time to first audio." },
  { path: "/examples", title: "Official examples", description: "Sample images and audio that model creators publish in their Hugging Face repositories, shown as they are, pinned to a commit, for the catalogue models that have them." },
  { path: "/about", title: "About and data sources", description: "Where the data comes from and how BenchSift relates to Artificial Analysis." },
];

interface LinkHeaderItem {
  path: string;
  rel: string;
  type: string;
  title?: string;
}

const discoveryLinks: LinkHeaderItem[] = [
  {
    path: LLMS_TXT_PATH,
    rel: "describedby",
    type: "text/markdown",
    title: "BenchSift for language models",
  },
  {
    path: API_CATALOG_PATH,
    rel: "api-catalog",
    type: "application/linkset+json",
    title: "BenchSift API catalog",
  },
  {
    path: OPENAPI_PATH,
    rel: "service-desc",
    type: "application/openapi+json",
    title: "BenchSift OpenAPI description",
  },
  {
    path: API_DOCS_PATH,
    rel: "service-doc",
    type: "text/markdown",
    title: "BenchSift API documentation",
  },
  {
    path: AGENT_SKILLS_INDEX_PATH,
    rel: "service-desc",
    type: "application/json",
    title: "BenchSift agent skills index",
  },
  {
    path: MCP_SERVER_CARD_PATH,
    rel: "service-desc",
    type: "application/json",
    title: "BenchSift MCP server card",
  },
  {
    path: AUTH_MD_PATH,
    rel: "service-doc",
    type: "text/markdown",
    title: "BenchSift agent authentication notes",
  },
];

function quoteHeaderValue(value: string): string {
  return value.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
}

export function agentDiscoveryLinkHeader(): string {
  return discoveryLinks
    .map((link) => {
      const params = [
        `rel="${quoteHeaderValue(link.rel)}"`,
        `type="${quoteHeaderValue(link.type)}"`,
      ];
      if (link.title) params.push(`title="${quoteHeaderValue(link.title)}"`);
      return `<${link.path}>; ${params.join("; ")}`;
    })
    .join(", ");
}

export function apiCatalogLinkset() {
  return {
    linkset: [
      {
        anchor: absoluteUrl("/"),
        "api-catalog": [
          {
            href: absoluteUrl(API_CATALOG_PATH),
            type: "application/linkset+json",
          },
        ],
        "service-desc": [
          {
            href: absoluteUrl(OPENAPI_PATH),
            type: "application/openapi+json",
            title: "OpenAPI description",
          },
        ],
        "service-doc": [
          {
            href: absoluteUrl(API_DOCS_PATH),
            type: "text/markdown",
            title: "API documentation",
          },
          {
            href: absoluteUrl(AUTH_MD_PATH),
            type: "text/markdown",
            title: "Agent authentication notes",
          },
        ],
        status: [
          {
            href: absoluteUrl("/health"),
            type: "application/json",
            title: "Service health",
          },
        ],
      },
    ],
  };
}

export function openApiDocument() {
  return {
    openapi: "3.1.0",
    info: {
      title: `${SITE_NAME} operational API`,
      version: "0.1.0",
      description:
        "Operational endpoints exposed by BenchSift. The public website is browsable without API authentication; cron endpoints are private deployment operations.",
    },
    servers: [{ url: SITE_URL }],
    paths: {
      "/health": {
        get: {
          operationId: "getHealth",
          summary: "Check service health",
          responses: {
            "200": {
              description:
                "The service is live. Catalog status can be healthy or degraded.",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      ok: { type: "boolean", const: true },
                      status: {
                        type: "string",
                        enum: ["healthy", "degraded"],
                      },
                      service: { type: "string", const: "benchsift" },
                      observedAt: { type: "string", format: "date-time" },
                      catalog: {
                        type: "object",
                        properties: {
                          status: {
                            type: "string",
                            enum: ["ready", "stale", "unavailable"],
                          },
                          models: { type: "integer", minimum: 0 },
                          refreshedAt: {
                            type: ["string", "null"],
                            format: "date-time",
                          },
                          ageSeconds: {
                            type: ["integer", "null"],
                            minimum: 0,
                          },
                        },
                        required: ["status", "models", "refreshedAt", "ageSeconds"],
                      },
                    },
                    required: ["ok", "status", "service", "observedAt", "catalog"],
                  },
                },
              },
            },
          },
        },
      },
      "/api/cron/status": {
        get: {
          operationId: "getCronCacheStatus",
          summary: "Read the private model-cache refresh status",
          security: [{ cronBearer: [] }],
          responses: {
            "200": { description: "Cache status." },
            "401": { description: "Missing or invalid CRON_SECRET bearer token." },
          },
        },
      },
      "/api/cron/refresh": {
        post: {
          operationId: "refreshModelCache",
          summary: "Trigger a private model-cache refresh",
          security: [{ cronBearer: [] }],
          responses: {
            "200": { description: "Refresh completed." },
            "401": { description: "Missing or invalid CRON_SECRET bearer token." },
            "405": { description: "Method not allowed." },
          },
        },
      },
    },
    components: {
      securitySchemes: {
        cronBearer: {
          type: "http",
          scheme: "bearer",
          description:
            "Private deployment secret configured as CRON_SECRET. This is not an OAuth token and is not issued to third-party agents.",
        },
      },
    },
  };
}

export function mcpServerCard() {
  return {
    serverInfo: {
      name: SITE_NAME,
      version: "0.1.0",
    },
    description:
      "BenchSift exposes browser-side WebMCP tools for model discovery and navigation. It does not currently expose a remote MCP protocol endpoint.",
    transport: {
      type: "webmcp",
      endpoint: absoluteUrl("/"),
    },
    capabilities: {
      tools: webMcpTools().map(({ name, description }) => ({ name, description })),
      resources: [
        {
          name: "api-catalog",
          url: absoluteUrl(API_CATALOG_PATH),
        },
        {
          name: "agent-skills",
          url: absoluteUrl(AGENT_SKILLS_INDEX_PATH),
        },
      ],
    },
  };
}

export const apiDocsMarkdown = `# ${SITE_NAME} API

${DEFAULT_DESCRIPTION}

## Discovery

- For language models: ${absoluteUrl(LLMS_TXT_PATH)} and ${absoluteUrl(LLMS_FULL_TXT_PATH)}
- API catalog: ${absoluteUrl(API_CATALOG_PATH)}
- OpenAPI description: ${absoluteUrl(OPENAPI_PATH)}
- Agent skills index: ${absoluteUrl(AGENT_SKILLS_INDEX_PATH)}
- MCP server card: ${absoluteUrl(MCP_SERVER_CARD_PATH)}
- Authentication notes: ${absoluteUrl(AUTH_MD_PATH)}

## Public endpoints

### GET /health

Returns service health:

\`\`\`json
{
  "ok": true,
  "status": "healthy",
  "catalog": {
    "status": "ready",
    "models": 1024,
    "refreshedAt": "2026-07-24T08:00:00.000Z",
    "ageSeconds": 3600
  }
}
\`\`\`

The endpoint remains a liveness probe with HTTP 200. A stale or unavailable
catalog is reported as \`status: "degraded"\` without exposing private cache
paths, credentials, or internal error messages.

## Private operational endpoints

The cron endpoints are for the deployment operator only. They require:

\`\`\`http
Authorization: Bearer <CRON_SECRET>
\`\`\`

These endpoints are not part of a public OAuth/OIDC flow and should not be used by third-party agents.

- \`GET /api/cron/status\` reads the persisted model-cache status.
- \`POST /api/cron/refresh\` refreshes cached model data.
`;

export const authMarkdown = `# ${SITE_NAME} agent authentication

BenchSift's public pages, benchmark pages, API catalog, OpenAPI description, and agent skill documents are available without authentication.

BenchSift does not currently offer public agent registration, OAuth/OIDC login, dynamic client registration, or third-party API tokens.

The \`/api/cron/*\` endpoints are private deployment operations protected by a non-delegable \`CRON_SECRET\` bearer token. They are intended only for the site operator and are not available to external agents.
`;

export const homepageMarkdown = `# ${SITE_NAME}

${DEFAULT_DESCRIPTION}

BenchSift helps compare AI models by intelligence, coding, math, speed, latency, context windows, pricing, and modality support.

## Main pages

${SITE_PAGES.map((page) => `- ${page.title}: ${absoluteUrl(page.path)}`).join("\n")}
- Creator profiles: ${absoluteUrl("/creators/{slug}")} (for example ${absoluteUrl("/creators/google")})
- Harness profiles: ${absoluteUrl("/harnesses/{slug}")} (for example ${absoluteUrl("/harnesses/claude-code")})

## Agent discovery

- API catalog: ${absoluteUrl(API_CATALOG_PATH)}
- OpenAPI description: ${absoluteUrl(OPENAPI_PATH)}
- API documentation: ${absoluteUrl(API_DOCS_PATH)}
- Agent skills index: ${absoluteUrl(AGENT_SKILLS_INDEX_PATH)}
- MCP server card: ${absoluteUrl(MCP_SERVER_CARD_PATH)}
- Authentication notes: ${absoluteUrl(AUTH_MD_PATH)}

## Authentication

Public model and benchmark pages do not require authentication. Private cron endpoints are reserved for the site operator and require \`CRON_SECRET\`.
`;

/**
 * /llms.txt, following llmstxt.org: what the site is, how its data may be
 * read, then its pages in both languages.
 */
export const llmsTxt = `# ${SITE_NAME}

> Independent, evidence-first catalogue for finding and comparing AI models, in English and French. It combines Artificial Analysis benchmarks (intelligence, coding, math, speed, latency), OpenRouter prices, capabilities and usage rankings, Models.dev specifications and Hugging Face open-weights evidence.

How to read the data:

- Every value comes from a named source and links back to it. A metric no source publishes is left empty; it is never estimated, and zero is a real measurement.
- Artificial Analysis owns model identity, benchmarks, speed, latency and its published prices; OpenRouter adds capabilities, pricing detail and models Artificial Analysis does not cover; Models.dev fills missing specifications; Hugging Face supplies open-weights evidence.
- Prices are USD per million tokens, blended 3:1 input/output unless a page says otherwise. Benchmark pages state their own unit (pass@1, Elo, index score).
- The catalogue is refreshed on a schedule and pages show the date of their data; benchmark pages keep an upstream snapshot for at most six hours.

## Pages

${SITE_PAGES.map((page) => `- [${page.title}](${absoluteUrl(page.path)}): ${page.description}`).join("\n")}
- [Model pages](${absoluteUrl("/models/{slug}")}): one page per model with its Intelligence Index rank, closest peers, benchmarks, prices, speed and capabilities.
- [Creator profiles](${absoluteUrl("/creators/{slug}")}): every model of a creator with its best scores and ranks.
- [Harness profiles](${absoluteUrl("/harnesses/{slug}")}): one coding-agent harness across the Coding Agent Index and the Harness Leaderboard, per model and effort.
- [Comparison pages](${absoluteUrl("/compare/{a}-vs-{b}")}): two models side by side, for example the most used models of the week.

## Français

Every page has a French version under /fr, for example ${absoluteUrl("/fr")}, ${absoluteUrl("/fr/models")} and ${absoluteUrl("/fr/compare")}.

## Data

- [Model list](${absoluteUrl(LLMS_FULL_TXT_PATH)}): the indexed models with their sourced key figures, in plain text.
- [Sitemap](${absoluteUrl("/sitemap.xml")}): every indexed page in both languages.
- [OpenAPI description](${absoluteUrl(OPENAPI_PATH)}) and [API documentation](${absoluteUrl(API_DOCS_PATH)}).

## Optional

- [Agent skills](${absoluteUrl(AGENT_SKILLS_INDEX_PATH)}): navigation guides for agents.
- [MCP server card](${absoluteUrl(MCP_SERVER_CARD_PATH)}).
- [Source code](https://github.com/The0px/benchsift).
`;

export function markdownTokenEstimate(markdown: string): string {
  return Math.ceil(markdown.trim().split(/\s+/).length * 1.35).toString();
}

export interface AgentSkill {
  slug: string;
  name: string;
  type: "navigation" | "information";
  description: string;
  content: string;
}

export const agentSkills: AgentSkill[] = [
  {
    slug: "search-models",
    name: "Search AI models",
    type: "navigation",
    description:
      "Find AI model pages on BenchSift by model name, provider, or visible benchmark metadata.",
    content: `# Search AI models

Use BenchSift's homepage search to find model cards by model name, provider, context, speed, pricing, or visible benchmark metadata.

Useful entrypoints:

- Homepage: ${absoluteUrl("/")}
- Compare models: ${absoluteUrl("/compare")}

Suggested agent flow:

1. Open the homepage.
2. Search for the model or provider.
3. Follow the matching \`/models/{slug}\` link for detailed pricing, speed, benchmark, and capability data.
4. Follow a creator name to its \`/creators/{slug}\` profile for all of that creator's models, best scores and ranks, prices, and open-weights models.
`,
  },
  {
    slug: "compare-models",
    name: "Compare models",
    type: "navigation",
    description:
      "Open the comparison workspace for side-by-side AI model evaluation.",
    content: `# Compare models

BenchSift exposes a comparison workspace for side-by-side model evaluation.

Entrypoint: ${absoluteUrl("/compare")}

Use this when an agent needs to compare pricing, speed, latency, context windows, and benchmark scores across multiple AI models.
`,
  },
  {
    slug: "coding-benchmarks",
    name: "Inspect coding benchmarks",
    type: "information",
    description:
      "Inspect coding-agent, DeepSWE and FrontierCode benchmark leaderboards exposed by BenchSift.",
    content: `# Inspect coding benchmarks

BenchSift exposes coding-oriented benchmark pages for agent and software-engineering model evaluation.

Entrypoints:

- All benchmarks: ${absoluteUrl("/benchmarks")}
- Coding agents: ${absoluteUrl("/agents/coding")}
- DeepSWE: ${absoluteUrl("/benchmarks/deepswe")}
- FrontierCode: ${absoluteUrl("/benchmarks/frontiercode")}
- FrontierMath: ${absoluteUrl("/benchmarks/frontiermath")}
- CursorBench: ${absoluteUrl("/benchmarks/cursorbench")}
- Hermes Index: ${absoluteUrl("/benchmarks/hermes-index")}
- Android Bench: ${absoluteUrl("/benchmarks/android-bench")}
- Harness Leaderboard: ${absoluteUrl("/benchmarks/harness-leaderboard")}
- LMArena: ${absoluteUrl("/benchmarks/lmarena")}
- MTEB: ${absoluteUrl("/benchmarks/mteb")}
- ARC-AGI: ${absoluteUrl("/benchmarks/arc-agi")}
- MathArena: ${absoluteUrl("/benchmarks/matharena")}
- Terminal-Bench: ${absoluteUrl("/benchmarks/terminal-bench")}

Use these pages when an agent needs coding-specific rankings rather than general model rankings.
`,
  },
];

export function getAgentSkill(slug: string): AgentSkill | undefined {
  return agentSkills.find((skill) => skill.slug === slug);
}
