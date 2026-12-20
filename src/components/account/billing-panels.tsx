'use client';

/**
 * Plan and payout panels, shared by /dashboard/billing and /settings.
 * Everything shown comes from /api/user/subscription and the Stripe Connect
 * status endpoint; nothing here is sample data.
 */

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

// The Stripe Connect country. Change it to match your Stripe platform account.
const CONNECT_COUNTRY = 'AE';

export interface Subscription {
  plan: string;
  status: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  trialEndsAt?: string;
  platformFee: number;
}

interface ConnectStatus {
  connected: boolean;
  onboardingComplete?: boolean;
  chargesEnabled?: boolean;
  payoutsEnabled?: boolean;
}

export const titleCase = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ');

export const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

/** Fetches the signed-in user's platform subscription (null if none). */
export function useSubscription() {
  const [subscription, setSubscription] = useState<Subscription | null | undefined>(undefined);
  useEffect(() => {
    fetch('/api/user/subscription')
      .then((r) => (r.ok ? r.json() : { subscription: null }))
      .then((d) => setSubscription(d.subscription ?? null))
      .catch(() => setSubscription(null));
  }, []);
  return subscription;
}

export function Panel({
  title,
  description,
  aside,
  children,
}: {
  title: string;
  description?: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-line bg-surface">
      <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 md:px-6">
        <div>
          <h2 className="text-base font-semibold tracking-[-0.01em]">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-ink-3">{description}</p>}
        </div>
        {aside}
      </header>
      <div className="px-5 py-5 md:px-6">{children}</div>
    </section>
  );
}

export function Pill({ tone, children }: { tone: 'good' | 'warn' | 'bad' | 'neutral'; children: React.ReactNode }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-line px-2 py-0.5 text-xs text-ink-2">
      <span
        className={cn(
          'size-1.5 rounded-full',
          tone === 'good' && 'bg-mint',
          tone === 'warn' && 'bg-sun',
          tone === 'bad' && 'bg-danger',
          tone === 'neutral' && 'bg-ink-4',
        )}
      />
      {children}
    </span>
  );
}

export function Facts({ rows }: { rows: { label: string; value: React.ReactNode }[] }) {
  return (
    <dl className="divide-y divide-line">
      {rows.map((r) => (
        <div key={r.label} className="flex items-baseline justify-between gap-6 py-2.5 text-sm first:pt-0">
          <dt className="text-ink-3">{r.label}</dt>
          <dd className="text-right text-ink">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function PanelSkeleton() {
  return (
    <div className="space-y-3" aria-hidden>
      <div className="skeleton h-4 w-2/3 rounded" />
      <div className="skeleton h-4 w-1/2 rounded" />
      <div className="skeleton h-4 w-3/5 rounded" />
    </div>
  );
}

const STATUS_TONE: Record<string, 'good' | 'warn' | 'bad' | 'neutral'> = {
  ACTIVE: 'good',
  TRIALING: 'good',
  PAST_DUE: 'warn',
  INCOMPLETE: 'warn',
  CANCELED: 'bad',
  UNPAID: 'bad',
};

const buttonPrimary =
  'inline-flex h-9 items-center justify-center rounded-lg bg-ink px-4 text-sm font-medium text-canvas transition-opacity hover:opacity-85 disabled:opacity-50';
const buttonSecondary =
  'inline-flex h-9 items-center justify-center rounded-lg border border-line-strong px-4 text-sm text-ink transition-colors hover:border-ink-4 disabled:opacity-50';

/** The AutoForge plan: what it is, when it renews, and the Stripe portal. */
export function PlanPanel({ subscription }: { subscription: Subscription | null | undefined }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openPortal = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/stripe/create-portal', { method: 'POST', headers: { 'Content-Type': 'application/json' } });
      const data = await res.json().catch(() => ({}));
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      setError(data.error || 'The billing portal couldn’t be opened.');
    } catch {
      setError('The billing portal couldn’t be opened.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel
      title="Plan"
      description="Your AutoForge subscription"
      aside={subscription ? <Pill tone={STATUS_TONE[subscription.status] ?? 'neutral'}>{titleCase(subscription.status)}</Pill> : null}
    >
      {subscription === undefined ? (
        <PanelSkeleton />
      ) : subscription ? (
        <>
          <p className="text-3xl font-semibold tracking-[-0.03em]">{titleCase(subscription.plan)}</p>
          <div className="mt-5">
            <Facts
              rows={[
                { label: 'Fee on your app sales', value: <span className="font-mono">{subscription.platformFee}%</span> },
                ...(subscription.status === 'TRIALING' && subscription.trialEndsAt
                  ? [{ label: 'Trial ends', value: longDate(subscription.trialEndsAt) }]
                  : []),
                {
                  label: subscription.cancelAtPeriodEnd ? 'Ends on' : 'Renews on',
                  value: longDate(subscription.currentPeriodEnd),
                },
              ]}
            />
          </div>
          {subscription.cancelAtPeriodEnd && (
            <p className="mt-3 text-sm text-ink-2">Your plan won&apos;t renew. You can turn renewal back on in the billing portal.</p>
          )}
          {error && <p className="mt-3 text-sm text-danger">{error}</p>}
          <div className="mt-5 flex flex-wrap gap-2">
            <button onClick={openPortal} disabled={busy} className={buttonPrimary}>
              {busy ? 'Opening…' : 'Manage billing'}
            </button>
            <Link href="/pricing" className={buttonSecondary}>Compare plans</Link>
          </div>
          <p className="mt-3 text-xs text-ink-4">Invoices, payment method and cancellation are handled in Stripe&apos;s billing portal.</p>
        </>
      ) : (
        <>
          <p className="text-3xl font-semibold tracking-[-0.03em]">No plan yet</p>
          <p className="mt-2 max-w-md text-sm text-ink-3">
            You can build and preview apps without one. A plan lets you publish apps and take payments in them.
          </p>
          <div className="mt-5">
            <Link href="/pricing" className={buttonPrimary}>See plans</Link>
          </div>
        </>
      )}
    </Panel>
  );
}

/** Stripe Connect: where money from your apps is paid out. */
export function PayoutPanel() {
  const [status, setStatus] = useState<ConnectStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch('/api/stripe/create-connect-account')
      .then((r) => (r.ok ? r.json() : { connected: false }))
      .then(setStatus)
      .catch(() => setStatus({ connected: false }));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/stripe/create-connect-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ country: CONNECT_COUNTRY }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || data.suggestion || 'Stripe couldn’t be connected.');
        return;
      }
      const url = data.onboardingUrl || data.dashboardUrl;
      if (url) window.location.href = url;
    } catch {
      setError('Stripe couldn’t be connected.');
    } finally {
      setBusy(false);
    }
  };

  const complete = status?.onboardingComplete;
  const started = status?.connected && !complete;

  return (
    <Panel
      title="Payouts"
      description="Where money from your apps goes"
      aside={
        status === null ? null : complete ? (
          <Pill tone="good">Connected</Pill>
        ) : started ? (
          <Pill tone="warn">Setup unfinished</Pill>
        ) : (
          <Pill tone="neutral">Not connected</Pill>
        )
      }
    >
      {status === null ? (
        <PanelSkeleton />
      ) : complete ? (
        <>
          <Facts
            rows={[
              { label: 'Taking payments', value: status.chargesEnabled ? 'Yes' : 'Not enabled yet' },
              { label: 'Payouts to your bank', value: status.payoutsEnabled ? 'Yes' : 'Not enabled yet' },
            ]}
          />
          <div className="mt-5">
            <button onClick={go} disabled={busy} className={buttonSecondary}>
              {busy ? 'Opening…' : 'Open Stripe dashboard'}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="max-w-md text-sm text-ink-2">
            {started
              ? 'You started connecting Stripe but didn’t finish. Pick up where you left off to start receiving payouts.'
              : 'Connect a Stripe account to take payments in your published apps and have the money paid out to your bank.'}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button onClick={go} disabled={busy} className={buttonPrimary}>
              {busy ? 'Opening Stripe…' : started ? 'Finish setup' : 'Connect Stripe'}
            </button>
            <span className="font-mono text-xs text-ink-4">region {CONNECT_COUNTRY}</span>
          </div>
        </>
      )}
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Panel>
  );
}
