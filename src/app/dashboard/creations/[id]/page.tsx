'use client';

/**
 * App details: one app's brief, live site, sales, files, and a box to ask
 * for changes (POST /api/creations/[id]/update).
 */

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { MiniSketch, appNameFrom } from '@/components/build/sketch-board';
import { Facts, Panel, Pill, longDate, titleCase } from '@/components/account/billing-panels';
import { cn } from '@/lib/utils';

interface CreationDetails {
  id: string;
  prompt: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  generationMode: string;
  filesCount: number;
  deploymentUrl: string | null;
  files: Array<{ id: string; path: string; language: string; size: number }>;
  publishedApp?: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    status: string;
    totalRevenue: number;
    totalCustomers: number;
    monthlyRecurring: number;
    pricingModel: string;
    monthlyPrice: number | null;
    yearlyPrice: number | null;
    oneTimePrice: number | null;
  } | null;
  managedApp?: {
    id: string;
    name: string;
    subdomain: string;
    status: string;
    deploymentUrl: string;
    marketplaceViews: number;
    marketplaceInstalls: number;
  } | null;
}

interface ChangeResult {
  summary?: string;
  updatedFiles: { path: string; action: 'updated' | 'created'; reason?: string }[];
}

const MODE: Record<string, string> = {
  PREVIEW: 'Free preview',
  PERSONAL: 'Personal',
  SINGLE_USER: 'Single user',
  SAAS: 'SaaS',
  SAAS_UPGRADE: 'SaaS',
};

const money = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
const kb = (bytes: number) => (bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`);

const EXAMPLES = ['Add a dark mode toggle to settings', 'Make the pricing page show yearly prices', 'Add a contact form with email validation'];

export default function CreationDetailPage() {
  const params = useParams();
  const id = params?.id as string;

  const [creation, setCreation] = useState<CreationDetails | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showAllFiles, setShowAllFiles] = useState(false);

  const [request, setRequest] = useState('');
  const [working, setWorking] = useState(false);
  const [changeError, setChangeError] = useState<string | null>(null);
  const [result, setResult] = useState<ChangeResult | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/creations/${id}`);
      if (!response.ok) throw new Error(response.status === 404 ? 'This app doesn’t exist, or isn’t yours.' : 'This app couldn’t be loaded.');
      setCreation(await response.json());
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'This app couldn’t be loaded.');
    }
  }, [id]);

  useEffect(() => {
    if (id) load();
  }, [id, load]);

  const applyChange = async () => {
    const text = request.trim();
    if (!text || working) return;
    setWorking(true);
    setChangeError(null);
    setResult(null);
    try {
      const response = await fetch(`/api/creations/${id}/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: text }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || data.error || 'That change couldn’t be made.');
      setResult({ summary: data.summary, updatedFiles: data.updatedFiles ?? [] });
      setRequest('');
      load();
    } catch (err) {
      setChangeError(err instanceof Error ? err.message : 'That change couldn’t be made.');
    } finally {
      setWorking(false);
    }
  };

  if (loadError) {
    return (
      <div className="grid min-h-[70vh] place-items-center px-6 text-center">
        <div>
          <p className="font-display text-3xl italic">Can&apos;t open this app.</p>
          <p className="mt-2 text-sm text-ink-3">{loadError}</p>
          <Link href="/dashboard/creator" className="mt-6 inline-block h-10 rounded-lg bg-ink px-5 text-sm font-medium leading-10 text-canvas">
            Back to My apps
          </Link>
        </div>
      </div>
    );
  }

  if (!creation) {
    return (
      <div className="mx-auto max-w-6xl px-5 pt-14 md:px-8" aria-hidden>
        <div className="skeleton h-4 w-24 rounded" />
        <div className="skeleton mt-4 h-12 w-2/3 rounded-lg" />
        <div className="mt-10 grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="skeleton h-80 rounded-xl" />
          <div className="skeleton h-80 rounded-xl" />
        </div>
      </div>
    );
  }

  const name = creation.publishedApp?.name || creation.managedApp?.name || appNameFrom(creation.prompt);
  const ready = creation.status === 'COMPLETED';
  const workspace = `/generate/result/${creation.id}`;
  const fileHref = (path: string) => `${workspace}?file=${encodeURIComponent(path)}`;
  const files = showAllFiles ? creation.files : creation.files.slice(0, 12);
  const host = creation.deploymentUrl?.replace(/^https?:\/\//, '').replace(/\/$/, '');

  return (
    <div className="mx-auto max-w-6xl px-5 pb-24 pt-10 md:px-8 md:pt-14">
      <Link href="/dashboard/creator" className="text-sm text-ink-3 hover:text-ink">
        &larr; My apps
      </Link>

      <header className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="truncate text-4xl font-semibold tracking-[-0.04em] md:text-5xl">{name}</h1>
            {creation.deploymentUrl ? <Pill tone="good">Live</Pill> : ready ? <Pill tone="neutral">Not live</Pill> : <Pill tone={creation.status === 'FAILED' ? 'bad' : 'warn'}>{titleCase(creation.status)}</Pill>}
          </div>
          <p className="mt-2 font-mono text-xs text-ink-4">
            {MODE[creation.generationMode] ?? creation.generationMode} · {creation.filesCount} files · made {longDate(creation.createdAt)}
          </p>
        </div>
        <div className="flex gap-2">
          {creation.deploymentUrl && (
            <a href={creation.deploymentUrl} target="_blank" rel="noopener noreferrer" className="h-10 rounded-lg border border-line-strong px-4 text-sm leading-10 transition-colors hover:border-ink-4">
              Visit site
            </a>
          )}
          <Link href={ready ? workspace : `/generate/progress/${creation.id}`} className="h-10 rounded-lg bg-ink px-5 text-sm font-medium leading-10 text-canvas transition-opacity hover:opacity-85">
            {ready ? 'Open workspace' : 'Watch the build'}
          </Link>
        </div>
      </header>

      <div className="mt-8 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Main column */}
        <div className="space-y-4">
          {/* Frame */}
          <div className="overflow-hidden rounded-xl border border-line bg-surface">
            <div className="flex h-10 items-center gap-3 border-b border-line px-4">
              <span className="flex gap-1.5" aria-hidden>
                {[0, 1, 2].map((i) => <span key={i} className="size-2.5 rounded-full bg-line-strong" />)}
              </span>
              <span className="flex h-6 min-w-0 flex-1 items-center gap-2 rounded-md bg-canvas px-2.5">
                <span className={cn('size-1.5 shrink-0 rounded-full', host ? 'bg-mint' : 'bg-ink-4')} />
                <span className="truncate font-mono text-[11px] text-ink-3">{host ?? 'not deployed yet'}</span>
              </span>
              {creation.deploymentUrl && (
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(creation.deploymentUrl!);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1600);
                  }}
                  className="text-xs text-ink-3 hover:text-ink"
                >
                  {copied ? 'Copied' : 'Copy'}
                </button>
              )}
            </div>
            <Link href={ready ? workspace : `/generate/progress/${creation.id}`} className="group relative block aspect-[16/9] bg-sunken bg-grid-faint">
              <MiniSketch prompt={creation.prompt} state={ready ? 'done' : 'filled'} className="absolute inset-6 md:inset-10" />
              <span className="absolute bottom-3 right-3 rounded-md bg-surface/90 px-2 py-1 font-mono text-[10px] text-ink-4">sketch</span>
              <span className="absolute inset-0 grid place-items-center opacity-0 transition-opacity group-hover:opacity-100">
                <span className="rounded-lg bg-ink px-4 py-2 text-sm text-canvas">Open workspace</span>
              </span>
            </Link>
          </div>

          {/* Ask for a change */}
          {ready && (
            <Panel title="Ask for a change" description="Describe it in plain words. The change is saved to your project.">
              <label htmlFor="change-request" className="sr-only">Change request</label>
              <textarea
                id="change-request"
                value={request}
                onChange={(e) => setRequest(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) applyChange();
                }}
                rows={3}
                disabled={working}
                placeholder="e.g. Add a contact form with email validation"
                className="block w-full resize-none rounded-lg border border-line-strong bg-canvas px-3 py-2.5 text-sm text-ink placeholder:text-ink-4 focus:border-ink-4 focus:outline-none disabled:opacity-60"
              />
              {!request && !working && !result && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {EXAMPLES.map((e) => (
                    <button key={e} onClick={() => setRequest(e)} className="rounded-md border border-line px-2 py-1 text-xs text-ink-3 hover:border-line-strong hover:text-ink">
                      {e}
                    </button>
                  ))}
                </div>
              )}
              <div className="mt-3 flex items-center justify-between gap-3">
                <span className="text-xs text-ink-4">{working ? 'Reading your code and writing the change. This can take a minute.' : <><span className="kbd">Ctrl</span> <span className="kbd">Enter</span> to apply</>}</span>
                <button
                  onClick={applyChange}
                  disabled={working || !request.trim()}
                  className="h-9 shrink-0 rounded-lg bg-ember px-4 text-sm font-medium text-white hover:opacity-90 disabled:bg-ink/10 disabled:text-ink-4"
                >
                  {working ? 'Working…' : 'Apply change'}
                </button>
              </div>
              {changeError && <p className="mt-3 text-sm text-danger">{changeError}</p>}
              {result && (
                <div className="mt-4 rounded-lg border border-line bg-canvas p-4 animate-fade-in">
                  <p className="text-sm text-ink">{result.summary || `Changed ${result.updatedFiles.length} files.`}</p>
                  <ul className="mt-3 space-y-1.5">
                    {result.updatedFiles.map((f) => (
                      <li key={f.path} className="flex items-baseline justify-between gap-3 text-xs">
                        <Link href={fileHref(f.path)} className="truncate font-mono text-ink-2 hover:text-ink hover:underline">{f.path}</Link>
                        <span className={f.action === 'created' ? 'text-mint' : 'text-ink-4'}>{f.action === 'created' ? 'new' : 'edited'}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Panel>
          )}

          {/* Files */}
          <Panel title="Files" description={`${creation.filesCount} in this project`}>
            {creation.files.length === 0 ? (
              <p className="text-sm text-ink-3">No files yet.</p>
            ) : (
              <>
                <ul className="-mx-2 divide-y divide-line">
                  {files.map((f) => (
                    <li key={f.id}>
                      <Link href={fileHref(f.path)} className="flex items-baseline justify-between gap-4 rounded-md px-2 py-2 hover:bg-canvas">
                        <span className="truncate font-mono text-xs text-ink">{f.path}</span>
                        <span className="shrink-0 font-mono text-[11px] text-ink-4">{kb(f.size)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                {creation.files.length > 12 && (
                  <button onClick={() => setShowAllFiles((v) => !v)} className="mt-3 text-sm text-ink-3 hover:text-ink">
                    {showAllFiles ? 'Show fewer' : `Show all ${creation.files.length}`}
                  </button>
                )}
              </>
            )}
          </Panel>
        </div>

        {/* Side column */}
        <aside className="space-y-4">
          <section className="rounded-xl border border-line bg-surface p-5">
            <p className="font-mono text-[11px] text-ink-4">the brief</p>
            <p className="mt-2 font-display text-2xl italic leading-snug">&ldquo;{creation.prompt}&rdquo;</p>
          </section>

          {!creation.deploymentUrl && ready && (
            <section className="rounded-xl border border-dashed border-line-strong p-5">
              <p className="font-medium">Not live yet</p>
              <p className="mt-1 text-sm text-ink-3">Go live from the workspace to give it its own URL with a real database and sign-in.</p>
              <Link href={workspace} className="mt-4 inline-block h-9 rounded-lg bg-ember px-4 text-sm font-medium leading-9 text-white hover:opacity-90">
                Go live
              </Link>
            </section>
          )}

          {creation.publishedApp && (
            <Panel title="Sales" aside={<Pill tone={creation.publishedApp.status === 'PUBLISHED' ? 'good' : 'neutral'}>{titleCase(creation.publishedApp.status)}</Pill>}>
              <Facts
                rows={[
                  { label: 'Earned', value: <span className="font-mono">{money(creation.publishedApp.totalRevenue)}</span> },
                  { label: 'Customers', value: <span className="font-mono">{creation.publishedApp.totalCustomers}</span> },
                  { label: 'Monthly recurring', value: <span className="font-mono">{money(creation.publishedApp.monthlyRecurring)}</span> },
                  ...(creation.publishedApp.monthlyPrice != null ? [{ label: 'Monthly price', value: <span className="font-mono">{money(creation.publishedApp.monthlyPrice)}</span> }] : []),
                  ...(creation.publishedApp.oneTimePrice != null ? [{ label: 'One-time price', value: <span className="font-mono">{money(creation.publishedApp.oneTimePrice)}</span> }] : []),
                ]}
              />
              {creation.publishedApp.status === 'PUBLISHED' && (
                <Link href={`/marketplace/${creation.publishedApp.slug}`} className="mt-4 inline-block text-sm text-ink-3 underline decoration-line-strong underline-offset-4 hover:text-ink">
                  Marketplace page
                </Link>
              )}
            </Panel>
          )}

          {creation.managedApp && (
            <Panel title="Marketplace">
              <Facts
                rows={[
                  { label: 'Views', value: <span className="font-mono">{creation.managedApp.marketplaceViews}</span> },
                  { label: 'Installs', value: <span className="font-mono">{creation.managedApp.marketplaceInstalls}</span> },
                ]}
              />
            </Panel>
          )}

          <Panel title="Details">
            <Facts
              rows={[
                { label: 'Type', value: MODE[creation.generationMode] ?? creation.generationMode },
                { label: 'Made', value: longDate(creation.createdAt) },
                { label: 'Last changed', value: longDate(creation.updatedAt) },
              ]}
            />
          </Panel>
        </aside>
      </div>
    </div>
  );
}
