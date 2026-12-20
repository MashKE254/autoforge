'use client';

/**
 * My apps: everything the user has built, what it earns, and where it lives.
 * All figures come from /api/creator/dashboard.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { MiniSketch, appNameFrom } from '@/components/build/sketch-board';
import { cn } from '@/lib/utils';

interface Creation {
  id: string;
  prompt: string;
  status: string;
  createdAt: string;
  filesCount: number;
  deploymentUrl: string | null;
  publishedApp: {
    name: string;
    slug: string;
    totalRevenue: number;
    totalCustomers: number;
    monthlyRecurring: number;
  } | null;
  managedApp: { name: string; marketplaceViews: number; marketplaceInstalls: number } | null;
}

interface DashboardData {
  overview: {
    totalRevenue: number;
    totalCustomers: number;
    monthlyRecurring: number;
    recentRevenue: number;
    recentCustomers: number;
  };
  creations: Creation[];
  recentActivity: Array<{ id: string; description: string; amount: number; createdAt: string }>;
  subscription: {
    plan: string;
    limits: { maxPublishedApps: number; platformFeePercent: number };
    usage: { publishedApps: number };
  };
}

type Kind = 'building' | 'stopped' | 'live' | 'published' | 'draft';

const KIND_LABEL: Record<Kind, string> = {
  building: 'Building',
  stopped: 'Stopped',
  live: 'Live',
  published: 'In marketplace',
  draft: 'Draft',
};

const KIND_DOT: Record<Kind, string> = {
  building: 'animate-pulse bg-ember',
  stopped: 'bg-danger',
  live: 'bg-mint',
  published: 'bg-sky',
  draft: 'bg-ink-4',
};

function kindOf(c: Creation): Kind {
  if (c.status === 'RUNNING' || c.status === 'PENDING') return 'building';
  if (c.status === 'FAILED') return 'stopped';
  if (c.publishedApp) return 'published';
  if (c.deploymentUrl) return 'live';
  return 'draft';
}

const FILTERS: { key: 'all' | Kind; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'live', label: 'Live' },
  { key: 'published', label: 'In marketplace' },
  { key: 'draft', label: 'Drafts' },
  { key: 'building', label: 'Building' },
  { key: 'stopped', label: 'Stopped' },
];

const money = (cents: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(cents / 100);

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export default function MyAppsPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | Kind>('all');
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const response = await fetch('/api/creator/dashboard');
      if (!response.ok) throw new Error('Could not load your apps.');
      setData(await response.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your apps.');
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(load, 0);
    return () => clearTimeout(id);
  }, [load]);

  const rows = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.creations
      .map((c) => ({ c, kind: kindOf(c), name: c.publishedApp?.name || c.managedApp?.name || appNameFrom(c.prompt) }))
      .filter(({ c, kind, name }) => (filter === 'all' || kind === filter) && (!q || `${name} ${c.prompt}`.toLowerCase().includes(q)));
  }, [data, filter, query]);

  const counts = useMemo(() => {
    const out: Record<string, number> = { all: data?.creations.length ?? 0 };
    data?.creations.forEach((c) => { const k = kindOf(c); out[k] = (out[k] ?? 0) + 1; });
    return out;
  }, [data]);

  const copy = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopied(url);
    setTimeout(() => setCopied(null), 1600);
  };

  if (error) {
    return (
      <div className="grid min-h-[70vh] place-items-center px-6 text-center">
        <div>
          <p className="text-ink-2">{error}</p>
          <button onClick={load} className="mt-4 h-10 rounded-lg bg-ink px-5 text-sm font-medium text-canvas">Try again</button>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="grid min-h-[70vh] place-items-center">
        <Loader2 className="size-5 animate-spin text-ink-3" />
      </div>
    );
  }

  const { overview, subscription } = data;
  const maxPublished = subscription.limits.maxPublishedApps;

  return (
    <div className="mx-auto max-w-6xl px-5 pb-24 pt-10 md:px-8 md:pt-14">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-semibold tracking-[-0.04em] md:text-5xl">
            My apps <span className="font-mono text-2xl font-normal tracking-normal text-ink-4 md:text-3xl">{data.creations.length}</span>
          </h1>
          <p className="mt-2 text-sm text-ink-3">
            {subscription.plan} plan · {subscription.usage.publishedApps} of {maxPublished === -1 ? 'unlimited' : maxPublished} published ·{' '}
            {subscription.limits.platformFeePercent}% platform fee ·{' '}
            <Link href="/settings/billing" className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
              Manage plan
            </Link>
          </p>
        </div>
        <Link href="/dashboard" className="h-10 rounded-lg bg-ink px-5 text-sm font-medium leading-10 text-canvas transition-opacity hover:opacity-85">
          New app
        </Link>
      </header>

      {/* Ledger */}
      <section className="mt-8 grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-surface md:grid-cols-4">
        {[
          { label: 'Earned, all time', value: money(overview.totalRevenue) },
          { label: 'Earned this month', value: money(overview.recentRevenue) },
          { label: 'Customers', value: String(overview.totalCustomers), note: overview.recentCustomers ? `+${overview.recentCustomers} this month` : undefined },
          { label: 'Monthly recurring', value: money(overview.monthlyRecurring) },
        ].map((m, i) => (
          <div key={m.label} className={cn('p-5', i % 2 === 1 && 'border-l border-line', i >= 2 && 'border-t border-line md:border-t-0', i === 2 && 'md:border-l')}>
            <p className="text-xs text-ink-4">{m.label}</p>
            <p className="mt-2 font-mono text-2xl tabular-nums tracking-tight">{m.value}</p>
            {m.note && <p className="mt-1 text-xs text-mint">{m.note}</p>}
          </div>
        ))}
      </section>

      {/* Filters */}
      <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1" role="tablist" aria-label="Filter apps">
          {FILTERS.filter((f) => f.key === 'all' || counts[f.key]).map((f) => (
            <button
              key={f.key}
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={cn(
                'h-8 rounded-lg px-3 text-sm transition-colors',
                filter === f.key ? 'bg-ink text-canvas' : 'text-ink-3 hover:bg-surface-2 hover:text-ink',
              )}
            >
              {f.label} <span className={cn('ml-1 font-mono text-xs', filter === f.key ? 'text-canvas/60' : 'text-ink-4')}>{counts[f.key] ?? 0}</span>
            </button>
          ))}
        </div>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search apps"
          aria-label="Search apps"
          className="h-9 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink placeholder:text-ink-4 focus:border-ink-4 focus:outline-none sm:w-60"
        />
      </div>

      {/* Apps */}
      {data.creations.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-line-strong px-6 py-16 text-center">
          <p className="font-display text-3xl italic">No apps yet.</p>
          <p className="mx-auto mt-3 max-w-sm text-sm text-ink-3">Everything you build shows up here, with what it earns and where it&apos;s live.</p>
          <Link href="/dashboard" className="mt-6 inline-block h-10 rounded-lg bg-ember px-5 text-sm font-medium leading-10 text-white">
            Build your first app
          </Link>
        </div>
      ) : rows.length === 0 ? (
        <p className="mt-10 text-center text-sm text-ink-3">Nothing matches. Try another filter or search.</p>
      ) : (
        <ul className="mt-4 divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {rows.map(({ c, kind, name }) => {
            const href = kind === 'building' || kind === 'stopped' ? `/generate/progress/${c.id}` : `/dashboard/creations/${c.id}`;
            return (
              <li key={c.id} className="group grid grid-cols-[88px_1fr] items-center gap-4 p-3 transition-colors hover:bg-canvas/60 md:grid-cols-[112px_minmax(0,1fr)_200px_150px] md:gap-6">
                <Link href={href} className="block overflow-hidden rounded-lg bg-sunken p-1.5" tabIndex={-1} aria-hidden>
                  <MiniSketch
                    prompt={c.prompt}
                    state={kind === 'building' ? 'filled' : 'done'}
                    className={cn('rounded border border-line bg-surface', kind === 'stopped' && 'opacity-50 grayscale')}
                  />
                </Link>

                <div className="min-w-0">
                  <Link href={href} className="block truncate font-medium hover:underline hover:underline-offset-4">{name}</Link>
                  <p className="mt-0.5 truncate text-sm text-ink-3">{c.prompt}</p>
                  <p className="mt-1.5 flex items-center gap-2 text-xs text-ink-3 md:hidden">
                    <span className={cn('size-1.5 rounded-full', KIND_DOT[kind])} />
                    {KIND_LABEL[kind]}
                  </p>
                  {c.deploymentUrl && (
                    <p className="mt-1.5 flex min-w-0 items-center gap-2 font-mono text-xs">
                      <a href={c.deploymentUrl} target="_blank" rel="noopener noreferrer" className="truncate text-ink-2 hover:text-ink">
                        {c.deploymentUrl.replace(/^https?:\/\//, '')}
                      </a>
                      <button onClick={() => copy(c.deploymentUrl!)} className="shrink-0 text-ink-4 hover:text-ink">
                        {copied === c.deploymentUrl ? 'copied' : 'copy'}
                      </button>
                    </p>
                  )}
                </div>

                <div className="hidden text-sm md:block">
                  {c.publishedApp && (
                    <p className="mb-1 font-mono text-xs text-ink-3">
                      <span className="text-ink">{money(c.publishedApp.totalRevenue)}</span> · {c.publishedApp.totalCustomers} customers
                    </p>
                  )}
                  {!c.publishedApp && c.managedApp && (
                    <p className="mb-1 font-mono text-xs text-ink-3">
                      <span className="text-ink">{c.managedApp.marketplaceViews}</span> views · {c.managedApp.marketplaceInstalls} installs
                    </p>
                  )}
                  <p className="flex items-center gap-2">
                    <span className={cn('size-1.5 rounded-full', KIND_DOT[kind])} />
                    {KIND_LABEL[kind]}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-ink-4">
                    {shortDate(c.createdAt)}{c.filesCount ? ` · ${c.filesCount} files` : ''}
                  </p>
                </div>

                <div className="col-span-2 flex items-center justify-between gap-4 md:col-span-1 md:justify-end">
                  <div className="font-mono text-xs text-ink-3 md:hidden">
                    {c.publishedApp ? (
                      <>
                        <span className="text-ink">{money(c.publishedApp.totalRevenue)}</span> · {c.publishedApp.totalCustomers} customers
                      </>
                    ) : c.managedApp ? (
                      <>
                        <span className="text-ink">{c.managedApp.marketplaceViews}</span> views · {c.managedApp.marketplaceInstalls} installs
                      </>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    {c.deploymentUrl && (
                      <a href={c.deploymentUrl} target="_blank" rel="noopener noreferrer" className="h-8 rounded-lg border border-line-strong px-3 text-sm leading-8 hover:border-ink-4">
                        Open
                      </a>
                    )}
                    <Link href={href} className="h-8 rounded-lg bg-surface-2 px-3 text-sm leading-8 hover:bg-ink/10">
                      {kind === 'building' ? 'Watch' : kind === 'stopped' ? 'Details' : 'Manage'}
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Sales */}
      {data.recentActivity.length > 0 && (
        <section className="mt-14">
          <h2 className="text-lg font-semibold tracking-[-0.02em]">Recent sales</h2>
          <ul className="mt-4 divide-y divide-line rounded-xl border border-line bg-surface">
            {data.recentActivity.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                <div className="min-w-0">
                  <p className="truncate text-sm">{a.description}</p>
                  <p className="font-mono text-[11px] text-ink-4">{shortDate(a.createdAt)}</p>
                </div>
                <p className="font-mono text-sm tabular-nums text-mint">+{money(a.amount)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
