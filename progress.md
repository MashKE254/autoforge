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
  9. `5288881` Let users bring their own Anthropic API key (see section 5)
  10. Record the Vercel pause and the local redesign in progress.md

**Two places on one branch:** the owner's local redesign starts from this
branch (see "Next: frontend redesign"). If another chat is still watching PR #48,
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
- **Vercel is paused** (turned off in the Vercel dashboard by the owner while
  AutoForge is in development), so the PR gets no Vercel checks.
  - Last successful preview: `8cedacd` (sign-in fixes). BYOK (`5288881`) was
    never built on Vercel.
  - Before turning deploys back on:
    - set `ENCRYPTION_KEY` (Production and Preview)
    - register the OAuth callback URLs (section 4)
    - deal with the database risk below
- **Database risk:** the `build` script runs `prisma migrate deploy` first,
  and Vercel's preview builds used the same Neon database (`neondb`). That
  is how `20261215000000_add_quality_report` got applied: the preview log
  reports "No pending migrations". The change only adds a nullable column,
  so code on `master` still works. Once deploys resume, any migration on any
  branch would hit that database as soon as its preview builds. Use a
  separate preview database, or move `migrate deploy` out of `build`.
- **Slow installs:** a Vercel build takes about 13 minutes, nearly all of
  it `npm install`. The Next.js build itself takes about a minute.
  `puppeteer` (downloads Chromium) and `playwright` are the heaviest
  dependencies; only `/api/screenshots/generate` uses Puppeteer.
- **Not run:** a real end-to-end generation or sign-in. The local setup below
  is the first place to try them.
- **Merging** is the owner's call; the PR stays open until then.

## Local development
1. **Code:** work from `claude/nifty-euler-26k160` until PR #48 merges, then
   from `master`.
2. **Install:** run `npm ci`. Node 20.9 or newer is required (Next 16).
   On a slow or filtered network (`ECONNRESET`):
   - Skip Puppeteer's Chromium download: `PUPPETEER_SKIP_DOWNLOAD=true`. It
     is only needed for `/api/screenshots/generate`.
   - Make npm more patient:
     `npm config set maxsockets 4`, `fetch-timeout 600000`, `fetch-retries 5`.
   - Then retry. Downloads already done stay in npm's cache.
3. **Database:** create a Neon branch (e.g. `dev`) instead of using the live
   `neondb`. Use its pooled connection string for `DATABASE_URL` and its
   direct one for `DATABASE_DIRECT_URL`.
4. **`.env`:** copy it from `.env.example`.
   - Set `NEXTAUTH_URL=http://localhost:3000`.
   - Set `NEXTAUTH_SECRET` and `ENCRYPTION_KEY` to random 32-byte hex:
     `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
   - Fill in `ANTHROPIC_API_KEY`, `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
   - Placeholders such as `your-google-client-id` now count as not set
     (`hasOAuthCredentials` in `src/lib/auth/oauth.ts`), so that provider's
     button is hidden. Before this, Google answered the placeholder with
     `Error 401: invalid_client`. With no real Google or GitHub values, the
     login page says sign-in isn't available.
5. **Google:** add `http://localhost:3000/api/auth/callback/google` to the
   OAuth client's authorized redirect URIs.
6. **Run:** `npx prisma generate`, then `npx prisma migrate deploy`, then
   `npm run dev`.

## Next: frontend redesign (owner, locally)
The owner is redesigning the frontend on a local branch, `redesign/frontend`,
made from `claude/nifty-euler-26k160`. If PR #48 merges first, rebase it onto
`master`.

- **Stack:**
  - Next.js 16 App Router (Turbopack), React 19
  - Tailwind v4 via `@tailwindcss/postcss`, tokens in `src/app/globals.css`
  - shadcn/ui `new-york` (`components.json`, primitives in `src/components/ui/`,
    built on Radix)
  - lucide icons, Inter via `next/font` (`src/app/layout.tsx`), `next-themes`
  - `src/components/cosmic-background.tsx` for the current backdrop
- **Pages** (`src/app/`): `/`, `/login`, `/dashboard/*`, `/generate`,
  `/generate/progress/[jobId]`, `/generate/result/[jobId]` (the workspace,
  `src/components/ai-workspace.tsx`), `/create`, `/recommend`,
  `/marketplace/*`, `/pricing`, `/settings/*`, `/share/*`, `/trending`,
  `/projects`, `/partners`, `/portal`.
- **Behavior to keep:**
  - **Login:** show only the providers `getProviders()` returns, and send
    users back with `safeCallbackUrl` (`src/lib/auth/oauth.ts`).
  - **Settings:** keep the Anthropic API key form and its API,
    `/api/user/anthropic-key`.
  - **Workspace:** keep the Quality tab
    (`src/components/quality-report-panel.tsx`). Show measured checks only;
    no invented scores or grades.
  - **Build:** any page using `useSearchParams` needs a `<Suspense>`
    boundary, or `next build` fails.
- **Rule:** change how pages look and are arranged, not API routes or
  `src/lib`. Put behavior changes in their own commits.
- **Could add:** the missing `/privacy`, `/terms`, `/docs` and `/contact`
  pages (backlog item 7). Every page links to them.

### Redesign status (2026-12-15)
- **Look:** quiet and typographic. Warm paper (light) and near-black (dark)
  themes via `next-themes` (`defaultTheme="system"`). One accent, `ember`,
  used sparingly; `sky`, `mint`, `sun`, `danger` only for status. No
  gradients, glows, blurred blobs, purple, emoji or decorative icons. Do not
  bring them back.
- **Use tokens, never raw colours** (`src/app/globals.css`): `bg-canvas` /
  `bg-surface` / `bg-surface-2` / `bg-sunken`, `text-ink` / `text-ink-2..4`,
  `border-line` / `border-line-strong`. Code panels stay dark in both themes.
- **Icons:** only functional ones (spinner, menu/close, chevrons, copy/check,
  search, file tree, send). Buttons say what they do in words.
- **Fonts:** Geist (sans), Geist Mono, Instrument Serif (italic, for one
  accent word in a headline, at most).
- **Shared pieces:** `src/components/brand/` (logo mask of `/BASED IN.png`,
  segmented Auto/Light/Dark toggle, footer). The landing-page cursor
  animations are plain classes in `globals.css` (`.cursor-a/b/c`): Tailwind's
  `@theme` keyframes are dropped when no utility uses them.
- **Hand-designed:** landing, login, header, footer, pricing, marketplace
  hero, and (second round) the build screen, the dashboard, My apps, the
  workspace, app details, earnings, billing, projects and settings. Other pages were cleaned up
  mechanically and still need their own pass.
- **Build screen** (`src/components/build/`): `/generate` and
  `/generate/progress/[jobId]` render the same `BuildScreen`, without the
  site header and footer. The sketch board is an illustration, labelled as
  one; the stage list is paced by elapsed time because the generator doesn't
  report its phases yet. What's real: status, elapsed time, the prompt, and
  the file list (the progress API now returns `prompt` and `files`). Reporting
  real phases would mean saving the generator's `onProgress` messages on the
  job.
- **`MiniSketch`** gives dashboard and My apps cards a thumbnail when a job
  has no screenshot.
- **Workspace** (`src/components/ai-workspace.tsx`, pieces in
  `src/components/workspace/`): one top bar (app name, Sandbox/Live/Free
  preview chip, Preview/Code/Quality/Console, one primary action), the
  assistant on the left, and the preview in a desktop/tablet/phone frame.
  **The assistant chat now works** (it had no handler before): it calls
  `POST /api/creations/[id]/update`, which now also returns each changed
  file's `content`, so the editor and the running sandbox pick up the change
  and the changed files are marked in the tree. The result page passes the
  job's `prompt` to show as the brief. Go live and Upgrade dialogs were
  rewritten in `workspace/`; Deploy and Monetize modals are unchanged.
  Checked in a browser with sample files and a stubbed update API, not with a
  real job.
- The global focus ring lives in `@layer base` so components can replace it.
- **Not checked in a browser with real data** (need a signed-in session):
  dashboard/*, projects, create, portal, generate/progress, the workspace.
  The build screen, dashboard, My apps and workspace were checked with
  sample data on temporary pages (since deleted).
- **Account pages** share `src/components/account/billing-panels.tsx`
  (`PlanPanel`, `PayoutPanel`, `Panel`, `Pill`, `Facts`). `/dashboard/billing`
  shows both panels; `/settings/billing` (Plan) and `/settings/monetization`
  (Payouts) show one each. Removed invented content: the hard-coded
  Starter/Pro plan cards and dead Upgrade button on `/settings/billing`, the
  fake "Connect with Stripe" toggle and pricing default on
  `/settings/monetization`, "+12% vs last month" and the unverified payout
  rules (Fridays, $10 minimum, flat 8%) on earnings, and the "automatically
  redeploys" claim on app details (redeploy is still a TODO in the update
  route). The Stripe Connect country is still hard-coded (`AE`) in
  `billing-panels.tsx`.
- App details links to files with `/generate/result/[id]?file=path`, which
  opens the workspace's Code view on that file.
- **Open content issues:** the partners page shows stats and testimonials
  that look made up ($2.4M+ paid, 2,400+ partners); the footer links to
  `/docs`, `/contact`, `/privacy`, `/terms`, which don't exist yet.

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
