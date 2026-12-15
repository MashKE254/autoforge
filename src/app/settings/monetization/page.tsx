'use client';

import Link from 'next/link';
import { PayoutPanel } from '@/components/account/billing-panels';

export default function SettingsPayoutsPage() {
  return (
    <div className="space-y-4">
      <PayoutPanel />
      <p className="px-1 text-sm text-ink-3">
        Prices are set per app when you publish it. Sales and payouts are listed on{' '}
        <Link href="/dashboard/earnings" className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
          Earnings
        </Link>
        .
      </p>
    </div>
  );
}
