# How generation works now

## The one path

```
/ or /dashboard ─┐
/recommend ──────┼─> /generate?prompt=…[&generator=…]
/create ─────────┘          │
                            ▼
                 POST /api/generate              creates a GenerationJob (RUNNING),
                            │                    returns { jobId } at once
          ┌─────────────────┴──────────────────┐
  TRIGGER_SECRET_KEY set               not set
  Trigger.dev task "generate-app"      after() in the same Next.js process
  (src/trigger/index.ts)               (limited by the route's maxDuration)
          └─────────────────┬──────────────────┘
                            ▼
               runGenerationJob()  src/lib/generation/run-job.ts
                 1. unifiedGenerator.generate(prompt, { mode, generatorType })
                 2. buildQualityReport(files, aiReview)
                 3. store files, qualityReport, status COMPLETED / FAILED
                            │
                            ▼
   /generate/progress/[jobId]  (polls /api/generation/[jobId]/progress)
                            │
                            ▼
   /generate/result/[jobId]    AI workspace (owner only); tabs: Preview, Code,
                               Terminal, Quality
```

`/workspace/[jobId]` and `/job/[jobId]` redirect to `/generate/result/[jobId]`.

## Which generator runs

`unifiedGenerator.generate()` in `src/lib/generation/unified-generator.ts`:

1. A recommender `generatorType` of `saas`, `workflow`, `agent` or `api` goes to that
   specialist generator.
2. Otherwise the mode decides. `AUTO` asks the classifier (`mode-classifier.ts`,
   fast model) and falls back to keyword rules.
   - `PREVIEW`: one Bolt pass, mock data, runs in WebContainer.
   - `PERSONAL`: personal-tool generator (localStorage, no auth).
   - `SINGLE_USER` / `SAAS`: integration modules, then one Bolt pass, or the
     multi-agent orchestrator for complex prompts or `generatorType: orchestrated`.

The multi-agent orchestrator makes one or more model calls per component file per agent,
so it costs far more than a single pass. Set `SKIP_QUALITY_CHECKS=true` to always use
the single pass.

## Models

All model calls go through `src/lib/ai/claude.ts`.

| Tier | Default | Override | Used for |
|---|---|---|---|
| generation | `claude-sonnet-5-5` | `CLAUDE_GENERATION_MODEL` | code generation, agents, recommendations |
| fast | `claude-haiku-5-5` | `CLAUDE_FAST_MODEL` | mode classification, module analysis, support triage |

Requests stream and set an explicit effort level. Requests on Sonnet 5.5 opt into
server-side refusal fallback (`fallbacks: "default"`); a refusal that remains is raised
as `ClaudeRefusalError`.

### Users' own API keys
A user can save their own Anthropic API key in Settings
(`/api/user/anthropic-key`, stored encrypted with `ENCRYPTION_KEY` in
`IntegrationCredential`). Generation jobs (`run-job.ts`) and creation edits then
run inside `withAnthropicKey()`, so every Claude call in that work is billed to the
user's key. If their key is rejected or out of credit, the job fails with that reason;
it never falls back to the platform key. Everything else (recommendations, the
published-app AI proxy) stays on `ANTHROPIC_API_KEY`.

Logging in with a Claude or ChatGPT subscription (Claude Code, Codex) is not
offered: Anthropic doesn't allow third-party products to offer Claude.ai login or
subscription usage without approval.

## Quality report

There is no 0-100 score or grade. The old ones were not measured: "test coverage" was
test files divided by source files, the "Lighthouse score" was 70 plus 5 per
optimization, and failed accessibility fixes were assumed to reach 95.

`src/lib/generation/quality-report.ts` stores, per job (`GenerationJob.qualityReport`):

- **measured**: validator errors and warnings (syntax, completeness, Next.js,
  dependencies, imports), placeholder markers (TODO, FIXME, "not implemented"), and
  how many source files have a matching test file. Tests are not run.
- **aiReview** (multi-agent runs only): counts of what the review agents reported and
  how many files they rewrote. These are the model's findings, not verified facts.
- **notMeasured**: build, test results and coverage, Lighthouse, an accessibility
  audit, security beyond the checks above.

The workspace shows it on the Quality tab.
