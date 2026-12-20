'use client';

/**
 * Generate page: starts a build from ?prompt= and hands over to
 * /generate/progress/[jobId]. Both pages render the same build screen, so
 * the hand-off doesn't flash.
 */

import { useEffect, useRef, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { BuildScreen, promptKey } from '@/components/build/build-screen';

function GeneratePageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const prompt = searchParams.get('prompt');
  const generatorType = searchParams.get('generator') || undefined;
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (!prompt) {
      router.push('/dashboard');
      return;
    }
    // Strict Mode runs effects twice in development; start one build.
    if (started.current) return;
    started.current = true;

    (async () => {
      try {
        const response = await fetch('/api/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt, mode: 'AUTO', generatorType }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || 'Failed to start generation');
        if (!data.jobId) throw new Error('No job ID returned from API');

        sessionStorage.setItem(promptKey(data.jobId), prompt);
        router.replace(`/generate/progress/${data.jobId}`);
      } catch (err) {
        console.error('Generation error:', err);
        setError(err instanceof Error ? err.message : 'Unknown error occurred');
      }
    })();
  }, [prompt, generatorType, router]);

  if (!prompt) return null;

  return <BuildScreen prompt={prompt} status={error ? 'failed' : 'starting'} error={error} />;
}

// useSearchParams() needs a Suspense boundary for the page to prerender.
export default function GeneratePage() {
  return (
    <Suspense fallback={null}>
      <GeneratePageContent />
    </Suspense>
  );
}
