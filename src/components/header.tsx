'use client';

/**
 * AutoForge Header
 *
 * File: src/components/header.tsx
 *
 * A quiet full-width bar: logo, sections, account. Hidden on the
 * full-screen workspace.
 */

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';
import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Logo } from '@/components/brand/logo';
import { ThemeToggle } from '@/components/brand/theme-toggle';

const navLinks = [
  { href: '/dashboard', label: 'Dashboard', exact: true },
  { href: '/dashboard/creator', label: 'My apps' },
  { href: '/marketplace', label: 'Marketplace' },
  { href: '/recommend', label: 'Recommender' },
  { href: '/pricing', label: 'Pricing' },
];

const accountLinks = [
  { href: '/settings', label: 'Settings' },
  { href: '/dashboard/billing', label: 'Billing' },
  { href: '/dashboard/earnings', label: 'Earnings' },
  { href: '/pricing', label: 'Plans' },
];

// Full-screen tools draw their own chrome.
const HIDDEN_PREFIXES = ['/generate', '/workspace', '/preview'];

function isActive(pathname: string, href: string, exact?: boolean) {
  return exact ? pathname === href : pathname === href || pathname.startsWith(href + '/');
}

export default function Header() {
  const pathname = usePathname() ?? '';
  const { data: session } = useSession();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setUserMenuOpen(false);
  }, [pathname]);

  if (HIDDEN_PREFIXES.some((p) => pathname.startsWith(p))) return null;

  const initial = (session?.user?.name?.[0] || session?.user?.email?.[0] || 'U').toUpperCase();

  return (
    <header
      className={cn(
        'sticky top-0 z-50 border-b transition-colors duration-300',
        scrolled ? 'glass border-line' : 'border-transparent bg-canvas',
      )}
    >
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
        <div className="flex items-center gap-10">
          <Logo />
          <nav className="hidden items-center gap-7 lg:flex">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'text-[13px] transition-colors',
                  isActive(pathname, link.href, link.exact) ? 'text-ink' : 'text-ink-3 hover:text-ink',
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {session ? (
            <>
              <Link
                href="/dashboard"
                className="hidden h-8 items-center rounded-lg bg-ink px-3.5 text-[13px] font-medium text-canvas transition-opacity hover:opacity-85 sm:inline-flex"
              >
                New app
              </Link>
              <div className="relative">
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  aria-label="Account menu"
                  aria-expanded={userMenuOpen}
                  className="grid size-8 place-items-center rounded-full border border-line-strong bg-surface text-[13px] font-medium text-ink transition-colors hover:border-ink-4"
                >
                  {initial}
                </button>

                {userMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setUserMenuOpen(false)} />
                    <div className="absolute right-0 z-50 mt-2 w-60 origin-top-right animate-scale-in rounded-xl border border-line bg-surface p-1 shadow-[var(--shadow-lift)]">
                      <div className="border-b border-line px-3 pb-2.5 pt-2">
                        <p className="truncate text-[13px] font-medium text-ink">{session.user?.name || 'Your account'}</p>
                        <p className="truncate text-xs text-ink-4">{session.user?.email}</p>
                      </div>
                      <div className="py-1">
                        {accountLinks.map(({ href, label }) => (
                          <Link
                            key={href}
                            href={href}
                            className="block rounded-md px-3 py-1.5 text-[13px] text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink"
                          >
                            {label}
                          </Link>
                        ))}
                      </div>
                      <div className="flex items-center justify-between border-t border-line px-3 py-2.5">
                        <span className="text-[13px] text-ink-3">Theme</span>
                        <ThemeToggle />
                      </div>
                      <button
                        onClick={() => signOut()}
                        className="block w-full rounded-md border-t border-line px-3 py-2 text-left text-[13px] text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink"
                      >
                        Sign out
                      </button>
                    </div>
                  </>
                )}
              </div>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden h-8 items-center px-3 text-[13px] text-ink-3 transition-colors hover:text-ink sm:inline-flex"
              >
                Sign in
              </Link>
              <Link
                href="/login"
                className="inline-flex h-8 items-center rounded-lg bg-ink px-3.5 text-[13px] font-medium text-canvas transition-opacity hover:opacity-85"
              >
                Get started
              </Link>
            </>
          )}

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Menu"
            aria-expanded={mobileMenuOpen}
            className="grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-surface-2 hover:text-ink lg:hidden"
          >
            {mobileMenuOpen ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-line bg-canvas px-6 py-3 lg:hidden">
          <nav className="flex flex-col">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'py-2.5 text-[15px]',
                  isActive(pathname, link.href, link.exact) ? 'text-ink' : 'text-ink-3',
                )}
              >
                {link.label}
              </Link>
            ))}
            {session && (
              <>
                <div className="my-2 border-t border-line" />
                {accountLinks.map(({ href, label }) => (
                  <Link key={href} href={href} className="py-2.5 text-[15px] text-ink-3">
                    {label}
                  </Link>
                ))}
                <button onClick={() => signOut()} className="py-2.5 text-left text-[15px] text-ink-3">
                  Sign out
                </button>
              </>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
