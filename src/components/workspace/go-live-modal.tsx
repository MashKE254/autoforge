'use client';

import { useEffect, useState } from 'react';
import { Modal, StepRow } from './modal';

type Step = 'database' | 'auth' | 'payments' | 'deploy';
type Status = 'idle' | 'provisioning' | 'ready' | 'error';

const STEPS: { id: Step; label: string; detail: string }[] = [
  { id: 'database', label: 'Database', detail: 'A PostgreSQL database for your data' },
  { id: 'auth', label: 'Sign-in', detail: 'User accounts with Clerk' },
  { id: 'payments', label: 'Payments', detail: 'Stripe, to take payments' },
  { id: 'deploy', label: 'Deploy', detail: 'Your app on Vercel, at its own URL' },
];
const ORDER: Step[] = ['database', 'auth', 'payments', 'deploy'];

/**
 * Provisions real infrastructure through /api/go-live and polls until it's
 * ready. Mount it with a fresh key for each open so it starts clean; it keeps
 * polling while closed so a provision in progress isn't lost.
 */
export function GoLiveModal({
  isOpen,
  onClose,
  jobId,
  appName,
  onSuccess,
}: {
  isOpen: boolean;
  onClose: () => void;
  jobId: string;
  appName: string;
  onSuccess: (url: string, managedProjectId: string) => void;
}) {
  const [status, setStatus] = useState<Status>('idle');
  const [current, setCurrent] = useState<Step | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [liveUrl, setLiveUrl] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!projectId || status !== 'provisioning') return;
    const poll = setInterval(async () => {
      try {
        const response = await fetch(`/api/go-live?id=${projectId}`);
        const data = await response.json();
        if (data.status === 'PREVIEW_READY' || data.status === 'DEPLOYED') {
          clearInterval(poll);
          setLiveUrl(data.url);
          setCurrent(null);
          setStatus('ready');
          onSuccess(data.url, projectId);
        } else if (data.status === 'ERROR') {
          clearInterval(poll);
          setError(data.error || 'Provisioning failed');
          setStatus('error');
        } else if (data.step) {
          const step = ({ database: 'database', auth: 'auth', payments: 'payments', preview: 'deploy', deploy: 'deploy' } as Record<string, Step>)[data.step];
          if (step) setCurrent(step);
        }
      } catch (err) {
        console.error('Polling error:', err);
      }
    }, 2000);
    return () => clearInterval(poll);
  }, [projectId, status, onSuccess]);

  const start = async () => {
    setStatus('provisioning');
    setError(null);
    setCurrent('database');
    try {
      const response = await fetch('/api/go-live', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ generationJobId: jobId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to start provisioning');
      setProjectId(data.managedProjectId);
      if (data.previewUrl) {
        setLiveUrl(data.previewUrl);
        setCurrent(null);
        setStatus('ready');
        onSuccess(data.previewUrl, data.managedProjectId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      setStatus('error');
    }
  };

  const stateOf = (id: Step): 'todo' | 'active' | 'done' => {
    if (status === 'ready') return 'done';
    if (!current) return 'todo';
    const i = ORDER.indexOf(id);
    const c = ORDER.indexOf(current);
    return i < c ? 'done' : i === c ? 'active' : 'todo';
  };

  if (!isOpen) return null;

  return (
    <Modal title="Go live" subtitle={appName} onClose={onClose}>
      {status === 'ready' && liveUrl ? (
        <div>
          <p className="font-display text-4xl italic leading-none">It&apos;s live.</p>
          <p className="mt-3 text-sm text-ink-3">Database, sign-in and payments are set up.</p>
          <div className="mt-5 flex items-center gap-2 rounded-lg border border-line bg-canvas px-3 py-2.5">
            <span className="min-w-0 flex-1 truncate font-mono text-sm">{liveUrl}</span>
            <button
              onClick={() => {
                navigator.clipboard.writeText(liveUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 1600);
              }}
              className="shrink-0 text-xs text-ink-3 hover:text-ink"
            >
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <div className="mt-6 flex gap-2">
            <a href={liveUrl} target="_blank" rel="noopener noreferrer" className="h-10 flex-1 rounded-lg bg-ink text-center text-sm font-medium leading-10 text-canvas hover:opacity-85">
              Open app
            </a>
            <button onClick={onClose} className="h-10 flex-1 rounded-lg border border-line-strong text-sm hover:border-ink-4">
              Done
            </button>
          </div>
        </div>
      ) : (
        <div>
          <p className="text-sm text-ink-2">
            {status === 'provisioning'
              ? 'Setting things up. This usually takes 2–3 minutes; you can close this and keep working.'
              : 'The preview simulates these in your browser. Going live sets up the real thing:'}
          </p>
          <ol className="mt-4 border-y border-line">
            {STEPS.map((s, i) => (
              <StepRow key={s.id} n={i + 1} label={s.label} detail={s.detail} state={stateOf(s.id)} />
            ))}
          </ol>
          {status === 'error' && <p className="mt-4 text-sm text-danger">{error}</p>}
          {status !== 'provisioning' && (
            <button onClick={start} className="mt-6 h-10 w-full rounded-lg bg-ember text-sm font-medium text-white hover:opacity-90">
              {status === 'error' ? 'Try again' : 'Go live'}
            </button>
          )}
        </div>
      )}
    </Modal>
  );
}
