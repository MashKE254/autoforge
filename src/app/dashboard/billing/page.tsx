'use client';

/**
 * Billing and payouts: the AutoForge plan and the Stripe Connect account.
 * Stripe's Connect onboarding returns here (see /dashboard/connect/*).
 */

import { useEffect } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { PayoutPanel, PlanPanel, useSubscription } from '@/components/account/billing-panels';

export default function BillingPage() {
  const { status } = useSession();
  const router = useRouter();
  const subscription = useSubscription();

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
  }, [status, router]);

  return (
    <div className="mx-auto max-w-3xl px-5 pb-24 pt-10 md:px-8 md:pt-14">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-semibold tracking-[-0.04em] md:text-5xl">Billing</h1>
          <p className="mt-2 text-sm text-ink-3">What you pay AutoForge, and how your apps pay you.</p>
        </div>
        <Link href="/dashboard/earnings" className="text-sm text-ink-3 underline decoration-line-strong underline-offset-4 hover:text-ink hover:decoration-ink">
          Earnings
        </Link>
      </header>

      <div className="mt-8 space-y-4">
        <PlanPanel subscription={subscription} />
        <PayoutPanel />
      </div>
    </div>
  );
}
