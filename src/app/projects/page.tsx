'use client';

/**
 * Projects: every build, newest first, with search, status filters and delete.
 */

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { MiniSketch, appNameFrom } from '@/components/build/sketch-board';
import { Pill } from '@/components/account/billing-panels';
import { Modal } from '@/components/workspace/modal';
import { cn } from '@/lib/utils';

interface Project {
  id: string;
  prompt: string;
  status: 'COMPLETED' | 'RUNNING' | 'FAILED' | 'PENDING';
  createdAt: string;
  fileCount: number;
  thumbnail?: string | null;
}

type Filter = 'all' | 'ready' | 'building' | 'failed';

const STATUS: Record<Project['status'], { label: string; tone: 'good' | 'warn' | 'bad' | 'neutral'; filter: Filter }> = {
  COMPLETED: { label: 'Ready', tone: 'good', filter: 'ready' },
  RUNNING: { label: 'Building', tone: 'warn', filter: 'building' },
  PENDING: { label: 'Queued', tone: 'neutral', filter: 'building' },
  FAILED: { label: 'Failed', tone: 'bad', filter: 'failed' },
};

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

const hrefFor = (p: Project) => (p.status === 'COMPLETED' ? `/generate/result/${p.id}` : `/generate/progress/${p.id}`);

export default function ProjectsPage() {
  const { data: session, status: authStatus } = useSession();
  const router = useRouter();

  const [projects, setProjects] = useState<Project[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [toDelete, setToDelete] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (authStatus === 'unauthenticated') router.push('/login');
  }, [authStatus, router]);

  useEffect(() => {
    if (!session?.user?.id) return;
    fetch('/api/jobs?limit=100', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
      .then((data) => setProjects(data.jobs || []))
      .catch(() => {
        setLoadError(true);
        setProjects([]);
      });
  }, [session?.user?.id]);

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: 0, ready: 0, building: 0, failed: 0 };
    for (const p of projects ?? []) {
      c.all++;
      c[STATUS[p.status]?.filter ?? 'building']++;
    }
    return c;
  }, [projects]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (projects ?? []).filter(
      (p) => (filter === 'all' || STATUS[p.status]?.filter === filter) && (!q || p.prompt.toLowerCase().includes(q)),
    );
  }, [projects, filter, query]);

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/jobs/${toDelete.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'The project couldn’t be deleted.');
      }
      setProjects((prev) => (prev ?? []).filter((p) => p.id !== toDelete.id));
      setToDelete(null);
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'The project couldn’t be deleted.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-5 pb-24 pt-10 md:px-8 md:pt-14">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-semibold tracking-[-0.04em] md:text-5xl">
            Projects{' '}
            {projects && <span className="font-mono text-2xl font-normal tracking-normal text-ink-4 md:text-3xl">{projects.length}</span>}
          </h1>
          <p className="mt-2 text-sm text-ink-3">Every build you&apos;ve started, newest first.</p>
        </div>
        <Link href="/dashboard" className="h-10 rounded-lg bg-ink px-5 text-sm font-medium leading-10 text-canvas transition-opacity hover:opacity-85">
          New app
        </Link>
      </header>

      {projects === null ? (
        <div className="mt-10 space-y-2" aria-hidden>
          {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-20 rounded-xl" />)}
        </div>
      ) : loadError ? (
        <div className="mt-16 text-center">
          <p className="text-ink-2">Your projects couldn&apos;t be loaded.</p>
          <button onClick={() => location.reload()} className="mt-4 h-10 rounded-lg bg-ink px-5 text-sm font-medium text-canvas">Try again</button>
        </div>
      ) : projects.length === 0 ? (
        <div className="mt-16 rounded-xl border border-dashed border-line-strong px-6 py-16 text-center">
          <p className="font-display text-3xl italic">Nothing here yet.</p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-ink-3">Describe an app on the dashboard and it shows up here while it builds.</p>
          <Link href="/dashboard" className="mt-6 inline-block h-10 rounded-lg bg-ember px-5 text-sm font-medium leading-10 text-white hover:opacity-90">
            Build your first app
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1" role="tablist" aria-label="Filter projects">
              {(['all', 'ready', 'building', 'failed'] as const)
                .filter((f) => f === 'all' || counts[f])
                .map((f) => (
                  <button
                    key={f}
                    role="tab"
                    aria-selected={filter === f}
                    onClick={() => setFilter(f)}
                    className={cn('h-8 rounded-lg px-3 text-sm capitalize transition-colors', filter === f ? 'bg-ink text-canvas' : 'text-ink-3 hover:bg-surface-2 hover:text-ink')}
                  >
                    {f} <span className={cn('ml-1 font-mono text-xs', filter === f ? 'text-canvas/60' : 'text-ink-4')}>{counts[f]}</span>
                  </button>
                ))}
            </div>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search projects"
              aria-label="Search projects"
              className="h-9 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink placeholder:text-ink-4 focus:border-ink-4 focus:outline-none sm:w-60"
            />
          </div>

          <ul className="mt-4 divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {visible.map((p) => {
              const s = STATUS[p.status] ?? STATUS.PENDING;
              return (
                <li key={p.id} className="group relative flex items-center gap-4 px-4 py-3 transition-colors hover:bg-canvas md:px-5">
                  <div className="hidden h-14 w-20 shrink-0 overflow-hidden rounded-md border border-line bg-sunken sm:block">
                    {p.thumbnail ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.thumbnail} alt="" className="h-full w-full object-cover object-top" />
                    ) : (
                      <MiniSketch prompt={p.prompt} state={p.status === 'COMPLETED' ? 'done' : 'filled'} />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link href={hrefFor(p)} className="font-medium after:absolute after:inset-0">
                      {appNameFrom(p.prompt)}
                    </Link>
                    <p className="truncate text-sm text-ink-3">{p.prompt}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-ink-4">
                      {timeAgo(p.createdAt)}
                      {p.fileCount > 0 && ` · ${p.fileCount} files`}
                    </p>
                  </div>
                  <Pill tone={s.tone}>{s.label}</Pill>
                  <button
                    onClick={() => {
                      setDeleteError(null);
                      setToDelete(p);
                    }}
                    className="relative z-10 h-8 shrink-0 rounded-lg px-2.5 text-xs text-ink-4 transition-colors hover:bg-danger/10 hover:text-danger md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                    aria-label={`Delete ${appNameFrom(p.prompt)}`}
                  >
                    Delete
                  </button>
                </li>
              );
            })}
          </ul>

          {visible.length === 0 && (
            <p className="mt-10 text-center text-sm text-ink-3">
              Nothing matches{query ? <> &ldquo;{query}&rdquo;</> : ' this filter'}.
            </p>
          )}
        </>
      )}

      {toDelete && (
        <Modal title="Delete this project?" subtitle={appNameFrom(toDelete.prompt)} onClose={() => !deleting && setToDelete(null)}>
          <p className="text-sm text-ink-2">Its files are deleted for good. This can&apos;t be undone.</p>
          <p className="mt-3 line-clamp-3 rounded-lg border border-line bg-canvas p-3 font-display text-lg italic leading-snug">&ldquo;{toDelete.prompt}&rdquo;</p>
          {deleteError && <p className="mt-3 text-sm text-danger">{deleteError}</p>}
          <div className="mt-6 flex justify-end gap-2">
            <button onClick={() => setToDelete(null)} disabled={deleting} className="h-10 rounded-lg px-4 text-sm text-ink-3 hover:text-ink">
              Cancel
            </button>
            <button onClick={confirmDelete} disabled={deleting} className="h-10 rounded-lg bg-danger px-5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60">
              {deleting ? 'Deleting…' : 'Delete project'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
