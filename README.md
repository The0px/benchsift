# BenchSift

[![Live site: benchsift.nxtaigen.com](https://img.shields.io/badge/live-benchsift.nxtaigen.com-2f6f4f?style=flat-square)](https://benchsift.nxtaigen.com)
[![Code license MIT](https://img.shields.io/badge/code-MIT-blue?style=flat-square)](LICENSE)

[![The BenchSift home page: the AI model ranking with score, price, speed and context](./benchsift.png)](https://benchsift.nxtaigen.com)

**BenchSift brings Artificial Analysis, OpenRouter, Models.dev and Hugging Face data together with 30 benchmark pages in one open-source comparator, in English and French, with a coding-agent ranking that shows each agent's cost and time per task next to its score.**

BenchSift helps you compare AI models using text and media benchmarks, speed, pricing, and context windows. Open it at [benchsift.nxtaigen.com](https://benchsift.nxtaigen.com) ([version française](https://benchsift.nxtaigen.com/fr)).

Catalogue data comes from [Artificial Analysis](https://artificialanalysis.ai), [OpenRouter](https://openrouter.ai), [Models.dev](https://models.dev), and [Hugging Face](https://huggingface.co). Each benchmark page names and links its own source; [docs/operations.md](docs/operations.md#sources) documents them all. Refresh frequency depends on the deployment schedule; see [DOKPLOY.md](DOKPLOY.md#schedule-job).

## Features

- **Model catalogue** — browse text, image, voice, video and utility models with key stats at a glance
- **A ranking per kind of model** — text, computer use, image, video and speech (text to speech, transcription, voice conversation), each on its own measures
- **BenchSift score** — the overall text ranking combines where each model stands at Artificial Analysis, Arena, Epoch AI, ARC Prize and Vals AI; its method has [its own page](https://benchsift.nxtaigen.com/benchmarks/benchsift-score)
- **Benchmark pages** — one hub for every leaderboard BenchSift follows, with its source and method (see [Benchmarks](#benchmarks))
- **Side-by-side comparison** — compare up to four models of the same kind on every metric
- **Detailed model pages** — context window, output speed, pricing, text benchmarks and media benchmarks when Artificial Analysis exposes them (arena Elo, AA-WER for transcription, Big Bench Audio, Full Duplex Bench and τ-Voice for voice conversation)
- **Creator and harness profiles** — a page per model creator and per agent harness, gathering what the sources say about each
- **Official examples** — sample images and audio published by model creators in their Hugging Face repositories
- **Computer-use examples** — recorded trials and screenshots published by the benchmarks' authors, loaded on request
- **Search & filter** — find models by name or provider instantly
- **A plain, fast interface** — one neutral look on every page, light and dark, no decorative animation outside the holidays; a sidebar and a global search (⌘K) on desktop, a floating bottom tab bar on phones and tablets
- **Holiday themes** — Christmas from December 1 to 30 and New Year from December 31 to January 6, on by default and switched off from the top bar
- **French & English** — every page has its own address in each language (`/models`, `/fr/models`); the browser language is only suggested, never forced
- **No account required** — language, theme and comparison preferences stay in the browser
- **Indexable comparisons** — static pages such as `/compare/<model-a>-vs-<model-b>` for the week's most used models, with a summary written from the data
- **Readable by agents** — [`llms.txt`](https://benchsift.nxtaigen.com/llms.txt), `llms-full.txt` and an [API reference](https://benchsift.nxtaigen.com/docs/api)

## Benchmarks

The [benchmark hub](https://benchsift.nxtaigen.com/benchmarks) groups the pages by what they measure:

- **General** — BenchSift score, LMArena, Vals AI, AA Progress Index
- **Coding and agents** — Artificial Analysis Coding Agent Index, Terminal-Bench, Harness Leaderboard, DeepSWE, FrontierCode, CursorBench, Android Bench, Hermes Index
- **Computer use** — Cua Driver Bench, OSWorld 2.0, cua-speedrun
- **Reasoning and maths** — ARC-AGI, FrontierMath, MathArena, Decision Index
- **Safety and openness** — Safety Index, Cyber Index, Openness Index
- **Audio, video and 3D** — AA Music & Video Arenas, AA-3D, Open ASR Leaderboard, Open TTS Leaderboard, DAIS-2
- **Other measures** — AA-Robotics, AA-PersonalityBench, MTEB

## Getting started

Use the Bun version declared in `package.json` (also used by `Dockerfile`).

```bash
bun install
cp .env.example .env   # then fill in your API keys
bun run dev
```

Then open [http://localhost:3000](http://localhost:3000)

You'll need an Artificial Analysis API key — create one from the [Data API](https://artificialanalysis.ai/data-api) and add it to `.env`:

```env
ARTIFICIAL_ANALYSIS_API_KEY=your_key_here
OPENROUTER_API_KEY=your_openrouter_key_here
```

OpenRouter is used for model metadata, weekly usage rankings and benchmark enrichment.
`OPENROUTER_API_KEY` is optional, but enables authenticated `/api/v1/models` requests
instead of relying on the unauthenticated public path.
Models.dev needs no key: it fills missing specifications and adds models.
Hugging Face provides official model repository metadata and links, and the source
of some benchmark pages; `HUGGINGFACE_API_KEY` is optional.
[.env.example](.env.example) lists every variable, including the optional Redis cache.
The Artificial Analysis integration uses the supported V2 endpoints, paginates the
complete language-model catalogue, and automatically uses the richer Pro or
Commercial response when the configured key grants access.

## Project structure

```
src/
  router.tsx              # Router instance, with the /fr URL rewrite
  routes/
    __root.tsx            # Root layout, <head>, providers, error boundary
    index.tsx             # Homepage — catalogue and rankings
    compare.tsx           # Side-by-side comparison
    compare_.$pair.tsx    # Static pair pages, /compare/<a>-vs-<b>
    agents/coding.tsx     # Coding-agents leaderboard
    benchmarks/           # Benchmark hub and one route per benchmark
    models/$slug.tsx      # Model detail page
    creators/$slug.tsx    # Creator profile
    harnesses/$slug.tsx   # Agent harness profile
    examples.tsx          # Official examples gallery
    api/cron/refresh.ts   # Authenticated cache-refresh endpoint
    api/cron/status.ts    # Authenticated cache summary
    health.ts             # Public liveness and catalogue state
    robots[.]txt.ts       # robots.txt
    llms[.]txt.ts         # llms.txt, the site summary for language models
    llms-full[.]txt.ts    # llms-full.txt, indexed models with their key figures
    sitemap[.]xml.ts      # sitemap.xml
  styles/                 # Tailwind v4 entry (globals.css), icon motion, holiday themes
components/               # UI components (shadcn/ui based)
  leaderboard/            # Shared view of the ranked-table benchmark pages
lib/
  api.ts                  # Catalogue ingestion and enrichment — server only
  server-fns.ts           # TanStack Start server functions (route loaders)
  revalidate-cache.ts     # Revalidating in-memory cache
  cron-cache.ts           # Persisted models cache for Bun/Dokploy
  redis-cache.ts          # Optional shared catalogue cache
  <benchmark>-data.ts     # Parser and ranking of a benchmark (client-safe)
  <benchmark>.ts          # Its fetch and cache — server only
  benchmark-hub.ts        # Groups and news of the benchmark hub
  benchsift-score.ts      # Overall ranking of text models
  home-catalog.ts         # Lightweight homepage payload
  model-reasoning.ts      # Reasoning families and their collapse in the ranking
  provider-map.ts         # Canonical creators/providers
  openrouter-model-filter.ts # OpenRouter model exclusions
  coding-agents.ts        # Coding-agent types + harness metadata (client-safe)
  i18n.tsx                # Translation types and per-language loading
  i18n-en.tsx, i18n-fr.tsx # English and French strings
  locale.ts               # Language in the URL (/fr prefix) and hreflang paths
  seo.ts, route-seo.ts    # Head tags, hreflang, BreadcrumbList and Dataset
  data-summary.ts         # Data-generated summaries (leader, value, fastest)
  compare-pairs.ts        # Popular comparison pairs
  compare-store.tsx       # Client-side comparison state
  season.ts               # Holiday theme dates and choice
server/plugins/           # Nitro plugins: logging, benchmark warm-up
scripts/refresh-cache.mjs # Catalogue refresh run by the scheduled job
```

## Built with

- [TanStack Start](https://tanstack.com/start/latest) — full-stack React framework
- [TanStack Router](https://tanstack.com/router) — type-safe file-based routing
- [React 19](https://react.dev)
- [Vite 8](https://vite.dev)
- [Tailwind CSS v4](https://tailwindcss.com)
- [shadcn/ui](https://ui.shadcn.com) + [Radix UI](https://radix-ui.com)
- [Nitro](https://nitro.build) — server output run by Bun in Docker/Dokploy

## Validation and contribution

[AGENTS.md](AGENTS.md) defines repository contracts, the interface rules and
the checks by change type. The main ones are:

```bash
bun run test
bun run typecheck
bun run build
```

The type check also covers JavaScript tests and maintenance scripts. It
verifies that the [icon paths](components/phosphor-paths.ts) match the
installed Phosphor artwork. After changing the selection in
[scripts/icon-paths.ts](scripts/icon-paths.ts), run `bun run icons`.

Use [SECURITY.md](SECURITY.md) to report vulnerabilities privately.

## The BenchSift kingfisher

The [clockwork kingfisher](docs/mascot.md) is BenchSift's mascot. Its eyes
follow the pointer. Select it with a click, a tap or the keyboard to hear its
three-note call. It reacts silently to changes of ranking and comparison.
Its turntable plays the two original film scores, *Needle & Wing* and
*Borrowed Light*. Find it in the sidebar or under the record icon in the
top bar on smaller screens. Music keeps playing as you navigate between
pages. Press Play to watch the
kingfisher guide the pickup onto the record. The music starts on contact.
With reduced motion enabled you can still play both tracks and the call.

The application code is [MIT licensed](LICENSE). The kingfisher artwork, poses
and sounds have [separate, restricted terms](public/mascot/LICENSE.txt).
The website includes the small files it needs. Building it requires no access
to the private character repository.

## Deploying

Build and run the production server locally with:

```bash
bun run build
bun run start
```

`start` runs `bun .output/server/index.mjs`. The included Dockerfile packages
this service for Dokploy, and `docker-compose.yml` runs it with its own Redis. See [DOKPLOY.md](DOKPLOY.md) for environment variables,
persistent storage, scheduling, and deployment verification.
