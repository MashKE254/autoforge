# Build engine v2: the plan

Status: **planning only, no code written.** Drafted 2026-12-16 on branch
`redesign/frontend`.

Decided so far:
- Generated apps are typechecked, built and tested on the **Trigger.dev
  worker**, before the user sees them.
- Generated apps start from **one Next.js template**. Auth, database,
  payments and AI are optional modules, added only when the app needs them.

Still open: see [Decisions needed](#decisions-needed) at the end.

---

## 1. The goal, and how we'll know we reached it

The goal is apps that are better than Lovable, Bolt and v0 output: better code,
UI and functionality. They use the same kind of models we do, so the model is not
where we win. We win on the system around it:

1. **We check our own work.** Every app is built, opened in a real browser,
   clicked through and looked at before the user sees it. Every failure goes back
   to the agent to fix.
2. **We start from a strong foundation.** A tuned template and design system,
   so the model spends its effort on product and design decisions, not
   boilerplate.
3. **We handle the second prompt well.** Edits get the same agent, the same
   checks and an undo history.
4. **We prove it.** The quality screen shows measured results, not claims.

"Better" has to be measured, so the benchmark (section 11) is part of the plan
from the start. The targets below are proposals. We fix the real numbers after the
Phase 0 baseline.

| Measure | Proposed target |
|---|---|
| Benchmark apps whose production build passes | ≥ 95% |
| Routes that load with no crash, console error or blank page | 100% of passing apps |
| User flows from the spec that work in a real browser | ≥ 90% |
| Serious accessibility violations (axe) | 0 |
| Visual review score (fixed rubric, blind) | Beats Lovable/Bolt on ≥ 60% of shared prompts |
| Median time to first preview | Set after Phase 0 (expect 3–8 min) |
| Cost per build | Set after Phase 0 |

---

## 2. What we're replacing (today's engine, in short)

Details are in `HOW_IT_WORKS_NOW.md`. What matters for this plan:

- **One 128k-token reply.** `bolt-generator.ts` asks Claude for the whole app as
  `<file>` tags in a single reply. If the reply is cut off, files are missing. Any
  error the regex validators catch fails the whole job. Nothing is repaired and
  nothing can resume.
- **The code never runs on our side.** The first time it runs is in the user's
  browser preview.
- **Seven generators** (`bolt`, `saas`, `workflow`, `agent`, `api`, `personal`,
  `dynamic-module`) with about 6,000 lines of overlapping prompt text. Three
  routing layers choose between them: keyword rules, an AI classifier and a
  complexity score.
- **A multi-agent mode that rewrites code after it's written.** Nine agents see
  truncated slices (for example 10 files at 2,000 characters each) and can break
  working code. What they report is the model's opinion, not a checked result.
- **Fake progress.** The build screen is paced by a timer.
- **Blind edits.** `/api/creations/[id]/update` shows the model 500 characters
  of up to 10 files, then asks for whole files back.
- **A cache that crosses users.** `generation-cache.ts` is in memory, keyed by
  prompt text for everyone, so one user can be served another user's build.

---

## 3. Architecture

```
POST /api/generate ──> GenerationJob (QUEUED, engineVersion "v2")
                         │
                         ▼
          Trigger.dev task "build-app"  (machine large-1x, maxDuration 3600)
                         │
   ┌─────────────────────┼──────────────────────────────────────────────┐
   │ 1. Spec       one structured-output call → spec JSON, shown live    │
   │               (optional: wait for the user to approve or edit it)   │
   │ 2. Scaffold   copy the template into a work dir (node_modules are   │
   │               already in the image)                                 │
   │ 3. Build      agent loop with file + check tools; every file write  │
   │               is saved and becomes a build event                    │
   │ 4. Verify     the harness runs the check ladder; failures go back   │
   │               to the agent, within limits                           │
   │ 5. Review     screenshots → a separate review call → fixes          │
   │ 6. Finish     final files, checkpoint #1, quality report, COMPLETED │
   └─────────────────────────────────────────────────────────────────────┘
                         │
     BuildEvent rows ──> /api/generation/[jobId]/events ──> build screen (live)

Edits: Trigger.dev task "edit-app" restores the files, runs the same agent
with the request, runs the checks the change needs, saves a new checkpoint.
```

`runGenerationJob` stays the single entry point (`src/lib/generation/run-job.ts`)
but calls the v2 engine. The old path stays selectable with
`BUILD_ENGINE=v1` until Phase 6 removes it.

**Trigger.dev becomes required for builds.** Locally, `npx trigger.dev dev`
runs tasks on your machine. The in-process `after()` fallback in
`/api/generate` can't run a 3–8 minute build, so v2 removes it and the route
returns a clear error when `TRIGGER_SECRET_KEY` is missing.

---

## 4. The work environment on the Trigger.dev worker

Each build runs in its own directory inside Trigger.dev's per-run container.

- **Image.** Build the template and its `node_modules` into the Trigger.dev
  image with a custom build extension: `additionalFiles` for the template, plus a
  layer that runs `npm ci` on it. Each build then copies the template instead of
  installing it. Network installs are only for packages the agent adds.
- **Playwright.** Add the `playwright` build extension (`chromium`) for the
  browser checks and screenshots.
- **Machine.** Start at `large-1x` (4 vCPU, 8 GB) because `next build` is heavy.
  Phase 0 measures whether `medium-2x` is enough.
- **Command rules.** Every command the harness runs:
  - has a timeout;
  - kills the whole process tree when it ends;
  - runs with a clean environment that holds **none** of the platform's secrets
    (no `DATABASE_URL`, `ANTHROPIC_API_KEY`, Stripe keys and so on);
  - installs packages with `--ignore-scripts`.
- **Adding packages.** Only through the `add_dependency` tool. It checks the
  package exists on npm, checks it against a small denylist, pins the version, and
  records the change as an event.
- **Storing files.** Every file the agent writes is upserted into `GeneratedFile`
  (batched about once a second), so the workspace and the build screen always
  show the latest state and a crashed run keeps its work.

---

## 5. The template: "forge-base"

This lives in the repo at `templates/forge-base/` and is a real Next.js app that
builds and passes its own checks on its own.

**Stack**
- Next.js. The version is pinned to one that boots well in the WebContainer
  preview; a Phase 0 spike decides which.
- TypeScript strict, Tailwind v4, ESLint with `jsx-a11y`.
- `react-hook-form` + `zod` for forms, `recharts` for charts, `lucide-react`
  icons (used sparingly).

**Component kit.** About 25 components we own (shadcn-style): button, input,
select, textarea, checkbox, switch, dialog, sheet, dropdown, tabs, table, data
table with sort/filter/paginate, card, badge, toast, tooltip, empty state,
skeleton, stat, page header, sidebar shell, top-nav shell, form field, date
picker and command menu. Every component handles loading, empty, error and
disabled states, plus keyboard use and focus.

**Design directions.** Five or six named sets, each with design tokens, a
typography pairing, a density setting and component variants. Examples:
- *Editorial*: serif display, generous whitespace;
- *Precise*: Linear-like, dense, monochrome with one accent;
- *Soft*: rounded, warm neutrals;
- *Bold*: high contrast, big type;
- *Utility*: compact, data-first.

The spec picks one direction and an accent colour. All directions follow the
same "no AI look" rules: no purple gradients by default, no emoji as icons, no
glassmorphism everywhere, no lorem ipsum, and real-looking sample data.

**App shells.** Sidebar app, top-nav app, marketing site + app, and
single-screen tool.

**Optional modules.** Each module is a folder plus an environment-variable
contract. The contract matches what go-live already provisions
(`src/lib/infrastructure/provisioning-service.ts` → `buildEnvVars`).

| Module | With keys (live) | Without keys (preview) |
|---|---|---|
| `data` | Supabase Postgres | Local adapter (in-memory or local storage) with the same repository interface |
| `auth` | Clerk | A signed-in demo user, with a banner |
| `payments` | Stripe | Checkout shows a "test mode" notice |
| `ai` | Anthropic SDK route | Canned replies, with a notice |

This is the key product property: **every app runs in the preview with zero
keys, and goes live with real services without code changes.** The schema is
defined once (zod plus a SQL migration), and both adapters use it.

**Guide files for the agent.** These are what the agent reads in place of
today's 6,000 lines of prompt.
- `FORGE.md`: conventions, the component catalogue, design rules, the module
  contracts, and what "done" means.
- `recipes/*.md`: one file each for AI chat apps, workflow engines, bots,
  dashboards, CRUD admin and booking. They are distilled from the useful parts of
  `ai-systems-patterns.ts` and `production-patterns.ts`. The agent sees a
  one-line description of each recipe and opens the full file only when the spec
  needs it.

**Template checks.** `npm run check` runs `tsc --noEmit`, ESLint and
`next build`. `e2e/` holds the route crawler and flow-test helpers that the
harness uses.

---

## 6. The agent

### Where the loop runs
We host the loop on the **Messages API**, inside the Trigger.dev task, with a
loop we write ourselves.

- **Why not Managed Agents.** It is Anthropic's hosted loop and sandbox, in
  beta, and it bills session runtime on top of tokens. Agents there are stored per
  Anthropic organization, which clashes with Settings → "Your Anthropic API Key"
  (`withAnthropicKey`). We'd need an agent in every user's organization. We also
  already chose Trigger.dev to run the checks.
- **Why not the SDK's Tool Runner.** A loop we own lets us record every tool call
  as a build event and step in between turns to run checks.

### Models
Models are set in `src/lib/ai/claude.ts`, with new tiers `builder` and
`reviewer`.

- **Spec, build and visual review:** `claude-opus-5-5`, with effort set
  explicitly. Opus 5.5 defaults to `medium`; start the builder at `high` and let
  the benchmark decide.
- **Cheaper builder candidate:** `claude-sonnet-5-5`. Whether it holds quality is
  measured on the benchmark, and choosing it is your decision.
- **Small jobs** (app name, change summaries): `claude-haiku-5-5`.
- **List prices per million tokens (input/output), as of Nov 2026:** Opus 5.5
  $4/$20, Sonnet 5.5 $2/$10, Haiku 5.5 $0.10/$0.50.

### Request settings
- **Thinking.** Adaptive; on Opus 5.5 it can't be turned off. Set
  `display: "updates"` (beta `thinking-display-updates-2026-08-18`) so the
  agent's short progress notes between tool calls come back. They become the live
  narration on the build screen.
- **Refusal fallback.** Keep the server-side fallback `claude.ts` already sends
  (`fallbacks: "default"`).
- **Caching.**
  - `tools` and `system` (FORGE.md, the component catalogue, recipe
    descriptions) never change during a build, and get an explicit
    `cache_control` breakpoint.
  - Top-level automatic caching covers the growing conversation.
  - Nothing volatile (timestamps, job ids) goes in `system`.
  - Harness notices go in as mid-conversation `role: "system"` messages, so they
    don't break the cache.
- **Context.**
  - Context editing (`clear_tool_uses_20250919`, beta
    `context-management-2025-06-27`) clears old file views and check logs.
  - Compaction (`compact_20260112`, beta `compact-2026-01-12`) is a safety net
    for very long builds.
  - The harness only ever appends to the conversation and never rewrites it
    (newer models check this).
- **Budgets.**
  - A task budget (beta `task-budgets-2026-03-13`) lets the agent pace itself.
  - The harness enforces hard caps: maximum turns, wall-clock time, cost per
    build (computed from `usage`), and repair rounds per check.

### Tools
No raw shell in v1. Every action is a named tool the harness can limit, record
and show.

| Tool | What it does |
|---|---|
| `str_replace_based_edit_tool` (`text_editor_20250728`) | View, create, replace text in and insert into files. Anthropic-defined, so the model is trained on it. Limited to the work dir; template core files and the lockfile are protected. |
| `list_files`, `search_files` | Directory listing and grep. |
| `add_dependency` | See section 4. |
| `run_check` | `typecheck`, `lint`, `build`, `routes`, `flows`, `a11y`; returns trimmed, de-duplicated errors. |
| `screenshot` | Route plus viewport (desktop or phone), returned as an image. |
| `update_progress` | Marks spec items done; drives the progress on the build screen. |
| `finish` | Summary of what was built and any known gaps. |

Rules for the tools:
- Custom tools use `strict: true`.
- The newest models reject forcing a tool call, so we steer with
  `tool_choice: auto` and the prompt instead.
- Parallel tool calls are allowed; all results go back in one message.

### One agent, not nine
v1 is a single builder agent plus one separate review call (section 7, rung 5).
If the benchmark shows builds are too slow, Phase 4 can try sub-agents that build
pages in parallel.

---

## 7. The verification ladder

The harness runs each rung. Failures go back to the agent, with a cap on repair
rounds per rung. Every result is stored and shown in the Quality tab as a
**measured** result.

| Rung | Check | Fails on |
|---|---|---|
| 1. Static | `tsc --noEmit`, ESLint (with `jsx-a11y`), banned patterns | Type and lint errors, `TODO`, lorem ipsum, hard-coded secrets, imports of packages not installed |
| 2. Build | `next build` | Any build error |
| 3. Routes | `next start`, then Playwright visits every route in the spec plus links it finds, at desktop and phone sizes | Crashes, console errors, hydration errors, 4xx/5xx, blank pages, horizontal overflow on phone |
| 4. Flows | (a) Playwright tests the agent writes for each flow in the spec; (b) a harness crawler that clicks every button and link and submits every form with valid sample data | Failed steps, errors after a click, forms that do nothing |
| 5. Visual review | Screenshots of key screens → a separate Opus 5.5 call with a fresh context and a fixed rubric (hierarchy, spacing, type, consistency with the design direction, empty/loading/error states, phone layout, the "AI look" list), returning findings as structured output | Serious findings, which go to the builder; at most 2 rounds |
| 6. Accessibility | axe-core through Playwright | Serious or critical violations |

The flow tests in rung 4(a) are written by the same agent, so they could be
weak. That's why rungs 3, 4(b) and 6 are written by the harness and don't depend
on the agent.

**When a rung still fails after its repair rounds:**
- Rungs 1–2 (it doesn't build): the job fails, and the user sees the errors and
  can retry. The cost cap limits what that failure costs.
- Rungs 3–6: the job completes as **"Built with issues"**, and the Quality tab
  lists exactly what failed. We never claim a pass we didn't measure.

---

## 8. Spec step (replaces the modes, classifier and routers)

One structured-output call (`output_config.format` with a JSON schema) returns:

```
appName, oneLiner, audience,
designDirection + accent,
shell (sidebar | topnav | marketing+app | single),
pages[]    { route, purpose, sections[], states[] }
entities[] { name, fields[] { name, type, required } }
flows[]    { name, steps[] }        → become rung 4 tests
modules    { data, auth, payments, ai }
sampleData { per entity, realistic }
assumptions[], outOfScope[]
```

- `GenerationMode` comes from the modules (for example auth + payments → `SAAS`),
  so pricing, go-live and the dashboard keep working.
- `mode-classifier.ts`, `analyzePromptComplexity`, `determineMode` and the regex
  app-type hints in `bolt-generator.ts` are removed.
- **Optional approval.** The Trigger.dev task waits on `wait.forToken`; the
  build screen shows the spec with edit and approve buttons. See
  [Decisions needed](#decisions-needed).

---

## 9. Live progress

- **New table `BuildEvent`** with `jobId`, `seq`, `type`, `payload` (JSON) and
  `createdAt`. Types: `stage`, `spec`, `narration`, `file`, `check`,
  `screenshot`, `finding`, `usage`, `error`.
- **New endpoint** `GET /api/generation/[jobId]/events?after=<seq>`, which the
  build screen polls every second. The database is the record of what happened.
  Trigger.dev realtime (`@trigger.dev/react-hooks` is already installed) can
  replace polling later.
- **Screenshots** go to S3-compatible storage (`@aws-sdk/client-s3` is already a
  dependency). Thumbnails today are data URLs stored in the database, which won't
  scale to many screenshots per build. Which bucket to use is a decision.
- **The build screen** (`src/components/build/build-screen.tsx`) drops its timer
  and shows:
  - the spec card;
  - real stages;
  - the agent's narration;
  - files appearing;
  - checks ticking over;
  - screenshots as they're taken.

---

## 10. Edits v2 and checkpoints

- **New Trigger.dev task `edit-app`.** It restores the job's files into a fresh
  work dir and runs the builder agent with the request and the edit history. The
  agent has full read access to the project. It then runs the rungs the change
  needs: 1–3 always, 4 for files touched by a flow, 5 for UI changes.
- **New table `Checkpoint`** with `jobId`, `seq`, `message`, `createdAt`, and a
  file manifest of `path → contentHash`. A new content-addressed `FileBlob` table
  stores each distinct file version once. Undo means restoring a checkpoint.
- **`/api/creations/[id]/update`** starts `edit-app` and returns at once. The
  workspace assistant panel follows the same events as the build screen, then
  loads the changed files into the WebContainer preview, as it does today.

---

## 11. The benchmark: "forge-bench"

The benchmark is how "better than Lovable" stops being an opinion.

- **Prompts.** `bench/prompts.json` holds about 40 fixed prompts:
  - categories: tools, dashboards, CRM, booking, marketplace, SaaS with billing,
    AI chat app, content site, internal admin, workflow app;
  - every length, from vague one-liners to long specs.
- **Runner.** `bench/run.ts` triggers builds on a staging Trigger.dev
  environment and collects:
  - the pass rate of each rung;
  - time;
  - tokens and cost;
  - the visual score from a separate grader call with a fixed rubric.

  It writes a report you can compare between runs.
- **Competitors.** You run 10–15 of the same prompts in Lovable, Bolt and v0
  with your own accounts and save screenshots. They are graded blind with the same
  rubric, next to ours.
- **Gates.**
  - v2 becomes the default only when it beats v1 on the benchmark.
  - Every engine change after that must not reduce the score.
  - Model or effort changes are decided on these numbers.
- **Cost.** Every benchmark run spends real money. Phase 0 measures one build;
  then you set a budget per benchmark run.

---

## 12. Data model changes (Prisma)

| Change | Purpose |
|---|---|
| `GenerationJob.spec Json?` | The spec from section 8 |
| `GenerationJob.engineVersion String @default("v1")` | Which engine built it |
| `GenerationJob.costUsd Decimal?`, `tokensIn Int?`, `tokensOut Int?` | Measured cost per build |
| `JobStatus` gains `AWAITING_APPROVAL`, `COMPLETED_WITH_ISSUES` | Spec approval and honest results. The unused `BLUEPRINT_*` / `COMPOSING` / `TESTING` values can go in Phase 6 |
| New `BuildEvent` | Live progress (section 9) |
| New `Checkpoint`, `FileBlob` | Undo and edit history (section 10) |
| `qualityReport` | Same column; contents become rung results (section 7) |

`GeneratedFile` stays the current file set, so the workspace, download and
go-live keep reading it unchanged.

---

## 13. What gets removed (Phase 6, after v2 wins the benchmark)

Removed:
- `bolt-generator.ts`, `saas-generator.ts`, `workflow-generator.ts`,
  `agent-generator.ts`, `api-generator.ts`, `personal-tool-generator.ts`,
  `dynamic-module-generator.ts`, `integration-injector.ts`;
- `orchestrator/` and all of `agents/`;
- `mode-classifier.ts`;
- the complexity and routing code in `unified-generator.ts`;
- `validators/` (replaced by the real `tsc`, lint and build);
- `src/lib/generation-cache.ts` (the cross-user cache);
- `src/lib/templates/index.ts` (replaced by `templates/forge-base`);
- the in-process build fallback in `/api/generate`.

Kept and changed: `src/lib/ai/claude.ts` (new tiers, tool loop helper),
`run-job.ts`, `quality-report.ts`, `src/trigger/index.ts`, the workspace and the
build screen.

Docs to update: `HOW_IT_WORKS_NOW.md`, `progress.md`, and `ENGINE_PLAN.md`
(marked done).

---

## 14. Phases

Each phase ends with something you can look at, and the benchmark runs after
every phase from Phase 2 on.

| Phase | Work | Done when |
|---|---|---|
| **0. Spikes** | (a) Trigger.dev image with template, `node_modules` and Playwright; time copy, build and boot on `large-1x`. (b) Pick the Next.js version that boots well in the WebContainer preview. (c) A rough agent loop builds 3 sample prompts with file tools plus typecheck/build; measure turns, tokens, time and cost. | We have real time and cost numbers, and you decide go or no-go and the budgets |
| **1. Template & design system** | `templates/forge-base`, component kit, 5–6 design directions, app shells, modules with preview adapters, `FORGE.md`, recipes. Three sample apps built by hand on it. | The template passes `npm run check`; you sign off on how the sample apps look |
| **2. Engine core** | Spec step, agent loop and tools, rungs 1–2, file saving, `BuildEvent`, `engineVersion`, `BUILD_ENGINE` flag, benchmark runner and first 40 prompts. | v2 beats v1 on build pass rate in the benchmark |
| **3. Live build screen** | Events endpoint, the build screen on real events, spec card, optional approval (`wait.forToken`). | A real build is watchable from start to finish with no timer-paced stages left |
| **4. Full verification** | Rungs 3–6: route crawler, flow tests and crawler, axe, screenshots to storage, visual review loop, `COMPLETED_WITH_ISSUES`, new quality report. | Benchmark targets for routes, flows and accessibility are met or explained; first blind comparison with Lovable/Bolt |
| **5. Edits v2** | `edit-app` task, `Checkpoint`/`FileBlob`, undo in the workspace, assistant panel on events. | A 10-edit test script passes, with undo working at each step |
| **6. Remove v1** | Section 13 deletions, enum cleanup, docs. | `tsc`, `vitest` and `next build` pass; only one engine remains |

---

## 15. Risks

| Risk | Mitigation |
|---|---|
| Builds get slower (3–8 min) and cost more per build | Measured in Phase 0. Caps on time and cost per build. The live build screen makes the wait worth watching. Model and effort tuned on the benchmark |
| Trigger.dev becomes a hard dependency | `npx trigger.dev dev` for local work; a clear error when it isn't configured |
| Generated code runs on our worker | Trigger.dev's per-run container, a clean environment with no secrets, `--ignore-scripts`, timeouts, a package denylist. If apps grow riskier, move to a dedicated sandbox later |
| The preview (browser) and the checks (server) behave differently | Same template and version in both; the preview uses the local adapters by design |
| The agent writes weak tests | Rungs 3, 4(b) and 6 come from the harness, not the agent |
| Long conversations get expensive | Prompt caching, context editing, compaction, task budget, hard caps |
| Users on their own API key pay more per build | Show a typical cost per build in Settings once Phase 0 has numbers |
| Model refusals | The server-side fallback that's already on; failures reported clearly |
| npm registry outages | Template dependencies are already in the image; the agent's added packages retry, and a failure is reported |

---

## Decisions needed

1. **The old engine.** Replace it in one go, or keep it behind `BUILD_ENGINE=v1`
   until v2 wins the benchmark? This plan assumes the flag through Phases 2–5,
   then removal in Phase 6.
2. **Spec approval.** Always ask the user to approve, make it a toggle (off by
   default), or never ask?
3. **Builder model.** Opus 5.5 everywhere, or try Sonnet 5.5 for the build step
   if the benchmark shows it holds quality?
4. **Budgets.** Maximum cost and time per build, and per benchmark run. Best set
   after the Phase 0 numbers.
5. **Screenshot storage.** Which S3-compatible bucket (AWS S3, Cloudflare R2,
   Supabase Storage)?
6. **Preview data store.** In-memory/local storage (simplest) or an in-browser
   Postgres such as PGlite (closer to the live database, heavier)?
