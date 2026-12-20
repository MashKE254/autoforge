'use client';

/**
 * The build screen, shared by /generate (starting) and
 * /generate/progress/[jobId] (running, done, failed) so the hand-off
 * between them is seamless.
 *
 * Everything stated as fact here is real: the prompt, the job status,
 * elapsed time, the file list and the error. The stage timeline follows the
 * usual order of a build, paced by elapsed time, and says so.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { LogoMark } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { SketchBoard, appNameFrom, type BoardPhase } from './sketch-board';

/** /generate leaves the prompt here so the progress screen has it at once. */
export const promptKey = (jobId: string) => `autoforge:prompt:${jobId}`;

export type BuildStatus = 'starting' | 'queued' | 'running' | 'completed' | 'failed';

const STAGES = [
  { key: 'read', label: 'Reading your idea', detail: 'Working out what the app is for and who will use it.', at: 0 },
  { key: 'plan', label: 'Planning', detail: 'Pages, data models and the routes between them.', at: 8 },
  { key: 'write', label: 'Writing the code', detail: 'Components, API routes and styles, as a real Next.js project.', at: 25 },
  { key: 'review', label: 'Reviewing', detail: 'Specialist agents check security, accessibility, tests and loose ends.', at: 75 },
  { key: 'pack', label: 'Packaging', detail: 'Measuring the result and saving every file.', at: 105 },
] as const;

const TIPS = [
  'When it’s done, the workspace opens with a live preview you can click through.',
  'Ask the assistant in the workspace to change anything: copy, layout, whole features.',
  'Deploy to Vercel in one click, or download the code as a ZIP.',
  'List what you build in the marketplace and get paid through Stripe Connect.',
  'Add your own Anthropic key in Settings and builds are billed to your account.',
];

const LONG_BUILD_SECONDS = 150;

function formatElapsed(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function useNow(active: boolean) {
  // Null until mounted, so server and client render the same first frame.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = active ? setInterval(tick, 250) : undefined;
    return () => {
      clearTimeout(first);
      if (id) clearInterval(id);
    };
  }, [active]);
  return now;
}

/** Types the prompt out once, then leaves it alone. */
function useTypewriter(text: string, speed = 18) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (count >= text.length) return;
    const id = setTimeout(() => setCount((c) => Math.min(text.length, c + 2)), speed);
    return () => clearTimeout(id);
  }, [count, text, speed]);
  return text.slice(0, count);
}

export function BuildScreen({
  prompt,
  status,
  startedAt,
  completedAt,
  files = [],
  error,
  jobId,
  onDownload,
  downloading,
}: {
  prompt: string;
  status: BuildStatus;
  /** Epoch ms the build started; defaults to when this screen mounted. */
  startedAt?: number;
  completedAt?: number;
  files?: string[];
  error?: string | null;
  jobId?: string;
  onDownload?: () => void;
  downloading?: boolean;
}) {
  const finished = status === 'completed' || status === 'failed';
  const now = useNow(!finished);
  const [mountedAt] = useState(() => Date.now());
  const start = startedAt ?? mountedAt;
  const end = finished && completedAt ? completedAt : now ?? start;
  const elapsed = now === null ? 0 : (end - start) / 1000;
  const elapsedLabel = formatElapsed(elapsed);

  // Stage from elapsed time; a fresh start always begins at the first one.
  const stageIndex = useMemo(() => {
    if (status === 'completed') return STAGES.length;
    if (status === 'starting' || status === 'queued') return 0;
    let idx = 0;
    STAGES.forEach((s, i) => { if (elapsed >= s.at) idx = i; });
    return idx;
  }, [status, elapsed]);

  const stage = STAGES[Math.min(stageIndex, STAGES.length - 1)];
  const nextAt = STAGES[stageIndex + 1]?.at ?? stage.at + 60;
  const phaseProgress = Math.min(1, Math.max(0, (elapsed - stage.at) / (nextAt - stage.at)));
  const phase: BoardPhase = status === 'completed' ? 'done' : status === 'failed' ? 'failed' : (stage.key as BoardPhase);

  const appName = appNameFrom(prompt);

  // Tab title shows progress so the build can live in a background tab.
  useEffect(() => {
    const previous = document.title;
    document.title =
      status === 'completed' ? `Ready · ${appName}` :
      status === 'failed' ? `Build stopped · ${appName}` :
      `${elapsedLabel} · Building ${appName}`;
    return () => { document.title = previous; };
  }, [status, elapsedLabel, appName]);

  // Optional browser notification when it's done.
  const [notify, setNotify] = useState<'unsupported' | 'off' | 'on' | 'denied'>('unsupported');
  useEffect(() => {
    if (typeof Notification === 'undefined') return;
    const id = setTimeout(() => setNotify(Notification.permission === 'denied' ? 'denied' : 'off'), 0);
    return () => clearTimeout(id);
  }, []);
  const askNotify = async () => {
    const result = await Notification.requestPermission();
    setNotify(result === 'granted' ? 'on' : result === 'denied' ? 'denied' : 'off');
  };
  const notified = useRef(false);
  useEffect(() => {
    if (notify !== 'on' || notified.current || !finished || !document.hidden) return;
    notified.current = true;
    new Notification(status === 'completed' ? `${appName} is ready` : `${appName} stopped building`, {
      body: status === 'completed' ? 'Open AutoForge to preview it.' : 'Open AutoForge to see what happened.',
    });
  }, [notify, finished, status, appName]);

  const [tip, setTip] = useState(0);
  useEffect(() => {
    if (finished) return;
    const id = setInterval(() => setTip((t) => (t + 1) % TIPS.length), 7000);
    return () => clearInterval(id);
  }, [finished]);

  const typed = useTypewriter(prompt);

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink lg:h-screen">
      {/* Top bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-line px-4 md:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/dashboard" aria-label="Dashboard" className="grid size-7 shrink-0 place-items-center rounded-lg bg-ink text-canvas">
            <LogoMark className="size-[18px]" />
          </Link>
          <span className="text-ink-4">/</span>
          <span className="truncate text-sm font-medium">{appName}</span>
        </div>
        <div className="flex shrink-0 items-center gap-5">
          <span className="hidden items-center gap-2 text-xs text-ink-3 sm:inline-flex">
            <span
              className={cn(
                'size-1.5 rounded-full',
                status === 'completed' ? 'bg-mint' : status === 'failed' ? 'bg-danger' : 'animate-pulse bg-ember',
              )}
            />
            {status === 'completed' ? 'Ready' : status === 'failed' ? 'Stopped' : status === 'queued' ? 'Queued' : 'Building'}
          </span>
          <span className="font-mono text-sm tabular-nums text-ink-2">{elapsedLabel}</span>
          <Link href="/dashboard" className="text-sm text-ink-3 transition-colors hover:text-ink">
            Dashboard
          </Link>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(380px,5fr)_7fr]">
        {/* Story */}
        <section
          className={cn(
            'flex min-h-0 flex-col overflow-y-auto border-line px-6 py-8 md:px-10 md:py-10 lg:order-1 lg:border-r',
            finished ? 'order-1' : 'order-2',
          )}
        >
          {status === 'completed' ? (
            <Finished
              appName={appName}
              elapsedLabel={elapsedLabel}
              files={files}
              jobId={jobId}
              onDownload={onDownload}
              downloading={downloading}
            />
          ) : status === 'failed' ? (
            <Failed prompt={prompt} error={error} />
          ) : (
            <>
              <p className="font-mono text-[11px] text-ink-4">your idea</p>
              <blockquote className="mt-3 font-display text-[clamp(1.75rem,3vw,2.5rem)] italic leading-[1.1] tracking-[-0.01em] text-ink">
                &ldquo;{typed}
                {typed.length < prompt.length ? <span className="animate-blink text-ember">|</span> : '”'}
              </blockquote>

              <ol className="mt-10 space-y-1">
                {STAGES.map((s, i) => {
                  const state = i < stageIndex ? 'done' : i === stageIndex ? 'active' : 'todo';
                  return (
                    <li key={s.key} className="relative flex gap-4 pb-4">
                      {i < STAGES.length - 1 && (
                        <span
                          className={cn(
                            'absolute left-[5px] top-4 h-full w-px transition-colors duration-700',
                            i < stageIndex ? 'bg-ink' : 'bg-line',
                          )}
                        />
                      )}
                      <span
                        className={cn(
                          'relative mt-1 size-[11px] shrink-0 rounded-full border transition-all duration-500',
                          state === 'done' && 'border-ink bg-ink',
                          state === 'active' && 'border-ember bg-ember ring-4 ring-ember/15',
                          state === 'todo' && 'border-line-strong bg-canvas',
                        )}
                      >
                        {state === 'active' && <span className="absolute inset-0 animate-ping rounded-full bg-ember/40" />}
                      </span>
                      <div className="min-w-0">
                        <p className={cn('text-[15px] transition-colors', state === 'todo' ? 'text-ink-4' : 'text-ink', state === 'active' && 'font-medium')}>
                          {s.label}
                        </p>
                        <p
                          className={cn(
                            'overflow-hidden text-sm text-ink-3 transition-all duration-500',
                            state === 'active' ? 'mt-1 max-h-12 opacity-100' : 'max-h-0 opacity-0',
                          )}
                        >
                          {s.detail}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>

              <div className="mt-4 rounded-xl border border-line bg-surface p-4">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="font-mono text-3xl tabular-nums tracking-tight">{elapsedLabel}</span>
                  <span className="text-xs text-ink-4">
                    {status === 'queued' ? 'waiting for a free builder' : 'most builds take 1–2 minutes'}
                  </span>
                </div>
                <div className="mt-3 h-1 overflow-hidden rounded-full bg-surface-2">
                  <div
                    className="h-full rounded-full bg-ink transition-[width] duration-1000 ease-out"
                    style={{ width: `${Math.min(92, (elapsed / 120) * 92)}%` }}
                  />
                </div>
                {elapsed > LONG_BUILD_SECONDS && (
                  <p className="mt-3 text-sm text-ink-3">
                    Bigger apps take longer. It&apos;s still going, and it keeps going if you leave; you&apos;ll find it in{' '}
                    <Link href="/dashboard/creator" className="text-ink underline underline-offset-4">My apps</Link>.
                  </p>
                )}
              </div>

              <div className="mt-auto pt-10">
                <p className="font-mono text-[11px] text-ink-4">while you wait</p>
                <p key={tip} className="mt-2 min-h-[3rem] animate-fade-in text-sm leading-relaxed text-ink-2">
                  {TIPS[tip]}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                  {notify === 'off' && (
                    <button onClick={askNotify} className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                      Notify me when it&apos;s ready
                    </button>
                  )}
                  {notify === 'on' && <span className="text-ink-3">We&apos;ll send a notification when it&apos;s ready.</span>}
                  <span className="text-ink-4">You can close this page; the build keeps going.</span>
                </div>
              </div>
            </>
          )}
        </section>

        {/* Board */}
        <section
          className={cn(
            'min-h-0 border-line lg:order-2 lg:border-t-0 lg:border-b-0',
            finished ? 'order-2 border-t' : 'order-1 border-b',
          )}
        >
          <SketchBoard prompt={prompt} phase={phase} phaseProgress={phaseProgress} elapsedLabel={elapsedLabel} />
        </section>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function Finished({
  appName, elapsedLabel, files, jobId, onDownload, downloading,
}: {
  appName: string; elapsedLabel: string; files: string[]; jobId?: string;
  onDownload?: () => void; downloading?: boolean;
}) {
  const sorted = [...files].sort((a, b) => a.localeCompare(b));
  return (
    <div className="flex min-h-full flex-col">
      <p className="font-mono text-[11px] text-ink-4">built in {elapsedLabel}</p>
      <h1 className="mt-3 animate-fade-in text-[clamp(2.5rem,5vw,4rem)] font-semibold leading-[0.95] tracking-[-0.045em]">
        {appName} is <span className="font-display font-normal italic tracking-[-0.01em]">ready.</span>
      </h1>
      <p className="mt-4 text-ink-3">
        {files.length} {files.length === 1 ? 'file' : 'files'}, written and reviewed. Open the workspace to click
        through it, change it by chatting, and deploy.
      </p>

      <div className="mt-7 flex flex-wrap gap-3">
        {jobId && (
          <Button asChild size="lg" className="h-11 rounded-lg bg-ember px-6 text-white hover:bg-ember/90">
            <Link href={`/generate/result/${jobId}`}>Open workspace</Link>
          </Button>
        )}
        {onDownload && (
          <Button size="lg" variant="outline" onClick={onDownload} disabled={downloading} className="h-11 rounded-lg">
            {downloading && <Loader2 className="size-4 animate-spin" />}
            Download ZIP
          </Button>
        )}
      </div>

      {sorted.length > 0 && (
        <div className="mt-10 min-h-0">
          <p className="font-mono text-[11px] text-ink-4">what was made</p>
          <ul className="mt-3 max-h-[40vh] overflow-y-auto rounded-xl border border-line bg-surface py-1.5 lg:max-h-none">
            {sorted.map((path, i) => {
              const slash = path.lastIndexOf('/');
              return (
                <li
                  key={path}
                  className="animate-fade-in truncate px-4 py-1 font-mono text-[12.5px]"
                  style={{ animationDelay: `${Math.min(i, 40) * 35}ms` }}
                >
                  <span className="text-ink-4">{path.slice(0, slash + 1)}</span>
                  <span className="text-ink">{path.slice(slash + 1)}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

function Failed({ prompt, error }: { prompt: string; error?: string | null }) {
  return (
    <div>
      <p className="font-mono text-[11px] text-danger">stopped</p>
      <h1 className="mt-3 text-4xl font-semibold leading-[1] tracking-[-0.04em]">
        This build didn&apos;t finish.
      </h1>
      <p className="mt-4 text-ink-3">
        Trying again often works. When it doesn&apos;t, rewording the idea or adding a little detail usually
        helps.
      </p>
      {error && (
        <pre className="mt-6 max-h-56 overflow-auto whitespace-pre-wrap text-xs leading-relaxed">{error}</pre>
      )}
      <div className="mt-7 flex flex-wrap gap-3">
        {prompt && (
          <Button asChild size="lg" className="h-11 rounded-lg px-6">
            <Link href={`/generate?prompt=${encodeURIComponent(prompt)}`}>Try again</Link>
          </Button>
        )}
        <Button asChild size="lg" variant="outline" className="h-11 rounded-lg">
          <Link href="/dashboard">Back to dashboard</Link>
        </Button>
      </div>
    </div>
  );
}
