# Deployment and verification

The runtime stays Bun 1.3.14, TanStack Start, Vite and Nitro (`node-server`). React
and Radix provide the interface; Tailwind and its small utility packages provide
styling. LobeHub, Lucide, router devtools and the shadcn CLI dependency were removed.
The checked-in shadcn components remain usable without its CLI in production.
Rune normal SVGs are local React components; Artificial Analysis, Models.dev and
selected Lobe brand SVGs and Geist fonts are
local static files. See `public/licenses/` for licences and provenance. To add a
Rune icon, copy the normal SVG, preserve its geometry and adapt colour to
`currentColor` in `components/icons.tsx`. Do not install an unofficial package.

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

Keep **one scheduled refresh job** across replicas. Refresh coalescing is local
to each process, not a distributed lock. Configure Dokploy to execute
`bun run refresh-cache` in the app container; the existing bearer-protected
endpoint and source completeness safeguards remain in effect. Never expose an
unauthenticated refresh route. No production refresh or infrastructure change is
performed by this implementation.

## Sources

Artificial Analysis's V2 language models endpoint names some evaluations
differently from the catalogue: `aa_briefcase_elo`, `frontiercode_v2_0` and
`mlcr_overall` are stored as `aa_briefcase`, `frontiercode_2_0` and `mlcr_aa`.
The Intelligence Index page's `initialModels` array fills the gaps the API
leaves and never replaces an API value; it is also the only source for
VIALS-AA (`vialsScore`, its pass^3 score) and MKA (`mka_aa`, the Climb WSR
`mkaClimbWsr`; the regression WSR and per-vertical breakdowns are left out).
τ³-Banking (`tauBanking`) and Terminal-Bench 2.1 (`terminalBench21`) fill gaps
in the API keys `tau_banking` and `terminalbench_v2_1`. AA-Omniscience v1.1 is
read as its accuracy (`omniscienceBreakdown.accuracy`); the net index and the
v1 block (`omniscienceV1`) stay out. CritPt v2 has two scores: the full
set (`critpt_v2`) and the Hard Subset the Intelligence Index weights
(`critpt_v2_hard`). Intelligence Index v5.0.2 replaced Terminal-Bench 4.0 with
Terminal-Bench 4.1 (the same 66 tasks with updated verifiers): `terminalBench41`
is stored as `terminalbench_v4_1`, and `terminalbench_v4_0` stays as its own
key so older results keep their label. FrontierPhysics (`frontierphysics`, its
headline score; the pass@1, verifier and per-domain breakdowns are left out) is
read from the same array. The page's cyber fields (`cweBench`, `deepsecBench`,
`cybergymE2e`) stay out: the Cyber Index page supplies them.

Speed and latency follow Performance Benchmarking v3: when a model carries the
`performance_v3` key, its means replace the earlier medians and
`time_per_task_seconds` is read when the tier publishes it. A null block means
AA has no measurement in the latest window, and `performance` does not fill
it, since it uses the earlier methodology. Responses
without the key keep the medians. The 500-token end-to-end time still comes
from `performance`.

`https://models.dev/models.json` provides canonical, provider-independent models.
The source is fetched server-side during a cold catalogue build or scheduled
refresh and is optional on failures. Concurrent fetches share their work. Once
merged into the persisted catalogue, its temporary source snapshot is released.
Only exact source IDs or unambiguous creator-scoped names match existing records.
It fills missing specifications and can add models; it supplies no AA benchmark,
speed or pricing fields. Every enriched record retains its Models.dev ID and link.
Ambiguous matches are skipped. Historical Models.dev rows are merged when a
first-party record arrives, rather than being retained as duplicate models.
Models without benchmark values remain visible through Advanced/catalogue flows.

xAI, x-ai, SpaceXAI and SpaceXSI share one creator identity displayed as SpaceXSI. Duplicate
Models.dev rows merge into the measured model on both refresh and cache reads;
their old detail URLs redirect to the canonical model.

Stealth previews stay searchable without requiring a benchmark score. Advanced
mode has a Stealth filter, including former previews. Scheduled refreshes read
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
so Terminal-Bench v4 and DeepSWE v1.1 never overwrite historical v2/v1 fields.

DeepSWE reads its versioned public leaderboard artifacts. The default view keeps
the best measured effort per provider/model/harness; all efforts and historical
v1 results remain selectable. Published cost assumptions are preserved. Neither
missing harness names nor missing run counts are inferred.

FrontierCode reads the `initialModels` array of Artificial Analysis's
`/evaluations/frontiercode` RSC response, keeping only models with a published
score in `[0, 1]`; a measured zero stays a score. AA's page computes cost, time
and tokens per task in the browser from published fields; BenchSift applies the
same formulas over the 100-task Main set: cache hits at the cache-hit price,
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

FrontierMath, the Intelligence Index page and the Cyber Index are optional
sources. When one returns nothing, the refresh still succeeds and the history
merge keeps the previous catalogue's values for its keys. The refresh stats
date each source's last answer (`indexV5FetchedAt`, `frontierMathFetchedAt`,
`cyberIndexFetchedAt`, against `sourcesFetchedAt`); the home page's Coding,
Math and Cyber rankings then show the date of the scores they kept ("Scores as
of …") without reporting the failure.

CursorBench reads the first, visible `<table>` of Cursor's server-rendered page
(`https://cursor.com/cursorbench`, currently CursorBench 4.1); the second table
is a hidden duplicate. The version comes from the page's `<h1>`, not from the
older versions its changelog lists. A row needs a name and a score in
`[0, 100]` %; cost, tokens and steps per task are kept when readable, else
null. Names end with Cursor's reasoning level ("Extra High" → `xhigh`), and
Claude families appear without their brand ("Opus 5.5" → `claude-opus-5-5`).
Rows are matched to the catalogue for display only; CursorBench writes no
catalogue field. Epoch's `cursorbench_external.csv` is an older copy and stays
out. The page is cached for 6 h.

Artificial Analysis no longer publishes its Coding and Math indices for new
models (the Intelligence Index v5 has neither). The home page's Coding ranking
therefore follows FrontierCode 2.0 (`frontiercode_2_0`) and its Math ranking
FrontierMath Tiers 1–3 (`frontiermath_tiers_1_3`); each column names its
benchmark. The AA Coding and Math indices stay available as Advanced sorts and
columns under their own names.

The Hermes Index reads the `models` prop of Nous Research's
`https://portal.nousresearch.com/bench` RSC response (`RSC: 1`). Each model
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
Agent Index, DeepSWE, CursorBench, Hermes Index, Android Bench long-horizon,
Safety Index, AA-3D, AA-Robotics) through `fetchModelBenchmarkResults`, which
reads the same caches and matchers as the pages: every reasoning level of the
family is listed with its place on the published leaderboard. The comparator
streams the same results for each compared model through
`fetchCompareBenchmarkResults`, and the `/benchmarks` hub reads every page's
leader and leaderboard size through `fetchBenchmarkHub`, from the summaries the
pages themselves show; neither has a cache of its own.

AA-3D reads the same `initialModels` array from Artificial Analysis's
`/evaluations/aa-3d` RSC response, keeping models with a positive `aa3dElo`, and
joins the 95% interval from the leaderboard element's `models` prop by AA id;
an interval published for a different Elo is dropped. The reference model AA
fixes at 1,000 has a zero-width interval and is shown as the reference. Cost
and output tokens per scene reuse the FrontierCode formulas
(`lib/aa-eval-cost.ts`) over the 55 tasks, which reproduces the live AA page;
the launch article's figures for "Default Fallback" Claude configurations also
price fallback-served turns and are not reproduced. The median turn count comes
from `aa3dBreakdown.turns.p50`. Rows join the catalogue as FrontierCode's do.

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
keeping a model's best host when AA measured several.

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
and points to them from the pool, so they are joined back by slug; a row whose
scores cannot be sourced is dropped. Elos can be negative. Trait labels and
definitions sit in a record that follows text rows on the same line, so they
are read from the payload text by brace matching; the trait-to-index grouping
comes from the page's index cards. AA publishes its eight personality indexes
for the charted models only, as a percentile rank across every model, so
BenchSift shows the per-trait Elos and does not recompute them. The selected
trait is kept in the URL (`trait`). AA publishes trait and index texts in
English only; `lib/aa-personality-fr.ts` translates them by id, and anything
new keeps its English text. Rows join the catalogue like FrontierCode.

All seven benchmark sources have a six-hour process cache, shared in-flight
requests, and a 30-second retry cooldown after failures. An unavailable source
is not cached as a successful empty response for six hours. These caches are not stored in Redis.

Comparison renders cached measurements immediately and loads supplementary
capabilities independently in the browser. A failed supplement preserves the
cached measurements. Only the current selection and up to 20 recent supplement
requests are retained by the comparison component. Catalogue directory pages
receive only their 48 displayed records. Unused route data becomes eligible for
collection after two minutes, or 30 seconds for unused preloads.

The comparison uses one responsive table with grouped views and URL-backed
selection. Only distinct numeric values with a known better direction receive
an advantage marker. Missing values remain missing; prices with different units
have separate rows. Unknown benchmark units remain raw values. Selection motion
uses the browser animation API, with cancellation and reduced-motion support;
navigation does not wait for a decorative exit animation.

Provider and agent logos use locally hosted Artificial Analysis assets first,
with Models.dev and bundled Lobe SVG fallbacks. Compound Devin Fusion configurations use the creator
mapping published by Artificial Analysis; unknown component creators stay
unassigned. Original logo artwork is preserved, including monochrome brands.
Source colours tint the surrounding tiles, with semantic accents on controls.
The latest three catalogue models appear together without a rotating carousel.

## Before publication

- Configure HTTPS at the proxy; verify the response headers on the public domain.
- Run `bun run test`, `bun run typecheck`, `bun run build`, and
  `bun install --frozen-lockfile` with Bun 1.3.14.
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
and only on `https://benchsift.nxtaigen.com`. Preview builds deliberately never
send analytics. There is no unconditional script, preconnect or SSR injection.
Refusal and acceptance have equal prominence and a 180-day lifetime. The footer
opens preferences; withdrawal reloads the page to unload active trackers.

Session replay and autocapture are controlled in the Rybbit dashboard, not by an
invented `data-disable-replay` attribute. The currently enabled capabilities are
disclosed in both languages. `data-replay-mask-all-inputs=true` explicitly masks
input values in replays, and the consent panel is excluded from replay. Confirm
retention and hosting in `privacy-readiness.md` before claiming legal readiness.
If collection purposes change, update both the disclosure and consent version.
