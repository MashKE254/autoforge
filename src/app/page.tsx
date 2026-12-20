'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';

/* -------------------------------------------------------------------------- */
/*  Content                                                                   */
/* -------------------------------------------------------------------------- */

const EXAMPLES = [
  'A Discord moderation bot with auto-ban',
  'A crypto price tracker with alerts',
  'A SaaS CRM with team management',
  'A habit tracker with streaks',
];

const BUILD_STEPS = ['Read the prompt', 'Plan pages and data', 'Write components', 'Write API routes', 'Review and test'];

const FEATURES = [
  {
    title: 'Real code',
    body: 'A complete Next.js project: pages, components, data models and API routes. Read it, edit it, keep it.',
    detail: (
      <div className="space-y-1 font-mono text-xs text-ink-3">
        <p>app/page.tsx</p>
        <p>app/api/habits/route.ts</p>
        <p>lib/db.ts</p>
      </div>
    ),
  },
  {
    title: 'Live preview',
    body: 'The app runs in your browser while it is written, so you can click through it before you ship.',
    detail: <p className="font-mono text-xs text-ink-3">localhost:3000</p>,
  },
  {
    title: 'Measured checks',
    body: 'Every build reports what was actually checked: validation, placeholders left, tests, security findings.',
    detail: (
      <div className="grid grid-cols-2 gap-x-6 gap-y-1 font-mono text-xs">
        <span className="text-ink-3">Validation errors</span>
        <span className="text-ink">0</span>
        <span className="text-ink-3">Test files</span>
        <span className="text-ink">6</span>
      </div>
    ),
  },
  {
    title: 'One-click deploy',
    body: 'Push to Vercel and get a URL you can share the same minute.',
    detail: <p className="font-mono text-xs text-ink-3">habits-4f2a.vercel.app</p>,
  },
  {
    title: 'Sell what you make',
    body: 'List an app in the marketplace and get paid through Stripe Connect.',
    detail: <p className="font-mono text-xs text-ink-3">$19 · one-time</p>,
  },
  {
    title: 'Your own key',
    body: 'Add your Anthropic API key in Settings and generate on your own account.',
    detail: <p className="font-mono text-xs text-ink-3">sk-ant-••••••••3f9c</p>,
  },
];

/* -------------------------------------------------------------------------- */
/*  Pieces                                                                    */
/* -------------------------------------------------------------------------- */

function useTypewriter(lines: string[], active: boolean) {
  const [text, setText] = useState('');
  const [i, setI] = useState(0);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!active) return;
    const current = lines[i];
    const t = setTimeout(
      () => {
        if (!deleting) {
          if (text.length < current.length) setText(current.slice(0, text.length + 1));
          else setTimeout(() => setDeleting(true), 1800);
        } else if (text.length > 0) {
          setText(text.slice(0, -1));
        } else {
          setDeleting(false);
          setI((i + 1) % lines.length);
        }
      },
      deleting ? 20 : 45,
    );
    return () => clearTimeout(t);
  }, [text, deleting, i, lines, active]);

  return text;
}

/** A collaborator cursor, drawn rather than an icon. */
function Cursor({ name, color, className }: { name: string; color: string; className: string }) {
  return (
    <div className={cn('pointer-events-none absolute left-0 top-0 z-20 hidden md:block', className)}>
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
        <path d="M1 1L6.8 15L8.9 8.9L15 6.8L1 1Z" fill={color} stroke="white" strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
      <span className="ml-3 inline-block rounded-md px-1.5 py-0.5 text-[11px] font-medium text-white" style={{ backgroundColor: color }}>
        {name}
      </span>
    </div>
  );
}

function StatusDot({ state }: { state: 'done' | 'active' | 'todo' }) {
  return (
    <span
      className={cn(
        'size-2 shrink-0 rounded-full',
        state === 'done' && 'bg-ink',
        state === 'active' && 'animate-pulse bg-ember',
        state === 'todo' && 'border border-line-strong',
      )}
    />
  );
}

/** The build, shown as a shared canvas: log on the left, the app on the right. */
function BuildCanvas() {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setStep((s) => (s + 1) % (BUILD_STEPS.length + 2)), 1600);
    return () => clearInterval(id);
  }, []);

  const built = (n: number) => step >= n;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-lift)]">
      <div className="flex items-center justify-between border-b border-line px-5 py-3">
        <span className="font-mono text-xs text-ink-3">habit-tracker</span>
        <span className="font-mono text-xs text-ink-4">
          {step < BUILD_STEPS.length ? `step ${step + 1} of ${BUILD_STEPS.length}` : 'ready'}
        </span>
      </div>

      <div className="grid lg:grid-cols-[240px_1fr]">
        {/* Build log */}
        <div className="border-b border-line p-5 lg:border-b-0 lg:border-r">
          <ul className="space-y-3">
            {BUILD_STEPS.map((s, i) => (
              <li key={s} className={cn('flex items-center gap-3 text-[13px] transition-colors', i <= step ? 'text-ink' : 'text-ink-4')}>
                <StatusDot state={i < step ? 'done' : i === step ? 'active' : 'todo'} />
                {s}
              </li>
            ))}
          </ul>
          <pre className="mt-6 !p-3 font-mono text-[11px] leading-relaxed">
            <span className="text-[#ff8a5c]">export function</span> Streak() {'{\n'}
            {'  '}const days = useHabits();{'\n'}
            {'  '}<span className="text-[#ff8a5c]">return</span> {'<Ring />'}
            <span className="animate-blink">▍</span>
            {'\n}'}
          </pre>
        </div>

        {/* The app taking shape */}
        <div className="relative bg-canvas p-5">
          <div className={cn('rounded-xl p-5 transition-colors duration-700', built(2) ? 'bg-ink text-canvas' : 'bg-surface-2')}>
            {built(2) ? (
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-xs opacity-60">This week</p>
                  <p className="mt-1 text-3xl font-semibold tracking-tight">12-day streak</p>
                </div>
                <p className="font-mono text-sm opacity-60">{built(3) ? '86%' : '—'}</p>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="skeleton h-3 w-20" />
                <div className="skeleton h-7 w-44" />
              </div>
            )}
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {['Read 20 pages', 'Run 5k', 'Drink water'].map((h, i) => (
              <div
                key={h}
                className={cn('rounded-xl border border-line bg-surface p-4 transition-opacity duration-500', built(3) ? 'opacity-100' : 'opacity-50')}
                style={{ transitionDelay: `${i * 100}ms` }}
              >
                {built(3) ? (
                  <>
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-[13px] font-medium text-ink">{h}</span>
                      <span className={cn('size-3.5 rounded-[4px] border transition-colors', built(4) && i !== 1 ? 'border-ember bg-ember' : 'border-line-strong')} />
                    </div>
                    <div className="flex gap-1">
                      {Array.from({ length: 7 }).map((_, d) => (
                        <span key={d} className={cn('h-4 flex-1 rounded-[3px]', (d + i) % 3 === 0 ? 'bg-surface-2' : 'bg-ink/80')} />
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="space-y-2">
                    <div className="skeleton h-3 w-20" />
                    <div className="skeleton h-4 w-full" />
                  </div>
                )}
              </div>
            ))}
          </div>

          <div
            className={cn(
              'absolute bottom-5 right-5 w-48 rotate-[1.5deg] rounded-md bg-[#fde68a] p-3 text-xs leading-snug text-[#3b2f00] shadow-[var(--shadow-soft)] transition-all duration-500',
              step >= BUILD_STEPS.length ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0',
            )}
          >
            <span className="font-semibold">Reviewer</span> — no TODOs or placeholders left.
          </div>
        </div>
      </div>

      <Cursor name="Architect" color="var(--sky)" className="cursor-a" />
      <Cursor name="Reviewer" color="var(--ember)" className="cursor-b" />
      <Cursor name="Tester" color="var(--mint)" className="cursor-c" />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function LandingPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const [prompt, setPrompt] = useState('');
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const placeholder = useTypewriter(EXAMPLES, !prompt && !focused);

  const handleGenerate = () => {
    if (!prompt.trim()) return;
    if (session) {
      router.push(`/generate?prompt=${encodeURIComponent(prompt)}`);
    } else {
      router.push('/login');
    }
  };

  return (
    <main>
      {/* Hero */}
      <section className="px-6 pb-24 pt-20 sm:pt-28">
        <div className="mx-auto max-w-6xl">
          <p className="text-[13px] text-ink-3">
            <Link href="/settings" className="underline decoration-line-strong underline-offset-4 hover:text-ink hover:decoration-ink">
              New: bring your own Anthropic key
            </Link>
          </p>

          <h1 className="mt-6 text-[clamp(3rem,8vw,6.5rem)] font-semibold leading-[0.95] tracking-[-0.045em]">
            Apps, from a <span className="font-display font-normal italic tracking-[-0.02em]">sentence.</span>
          </h1>

          <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_1.15fr] lg:items-start">
            <p className="max-w-md text-lg leading-relaxed text-ink-3">
              Describe what you need. AutoForge plans it, writes it as a real Next.js project, reviews it, and deploys it.
            </p>

            {/* Prompt */}
            <div>
              <div className={cn('rounded-xl border bg-surface transition-colors', focused ? 'border-ink-4' : 'border-line-strong')}>
                <div className="relative">
                  <textarea
                    ref={inputRef}
                    value={prompt}
                    rows={3}
                    onChange={(e) => setPrompt(e.target.value)}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleGenerate();
                      }
                    }}
                    aria-label="Describe your app"
                    className="w-full resize-none bg-transparent px-4 pt-3.5 text-base leading-relaxed text-ink outline-none placeholder:text-ink-4 focus-visible:outline-none"
                    placeholder={focused ? 'Describe your app' : ''}
                  />
                  {!prompt && !focused && (
                    <div className="pointer-events-none absolute inset-0 px-4 pt-3.5 text-base leading-relaxed text-ink-4">
                      {placeholder}
                      <span className="animate-blink">▍</span>
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-line px-3 py-2.5">
                  <span className="hidden text-xs text-ink-4 sm:inline">
                    <span className="kbd">Enter</span> to generate · <span className="kbd">Shift</span> <span className="kbd">Enter</span> new line
                  </span>
                  <button
                    onClick={handleGenerate}
                    disabled={!prompt.trim()}
                    className="ml-auto h-8 rounded-lg bg-ember px-4 text-[13px] font-medium text-white transition-opacity hover:opacity-90 disabled:bg-surface-2 disabled:text-ink-4"
                  >
                    Generate
                  </button>
                </div>
              </div>

              <p className="mt-4 text-[13px] leading-relaxed text-ink-4">
                Try{' '}
                {EXAMPLES.slice(0, 3).map((ex, i) => (
                  <span key={ex}>
                    <button
                      onClick={() => {
                        setPrompt(ex);
                        inputRef.current?.focus();
                      }}
                      className="text-ink-3 underline decoration-line-strong underline-offset-4 transition-colors hover:text-ink hover:decoration-ink"
                    >
                      {ex.replace(/^An? /, '')}
                    </button>
                    {i < 2 ? ', ' : '.'}
                  </span>
                ))}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Build canvas */}
      <section className="px-6">
        <div className="mx-auto max-w-6xl">
          <BuildCanvas />
          <p className="mt-4 text-[13px] text-ink-4">
            Specialist agents work on the same project: architecture, code review, security and tests.
          </p>
        </div>
      </section>

      {/* Features */}
      <section className="px-6 pt-32">
        <div className="mx-auto max-w-6xl">
          <div className="grid gap-6 border-b border-line pb-10 md:grid-cols-2 md:items-end">
            <h2 className="text-4xl font-semibold leading-[1.05] tracking-[-0.035em] md:text-5xl">
              Everything between the idea and the invoice.
            </h2>
            <p className="max-w-md text-[15px] leading-relaxed text-ink-3 md:justify-self-end">
              Describe, build, check, ship and sell in one place, without stitching five tools together.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <div
                key={f.title}
                className={cn(
                  'flex flex-col justify-between gap-10 border-b border-line py-8 sm:px-8',
                  i % 2 === 0 ? 'sm:pl-0' : 'sm:border-l',
                  i % 3 === 0 ? 'lg:border-l-0 lg:pl-0' : 'lg:border-l lg:pl-8',
                )}
              >
                <div>
                  <p className="font-mono text-xs text-ink-4">{String(i + 1).padStart(2, '0')}</p>
                  <h3 className="mt-4 text-lg font-semibold tracking-tight">{f.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-ink-3">{f.body}</p>
                </div>
                {f.detail}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="px-6 pt-32">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-4xl font-semibold tracking-[-0.035em] md:text-5xl">Three steps.</h2>
          <ol className="mt-12 grid gap-10 md:grid-cols-3">
            {[
              { title: 'Describe', body: 'Write what you want in plain words. Add detail if you like; it is optional.' },
              { title: 'Watch', body: 'Follow the build as it happens: the plan, each file as it is written, and the checks it runs.' },
              { title: 'Ship', body: 'Deploy to Vercel, download the code, or publish it to the marketplace.' },
            ].map((s, i) => (
              <li key={s.title} className="border-t border-ink pt-5">
                <p className="font-display text-5xl italic leading-none text-ink-4">{i + 1}</p>
                <h3 className="mt-6 text-lg font-semibold tracking-tight">{s.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-3">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* CTA */}
      <section className="px-6 pt-32">
        <div className="mx-auto max-w-6xl rounded-2xl bg-ink px-8 py-20 text-canvas sm:px-14 sm:py-24">
          <h2 className="max-w-2xl text-4xl font-semibold leading-[1.02] tracking-[-0.04em] sm:text-6xl">
            Your next app is one <span className="font-display font-normal italic">sentence</span> away.
          </h2>
          <div className="mt-10 flex flex-wrap items-center gap-3">
            <Link
              href={session ? '/dashboard' : '/login'}
              className="inline-flex h-10 items-center rounded-lg bg-ember px-5 text-sm font-medium text-white transition-opacity hover:opacity-90"
            >
              {session ? 'Open dashboard' : 'Get started'}
            </Link>
            <Link
              href="/pricing"
              className="inline-flex h-10 items-center rounded-lg border border-canvas/20 px-5 text-sm font-medium text-canvas transition-colors hover:bg-canvas/10"
            >
              See pricing
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
