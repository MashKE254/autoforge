'use client';

/**
 * Earnings: revenue totals, sales and payouts, all from /api/creator/*.
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { Pill, titleCase, useSubscription } from '@/components/account/billing-panels';
import { cn } from '@/lib/utils';

interface EarningsData {
  totalRevenue: number;
  monthlyRevenue: number;
  weeklyRevenue: number;
  todayRevenue: number;
  totalTransactions: number;
  averageTransactionValue: number;
}

interface Transaction {
  id: string;
  appName: string;
  type: string;
  grossAmount: number;
  netAmount: number;
  status: string;
  customerEmail: string;
  createdAt: string;
}

interface Payout {
  id: string;
  amount: number;
  status: string;
  createdAt: string;
  arrivedAt?: string;
}

const money = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

const TX_TYPE: Record<string, string> = {
  SUBSCRIPTION_PAYMENT: 'Subscription',
  ONE_TIME_PAYMENT: 'One-time',
  REFUND: 'Refund',
};

const tone = (status: string): 'good' | 'warn' | 'bad' | 'neutral' =>
  ['SUCCEEDED', 'PAID'].includes(status) ? 'good' : ['PENDING', 'IN_TRANSIT'].includes(status) ? 'warn' : ['FAILED', 'CANCELED'].includes(status) ? 'bad' : 'neutral';

export default function EarningsPage() {
  const { status: authStatus } = useSession();
  const router = useRouter();
  const subscription = useSubscription();

  const [earnings, setEarnings] = useState<EarningsData | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [balance, setBalance] = useState({ available: 0, pending: 0 });
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'sales' | 'payouts'>('sales');

  useEffect(() => {
    if (authStatus === 'unauthenticated') {
      router.push('/login');
      return;
    }
    if (authStatus !== 'authenticated') return;

    (async () => {
      try {
        const [e, t, p, b] = await Promise.all([
          fetch('/api/creator/earnings'),
          fetch('/api/creator/transactions?limit=20'),
          fetch('/api/creator/payouts?limit=10'),
          fetch('/api/creator/balance'),
        ]);
        if (e.ok) setEarnings(await e.json());
        if (t.ok) setTransactions((await t.json()).transactions || []);
        if (p.ok) setPayouts((await p.json()).payouts || []);
        if (b.ok) setBalance(await b.json());
      } catch (error) {
        console.error('Failed to fetch earnings data:', error);
      } finally {
        setLoading(false);
      }
    })();
  }, [authStatus, router]);

  const ledger = [
    { label: 'All time', value: earnings?.totalRevenue ?? 0 },
    { label: 'This month', value: earnings?.monthlyRevenue ?? 0 },
    { label: 'This week', value: earnings?.weeklyRevenue ?? 0 },
    { label: 'Today', value: earnings?.todayRevenue ?? 0 },
  ];

  return (
    <div className="mx-auto max-w-6xl px-5 pb-24 pt-10 md:px-8 md:pt-14">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-semibold tracking-[-0.04em] md:text-5xl">Earnings</h1>
          <p className="mt-2 text-sm text-ink-3">
            {loading
              ? 'Loading…'
              : `${earnings?.totalTransactions ?? 0} ${earnings?.totalTransactions === 1 ? 'sale' : 'sales'}` +
                (earnings?.totalTransactions ? ` · ${money(earnings.averageTransactionValue)} on average` : '')}
          </p>
        </div>
        <Link href="/dashboard/billing" className="h-10 rounded-lg border border-line-strong px-4 text-sm leading-10 text-ink transition-colors hover:border-ink-4">
          Billing and payouts
        </Link>
      </header>

      {/* Ledger */}
      <section className="mt-8 grid overflow-hidden rounded-xl border border-line bg-surface md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="border-b border-line p-5 md:border-b-0 md:border-r md:p-6">
          <p className="text-xs text-ink-4">Available to pay out</p>
          <p className="mt-2 font-mono text-4xl tabular-nums tracking-tight">{loading ? '—' : money(balance.available)}</p>
          <p className="mt-1 text-sm text-ink-3">{loading ? '' : `${money(balance.pending)} pending`}</p>
        </div>
        <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
          {ledger.map((m) => (
            <div key={m.label} className="bg-surface p-5">
              <p className="text-xs text-ink-4">{m.label}</p>
              <p className="mt-2 font-mono text-xl tabular-nums tracking-tight">{loading ? '—' : money(m.value)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Tables */}
      <div className="mt-10 flex gap-1" role="tablist" aria-label="Earnings lists">
        {(['sales', 'payouts'] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cn('h-8 rounded-lg px-3 text-sm capitalize transition-colors', tab === t ? 'bg-ink text-canvas' : 'text-ink-3 hover:bg-surface-2 hover:text-ink')}
          >
            {t}
            <span className={cn('ml-1.5 font-mono text-xs', tab === t ? 'text-canvas/60' : 'text-ink-4')}>
              {t === 'sales' ? transactions.length : payouts.length}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-3 overflow-hidden rounded-xl border border-line bg-surface">
        {loading ? (
          <div className="space-y-3 p-5" aria-hidden>
            {[0, 1, 2].map((i) => <div key={i} className="skeleton h-5 rounded" />)}
          </div>
        ) : tab === 'sales' ? (
          transactions.length === 0 ? (
            <Empty
              title="No sales yet."
              body="When someone pays for one of your published apps, the sale shows up here."
              action={<Link href="/dashboard/creator" className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">Go to My apps</Link>}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs text-ink-4">
                    <th className="px-5 py-3 font-normal">Date</th>
                    <th className="px-5 py-3 font-normal">App</th>
                    <th className="px-5 py-3 font-normal">Customer</th>
                    <th className="px-5 py-3 font-normal">Type</th>
                    <th className="px-5 py-3 text-right font-normal">Paid</th>
                    <th className="px-5 py-3 text-right font-normal">You get</th>
                    <th className="px-5 py-3 font-normal">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-canvas">
                      <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-ink-3">{shortDate(tx.createdAt)}</td>
                      <td className="px-5 py-3 font-medium">{tx.appName}</td>
                      <td className="max-w-[200px] truncate px-5 py-3 text-ink-3">{tx.customerEmail}</td>
                      <td className="px-5 py-3 text-ink-2">{TX_TYPE[tx.type] ?? titleCase(tx.type)}</td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums">{money(tx.grossAmount)}</td>
                      <td className={cn('px-5 py-3 text-right font-mono tabular-nums', tx.netAmount < 0 && 'text-danger')}>
                        {money(tx.netAmount)}
                      </td>
                      <td className="px-5 py-3"><Pill tone={tone(tx.status)}>{titleCase(tx.status)}</Pill></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : payouts.length === 0 ? (
          <Empty
            title="No payouts yet."
            body="Stripe pays your balance out to the bank account on your Stripe account."
            action={<Link href="/dashboard/billing" className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">Check your payout account</Link>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-ink-4">
                  <th className="px-5 py-3 font-normal">Started</th>
                  <th className="px-5 py-3 text-right font-normal">Amount</th>
                  <th className="px-5 py-3 font-normal">Status</th>
                  <th className="px-5 py-3 font-normal">Arrived</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {payouts.map((p) => (
                  <tr key={p.id} className="hover:bg-canvas">
                    <td className="px-5 py-3 font-mono text-xs text-ink-3">{shortDate(p.createdAt)}</td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums">{money(p.amount)}</td>
                    <td className="px-5 py-3"><Pill tone={tone(p.status)}>{titleCase(p.status)}</Pill></td>
                    <td className="px-5 py-3 font-mono text-xs text-ink-3">{p.arrivedAt ? shortDate(p.arrivedAt) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="mt-4 text-xs text-ink-4">
        &ldquo;You get&rdquo; is what&apos;s left after Stripe&apos;s processing fee and AutoForge&apos;s fee
        {subscription ? ` (${subscription.platformFee}% on your ${titleCase(subscription.plan)} plan)` : ''}.
      </p>
    </div>
  );
}

function Empty({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="px-6 py-14 text-center">
      <p className="font-display text-2xl italic">{title}</p>
      <p className="mx-auto mt-2 max-w-sm text-sm text-ink-3">{body}</p>
      {action && <p className="mt-4 text-sm">{action}</p>}
    </div>
  );
}
