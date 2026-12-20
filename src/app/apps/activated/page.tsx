/**
 * APP ACTIVATED PAGE
 *
 * File: src/app/apps/activated/page.tsx
 *
 * Success page after Stripe checkout - tells user to check email
 */

'use client';

import { useSearchParams } from 'next/navigation';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Suspense } from 'react';

function ActivatedContent() {
  const searchParams = useSearchParams();
  const sessionId = searchParams.get('session_id');

  return (
    <div className="min-h-screen text-ink flex items-center justify-center p-4">
      <div className="max-w-2xl w-full text-center">
        {/* Success Icon */}

        {/* Heading */}
        <h1 className="text-5xl md:text-6xl font-semibold tracking-[-0.035em] mb-4">
          Payment Successful!
        </h1>

        <p className="text-2xl text-ink-3 mb-12">
          Your app is being activated right now
        </p>

        {/* What happens next */}
        <div className="bg-surface border border-line rounded-2xl p-8 mb-12">
          <div className="flex items-center gap-3 mb-6">
            <h2 className="text-xl font-semibold">Check your email</h2>
          </div>

          <p className="text-ink-3 mb-6 leading-relaxed">
            We're sending you a magic link to access your app. It should arrive within 1 minute.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="p-4 bg-surface border border-line rounded-xl">
              <div className="w-8 h-8 rounded-lg bg-ember/20 flex items-center justify-center mx-auto mb-3">
                <span className="font-bold text-ember">1</span>
              </div>
              <p className="text-ink-2">
                Email arrives in your inbox
              </p>
            </div>

            <div className="p-4 bg-surface border border-line rounded-xl">
              <div className="w-8 h-8 rounded-lg bg-sky/20 flex items-center justify-center mx-auto mb-3">
                <span className="font-bold text-sky">2</span>
              </div>
              <p className="text-ink-2">
                Click the magic link
              </p>
            </div>

            <div className="p-4 bg-surface border border-line rounded-xl">
              <p className="text-ink-2">
                Start using your app
              </p>
            </div>
          </div>
        </div>

        {/* Info boxes */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
          <div className="p-6 bg-surface border border-line rounded-xl text-left">
            <h3 className="font-semibold mb-2">No Password Needed</h3>
            <p className="text-sm text-ink-3">
              We use magic links for security. Just click the link in your email to log in.
            </p>
          </div>

          <div className="p-6 bg-surface border border-line rounded-xl text-left">
            <h3 className="font-semibold mb-2">Instant Access</h3>
            <p className="text-sm text-ink-3">
              Your app is already set up and ready. Click the email link to start using it immediately.
            </p>
          </div>
        </div>

        {/* CTA */}
        <div className="space-y-4">
          <Link href="/marketplace">
            <Button size="lg" variant="outline" className="border-line hover:bg-surface-2">
              Browse More Apps
            </Button>
          </Link>

          {sessionId && (
            <p className="text-xs text-ink-4">
              Transaction ID: {sessionId.slice(0, 20)}...
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AppActivatedPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-ink">Loading...</div>}>
      <ActivatedContent />
    </Suspense>
  );
}
