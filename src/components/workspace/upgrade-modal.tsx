'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';
import { Modal } from './modal';

export type UpgradeTier = 'PERSONAL' | 'SINGLE_USER' | 'SAAS';

const TIERS: { id: UpgradeTier; name: string; price: string; description: string; features: string[]; recommended?: boolean }[] = [
  {
    id: 'PERSONAL',
    name: 'Personal',
    price: '$9',
    description: 'Simple tools for personal use',
    features: ['Data saved in the browser', 'No sign-in', 'Single-page app', 'Full source code'],
  },
  {
    id: 'SINGLE_USER',
    name: 'Single user',
    price: '$29',
    description: 'A production app for one person',
    features: ['PostgreSQL database (Supabase)', 'No sign-in', 'Server actions and API routes', 'Full source code'],
    recommended: true,
  },
  {
    id: 'SAAS',
    name: 'SaaS',
    price: '$99',
    description: 'Multi-user, with sign-in and payments',
    features: ['PostgreSQL database (Supabase)', 'Sign-in with Clerk', 'Stripe payments', 'Multi-tenant data'],
  },
];

/** Free previews are regenerated with real integrations at the chosen tier. */
export function UpgradeModal({
  isOpen,
  onClose,
  appName,
  onUpgrade,
}: {
  isOpen: boolean;
  onClose: () => void;
  appName: string;
  onUpgrade: (tier: UpgradeTier) => void;
}) {
  const [selected, setSelected] = useState<UpgradeTier | null>(null);
  if (!isOpen) return null;

  return (
    <Modal title="Upgrade to production" subtitle={appName} onClose={onClose} className="max-w-3xl">
      <p className="text-sm text-ink-2">
        Your app is rebuilt with the integrations of the tier you pick. One-time price.
      </p>
      <div className="mt-5 grid gap-3 md:grid-cols-3" role="radiogroup" aria-label="Tier">
        {TIERS.map((t) => (
          <button
            key={t.id}
            role="radio"
            aria-checked={selected === t.id}
            onClick={() => setSelected(t.id)}
            className={cn(
              'rounded-xl border p-4 text-left transition-colors',
              selected === t.id ? 'border-ink bg-canvas' : 'border-line hover:border-line-strong',
            )}
          >
            <div className="flex items-baseline justify-between">
              <span className="font-medium">{t.name}</span>
              {t.recommended && <span className="text-[11px] text-ember">Recommended</span>}
            </div>
            <p className="mt-2 font-mono text-2xl tracking-tight">{t.price}</p>
            <p className="mt-1 text-xs text-ink-3">{t.description}</p>
            <ul className="mt-3 space-y-1.5 border-t border-line pt-3 text-xs text-ink-2">
              {t.features.map((f) => <li key={f}>{f}</li>)}
            </ul>
          </button>
        ))}
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <button onClick={onClose} className="h-10 rounded-lg px-4 text-sm text-ink-3 hover:text-ink">Cancel</button>
        <button
          onClick={() => selected && onUpgrade(selected)}
          disabled={!selected}
          className="h-10 rounded-lg bg-ember px-5 text-sm font-medium text-white hover:opacity-90 disabled:bg-ink/10 disabled:text-ink-4"
        >
          Rebuild for production
        </button>
      </div>
    </Modal>
  );
}
