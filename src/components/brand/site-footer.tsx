'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Logo } from './logo';
import { ThemeToggle } from './theme-toggle';

const columns = [
  {
    title: 'Product',
    links: [
      { href: '/dashboard', label: 'Dashboard' },
      { href: '/create', label: 'Create' },
      { href: '/recommend', label: 'Recommender' },
      { href: '/pricing', label: 'Pricing' },
    ],
  },
  {
    title: 'Discover',
    links: [
      { href: '/marketplace', label: 'Marketplace' },
      { href: '/trending', label: 'Trending' },
      { href: '/partners', label: 'Partners' },
    ],
  },
  {
    title: 'Company',
    links: [
      { href: '/docs', label: 'Docs' },
      { href: '/contact', label: 'Contact' },
      { href: '/privacy', label: 'Privacy' },
      { href: '/terms', label: 'Terms' },
    ],
  },
];

// Full-screen tools that shouldn't carry a footer.
const HIDDEN_PREFIXES = ['/generate', '/workspace', '/preview', '/job'];

export function SiteFooter() {
  const pathname = usePathname() ?? '';
  if (HIDDEN_PREFIXES.some((p) => pathname.startsWith(p))) return null;

  return (
    <footer className="mt-32 border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-12 px-6 py-14 md:grid-cols-[1.5fr_repeat(3,1fr)]">
        <div className="space-y-4">
          <Logo />
          <p className="max-w-xs text-sm leading-relaxed text-ink-3">
            Describe an app in plain words. Get a working Next.js project you can preview, deploy and sell.
          </p>
        </div>
        {columns.map((col) => (
          <div key={col.title}>
            <p className="mb-3 text-[13px] font-medium text-ink">{col.title}</p>
            <ul className="space-y-2">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-[13px] text-ink-3 transition-colors hover:text-ink">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-6 py-5 text-xs text-ink-4 sm:flex-row">
          <span>© {new Date().getFullYear()} AutoForge</span>
          <ThemeToggle />
        </div>
      </div>
    </footer>
  );
}
