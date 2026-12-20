'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { BuildScreen, promptKey, type BuildStatus } from '@/components/build/build-screen';

interface ProgressData {
  status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | string;
  prompt?: string;
  files?: string[];
  filesGenerated: number;
  errors: Array<{ message: string; timestamp: string }>;
  startedAt?: string | null;
  completedAt?: string | null;
}

const STATUS: Record<string, BuildStatus> = {
  PENDING: 'queued',
  RUNNING: 'running',
  COMPLETED: 'completed',
  FAILED: 'failed',
};

export default function ProgressPage({ params }: { params: Promise<{ jobId: string }> }) {
  const { jobId } = use(params);
  const [data, setData] = useState<ProgressData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [cachedPrompt, setCachedPrompt] = useState('');
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    setCachedPrompt(sessionStorage.getItem(promptKey(jobId)) ?? '');
  }, [jobId]);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      try {
        const response = await fetch(`/api/generation/${jobId}/progress`, { cache: 'no-store' });
        const result = await response.json();
        if (stopped) return;
        if (!response.ok) {
          setLoadError(result.error || 'Could not load this build.');
          return;
        }
        setData(result);
        if (result.status === 'COMPLETED' || result.status === 'FAILED') return;
      } catch {
        // A dropped request: try again on the next tick.
      }
      if (!stopped) timer = setTimeout(poll, 2000);
    };

    poll();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [jobId]);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const response = await fetch(`/api/generation/${jobId}/download`);
      if (!response.ok) throw new Error('Download failed');
      const url = window.URL.createObjectURL(await response.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = `application-${jobId.slice(0, 8)}.zip`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Download error:', error);
      alert('Failed to download. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  if (loadError) {
    return (
      <div className="grid min-h-screen place-items-center px-6 text-center text-ink">
        <div className="max-w-sm">
          <h1 className="text-3xl font-semibold tracking-[-0.035em]">Can&apos;t open this build</h1>
          <p className="mt-3 text-ink-3">{loadError}</p>
          <Link href="/dashboard" className="mt-6 inline-block text-sm text-ink underline underline-offset-4">
            Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  const status: BuildStatus = data ? STATUS[data.status] ?? 'running' : 'starting';
  const failure = data?.errors?.[0]?.message ?? null;

  return (
    <BuildScreen
      prompt={data?.prompt || cachedPrompt}
      status={status}
      startedAt={data?.startedAt ? new Date(data.startedAt).getTime() : undefined}
      completedAt={data?.completedAt ? new Date(data.completedAt).getTime() : undefined}
      files={data?.files ?? []}
      error={failure}
      jobId={jobId}
      onDownload={handleDownload}
      downloading={downloading}
    />
  );
}
