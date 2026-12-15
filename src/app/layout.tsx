/**
 * AutoForge Root Layout
 *
 * File: src/app/layout.tsx
 *
 * Fonts, theme, header, footer and the dotted-canvas backdrop.
 */

import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono, Instrument_Serif } from 'next/font/google';
import { Providers } from '@/components/providers';
import Header from '@/components/header';
import { SiteFooter } from '@/components/brand/site-footer';
import './globals.css';

const geist = Geist({ subsets: ['latin'], display: 'swap', variable: '--font-geist' });
const geistMono = Geist_Mono({ subsets: ['latin'], display: 'swap', variable: '--font-geist-mono' });
const instrument = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  display: 'swap',
  variable: '--font-instrument',
});

export const metadata: Metadata = {
  title: 'AutoForge - AI-Powered App Generation',
  description: 'Generate production-ready Next.js applications from a single prompt. Beautiful UI, working code, instant preview.',
  keywords: ['AI', 'code generation', 'Next.js', 'React', 'TypeScript', 'app builder'],
  authors: [{ name: 'AutoForge' }],
  creator: 'AutoForge',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://autoforge.dev',
    title: 'AutoForge - AI-Powered App Generation',
    description: 'Generate production-ready Next.js applications from a single prompt.',
    siteName: 'AutoForge',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AutoForge - AI-Powered App Generation',
    description: 'Generate production-ready Next.js applications from a single prompt.',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f6f4ef' },
    { media: '(prefers-color-scheme: dark)', color: '#0d0c0a' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${geist.variable} ${geistMono.variable} ${instrument.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-canvas font-sans text-ink antialiased">
        <Providers>
          <Header />
          {children}
          <SiteFooter />
        </Providers>
      </body>
    </html>
  );
}
