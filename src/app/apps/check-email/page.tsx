/**
 * CHECK EMAIL PAGE
 *
 * File: src/app/apps/check-email/page.tsx
 *
 * Shown after free app activation - tells user to check email
 */

'use client';

import { useSearchParams } from 'next/navigation';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Suspense } from 'react';

function CheckEmailContent() {
  const searchParams = useSearchParams();
  const email = searchParams.get('email');
  const appName = searchParams.get('app');

  return (
    <div className="min-h-screen text-ink flex items-center justify-center p-4">
      <div className="max-w-md w-full text-center">
        {/* Icon */}

        {/* Heading */}
        <h1 className="text-4xl md:text-5xl font-semibold tracking-[-0.035em] mb-4">
          Check Your Email
        </h1>

        <p className="text-xl text-ink-3 mb-8">
          We sent a magic link to
          <br />
          <span className="text-ink font-semibold">{email || 'your email'}</span>
        </p>

        {/* Steps */}
        <div className="bg-surface border border-line rounded-2xl p-8 mb-8 text-left">
          <div className="space-y-6">
            <div className="flex items-start gap-4">
              <div className="w-8 h-8 rounded-full bg-ember/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-sm font-bold text-ember">1</span>
              </div>
              <div>
                <h3 className="font-semibold mb-1">Check your inbox</h3>
                <p className="text-sm text-ink-3">
                  Look for an email from AutoForge
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="w-8 h-8 rounded-full bg-sky/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-sm font-bold text-sky">2</span>
              </div>
              <div>
                <h3 className="font-semibold mb-1">Click the link</h3>
                <p className="text-sm text-ink-3">
                  It's valid for 15 minutes
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div>
                <h3 className="font-semibold mb-1">Start using {appName || 'your app'}</h3>
                <p className="text-sm text-ink-3">
                  Instant access - no password needed
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Didn't receive */}
        <div className="p-4 bg-sun/10 border border-sun/20 rounded-xl mb-8">
          <p className="text-sm text-sun">
            Didn't receive the email? Check your spam folder or{' '}
            <button className="underline hover:text-sun/85">
              send again
            </button>
          </p>
        </div>

        {/* Back to marketplace */}
        <Link href="/marketplace">
          <Button variant="outline" className="border-line hover:bg-surface-2">
            Back to Marketplace
          </Button>
        </Link>
      </div>
    </div>
  );
}

export default function CheckEmailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-ink">Loading...</div>}>
      <CheckEmailContent />
    </Suspense>
  );
}
