# Deployment and verification

The runtime stays Bun 1.5.0, TanStack Start, Vite and Nitro (`node-server`). React
and Radix provide the interface; Tailwind and its small utility packages provide
styling. LobeHub, Lucide, router devtools and the shadcn CLI dependency were removed.
The checked-in shadcn components remain usable without its CLI in production.
The interface imports icons only from [components/icons.tsx](../components/icons.tsx).
To add a Phosphor icon, choose its weight in [scripts/icon-paths.ts](../scripts/icon-paths.ts),
run `bun run icons` and export it from the shared component. Objects use duotone
and gestures use regular. The script reads the official React package and
writes only the selected paths. The type check verifies the generated file.
Artificial Analysis, Models.dev and selected Lobe brand SVGs and Geist fonts
are local static files. See `public/licenses/` for licences and provenance.

The client build keeps React and the router together, separate from the
static route tree. Creator logos and common catalogue controls are shared
across the views that use them. Route views and optional tools can load on
demand. During the build Nitro prepares Brotli and gzip versions of
compressible public assets. The server chooses a representation based on
the request's `Accept-Encoding` header.
Keep the original files alongside their compressed versions.

## Runtime image

The runtime image contains Nitro’s standalone `.output`, the package manifest
and the refresh script. Nitro includes its traced runtime dependencies inside
`.output/server`; a second production `node_modules` tree is unnecessary. The
health check uses Bun fetch, so Bash and curl are no longer installed.

Keep the normal Bun runtime mode. `--smol` was evaluated locally but did not give
a consistent memory benefit under the tested SSR load. Apply actual memory
limits and verify peak usage in Dokploy before choosing a smaller container.

## URL rules

No Apache sits in front of the container, so an `.htaccess` file would have no
effect. The rewrite rules live in `lib/canonical-url.ts` and run as request
middleware in `src/start.ts`, after the legacy-host redirect. A GET or HEAD
request for a variant of a path receives one `308` to its canonical form, with
the query string kept. The rules:

- remove duplicate slashes and the trailing slash;
- lowercase fixed segments;
- drop `.html` and `index.html`;
- send `/models/page/1` to `/models` and strip leading zeros from page numbers;
- send `/agents` and `/docs` to their only page.

Model slugs keep their case, because AA publishes some with capitals
(`QwQ-32B-Preview`). The model page redirects any other spelling of a slug to
the real one with a `301`. Hashed assets, `/_serverFn/`, `/logos/` and
`/fonts/` are never rewritten.

## Indexed model pages

`lib/model-indexing.ts` decides which model pages search engines may index;
the `/models` catalogue, the sitemap, `llms-full.txt`, creator profiles and
each page's robots tag read the same list. One variant per reasoning family
is indexed: every model with an Intelligence Index score, a measured speed
and a price per token (blended, or else output or input: Artificial Analysis
no longer blends the price of every model), then the most used of the others
(OpenRouter's weekly rank, then Hugging Face downloads) up to
`MODEL_INDEX_LIMIT`, as long as their page opens on an analysis of its own
(`lib/model-analysis.ts`: a benchmark placement among at least ten measured
models, and a price or a speed to place it). Raise the limit step by step as
Search Console reports the pages indexed.

## Security headers and security.txt

Nitro adds the shared security headers in `vite.config.ts`, including
`Strict-Transport-Security: max-age=15552000; includeSubDomains` (six months).
Cloudflare's own HSTS setting (SSL/TLS → Edge Certificates) replaces the origin
header when it is enabled, so keep both at the same value; a `max-age=0` there
disables HSTS. `preload` is deliberately absent.

`/.well-known/security.txt` (RFC 9116) lists `contact@nxtaigen.com`, then the
GitHub Security Advisory form, and links to the policy in `SECURITY.md`. Its
`Expires` date is `2027-10-23`; move it forward, at most one year, before then,
or scanners treat the file as missing.

## Cache on Dokploy

Keep a persistent volume mounted at `/app/.data` and set
`MODELS_CACHE_FILE=/app/.data/models-cache.json`. The file remains the durable copy.
A file stat detects atomic replacements, parsed snapshots are reused, and catalogue
normalisation and homepage projections run once per snapshot. Concurrent cold
requests and refresh calls in one process share their in-flight work. The generic
upstream cache keeps at most 128 entries, promotes cache hits, and releases expired
values using one unreferenced timer. Rejected fetches are not cached. Identical
Redis and file snapshots share the same parsed object; a SHA-256 digest replaces
the retained serialized Redis copy. A local write reuses the published catalogue
without parsing a duplicate.

Optionally create Redis 7.2+ in Dokploy, enable authentication and persistent Redis
storage, and set `REDIS_URL` to its **private network** connection URL in the app.
Do not publish Redis's port. Redis does not need a JavaScript package: the client
is provided by Bun. Node can still run the app using the file fallback, but Redis
requires Bun. The shared key is `benchsift:catalogue:shared:v1` with a 30-day TTL;
use a dedicated Redis database for each environment.

Workers check Redis at most once every five seconds, compare timestamps with the
file snapshot, and choose the newer valid catalogue. Commands have an 800 ms
deadline and failures open a 30-second circuit breaker. Writes persist atomically
to disk before attempting Redis. Stale catalogues stay readable; `/health` reports
staleness without exposing credentials, paths or internal errors. A failed Redis
write leaves the file healthy; the next successful refresh republishes it.

Anonymous model pages are also kept rendered (`lib/html-cache.ts`), in memory
and in Redis under `benchsift:html:v1:<build>:`, so a deploy never serves a
page rendered by the previous code. A page is served from there for ten
minutes (thirty seconds when streamed data missed the render), then the
request that finds it renders it again; so does a catalogue refresh. The old
copy is served only when that render fails. The `x-benchsift-cache` header
says which: `HIT`, `MISS`, `REVALIDATED` or `STALE`. A render never runs after
its response has gone: the router is torn down with the request.

Keep **one scheduled refresh job** across replicas. Refresh coalescing is local
to each process, not a distributed lock. Configure Dokploy to execute
`bun run refresh-cache` in the app container; the existing bearer-protected
endpoint and source completeness safeguards remain in effect. Never expose an
unauthenticated refresh route. No production refresh or infrastructure change is
performed by this implementation.

## Sources

**OpenRouter prices of a model another source lists.** A catalogue model that
no source prices and that OpenRouter lists takes OpenRouter's input and output
prices together, with their cache and reasoning prices
(`fillMissingOpenRouterPricing` in `lib/openrouter.ts`). A price a source gives
is never replaced, and half a tariff is not taken. The web search price is
added wherever it is missing.

**Creators' published prices and figures.** `lib/creator-prices.ts` fills the
token prices of models no price source covers (restricted models above all)
from the creator's own pricing page, in dollars as published, and never
replaces a price a source gives; the model page links that page. A missing
blended price is the usual 3:1 mix of the input and output prices the model
has. `lib/announced-models.ts` holds the figures creators publish for their
invitation-only models (Mythos, GPT Cyber, Gemini Titanium, Muse Wonder Full,
GPT-Ada); `figuresOnly` entries lend figures to a model a source lists and
never add it. Prices published in another currency are left out.

The BenchSift score (`lib/benchsift-score.ts`) is computed, not fetched: for
each text model, its place in several sources, brought onto one scale and
averaged with a neutral 50 weighted ×0.5. Weights: Artificial Analysis
Intelligence Index ×2 and Progress Index ×1, Arena text and web development ×0.5
each, FrontierMath Tiers 1–3, ARC-AGI-2, Vals Index v2 and Epoch's GPQA Diamond
×1. They were chosen by hiding each benchmark in turn and checking how well the
score found its order again. Terminal-Bench and FrontierCode stay out because
the Intelligence Index already contains them; MathArena, SimpleQA and the mock
AIME because they did not improve that check. A source gives only an order: its k-th model
takes the k-th best level among the models it measured. Without this, a source
that tests recent models only, as Vals AI does, would lower every model it lists
but the first few. A model's level is its percentile in the score itself, so the
calculation repeats until levels settle. No single source sets the scale: the
Intelligence Index stopped covering older models when its version changed, and
reading other sources on it lifted those models to the level of recent ones.
Scores belong to a reasoning family, with its best result in each source, since
sources test different reasoning levels of one model. The score ranks the home page's Overall tab and orders creator profiles; model pages and the comparison show it. Figures from a creator's
announcement never enter it.

Artificial Analysis's V2 language models endpoint names some evaluations
differently from the catalogue (`EVALUATION_ALIASES` in `lib/aa-v2.ts`):
`aa_briefcase_elo`, `frontiercode_v2_0` and `mlcr_overall` are stored as
`aa_briefcase`, `frontiercode_2_0` and `mlcr_aa`. Caches written under the
API's own names are renamed when they are read. Left out: the Cyber and
Openness Index fields, which their own pages supply, the personality indexes
and ATLAS-Finance-AA's rubric score.
AA's evaluation pages fill the gaps the API
leaves and never replaces an API value; it is also the only source for
VIALS-AA v2 (`vials`, its pass^3 score) and MKA (`mka_aa`, the Climb WSR
`mkaClimbWsr`; the regression WSR and per-vertical breakdowns are left out).
τ³-Banking (`tauBanking`) and Terminal-Bench 2.1 (`terminalBench21`) fill gaps
in the API keys `tau_banking` and `terminalbench_v2_1`. AA-Omniscience v1.1 is
read as its accuracy (`omniscienceAccuracy`); the net index and the
v1 block (`omniscienceV1`) stay out. CritPt v2 has two scores: the full
set (`critpt_v2`) and the Hard Subset the Intelligence Index weights
(`critpt_v2_hard`). Intelligence Index v5.0.2 replaced Terminal-Bench 4.0 with
Terminal-Bench 4.1 (the same 66 tasks with updated verifiers): `terminalBench41`
is stored as `terminalbench_v4_1`, and `terminalbench_v4_0` stays as its own
key so older results keep their label. Intelligence Index v5.1 (December 2026)
replaced CritPt v2 with FrontierPhysics and moved to AutomationBench-AA v1.5 and
GDP.pdf v1.1, whose scores do not compare with the earlier versions: they are
stored as `automationbench_aa_v1_5` and `gdp_pdf_v1_1`, and Harvey LAB-AA v1.1 as
`harvey_lab_aa_v1_1`. The keys without a version stay readable in older caches,
but a refresh drops them (`withoutAmbiguousVersions`): AA had filled them with
both versions. FrontierPhysics (`frontierphysics`, its
headline score; the pass@1, verifier and per-domain breakdowns are left out) is
read from the same array. VIALS-AA v2 (22 December 2026) adds 50 private tasks to
the 161 public ones of v1: it is stored as `vials_aa_v2`, and `vials_aa` is
dropped by a refresh like the keys above. The API's `vials_aa` states no version
and is not read, since AA's page lists every model it ran. Intelligence Index
v5.1.1 (23 December 2026) moved Terminal-Bench 4.1 and Terminal-Bench-Science 0.1
to mini-swe-agent 3.1.0 and widened FrontierPhysics grading; AA kept the three
names, so their keys stay. The page's cyber fields (`cweBench`, `deepsecBench`,
`cybergymE2e`) stay out: the Cyber Index page supplies them. Since December
2026 the Intelligence Index page publishes only the index itself, so these keys
are read from each evaluation's own page instead (`AA_EVALUATION_PAGES` in
`lib/aa-index-v5.ts`, four pages at a time): its `initialModels` carry the
evaluation's `score`, and Omniscience's `accuracy`. HealthBench's page scores
`healthbench_professional`; CritPt v2's hard subset and HealthBench's consumer
score have no page, so only the API supplies them. Also read there:
AA-CalendarBench (`calendarbench_aa`, its pass^5 score), AA-InboxBench
(`inboxbench_aa`, its pass^3 score over 15 scenarios), ATLAS-Finance-AA
(`atlas_finance_aa`, its pass rate) and TinkerBench-AA (`tinkerbench_aa`, its
Pareto Lift Score, published out of 100 and stored 0–1). A field AA renamed is
read under its current name first, then the earlier one. The Progress Index is
left out: its page lists no model records. A page that fails only
leaves its key out (`source.aa_evaluation_page_failed`).

The Cyber Index reads the `initialModels` array of
`/evaluations/artificial-analysis-cyber-index`. Since December 2026 a record
gives the index as `score`, its refusal rate as `refusalRate`, and each
benchmark's score, refusal rate and cost per task keyed by evaluation
(`scoreByEvaluation`, `refusalRateByEvaluation`, `costPerTaskByEvaluation`);
the index's cost per task is `evalCost.total` over its 262 tasks
(120 + 11 + 131), as AA's page divides it. The older layout (`cyberIndex`,
`cweBench`…, token counts and prices) is still read.

The sitemap import accepts only direct `/models/<slug>` locations. Nested
creator pages such as `/models/creators/xai` are never scraped as models.
A model the sitemap lists but the API does not is read from its own page
(`extractAAPartialModelData`). Those pages embed a record for every model they
chart or list, so the model is read only from the record that carries the
page's slug: its name, creator, release date, prices and the evaluations
above, plus the Intelligence Index and the plain fractions (`gpqa`, `hle`,
`scicode`, `lcr`, `ifbench`, `livecodebench`, `tau2`, `aime25`,
`terminalbenchHard`). Its headline speed figures and the net Omniscience
Index are left out. A page with records but none of its own is not a model's
page: a release page (`/models/gpt-3-5-turbo`, whose model is listed as
`gpt-35-turbo`) or a list (`/models/releases`) yields no row. Rows an earlier
parser built from such pages, named "Model Name" or "Models" after a table
label, are dropped when a cache is read (`isPlaceholderModel`); the real
models among them return at the next refresh.
An isolated `0/1` failure to build a sitemap model no longer blocks an otherwise
healthy refresh if the previous cron snapshot supplies source counts and each
core AA count is at least 90% of that baseline. The history merge carries over
an existing row; it does not invent a missing row. Look for
`source.aa_partial_model_failed` (slug and sanitized reason) and
`refresh.sitemap_partial` in the logs. Cold starts and broader coverage failures
still use the existing guard.
A refresh whose AA API answer holds fewer than half the models of the previous
one is rejected (`source.aa_api_truncated`): a truncated answer would have every
missing model rebuilt from its page, over the rows the catalogue holds.

Each refresh reads a model's AA page (parameters, open weights, knowledge
cutoff, availability) only when it is due: 12 to 24 hours after the last
successful read, the delay set by the slug so the reads spread over the day
(`lib/page-reads.ts`). Reading all of them took about 18 minutes of every
half-hourly refresh. The reads live in process memory: the first refresh after
a start reads every page, and a failed read keeps the previous one and is
retried on the next refresh. An availability change on AA therefore reaches the
catalogue within a day.


Speed and latency follow Performance Benchmarking v3 and come from the
`performance_v3` key alone: its means, and `time_per_task_seconds` when the
tier publishes it. A null block, a missing one or a missing field means AA has
no measurement in the latest window: the value stays unavailable. The medians
of `performance` follow the earlier methodology and are never read, and a
refreshed model takes none of these figures from the previous cache.

The 500-token end-to-end time is not part of v3. It is read from
`performance` while AA sends that block, and from a model page only when the
record carrying the page's own slug holds it: a figure standing elsewhere in
the page belongs to another model. Otherwise it is `null` and hidden;
`time_per_task_seconds` never stands in for it.

Image, video and speech models come from the V2 media endpoints
(`/media/<board>/models`, or `/models/free` on the free tier): text-to-image,
image-editing, text-to-video, image-to-video and text-to-speech publish an
arena Elo; speech-to-text publishes the AA-WER Index (`aa_wer_index`, the share
of words transcribed wrongly, stored as `artificial_analysis_media_speech_to_text_wer`);
speech-to-speech publishes Big Bench Audio, a Full Duplex Bench subset and
τ-Voice (`bba_score`, `fdb_score`, `tau_voice_score`, stored under
`artificial_analysis_media_speech_to_speech_`). All four scores are 0–1
fractions. A model one of these two boards lists without a score is left out.
The API gives τ-Voice no version, so none is shown. The Speech to Speech
Index, speed factor, time to first audio, prices per audio hour, the
per-dataset WER and the streaming board are on the site only and stay out. Speech-to-text
rows carry no slug: theirs is derived from the name, minus the creator the
board writes after a comma. Such a slug joins an existing model only under the
same creator and name; otherwise the row keeps a slug ending in
`-speech-to-text`, as for a reasoning variant the board does not name. A model
listed under two slugs keeps the other one as an alias, so its address still
answers. Artificial Analysis's terms do not allow reproducing the audio and
images of its site (Speech Explorer, arenas): none is shown.

A model page shows the sample outputs its creator publishes in the official
Hugging Face repository (`lib/model-examples.ts`). Hugging Face has no
structured field for them on base-model repositories (the `widget` outputs of a
model card are a LoRA convention), only loose files a card points at, so the
list is curated by hand: each file was opened, is cited by the repository's own
card as an output of the model, and suits every audience. To add a set, review
the files, pin the repository's current commit (never a branch, so a later
change cannot put an unreviewed file on a page), copy the licence identifier,
sizes and dimensions, and describe each file in both languages; a set stays
under 8 MB. Left out: gated repositories (their files answer 401 without an
account), repositories tagged `not-for-all-audiences`, charts, diagrams,
input images, and files a card does not present as outputs (reference voices).
No prompt is shown, since the sources publish none. Files are linked at
`huggingface.co/<repo>/resolve/<commit>/<path>`, never copied, and the browser
asks for them only once the visitor clicks to show them: the privacy page says
so. The same sets are listed together on `/examples`, one card per catalogue
model, and a model with a set carries an "Examples" badge in the rankings.

`https://models.dev/models.json` provides canonical, provider-independent models.
The source is fetched server-side during a cold catalogue build or scheduled
refresh and is optional on failures. Concurrent fetches share their work. Once
merged into the persisted catalogue, its temporary source snapshot is released.
Only exact source IDs or unambiguous creator-scoped names match existing records.
It fills missing specifications and can add models; it supplies no AA benchmark,
speed or pricing fields. Every enriched record retains its Models.dev ID and link.
Ambiguous matches are skipped. Historical Models.dev rows are merged when a
first-party record arrives, rather than being retained as duplicate models.
Models without benchmark values remain visible in the home page's search and in the model directory (`/models`).

xAI, x-ai, SpaceX, SpaceXAI and SpaceXSI share one creator identity displayed as SpaceXSI,
with its profile at `/creators/spacexsi`. Duplicate
Models.dev rows merge into the measured model on both refresh and cache reads;
their old detail URLs redirect to the canonical model.

Stealth previews stay searchable without requiring a benchmark score. The full
table has a Stealth filter, including former previews. Scheduled refreshes read
OpenRouter's official stealth listings and each preview's structured model/FAQ
data, including older "cloaked model" descriptions. A small source-linked list
of OpenRouter announcements covers previews whose descriptions omit anonymity.
The exact model's reveal notice is also checked because JSON-LD can lag behind
the visible page. Only an explicit reveal with a unique target ID establishes an alias.
Related model cards and guesses never establish identity. A revealed preview's
name, URL and history move to the published model, without carrying over preview
prices or scores. Unrevealed previews and reveals whose target is absent stay
in the catalogue. Dates distinguish the source's listing date from BenchSift's
first observation; historical observations that were never recorded stay absent.
The existing persistent cache retains this history through later refreshes and
source outages. Existing caches acquire the new history on their next refresh.

The other benchmark pages use separate upstream snapshots, not the persisted
model catalogue. Artificial Analysis's `/agents/coding-agents` RSC response
contains a highlights array and a full `benchmarkRows` array. The JSON-only
parser resolves Flight property references to retain the full list; unresolved
references reject the snapshot. Component IDs and labels come from the source,
so Terminal-Bench v4 and DeepSWE v1.1 never overwrite historical v2/v1 fields. A
component is shown under the name AA's page lists for its id, since an id outlives
a minor version (`terminal-bench-v4` is Terminal-Bench 4.1). A row's
model is the release after the colon of `agentRelease.key`
(`Claude Code:claude-fable-5-2`) since AA dropped `hostModelSlug` in December
2026; a compound configuration has none and links to no model page.

DeepSWE reads its versioned public leaderboard artifacts. The default view keeps
the best measured effort per provider/model/harness; all efforts and historical
v1 results remain selectable. Published cost assumptions are preserved. Neither
missing harness names nor missing run counts are inferred.

FrontierCode reads the `initialModels` array of Artificial Analysis's
`/evaluations/frontiercode-2-0` RSC response, keeping only models with a
published score in `[0, 1]` (`score`, `frontierCode20` before December 2026); a
measured zero stays a score. AA now publishes each model's totals over the 132
tasks (`tokenCounts`, `evalCost`) and its time per task (`evalTimePerTask`);
like AA's page, BenchSift divides output tokens and `evalCost.total` by the task
count and shows the time as published (`lib/aa-eval-cost.ts`). Before, AA's
page computed these in the browser from token counts and prices, and BenchSift
applied the same formulas, which the older layout still gets: cache hits at the cache-hit price,
other input at the cache-write price (else the input price), output at the
output price, and time as output tokens over output speed. Tests pin these to
the values AA displays. A model without a cache hit rate or with zero prices has
no cost, as on AA; a missing input leaves the figure null. Rows join the catalogue by AA slug (or alias); an
unlisted slug keeps the source name and has no link.

FrontierMath reads Epoch AI's public benchmark archive
(`https://epoch.ai/data/benchmark_data.zip`, CC BY 4.0): `model_metadata.csv`
for display names and model groups, `frontiermath_tiers_1_3_v2.csv` and
`frontiermath_tier_4_v2.csv` for scores. Only the v2 private sets released on
12 June 2026 are read; the v1 files (`frontiermath.csv`,
`frontiermath_tier_4.csv`) are a different methodology and stay out. A row needs
a valid model version and a score in `[0, 1]` (Epoch's best score across
scorers, else its mean); the published standard error is kept. Epoch's
`frontiermath_erdos` set and per-run logs are left out. The archive is read
server-side with a bounded ZIP reader (`lib/zip-entries.ts`), cached for 6 h.

FrontierMath is also an optional catalogue source: each scheduled refresh writes
`frontiermath_tiers_1_3` and `frontiermath_tier_4` (0–1 fractions, Epoch-owned
keys) on matched models. A run's model version (`gpt-6.2-astra_max`) becomes a
slug candidate with dots as hyphens and any release-date suffix removed, then
its model group name; the reasoning effort opens the matching catalogue
configuration. A run whose effort the catalogue does not list lands on the
family's unqualified default entry, never on another explicit configuration;
when several runs land on one entry, the listed configuration wins, then the
higher score. Hosting suffixes (`-together`) are not stripped.

On every benchmark page, a row whose configuration the catalogue does not list
still links to its model: the family's page, as a collapsed list shows it
(`matchCatalogFamily`), under the source's own name. The link carries a logo
and an address only; scores are written by the strict match alone.

The same refresh reads, from the same archive and by the same matching, nine
other evaluations Epoch runs itself (`EPOCH_RUN_FILES`): GPQA Diamond
(`epoch_gpqa_diamond`), OTIS Mock AIME 2024-2025 (`epoch_otis_mock_aime`),
SimpleQA Verified (`epoch_simpleqa_verified`), Chess Puzzles
(`epoch_chess_puzzles`), MirrorCode (`epoch_mirrorcode`), EBR-bench
(`epoch_ebr_bench`), Mystery Game Puzzles (`epoch_mystery_games`), Furniture
Assembly (`epoch_furniture_assembly`) and SpireClimb (`epoch_spireclimb`), each a 0–1
fraction shown on model pages and in comparisons with "(Epoch AI)" in its
label. An Artificial Analysis key of the same benchmark (`gpqa`) is another
run and keeps its own value. Left out: Precision Chess, whose score is on
another scale; Epoch's copies of other leaderboards
(`*_external.csv`), which are not its measurements; its v1 and stale files;
and the Epoch Capabilities Index, published per model without a setting, which
the per-configuration matching cannot place yet. A missing file leaves its key
empty and does not fail the source.

FrontierMath, the Intelligence Index page and the Cyber Index are optional
sources. When one returns nothing, the refresh still succeeds and the history
merge keeps the previous catalogue's values for its keys. The refresh stats
date each source's last answer (`indexV5FetchedAt`, `frontierMathFetchedAt`,
`cyberIndexFetchedAt`, against `sourcesFetchedAt`); the home page's Coding,
Math and Cyber rankings then show the date of the scores they kept ("Scores as
of …") without reporting the failure.

CodeBench (formerly CursorBench; BenchSift's address keeps the old name) reads the first, visible `<table>` of Cursor's server-rendered page
(`https://cursor.com/cursorbench`, currently CodeBench 4.1); the second table
is a hidden duplicate. The version comes from the page's `<h1>`, not from the
older versions its changelog lists. A row needs a name and a score in
`[0, 100]` %; cost, tokens and steps per task are kept when readable, else
null. Names end with Cursor's reasoning level ("Extra High" → `xhigh`), and
Claude families appear without their brand ("Opus 5.5" → `claude-opus-5-5`).
A name whose last word reads as a level but that the catalogue lists as a model
of its own, without reasoning levels ("Qwen3.8 Max"), is that model.
Rows are matched to the catalogue for display only; CodeBench writes no
catalogue field. Epoch's `cursorbench_external.csv` is an older copy and stays
out. The page is cached for 6 h.

Artificial Analysis no longer publishes its Coding and Math indices for new
models (the Intelligence Index v5 has neither). The home page's Coding ranking
therefore follows FrontierCode 2.0 (`frontiercode_2_0`) and its Math ranking
FrontierMath Tiers 1–3 (`frontiermath_tiers_1_3`); each column names its
benchmark. The AA Coding and Math indices stay on each model page under their own names.

The Hermes Index reads the `models` prop of Nous Research's
`https://hermesagent.com/bench` RSC response (the page moved there from `portal.nousresearch.com/bench`, which redirects) (`RSC: 1`). Each model
carries a score (0–100) and an average cost per task on four suites, all run
pass@1 in the Hermes Agent harness: Hermes Bench (`eval`), TerminalBench 4
without its GPU tasks (`tb4`), TerminalBench Science (`tbSci`) and SkillsBench
(`skills`). Nous defines the index as the mean of the four scores and its cost
as the mean of the four costs; BenchSift computes both only when all four are
published, which reproduces the page. SkillsBench counts its `clean` score when
Nous publishes one (runs that found the suite's public solutions drop those
tasks) and keeps the raw score beside it; `costProvisional` marks a cost from a
partial run or an estimate. A row needs a valid id, a name and one suite score.
Nous ids follow catalogue slugs and join it at high reasoning effort, the level
Nous runs; the suite descriptions and the cost-versus-score chart are left out.
The page is cached for 6 h and writes no catalogue field.

Android Bench reads Google's server-rendered `https://developer.android.com/bench`
(plain HTML, no API). The `android-bench-benchmark-tabs` selector holds two
tables of `android-bench-score-table-row` rows: the long-horizon tasks of the
version the page heading names (2.0: 30 tasks, each model run in a coding
agent) with pass rate, confidence interval, completion rate, average latency
for the whole set and average cost of a full run; and the earlier 1.0 tasks
(100 tasks) with score, interval, latency and cost. The model name carries the
reasoning level in parentheses (`default` reads as none), the agent sits in its
own span, the `weight___open|closed` comment gives the weights, and the
dialog id names Google's model id, a second candidate slug for the catalogue
join. Task counts come from the column hints. A row needs a name and a score in
[0, 100]; per-task results, the agent filter and the changelog are left out.
The page is cached for 6 h and writes no catalogue field.

LMArena, MTEB, ARC-AGI, MathArena, Terminal-Bench, the AA Progress Index, the
AA arenas, DAIS-2 and Vals AI share one ranked-table page
(`lib/leaderboard-data.ts`, `components/leaderboard/`): each has only its own
parser and fetch. They are cached for 6 h and tie a row to a catalogue model
for its name, logo and link. A board with more than 100 rows shows the first
100 until the visitor asks for the rest.

LMArena, ARC-AGI and Vals AI also write scores to the catalogue during a refresh
(`mergeLeaderboardScores`), as optional sources: on an outage the catalogue
keeps the previous scores. The Progress Index
writes `aa_progress_index` by Artificial Analysis slug (`mergeSlugScores`), for
the BenchSift score only. LMArena writes the rating of its text, web development,
text-to-image and text-to-video arenas (`lmarena_text`, `lmarena_webdev`,
`lmarena_text_to_image`, `lmarena_text_to_video`) and ARC Prize the ARC-AGI-2
score (`arc_agi_2`, 0–1); Vals AI writes its index (`vals_index_v2`, 0–1). A model several rows name keeps the row that ran its
own reasoning configuration, then the best score. These keys are shown on the
model pages and in the comparison; the home page ranks by none of them, as
each has its own benchmark page. MathArena writes nothing: FrontierMath
already ranks mathematics.

MTEB, the Open ASR and the Open TTS Leaderboard rank models the other sources seldom list,
so a refresh also turns their rows into catalogue models
(`mergeLeaderboardModels` in `lib/leaderboard-models.ts`), again as optional
sources. A row that names a model already in the catalogue (the same Hugging
Face repository, or the same creator and name, when exactly one model
answers) gives it its scores and nothing else. Any other row becomes a model
of its own, with what the row states and no more: name, organisation,
repository, scores, and for MTEB the parameters and maximum tokens, for Open
ASR the open-weights badge. MTEB writes the mean over tasks of its three
boards (`mteb_multilingual`, `mteb_english`, `mteb_retrieval_english`, 0–1) and marks
the model as an embedding model; Open ASR writes the average error rate of
its three tables (`open_asr_english_wer`, `open_asr_multilingual_wer`,
`open_asr_longform_wer`, 0–1, lower is better) and marks it as a
transcription model. Open TTS writes the English error rate with the model's own
voice (`open_tts_english_wer`, 0–1, lower is better) and the parameters, and
marks the model as a speech model; a model without an English result is added
without a score, a name with a bracket adds none. Open ASR rows carrying a note, ensembles and rows the
source leaves unranked add no model and write no score. These models are
added after the Hugging Face enrichment, so that they are first compared with
what OpenRouter and Models.dev added: they carry no licence, download count
or price. The model page shows the scores under "Specialised leaderboards",
and its Open ASR place is the source's own rank, which is not the order of the
average shown. Once another source lists a model one of these leaderboards
added, the row the history kept takes that model's id and its address stays an
alias (`handOverLeaderboardModels`), as for the Decision Index.

- **LMArena** reads the dataset `lmarena-ai/leaderboard-dataset` (CC BY 4.0)
  through the dataset viewer API (`datasets-server.huggingface.co/filter`,
  split `latest`, category `overall`, 100 rows a page): the configurations
  `text`, `vision`, `webdev`, `search`, `document`, `text_to_image`,
  `image_edit`, `text_to_video`, `image_to_video` and `video_edit`. A row
  needs a name, a rating and a rank; it keeps the rating interval, the vote
  count, the licence and the publication date. The API often leaves a request
  without an answer: each page has a short timeout and up to six attempts. An arena that does not answer
  is left out until the next refresh; without the text arena nothing is
  cached. Left out: the per-topic and per-style categories, and the `agent`
  configurations, scored on another scale. Names match the catalogue by slug
  and reasoning effort ("Model (High)"); any other bracket matches no
  configuration and writes no score.
- **MTEB** reads the leaderboard's backend
  (`https://mteb-leaderboard-backend.hf.space/v1/benchmarks/<name>/scores`,
  about 2 MB each; results under CC0 1.0): `MTEB(Multilingual, v2)`,
  `MTEB(eng, v2)` and `RTEB(eng, v1)`. MTEB withdrew `RTEB(beta)` in December
  2026: its scores stay under `mteb_retrieval` in older caches. `RTEB(v1)`, over
  every language, is left out: almost no model has run all its tasks. A row needs a model name and a mean over
  the tasks (`meanTask`, 0–1); the source gives none to a model that has not
  run every task, and that model is left out. Rows are ordered by that mean:
  the source's rank is a Borda count over all its models and is not carried
  over. Kept: the mean over task types, parameters, vector dimensions and
  maximum tokens. Left out: per-task scores and the other benchmarks. A row
  links to the catalogue model its refresh entry belongs to
  (`matchMtebModels`).
- **Names across sources**: a row joins the catalogue by slug, then by the name
  the catalogue shows (`lib/benchmark-run-catalog.ts`). Artificial Analysis keeps
  a model's address when a dated version takes it over ("DeepSeek V4.1 Flash
  1214" at `deepseek-v4-1-flash`), and sources write that date as `1214` or
  `20261214`. A name two families share joins neither. `SOURCE_SPELLINGS` holds
  the few names sources write in another order.
- **ARC-AGI** reads `https://arcprize.org/media/data/evaluations.json` and
  `models.json` (no licence stated; figures only, with attribution). Boards
  are the semi-private sets `v2_Semi_Private`, `v3_Semi_Private` and
  `v1_Semi_Private`. A row needs a system the models file describes, a score
  in [0, 1] and `display: true`; it keeps the cost per task. The source
  publishes no rank: rows are ordered by score and ties share theirs. Left
  out: public and private sets, entries with `rankingEligible: false` (Kaggle
  competition results scored on another set) and human panels. Since December
  2026 most ARC-AGI-3 systems are named "X - Provider Adapter (Max)": the row
  links to X (`matchArcAgiModels`) and its score never enters the catalogue.
- **MathArena** reads the table of `https://matharena.ai/models` (HTML, about
  500 KB; no licence stated). A row needs a name, the site's rank and an
  expected performance; it keeps the 95 % margin as an interval and the
  expected cost per problem. Systems listed without a figure are skipped;
  per-competition tables are left out.
- **Terminal-Bench** reads the RSC payload of `https://www.tbench.ai/` (about
  140 KB; no licence stated for the results, figures only, with attribution):
  the record holding the leaderboard and its rows. The server sends the current
  version only (4.1 in December 2026) and its title is shown as published. A
  row needs `status: "display"`, a model, an agent, a rank and an accuracy; it
  keeps the 95 % half width as an interval, the cost and the tokens of the
  whole run. Left out: pass@k, durations and per-task results. No task is
  copied: the site asks that its data stay out of training corpora. The site
  drops "Claude" from Anthropic's names, and a row without a stated effort is
  tied to the model's family only. It writes nothing to the catalogue:
  `terminalbench_v4_1` is Artificial Analysis's own run.
- **AA Progress Index** reads the RSC payload of
  `/evaluations/artificial-analysis-progress-index` (v1). A row needs a slug, a
  name and an index; rows join the catalogue by slug or alias. The source gives
  no rank. The index is not written to the catalogue.
- **Vals AI** reads four public pages of `https://www.vals.ai/benchmarks/`:
  `vals_index` (v2.3 in December 2026), `finance_index`, `legal_index` and
  `science_index` (HTML, 180 to 800 KB; no licence stated, all rights reserved:
  figures only, with attribution). The table gives the rank and the name, the
  Astro properties of the chart the score, its standard error, the cost and the
  time per task, and the JSON file the page names (same site only) the component
  scores and the reasoning efforts. That file missing, the ranking stands without
  them. A row needs a rank, a name and a score; a cost of zero is one the source
  does not have. The effort is shown only when every component ran at the same
  one. A row joins the catalogue by the slug of its page, then by name
  (`matchValsAiModels`); the prefix of that slug may be a host, never read as a
  creator. The refresh writes the Vals Index to `vals_index_v2`, for v2 only: a
  v3 needs its own key. Left out: practice areas of law, the RSI, web search,
  router and inference provider indexes, and the single benchmarks.
- **DAIS-2** (David AI) reads the RSC payload of
  `https://research.withdavid.ai/blog/dais` (about 4 MB; no licence stated,
  figures only, with attribution). Three boards, over the public and private
  sets together: transcription (metric `primary`, separated channels),
  semantic errors (`critical / reference`, mean over languages) and
  diarization (`der`, combined audio). The page computes its average rank in
  the browser; BenchSift computes it the same way (an unsupported language
  counts as the place after the last system), checked against the published
  tables. Left out: the split by set and by version, overlap levels, error
  types, speaker count, and languages other than English and French as
  columns. Rows name no creator and are tied to the catalogue's transcription
  models by name. It writes nothing to the catalogue.
- **AA arenas** read the RSC payloads of `/music/leaderboard/vocals`,
  `/music/leaderboard/instrumental` and `/video/leaderboard/video-editing`,
  which the V2 API does not publish. A row needs an id, a name, a rank and an
  Elo. Video editing takes the arena with sound, in the entry covering every
  kind of edit. Left out: ratings by genre or edit, the arena without sound,
  the controlled-voice arena, and all audio and video. A refresh writes the
  Elo, rank and votes of each row (`mergeAAArenaModels` in `lib/aa-media.ts`)
  as an optional source: a row whose creator and name are those of one media
  model gives it its figures, any other becomes a model, of kind "music" for
  the two music arenas.

Rows are tied to the catalogue for their logo and link
(`lib/benchmark-run-catalog.ts`): to the configuration the source ran when the
catalogue lists it, otherwise to the model's family, under the family's name,
without taking another configuration's identity or writing its score. A name
spelled with other hyphens (`qwen-3-8-max` for `qwen3-8-max`) still matches;
digits are never joined, and a spelling two models share names neither.

A harness has one page, `/harnesses/{slug}` (`lib/harness-profile.ts`), which
shows side by side what the Coding Agent Index and the Harness Leaderboard
each measured for it and combines nothing. The two sources' spellings of one
harness are listed by hand (`HARNESS_ALIASES`); an unlisted spelling gets its
own page rather than a guessed merge.

The home page lists the benchmark pages opened last (`BENCHMARK_ADDED_ON`) and
the leaderboards whose source dates its own update (DeepSWE, Harness
Leaderboard, LMArena, Open ASR, Terminal-Bench). The other sources publish no date and are
never shown as updated.

The Harness Leaderboard reads the JSON index of harness-hub's Space on Hugging
Face (`https://harness-hub-harness-leaderboard.hf.space/api/index`, about 1 MB,
Apache-2.0). The harness is what is ranked: every harness runs the same
open-weight models on the same tasks, three attempts each, at an enforced
reasoning effort. A view is one model at one effort, or the source's `_all`
aggregate over models or efforts; only the `full` stage is read, not the
`smoke` and `pilot` rehearsals. Per harness the page keeps the macro-average
resolve rate (`macro`, 0–1) with its 95 % interval, the source's `rank` and tie
`group` (harnesses it cannot tell apart share a rank, so several rows read 1),
cost, tokens and agent time per trial, the share of tasks passed on all three
attempts, the rate of each scored benchmark, and the pinned harness version. A
row needs a known harness name, a rate in [0, 1] and a rank. Left out: the
`overall` composite (its weighting is the visitor's choice on the source),
unscored benchmarks, pricing tables, per-trial runs and alerts. Right after
the Space restarts the index carries `generated_at: null` and no table: that
payload is refused like an unavailable source. The page is cached for
6 h, joins no catalogue model and writes no catalogue field. PinchBench (models
inside OpenClaw) is not read: its documented API host no longer resolves, it
has had no submission since October 2026, and its headline figure is a best
run. ShellBench, OpenClaw's own benchmark, publishes its model × harness matrix
as images only.

Cua Driver Bench reads `results/board.parquet` (about 110 KB, Apache-2.0) of
earakely-scale's `CuaDriverBench-AgentEnv` dataset on Hugging Face, the file
behind the Space of the same name; `hyparquet` decodes it on the server. The
tasks and the grading are Cua AI's (trycua), but the runs are earakely-scale's on
the AgentEnv framework: the page says that they are not Cua's official results.
The file holds one row per trial the source's board counts, each driver at the
newest version tested. BenchSift groups them by operating system, model and
driver, and computes per situation (`foreground`, `background`) the pass rate as
the source does (mean of the tasks' rates, `passed` meaning task done, GUI only
and, in the background, user undisturbed), the share of background trials with
`user_undisturbed` false, the mean cost and the median time of a trial. Ranks
stay within one system: Omarchy runs seven of the ten tasks. A row needs an
operating system, a model, a driver, a known task family, a situation and a
grade. The descriptions of the tasks are BenchSift's own (`cuaDriverBench.tasks`
in the language files); an unknown task keeps the source's title. Left out: the
partial task score, the tool calls, earlier driver versions, the replays (the
header links to the Space) and Cua's own rerun, which the source keeps apart. The
file gives no date, so the page is never shown as updated. It is cached for 6 h
and writes no catalogue field, nor does it enter the BenchSift score.

OSWorld 2.0 reads `static/data/leaderboard/official-results.json` of
`https://osworld-v2.xlang.ai` (XLANG Lab, dated by its `updatedAt`). The tasks
were revised twice, so each release (`v2.1`, `v2026.08.08`, `v2026.06.24`; a row
without one belongs to `defaultResultReleaseVersion`) is a board of its own,
ranked by binary accuracy with the partial score beside it. Kept: the models that
drive the screen themselves (`modelType` `e2e`), on the full set, at the source's
default budget of 500 steps. A result the source marks `official: false` says
that its creator reported it. The estimated cost covers the whole run and is
divided by `datasetSize`, as the source does. Left out: runs at 150 and 300 steps,
the offline subset, and agent systems, some of them self-reported.

cua-speedrun (Carnegie Mellon University, `https://cuaspeedrun.com`) embeds its
rows as JSON (`data-results-data`) in one page per task set. Two are read:
`results.html` (50 OSWorld tasks) and `dataset-osworld2-k52.html` (52 OSWorld 2.0
tasks). CUA-World and MyPCBench hold a single model, which ranks nothing. Rows
flagged `ablation`, `provisional` or `reference` are left out. A Fast I/O run
keeps its place by score and takes no rank: the source ranks the normal mode
only. `performance` is a
mean score with partial credit on a subset: it does not compare with the official
OSWorld leaderboards. The source dates nothing, so the page is never shown as
updated. Both sources are cached for 6 h.

The home page's Computer use tab (`rank=computer_use`, `computer_use_osworld`,
`computer_use_osworld2`) joins Cua Driver Bench and cua-speedrun to the catalogue
when the page is built (`lib/computer-use-ranking.ts`): it needs no refresh,
writes no evaluation key and does not enter the BenchSift score. The scores
belong to a model's family, since the sources often ran another reasoning effort
than the one the home page lists. Cua Driver Bench counts for one setup, the
`cua-driver` on Linux with the desktop to itself: Cua's own driver, on the only
system where every model ran all ten tasks (`CUA_HOME_SETUP`); cua-speedrun counts for the family's best run,
Fast I/O excluded. OSWorld's official board stays off the home page: its three
releases do not compare and each holds few models.

The three pages show example tasks (`lib/computer-use-examples.ts`), described in
BenchSift's own words: the prompts are not copied. Like the official examples,
files are linked at a pinned commit, never copied, and load only when the visitor
asks. Cua Driver Bench: four macOS trials of earakely-scale's dataset
(`web.mp4`, Apache-2.0), two of them the same background task, passed and failed.
OSWorld 2.0: three tasks of the official showcase, from the repository of its
website (`assets/showcase`, CC BY-SA 4.0 according to its README), run on the
June 2026 release. cua-speedrun publishes no recording: eight of its 50 OSWorld
tasks (Apache-2.0) are described, and the page links to OSWorld 2.0's. Before
changing a file, look at it, then update its commit, size and result.

Computer-use benchmarks looked at in December 2026 and not kept: OSWorld-Verified
(first version of the tasks, no model after August 2026), Cua-Bench (25 KiCad
tasks, ten models of an earlier generation) and the aggregators that mix
self-reported results.

The Open ASR Leaderboard reads the Gradio configuration of Hugging Face's
`hf-audio/open_asr_leaderboard` Space
(`https://hf-audio-open-asr-leaderboard.hf.space/config`); the result datasets
behind it are private. Three of its `dataframe` components are kept, found by
`elem_id`: `leaderboard-table` (English short-form), `multilingual-table` and
`longform-table`. Columns are found by their header, whatever arrows or flags
it carries: the average error rate, RTFx (seconds of
audio per second of compute, higher is faster), VoiceCodeBench Entity Match,
the multilingual `Coverage` ("3/8"), and one error rate per dataset or
language. Error rates are percentages where lower is better: the page draws no
score bar for them, and `summarizeRanking` and the model-page results rank
them lowest first (`better: "lower"`, scale `wer`). The model cell is HTML: only
its text ("org/name", sometimes with a note in brackets), its `https` link and
its "Open weights" and "Ensemble" badges are read, never the markup. A row
needs an "org/name" id and one figure; "NA" and "—" are null; a multilingual
model without every language keeps a null rank and average, as published. Rows
follow the source's rank: since v1.20 the multilingual table is ranked by the
average of a model's places per language (`Average Rank`), which is not kept and
not an error rate. The
version and its date come from the "Last updated on … (vX.Y.Z)" line, else from
the first entry of the version menu. The configuration carries the default
selection only: the other languages, the optional columns (license, size,
architecture), older versions and the `private-data-table`,
`rendering-fitting-table` and `ref-error-table` tabs are left out. A row links
to the catalogue model of its "org/name" id (`matchOpenAsrModels`), so a row
with a note links to its base model when that model is in the catalogue.
Column names published in English only are
translated in `lib/open-asr-fr.ts`. The configuration is cached for 6 h.

The Open TTS Leaderboard reads the public Gradio API of Hugging Face's
`hf-audio/open_tts_leaderboard` Space
(`https://hf-audio-open-tts-leaderboard.hf.space`): the dataset behind it is
private and `/config` carries empty tables. `/config` gives the languages, the
test sets and the day of the last version; `_refresh_leaderboard` is then called
four times (every language, then English alone, with the model's own voice and
with a cloned one; about 5 MB in all, mostly audio links that are dropped) and
`_refresh_streaming` once per hardware (A100, H200, CPU). A call is a POST that
returns an id, then an event stream read once; Python's bare `NaN` is read as
null. Each language is a board per kind of voice, ranked by its error rate
(WER, or CER where the source counts characters), over the test sets the source
ticks by default. Equal published rates share a rank: the source orders them on
decimals it does not publish. Voice similarity, RTFx and UTMOS are averages over
the languages ticked, so the English boards take those of English alone and the
others name theirs as covering all languages. A footnote that names a CPU marks
the row, as its speed does not compare with the others'. Delays are ranked by
their 95th percentile. Left out: audio samples, votes, KOMOS (Korean), the
licence and checkpoint size, earlier versions. French language names are in
`lib/open-tts-fr.ts`. Cached for 6 h.

The Safety Index reads the `initialModels` prop of Artificial Analysis's
`/evaluations/artificial-analysis-safety-index` RSC response: `safetyIndex`
(0–100), the refusal rate on harmful tasks and the compliance rate on harmless
ones (`safetyIndexRefusalRate`, `safetyIndexComplianceRate`, 0–1), and the five
evaluations AA weighs: FORTRESS-AA (`fortress`), CyberSecEval-AA
(`cybersecevalFrr`), Iris Safety-AA (`irisSafety`), OR-Bench-AA
(`orBenchHard1k`) and AA-Safety-Adversarial (`safetyAdversarial`). Rows join the
catalogue by AA slug. The per-evaluation rates, the API-versus-model refusal
split and the adversarial breakdown (personas, framings, context lengths) are
left out. Cached for 6 h; it writes no catalogue field.

Model pages stream the model's results on the standalone leaderboards (Coding
Agent Index, DeepSWE, CodeBench, Hermes Index, Android Bench long-horizon,
Safety Index, AA-3D, AA-Robotics, Open ASR English short-form) through
`fetchModelBenchmarkResults`, which
reads the same caches and matchers as the pages: every reasoning level of the
family is listed with its place on the published leaderboard. The comparator
streams the same results for each compared model through
`fetchCompareBenchmarkResults`, and the `/benchmarks` hub reads every page's
leader and leaderboard size through `fetchBenchmarkHub`, from the summaries the
pages themselves show; neither has a cache of its own.

The Openness Index reads the leaderboard element's `models` array of Artificial
Analysis's `/evaluations/artificial-analysis-openness-index` RSC response: every
rated model (361 at launch) by AA id, with its index (0–100, from 18 points),
availability (0–6), transparency (0–12) and the access and licence scores
(0–3) of its pre- and post-training data. The list gives no slug: the chart's
`initialModels` add the slug, creator slug and open-weights flag of the
models it charts, joined by id, and a creator otherwise takes its slug from
its logo's file name. Rows join the catalogue by AA id, then by that slug. The
Intelligence Index AA lists beside each model is shown as published (most
rows have none). The methodology points are not split out per row: AA
publishes them only for the charted models.

AA-3D reads the same `initialModels` array from Artificial Analysis's
`/evaluations/aa-3d` RSC response, keeping models with a positive Elo (`score`,
`aa3dElo` before December 2026). The 95% interval sits on the record itself
(`lower95ci`, `upper95ci`), or, in the older layout, in the leaderboard
element's `models` prop, joined by AA id; an interval that does not bracket the
Elo is dropped. The reference model AA
fixes at 1,000 has a zero-width interval and is shown as the reference. Cost
and output tokens per scene are read as FrontierCode's are, over the tasks of the
version the scene explorer names (`AA3D_TASKS`): 55 in v1, 51 in v2. AA publishes
15 of v2's tasks and does not state its size: 51 is deduced from the costs per
scene its page shows, and an unknown version gets no cost nor tokens. v2 starts a
new Elo scale and no longer publishes turns, tool calls, win rates by domain or
the panel's size: their sections hide. In v1 the median turn count came from
`turnsPerScene.p50` (`aa3dBreakdown.turns.p50` before), the tool calls from
`toolCallsPerScene`. Rows join the catalogue as FrontierCode's do.

The Decision Index reads the `contestants` array of Artificial Analysis's
`/evaluations/artificial-analysis-decision-index` RSC response: the published
v2.1 index, the Decision Score (0–100) of each of its six evaluations
(AA-Paperclip 30 %, AA-Symmetry, AA-Omniscience-Decision, HLE-MultiChoice and
EvalSafe-O*NET-AA 15 % each, When2Call 10 %), cost and time per task, and
whether the contestant is a decision model or a language model. Tests pin the
weights to AA's published index. Ids are
`<host>_<model>` (`contestantSlug` since v2.1, `slug` before); AA's
`modelSlug`, when valid, or else the model part of the id, joins the catalogue by slug or alias, then by
the same slug with dots read as dashes (AA writes `jev-1.13` as `jev-1-13`)
against catalogue slugs and OpenRouter model ids, and an ambiguous loose match
stays unlinked. Model pages stream the matched result after the first render,
keeping a model's best host when AA measured several. A refresh also adds the
decision models of the index that no other source lists (`decisionEntries` in
`lib/leaderboard-models.ts`), with their name and creator and no score; language
models are never added from it.

AA-Robotics has no RSC or API data: the `/articles/aa-robotics` charts import
it from module literals in the article's page chunk. BenchSift reads the
version and the chunk paths from the article's RSC response: a named page chunk
(`static/chunks/app/…/aa-robotics/page-….js`) when the build has one, otherwise
the hashed `static/immutable/chunks/<hash>.js` files, tried from the last one
listed (at most 12) until one parses. It fetches the chunk from the AA origin
and parses the models, tasks, per-attempt records, per-task
scores, run timelines and human baseline. Score is the mean per-task score (an
unpublished task counts as zero, as on AA); cost and time per task are the
means over attempts, and the time to first action averages the timelines that
publish it. Tests pin the parser to the minifier's syntax (`!0`, hex integers,
`1/60`). If AA restructures the bundle the page shows its empty state rather
than partial data. Rows join the catalogue like FrontierCode.

The page also embeds the article's videos, streamed from AA's CDN: the task
loops and the run explorer's `videoBaseUrl` and `available` list come from the
RSC payload, and the captioned mistake clips from the chunk under
`clipBaseUrl`. Only `.mp4` files under `https://artificialanalysiscdn.com/` for
a known task and model are kept. Run videos tile the left, right and overhead
cameras in a 2×2 grid at 8× real time; the player draws each camera on its own
canvas, and the selection is kept in the URL (`task`, `model`, `camera`,
`issue`, `clips`). Its timeline uses each run's arm-activity histogram,
`activitySegments` (stretches where the arm moves, which also drive "movement
only") and its first-action, passing-state and end markers, all from the chunk.
AA publishes task texts, clip captions and end reasons in English only;
`lib/aa-robotics-fr.ts` translates them, keyed by task id or clip path, and
anything new keeps its English text until it is added there.

AA-PersonalityBench reads the `judgedPool` array of Artificial Analysis's
`/evaluations/aa-personalitybench` RSC response: one Elo per model and trait,
which says how strongly the model shows the trait, not how good it is. AA
sends the scores of its charted models on the chart's own `initialModels` list
and points to them from the pool, so they are joined back by slug. Since
December 2026 AA sends no pool, only the charted models (11 at the time) with
their `judged.scores`, and those are the rows; a row whose
scores cannot be sourced is dropped. Elos can be negative. Trait labels and
definitions sit in a record that follows text rows on the same line, so they
are read from the payload text by brace matching; the trait-to-index grouping
comes from the page's index cards. AA publishes its eight personality indexes
for the charted models only, as a percentile rank across every model, so
BenchSift shows the per-trait Elos and does not recompute them. The selected
trait is kept in the URL (`trait`). AA publishes trait and index texts in
English only; `lib/aa-personality-fr.ts` translates them by id, and anything
new keeps its English text. Rows join the catalogue like FrontierCode.

Every benchmark page's source has a six-hour process cache, shared in-flight
requests, and a 30-second retry cooldown after failures. An unavailable source
is not cached as a successful empty response for six hours. These caches are
not stored in Redis. Past six hours a value is still served for six more while
the source loads in the background (`serveStale` in `lib/revalidate-cache.ts`);
a failed background load keeps the old value and is retried after 30 seconds.
`lib/benchmark-warmup.ts` reads every source, three at a time, when the server starts and
after each scheduled refresh, so visitors seldom wait on a source. The build puts
the server plugins and the pages in two bundles, so the cache keeps its state on
`globalThis`: what the start-up reads is what the pages find. The catalogue
refresh reads FrontierMath, LMArena, ARC-AGI, Vals AI, MTEB and Open ASR through the same
caches, so it may merge scores up to one refresh cycle older than the source.

Comparison renders cached measurements immediately and loads supplementary
capabilities independently in the browser. A failed supplement preserves the
cached measurements. Only the current selection and up to 20 recent supplement
requests are retained by the comparison component. Catalogue directory pages
receive only their 48 displayed records. Unused route data becomes eligible for
collection after two minutes, or 30 seconds for unused preloads.

The comparison uses one responsive table with grouped views and URL-backed
selection. Only distinct numeric values with a known better direction receive
an advantage marker. Missing values remain missing; prices with different units
have separate rows. Unknown benchmark units remain raw values. Nothing waits for an animation.

Provider and agent logos use locally hosted Artificial Analysis assets first,
with Models.dev and bundled Lobe SVG fallbacks, then the marks of
`hostedLogoAssets` (colour Lobe marks, the Harness Leaderboard's own harness
logos, and the avatar an account shows on Hugging Face, for organisations no
logo set draws). All are files under `public/logos/`: no page asks another
site for a logo. A creator or organisation without any of these keeps its
initials. Compound Devin Fusion configurations use the creator
mapping published by Artificial Analysis; unknown component creators stay
unassigned. Original logo artwork is preserved, including monochrome brands.
Pages share one neutral palette: a source's colour shows only in its logo.
The latest catalogue models and benchmarks appear as one row of links under
the home page's title.

A model announced by its creator before any source lists it is added from
`lib/announced-models.ts` when the catalogue is read, under the creator the
catalogue already has, with nothing measured: GPT-Ada, from OpenAI's Voyager
announcement (`https://openai.com/index/voyager/`), by invitation
(`availability_status: "limited_access"`). Its figures are the creator's own,
shown on its page in their own "Announced figures" card with their units and
conditions as published, and never written as an evaluation key, ranked or
compared. A source that brings the model under the same slug, or one of its
variants, replaces the entry, the row a previous refresh added included; the
card stays. The announcement gives no
release date, price, context window or API id, and those stay empty.
The same entry carries what BenchSift writes of the model from the
announcement (a few paragraphs, in both languages) and the pictures the
announcement shows of its work, each opened and described by hand and linked
from OpenAI's own servers (`cdn.openai.com`, `images.ctfassets.net`), never
copied, with the link to OpenAI's interactive tour of the JavaScript engine.
A picture that is the still of a video leads to its figure on the
announcement (`?video=<figure>`): the videos stay on OpenAI's page and are
never played or copied here.
Grok 5 (`figuresOnly`, `https://spacexsi.com/news/grok-5`) is listed by Artificial
Analysis: the entry lends its page the announcement's benchmark table, its GNC
result, pictures linked from `spacexsi.com` and playable demos. The safety table
is left out. A `figuresOnly` entry reaches the model's reasoning levels only.
The four Voxtral 3.1 models come from Mistral's release note of 21 December
2026. Their prices are per minute or per character, so they stand in the text
and never in the token price fields.

## Before publication

- Configure HTTPS at the proxy; verify the response headers on the public domain.
- Run `bun run test`, `bun run typecheck`, `bun run build`, and
  `bun install --frozen-lockfile` with Bun 1.5.0.
- Verify `/health`, `/privacy`, `/legal`, `/accessibility`, model details and
  comparisons from the production build, using real data.
- Check both languages and themes, mobile/tablet/desktop, keyboard and reduced
  motion. Verify no Rybbit request occurs before acceptance or after refusal;
  acceptance loads one script and withdrawal unloads it. Google Fonts, the old
  duplicate analytics endpoint and external logo requests should remain absent.
- Verify Redis with a private test instance, then the actual deployment: refresh,
  restart workers, stop Redis temporarily, and check file fallback and health.

Cookie-personalised SSR is private (`Cache-Control: private, no-cache`). Static
fonts and logos have a one-day public cache; they are not marked immutable because
their URLs are stable. Adding HTTP caching for JSON later must distinguish server
function responses from personalised SSR documents.

## Rybbit consent

The sole analytics endpoint is `https://rybbit.nxtaigen.com/api/script.js`, site
ID `4e72af66bb61`. It is injected client-side only after a valid explicit consent
and only on `https://benchsift.com`. Preview builds deliberately never
send analytics. There is no unconditional script, preconnect or SSR injection.
Refusal and acceptance have equal prominence and a 180-day lifetime. The footer
opens preferences; withdrawal reloads the page to unload active trackers.

Session replay and autocapture are controlled in the Rybbit dashboard, not by an
invented `data-disable-replay` attribute. The currently enabled capabilities are
disclosed in both languages. `data-replay-mask-all-inputs=true` explicitly masks
input values in replays, and the consent panel is excluded from replay. Confirm
retention and hosting in `privacy-readiness.md` before claiming legal readiness.
If collection purposes change, update both the disclosure and consent version.
