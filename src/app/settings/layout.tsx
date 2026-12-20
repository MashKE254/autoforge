'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

const NAV = [
  { label: 'Account', href: '/settings' },
  { label: 'Plan', href: '/settings/billing' },
  { label: 'Payouts', href: '/settings/monetization' },
];

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="mx-auto max-w-5xl px-5 pb-24 pt-10 md:px-8 md:pt-14">
      <h1 className="text-4xl font-semibold tracking-[-0.04em] md:text-5xl">Settings</h1>

      <div className="mt-8 flex flex-col gap-6 md:flex-row md:gap-12">
        <nav aria-label="Settings" className="-mx-1 flex gap-1 overflow-x-auto md:mx-0 md:w-44 md:shrink-0 md:flex-col">
          {NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'h-9 shrink-0 rounded-lg px-3 text-sm leading-9 transition-colors',
                  active ? 'bg-ink text-canvas' : 'text-ink-3 hover:bg-surface-2 hover:text-ink',
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
