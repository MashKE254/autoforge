'use client';

/**
 * Dashboard: the studio home. Start a build from the idea card (or roll a
 * random idea), pick a starter, or go back to something you built.
 *
 * Every number shown comes from the user's own data.
 */

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { MiniSketch, appNameFrom } from '@/components/build/sketch-board';
import { cn } from '@/lib/utils';

interface RecentBuild {
  id: string;
  prompt: string;
  status: 'COMPLETED' | 'RUNNING' | 'FAILED' | 'PENDING';
  createdAt: string;
  fileCount?: number;
  thumbnail?: string | null;
}

interface Stats {
  totalApps: number;
  publishedApps: number;
  totalRevenue: number;
  totalCustomers: number;
}

const STARTERS = [
  { id: 'discord-bot', title: 'Discord bot', description: 'Moderation, logging and custom commands', prompt: 'A Discord moderation bot with auto-ban, logging, and custom commands' },
  { id: 'saas', title: 'SaaS CRM', description: 'Teams, billing, sign-in and an admin dashboard', prompt: 'A full SaaS CRM with teams, billing, authentication, and admin dashboard' },
  { id: 'shop', title: 'Online shop', description: 'Product catalog, cart and Stripe checkout', prompt: 'An online shop with a product catalog, cart, and Stripe checkout' },
  { id: 'tasks', title: 'Task board', description: 'Kanban columns, drag and drop, teams', prompt: 'A task management app with Kanban boards and team collaboration' },
  { id: 'trading', title: 'Price tracker', description: 'Live prices, indicators and alerts', prompt: 'A crypto price tracker dashboard with technical indicators and alerts' },
  { id: 'support', title: 'Support inbox', description: 'Shared inbox, assignments and canned replies', prompt: 'A customer support chat inbox with assignments and canned replies' },
];

const IDEA_PARTS = {
  what: ['booking app', 'habit tracker', 'inventory system', 'recipe box', 'invoice generator', 'job board', 'feedback board', 'reading list', 'expense splitter', 'class scheduler', 'client portal', 'plant care log'],
  who: ['dog groomers', 'a climbing gym', 'freelance designers', 'a book club', 'a small bakery', 'private tutors', 'a five-a-side football team', 'wedding planners', 'a community garden', 'indie game studios'],
  twist: ['SMS reminders', 'a weekly summary email', 'Stripe payments', 'a shared calendar', 'streaks and badges', 'CSV export', 'a public status page', 'role-based access', 'a map view', 'a leaderboard'],
};

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
const randomIdea = () => `A ${pick(IDEA_PARTS.what)} for ${pick(IDEA_PARTS.who)} with ${pick(IDEA_PARTS.twist)}`;

function timeAgo(iso: string) {
  const seconds = (new Date(iso).getTime() - Date.now()) / 1000;
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  const steps: [number, Intl.RelativeTimeFormatUnit][] = [[60, 'second'], [60, 'minute'], [24, 'hour'], [7, 'day'], [4.35, 'week'], [12, 'month']];
  let value = seconds;
  for (const [size, unit] of steps) {
    if (Math.abs(value) < size) return rtf.format(Math.round(value), unit);
    value /= size;
  }
  return rtf.format(Math.round(value), 'year');
}

function greeting(hour: number) {
  if (hour < 5) return 'Up late';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

const money = (cents: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0 }).format(cents / 100);

function DashboardContent() {
  const { data: session, status: authStatus } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  const recommendedPrompt = searchParams.get('prompt') || '';
  // Generator the recommender picked for its suggested prompt.
  const recommendedGenerator = searchParams.get('generator');
  const [prompt, setPrompt] = useState(recommendedPrompt);
  const [rolling, setRolling] = useState(false);
  const [builds, setBuilds] = useState<RecentBuild[] | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Set after mount: the greeting depends on the visitor's clock.
  useEffect(() => {
    const id = setTimeout(() => setNow(new Date()), 0);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    if (authStatus === 'unauthenticated') router.push('/login');
  }, [authStatus, router]);

  useEffect(() => {
    if (!session) return;
    fetch('/api/jobs?limit=6')
      .then((r) => (r.ok ? r.json() : { jobs: [] }))
      .then((d) => setBuilds(d.jobs ?? []))
      .catch(() => setBuilds([]));
    fetch('/api/creator/dashboard')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) =>
        d?.stats &&
        setStats({
          totalApps: d.stats.totalJobs || 0,
          publishedApps: d.stats.publishedApps || 0,
          totalRevenue: d.stats.totalRevenue || 0,
          totalCustomers: d.stats.totalCustomers || 0,
        }),
      )
      .catch(() => undefined);
  }, [session]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen(true);
      }
      if (e.key === 'Escape') setPaletteOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const build = useCallback(
    (text: string) => {
      const value = text.trim();
      if (!value) return;
      const params = new URLSearchParams({ prompt: value });
      // Keep the recommender's generator only while its prompt is unchanged.
      if (recommendedGenerator && value === recommendedPrompt) params.set('generator', recommendedGenerator);
      router.push(`/generate?${params.toString()}`);
    },
    [recommendedGenerator, recommendedPrompt, router],
  );

  const applyStarter = (text: string) => {
    setPrompt(text);
    setPaletteOpen(false);
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
      textareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  // Shuffle like a slot machine, then land on one idea.
  const roll = () => {
    if (rolling) return;
    setRolling(true);
    let ticks = 0;
    const id = setInterval(() => {
      ticks += 1;
      setPrompt(randomIdea());
      if (ticks >= 12) {
        clearInterval(id);
        setRolling(false);
        textareaRef.current?.focus();
      }
    }, 70);
  };

  if (authStatus === 'loading') {
    return (
      <div className="grid min-h-[70vh] place-items-center">
        <Loader2 className="size-5 animate-spin text-ink-3" />
      </div>
    );
  }
  if (!session) return null;

  const firstName = session.user?.name?.split(' ')[0];

  return (
    <div className="mx-auto max-w-6xl px-5 pb-24 pt-10 md:px-8 md:pt-14">
      {paletteOpen && <Palette onClose={() => setPaletteOpen(false)} onPick={applyStarter} onBuild={build} />}

      {/* Greeting */}
      <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="font-mono text-xs text-ink-4">
            {now?.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) ?? ' '}
          </p>
          <h1 className="mt-2 text-4xl font-semibold tracking-[-0.04em] md:text-5xl">
            {now ? greeting(now.getHours()) : 'Hello'}
            {firstName && (
              <>
                , <span className="font-display font-normal italic tracking-[-0.01em]">{firstName}</span>
              </>
            )}
            .
          </h1>
        </div>
        {stats && (
          <p className="text-sm text-ink-3">
            <Link href="/dashboard/creator" className="hover:text-ink">
              <span className="font-medium text-ink tabular-nums">{stats.totalApps}</span> built
            </Link>
            <span className="mx-2 text-ink-4">·</span>
            <span className="font-medium text-ink tabular-nums">{stats.publishedApps}</span> published
            <span className="mx-2 text-ink-4">·</span>
            <Link href="/dashboard/earnings" className="hover:text-ink">
              <span className="font-medium text-ink tabular-nums">{money(stats.totalRevenue)}</span> earned
            </Link>
          </p>
        )}
      </header>

      {/* Idea card */}
      <section className="mt-8 overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-[var(--shadow-soft)] transition-colors focus-within:border-ink-4">
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <span className="font-mono text-[11px] text-ink-4">new build</span>
          <button
            onClick={() => setPaletteOpen(true)}
            className="hidden items-center gap-1.5 text-xs text-ink-3 transition-colors hover:text-ink sm:inline-flex"
          >
            Starters <kbd className="kbd">Ctrl</kbd>
            <kbd className="kbd">K</kbd>
          </button>
        </div>
        <label htmlFor="idea" className="sr-only">Describe your app</label>
        <textarea
          id="idea"
          ref={textareaRef}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              build(prompt);
            }
          }}
          rows={3}
          placeholder="Describe the app you want. Who is it for, and what should it do?"
          className={cn(
            'block w-full resize-none bg-transparent px-5 py-5 text-xl leading-relaxed tracking-[-0.01em] text-ink placeholder:text-ink-4 focus:outline-none md:text-2xl',
            rolling && 'text-ink-3',
          )}
        />
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-4">
          <div className="flex items-center gap-2">
            <button
              onClick={roll}
              disabled={rolling}
              className="h-9 rounded-lg border border-line-strong px-3.5 text-sm text-ink-2 transition-colors hover:border-ink-4 hover:text-ink disabled:opacity-60"
            >
              {rolling ? 'Shuffling…' : 'Surprise me'}
            </button>
            <span className="hidden text-xs text-ink-4 md:inline">
              <kbd className="kbd">Enter</kbd> to build · <kbd className="kbd">Shift</kbd> <kbd className="kbd">Enter</kbd> new line
            </span>
          </div>
          <button
            onClick={() => build(prompt)}
            disabled={!prompt.trim() || rolling}
            className="h-10 rounded-lg bg-ember px-5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:bg-ink/10 disabled:text-ink-4"
          >
            Build it
          </button>
        </div>
      </section>

      {/* Starters */}
      <section className="mt-14">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-semibold tracking-[-0.02em]">Start from something</h2>
          <span className="hidden text-xs text-ink-4 sm:inline">Fills in the idea card; edit before you build.</span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          {STARTERS.map((s) => (
            <button
              key={s.id}
              onClick={() => applyStarter(s.prompt)}
              className="group rounded-xl border border-line bg-surface p-2 text-left transition-colors hover:border-line-strong"
            >
              <div className="overflow-hidden rounded-lg bg-sunken p-2.5">
                <MiniSketch prompt={s.prompt} className="rounded-md border border-line bg-surface transition-transform duration-500 group-hover:-translate-y-0.5" />
              </div>
              <p className="mt-2.5 px-1 text-sm font-medium">{s.title}</p>
              <p className="mt-0.5 line-clamp-2 px-1 pb-1 text-xs text-ink-3">{s.description}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Recent builds */}
      <section className="mt-14">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-semibold tracking-[-0.02em]">Recent builds</h2>
          <Link href="/dashboard/creator" className="text-sm text-ink-3 transition-colors hover:text-ink">
            All apps
          </Link>
        </div>

        {builds === null ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => <div key={i} className="skeleton h-64 rounded-xl" />)}
          </div>
        ) : builds.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-line-strong px-6 py-14 text-center">
            <p className="font-display text-3xl italic">Nothing on the shelf yet.</p>
            <p className="mx-auto mt-3 max-w-sm text-sm text-ink-3">
              Describe an idea above, or let us pick one. A first build usually takes a couple of minutes.
            </p>
            <button
              onClick={() => { roll(); textareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }}
              className="mt-6 h-10 rounded-lg bg-ink px-5 text-sm font-medium text-canvas transition-opacity hover:opacity-85"
            >
              Surprise me
            </button>
          </div>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {builds.map((b) => <BuildCard key={b.id} build={b} />)}
          </div>
        )}
      </section>
    </div>
  );
}

function BuildCard({ build }: { build: RecentBuild }) {
  const done = build.status === 'COMPLETED';
  const failed = build.status === 'FAILED';
  const href = done ? `/generate/result/${build.id}` : `/generate/progress/${build.id}`;
  return (
    <Link href={href} className="group block rounded-xl border border-line bg-surface p-2 transition-colors hover:border-line-strong">
      <div className="relative overflow-hidden rounded-lg bg-sunken">
        {build.thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={build.thumbnail} alt="" className="aspect-[16/10] w-full object-cover object-top" />
        ) : (
          <div className="p-4">
            <MiniSketch
              prompt={build.prompt}
              state={done ? 'done' : 'filled'}
              className={cn('rounded-md border border-line bg-surface transition-transform duration-500 group-hover:-translate-y-0.5', failed && 'opacity-50 grayscale')}
            />
          </div>
        )}
        {!done && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2 py-1 text-[11px] font-medium">
            <span className={cn('size-1.5 rounded-full', failed ? 'bg-danger' : 'animate-pulse bg-ember')} />
            {failed ? 'Stopped' : build.status === 'PENDING' ? 'Queued' : 'Building'}
          </span>
        )}
      </div>
      <div className="px-2 pb-2 pt-3">
        <p className="truncate text-sm font-medium">{appNameFrom(build.prompt)}</p>
        <p className="mt-0.5 truncate text-xs text-ink-3">{build.prompt}</p>
        <p className="mt-2 font-mono text-[11px] text-ink-4">
          {timeAgo(build.createdAt)}
          {done && build.fileCount ? ` · ${build.fileCount} files` : ''}
        </p>
      </div>
    </Link>
  );
}

function Palette({
  onClose, onPick, onBuild,
}: {
  onClose: () => void; onPick: (prompt: string) => void; onBuild: (prompt: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? STARTERS.filter((s) => `${s.title} ${s.description}`.toLowerCase().includes(q)) : STARTERS;
  }, [query]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[18vh]" role="dialog" aria-modal="true" aria-label="Starters">
      <div className="absolute inset-0 bg-ink/30" onClick={onClose} />
      <div className="relative w-full max-w-xl overflow-hidden rounded-xl border border-line-strong bg-surface shadow-[var(--shadow-lift)] animate-scale-in">
        <input
          autoFocus
          value={query}
          onChange={(e) => { setQuery(e.target.value); setActive(0); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
            if (e.key === 'Enter') {
              e.preventDefault();
              if (results[active]) onPick(results[active].prompt);
              else if (query.trim()) { onClose(); onBuild(query); }
            }
          }}
          placeholder="Search starters, or type an idea and press Enter"
          className="w-full border-b border-line bg-transparent px-4 py-3.5 text-[15px] text-ink placeholder:text-ink-4 focus:outline-none"
        />
        <ul className="max-h-80 overflow-y-auto p-1.5">
          {results.map((s, i) => (
            <li key={s.id}>
              <button
                onMouseEnter={() => setActive(i)}
                onClick={() => onPick(s.prompt)}
                className={cn('flex w-full items-baseline justify-between gap-4 rounded-lg px-3 py-2.5 text-left', i === active && 'bg-surface-2')}
              >
                <span className="text-sm font-medium">{s.title}</span>
                <span className="truncate text-xs text-ink-3">{s.description}</span>
              </button>
            </li>
          ))}
          {results.length === 0 && (
            <li className="px-3 py-3 text-sm text-ink-3">
              No starter matches. Press <kbd className="kbd">Enter</kbd> to build &ldquo;{query}&rdquo;.
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}

// useSearchParams() needs a Suspense boundary for the page to prerender.
export default function DashboardPage() {
  return (
    <Suspense fallback={null}>
      <DashboardContent />
    </Suspense>
  );
}
