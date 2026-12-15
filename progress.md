# AutoForge: progress log

Handoff notes so a new chat can pick up the work. Read this first, then
`HOW_IT_WORKS_NOW.md` for how generation runs today. Update this file
whenever something here stops being true.

_Last updated: 2026-12-15_

## What AutoForge is

An AI app builder. A user describes an app, Claude generates a Next.js
codebase, the user previews it in the browser (WebContainer), then can "Go
Live" (Supabase, Clerk, Stripe and Vercel provisioning), sell it on the
marketplace, and get paid through Stripe Connect.

Stack: Next.js 16 / React 19, Prisma + Postgres, NextAuth, Anthropic SDK,
Trigger.dev v4, deployed on Vercel (Hobby plan).

## Where the work is

- Branch: `claude/nifty-euler-26k160`
- Pull request: https://github.com/MashKE254/autoforge/pull/48 (base `master`, open, not merged)
- Commits on the branch:
  1. `9d648d3` Unify app generation, fix the build, replace invented quality scores
  2. `f327764` Let the app build without runtime secrets
  3. `64d8bf9` Run the uptime cron daily so Vercel Hobby can deploy
  4. `866e9b3` Fail jobs whose dispatch fails; use real fees in the Stripe webhook
  5. `89243b4` Add progress.md handoff log
  6. `e27e764` Remove the unused `inngest` package (Vercel blocked the deploy over it)
  7. `a6792fa` Record the first successful Vercel deploy in progress.md
  8. `8cedacd` Fix Google/GitHub sign-in and sign-up (see "Sign-in" below)
  9. Let users bring their own Anthropic API key (see section 5)

**Two chats on one branch:** if another chat is still watching PR #48,
don't push to `claude/nifty-euler-26k160` from a second chat at the same
time. Either wait until #48 is merged and branch from `master`, or branch
off `claude/nifty-euler-26k160` under a new name.

## Done (PR #48)

### 1. Critical breakage
- **Model calls:** every Claude call used retired models. All calls now go
  through `src/lib/ai/claude.ts`.
  - Defaults: `claude-sonnet-5-5` for generation, `claude-haiku-5-5` for
    fast tasks. Override with `CLAUDE_GENERATION_MODEL` / `CLAUDE_FAST_MODEL`.
  - The helper always streams, sets an effort level, reads text blocks by
    type, and raises `ClaudeRefusalError` on refusals.
  - Server-side refusal fallback (`fallbacks: "default"`) is on for the
    generation model. Delete that line in `claude.ts` to turn it off.
- **Dependencies:**
  - `@anthropic-ai/sdk` 0.68 → 0.137. Deliberately below 1.0, which changes
    the API version.
  - next 16.0.11 and react 19.2.9 (security patches); `pg` added.
- **Type errors:** 164 → 0 (`npx tsc --noEmit`). `next build` passes, even
  with no environment variables set.
- **Vercel:** no deploy has succeeded since 2025-11-01. Two blockers, both
  fixed on this branch:
  - The Hobby plan rejects a cron that runs more than once a day.
    `/api/cron/monitor` now runs daily (`0 6 * * *`); on the Pro plan, set
    it back to `* * * * *`.
  - After a successful build, Vercel refused to deploy because the lockfile
    had `inngest` 3.46.0 (a known vulnerability). The platform never
    imported it; it only appears as text inside a generation prompt, so the
    package was removed.

### 2. One generation path
- **Flow:** `POST /api/generate` creates the job and returns its id at once.
  `runGenerationJob` (`src/lib/generation/run-job.ts`) does the work:
  through the Trigger.dev task `generate-app` when `TRIGGER_SECRET_KEY` is
  set, otherwise in-process after the response (300s limit).
- **Router:** `unifiedGenerator.generate()` is the only one. The
  recommender's generator type now reaches it.
- **Ownership:** `/generate/result/[jobId]` checks that the signed-in user
  owns the job. `/workspace/*` and `/job/*` redirect there.
- **Deleted:** duplicate generators, dead API routes, old pages and
  components, unused integration clients, and a broken WebContainer
  "snapshot" helper.

### 3. Honest quality
- **Removed:** the invented 0-100 scores and grades.
- **Added:** `src/lib/generation/quality-report.ts`, stored per job as
  `GenerationJob.qualityReport`. It holds measured checks, AI-review
  finding counts, and a not-measured list. It shows on the workspace's
  Quality tab.
- **Agent order:** the multi-agent edit passes now run in sequence; in
  parallel, the performance pass overwrote the other two passes' edits.

### 4. Sign-in and sign-up (Google and GitHub, NextAuth v4)
Sign-up is the first sign-in; there is no separate form.
- **Account creation could fail:** NextAuth passes every field of the
  provider's token response to Prisma, which rejects fields the `Account`
  table lacks (e.g. `refresh_token_expires_in`), showing
  `OAuthCreateAccount`. The adapter now keeps only known columns
  (`src/lib/auth/oauth.ts`).
- **Same email, two providers:** signing in with GitHub after signing up
  with Google (or the reverse) failed with `OAuthAccountNotLinked`. They now
  share one account, but only for verified addresses: Google's
  `email_verified` must be true, and GitHub's address comes from its verified
  list (the stock provider could use an unverified primary address).
- **Back to where you were:** the login page ignored `?callbackUrl=` and
  `newUser` sent every new user to `/dashboard`. Both now return to the page
  that asked for login (same-origin paths only), so `/recommend` keeps its
  generator choice and the pricing and share pages keep theirs.
- **Missing keys:** a provider whose client id/secret isn't set is no longer
  offered, and the login page shows only configured providers.
- **Provider settings (outside the code):** each provider only returns to
  callback URLs registered with it: `<site>/api/auth/callback/google` in the
  Google OAuth client, and one callback per GitHub OAuth app. On Vercel,
  NextAuth v4 uses the request's host, not `NEXTAUTH_URL`. Previews need
  their URL registered (Google allows several; GitHub needs a second OAuth
  app whose keys are set for the Preview environment only).

### 5. Bring your own Anthropic API key
- **What:** Settings → "Your Anthropic API Key". Generations and edits by a user
  with a saved key run on that key and are billed to their Anthropic account.
  Users without one use the platform key as before.
- **How:** `withAnthropicKey()` in `src/lib/ai/claude.ts` (AsyncLocalStorage), so
  none of the ~20 Claude call sites changed. Storage is in `src/lib/ai/user-key.ts`:
  `IntegrationCredential` with `integrationId: "anthropic"`, encrypted, no migration.
  The API is `src/app/api/user/anthropic-key/route.ts`, which checks a key with a
  free `models.list` call before saving it.
- **Rules:** a rejected or out-of-credit user key fails the job with that reason
  and never falls back to the platform key. Recommendations and the
  published-app AI proxy always use the platform key.
- **Needs `ENCRYPTION_KEY`** on Vercel (Production and Preview); without it,
  saving a key returns 503.
- **Not offered: subscription login.** Users asked to use their Claude Code or Codex
  subscription instead of a key. Anthropic doesn't allow third-party products to
  offer Claude.ai login or subscription usage without approval; check OpenAI's
  terms before building anything on ChatGPT login. It would also mean storing
  users' login tokens.
- Settings' fake OpenAI key field and the fake "Save Changes" for the display
  name were removed: neither did anything.

### Review follow-ups (Codex, all fixed and resolved)
- A failed Trigger.dev dispatch now marks the job `FAILED` instead of
  leaving it `RUNNING`.
- The Stripe webhook uses the creator's plan fee and the estimated Stripe
  fee (`calculateNetAmount`).

## Open: PR #48
- **Vercel:** the preview for `e27e764` deployed successfully on
  2026-12-15, the first successful Vercel deploy since 2025-11-01. The PR
  is mergeable with all checks green. Nothing has been clicked through on
  the preview yet.
- **Database risk:** the `build` script runs `prisma migrate deploy` first,
  and Vercel's preview builds use the same Neon database (`neondb`). That
  is how `20261215000000_add_quality_report` got applied: the preview log
  reports "No pending migrations". The change only adds a nullable column,
  so code on `master` still works, but any future migration on any branch
  will hit that database as soon as its preview builds. Consider a separate
  preview database, or moving `migrate deploy` out of `build`.
- **Slow installs:** a Vercel build takes about 13 minutes, nearly all of
  it `npm install`. The Next.js build itself takes about a minute.
  `puppeteer` (downloads Chromium) and `playwright` are the heaviest
  dependencies; only `/api/screenshots/generate` uses Puppeteer.
- **Not run:** a real end-to-end generation (no API key or database in the
  dev environment).

## Local setup notes
- Start from this branch, not `master`, until PR #48 merges.
- If `npm ci` drops its connection (`ECONNRESET`), skip Puppeteer's
  Chromium download (`PUPPETEER_SKIP_DOWNLOAD=true`) and retry with
  `--fetch-retries=5`.
- Node 20.9 or newer is required (Next 16).

## Backlog (found in the audit, not started)

Highest value first:

1. **Long generations time out without Trigger.dev.** In-process jobs get
   300s; multi-agent runs need longer. Set up Trigger.dev
   (`TRIGGER_SECRET_KEY`) or limit multi-agent use.
2. **Multi-agent cost.** It makes one or more model calls per component
   file per agent. Measure cost per job before keeping it on by default
   (`SKIP_QUALITY_CHECKS=true` turns it off).
3. **Marketplace magic-link login doesn't sign the buyer in**
   (`src/app/apps/auth/magic/route.ts` has a TODO). Buyers can't reach what
   they paid for.
4. **`/api/creations/[id]/update`** shows the model only the first 500
   characters of up to 10 files, then asks for complete file contents, so
   it can overwrite files with guesses.
5. **`/api/cron/monitor` and `/api/cron/cleanup` are open if `CRON_SECRET`
   is unset.**
6. **The generation cache is in memory** (`src/lib/generation-cache.ts`).
   It isn't shared between serverless instances or the Trigger.dev worker,
   and it is keyed by prompt across all users.
7. **Missing pages:** `/privacy`, `/terms`, `/docs` and `/contact` are
   linked but don't exist. The legal pages need real text from the owner.
8. **Conflicting COEP headers:** `vercel.json` sets `require-corp`;
   `next.config.ts` sets `credentialless`.
9. **Unwired features:** shareable preview links (`/api/preview/create`,
   `/preview/[previewId]`) and `ShareButton` exist but nothing links to
   them.
10. **Marketplace pages show claims no creator made:** generic "What's
    included" features and a "30-day money-back guarantee"
    (`src/app/marketplace/[slug]/page.tsx`).
11. **`npm audit`** reports 188 vulnerable packages.
12. **Lint:** `npm run lint` (`eslint src`) reports pre-existing errors.
13. **Old notes:** most root `*.md` files are session notes from earlier
    work, and several are marked historical. Consider moving them to
    `docs/archive/`.

## How to check your work
```bash
npx tsc --noEmit
```
```bash
npx vitest run
```
```bash
npx next build
```
- `npx tsc --noEmit` must report 0 errors.
- `npx vitest run` should show 22 tests passing (`src/**/__tests__`).
- `npx next build` must pass with no environment variables set.

## Repo conventions
- **Trigger.dev:** v4 only. Import from `@trigger.dev/sdk`, never
  `@trigger.dev/sdk/v3` or `client.defineJob` (see `AGENTS.md`).
- **Claude calls:** go through `src/lib/ai/claude.ts`
  (`generateText` / `streamMessage`). Don't send `temperature`, and don't
  read `content[0]`.
- **Clients that need API keys:** build them on first use
  (`src/lib/lazy-singleton.ts`), so builds work without secrets.
