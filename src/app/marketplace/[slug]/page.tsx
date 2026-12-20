/**
 * APP DETAIL PAGE - One-Click Purchase
 *
 * File: src/app/marketplace/[slug]/page.tsx
 *
 * Simple, non-technical app purchase page
 * NO JARGON. Just: "Try it → Buy it"
 */

import { Suspense } from 'react';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { notFound } from 'next/navigation';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import Image from 'next/image';
import PurchaseButton from '@/components/marketplace/PurchaseButton';

interface AppDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: AppDetailPageProps) {
  const { slug } = await params;
  const app = await getAppBySlug(slug);

  if (!app) {
    return {
      title: 'App Not Found',
    };
  }

  return {
    title: `${app.name} - AutoForge Marketplace`,
    description: app.description,
  };
}

export default async function AppDetailPage({ params }: AppDetailPageProps) {
  const { slug } = await params;
  const app = await getAppBySlug(slug);
  const session = await getServerSession(authOptions);

  if (!app) {
    notFound();
  }

  // Check if user already owns this app
  const userOwnsApp = session?.user?.email
    ? await checkUserOwnsApp(session.user.email, app.id)
    : false;

  const priceDisplay = app.pricingModel === 'FREE'
    ? 'Free'
    : app.pricingModel === 'SUBSCRIPTION'
    ? `$${app.monthlyPrice}/mo`
    : `$${app.oneTimePrice} one-time`;

  return (
    <div className="min-h-screen text-ink">
      {/* Hero Section */}
      <section className="border-b border-line">
        <div className="container mx-auto px-6 max-w-6xl py-16">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Left: Info */}
            <div>
              {/* Category badge */}
              <h1 className="text-5xl md:text-6xl font-semibold tracking-[-0.035em] mb-6 leading-tight">
                {app.name}
              </h1>

              <p className="text-xl text-ink-3 mb-8 leading-relaxed">
                {app.description}
              </p>

              {/* Stats */}
              <div className="flex items-center gap-8 mb-8">
                <div className="flex items-center gap-2 text-ink-3">
                  <span className="text-lg font-semibold text-ink">
                    {app.totalCustomers}
                  </span>
                  <span className="text-sm">users</span>
                </div>

                <div className="flex items-center gap-2 text-ink-3">
                  <span className="text-lg font-semibold text-ink">4.8</span>
                  <span className="text-sm">(127 reviews)</span>
                </div>
              </div>

              {/* Creator */}
              <div className="flex items-center gap-3 mb-10 pb-10 border-b border-line">
                {app.creator.image ? (
                  <Image
                    src={app.creator.image}
                    alt={app.creator.name}
                    width={48}
                    height={48}
                    className="rounded-full"
                  />
                ) : (
                  null
                )}
                <div>
                  <p className="text-sm text-ink-4">Created by</p>
                  <p className="font-semibold">{app.creator.name}</p>
                </div>
              </div>

              {/* Purchase CTA */}
              {userOwnsApp ? (
                <div className="space-y-4">
                  <div className="p-6 bg-mint/10 border border-mint/20 rounded-2xl">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-12 h-12 rounded-full bg-mint/20 flex items-center justify-center">
                      </div>
                      <div>
                        <h3 className="font-semibold text-lg">You own this app</h3>
                        <p className="text-sm text-ink-3">Access it anytime</p>
                      </div>
                    </div>
                    <Link href="/dashboard">
                      <Button className="w-full bg-mint hover:bg-mint/85">
                        Go to My Apps
                      </Button>
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Price */}
                  <div className="p-6 bg-surface border border-line rounded-2xl">
                    <div className="flex items-baseline gap-3 mb-2">
                      <span className="text-5xl font-semibold tracking-[-0.035em]">
                        {priceDisplay}
                      </span>
                      {app.pricingModel === 'SUBSCRIPTION' && (
                        <span className="text-ink-4">per month</span>
                      )}
                    </div>
                    {app.pricingModel === 'SUBSCRIPTION' && (
                      <p className="text-sm text-ink-4">
                        Cancel anytime • Instant access
                      </p>
                    )}
                  </div>

                  {/* Purchase button */}
                  <PurchaseButton
                    appId={app.id}
                    appName={app.name}
                    price={app.pricingModel === 'SUBSCRIPTION' ? app.monthlyPrice : app.oneTimePrice}
                    pricingModel={app.pricingModel}
                    isAuthenticated={!!session}
                  />

                  {/* Trust badges */}
                  <div className="grid grid-cols-3 gap-3 text-center text-xs text-ink-4">
                    <div className="flex flex-col items-center gap-2">
                      <span>Secure</span>
                    </div>
                    <div className="flex flex-col items-center gap-2">
                      <span>Instant</span>
                    </div>
                    <div className="flex flex-col items-center gap-2">
                      <span>24/7 Support</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Right: Preview */}
            <div className="relative">
              {/* Preview frame */}
              <div className="relative rounded-2xl overflow-hidden border border-line bg-surface shadow-[var(--shadow-lift)]">
                {app.previewImageUrl ? (
                  <Image
                    src={app.previewImageUrl}
                    alt={`${app.name} preview`}
                    width={800}
                    height={600}
                    className="w-full h-auto"
                  />
                ) : app.deploymentUrl ? (
                  <iframe
                    src={app.deploymentUrl}
                    className="w-full h-[500px] bg-surface"
                    title={`${app.name} preview`}
                    sandbox="allow-scripts allow-same-origin"
                  />
                ) : (
                  <div className="w-full h-[500px] flex items-center justify-center bg-ember/10">
                    <div className="text-center">
                      <p className="text-ink-3">Preview coming soon</p>
                    </div>
                  </div>
                )}

                {/* Live demo button */}
                {app.deploymentUrl && (
                  <div className="absolute top-4 right-4">
                    <a
                      href={app.deploymentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2 bg-surface border border-line-strong rounded-lg text-sm font-medium hover:bg-surface-2 transition-colors"
                    >
                      Try Live Demo
                    </a>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 border-b border-line">
        <div className="container mx-auto px-6 max-w-6xl">
          <h2 className="text-3xl font-semibold tracking-[-0.035em] mb-12">What's included</h2>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {app.features.map((feature: string, index: number) => (
              <div
                key={index}
                className="flex items-start gap-4 p-6 bg-surface border border-line rounded-xl hover:bg-surface-2 transition-colors"
              >
                <div className="w-10 h-10 rounded-lg bg-ember/20 flex items-center justify-center flex-shrink-0">
                </div>
                <div>
                  <p className="text-ink-2">{feature}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-20 border-b border-line bg-surface">
        <div className="container mx-auto px-6 max-w-4xl">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-semibold tracking-[-0.035em] mb-4">How it works</h2>
            <p className="text-xl text-ink-3">Get started in 3 simple steps</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            <div className="text-center">
              <div className="w-16 h-16 rounded-2xl bg-ember flex items-center justify-center mx-auto mb-6">
                <span className="text-2xl font-bold text-ink">1</span>
              </div>
              <h3 className="text-xl font-semibold mb-3">Choose Your Plan</h3>
              <p className="text-ink-3">
                Select the pricing that works for you
              </p>
            </div>

            <div className="text-center">
              <div className="w-16 h-16 rounded-2xl bg-ember flex items-center justify-center mx-auto mb-6">
                <span className="text-2xl font-bold text-ink">2</span>
              </div>
              <h3 className="text-xl font-semibold mb-3">Instant Access</h3>
              <p className="text-ink-3">
                Start using the app immediately after purchase
              </p>
            </div>

            <div className="text-center">
              <div className="w-16 h-16 rounded-2xl bg-mint flex items-center justify-center mx-auto mb-6">
                <span className="text-2xl font-bold text-ink">3</span>
              </div>
              <h3 className="text-xl font-semibold mb-3">Customize & Scale</h3>
              <p className="text-ink-3">
                Add your branding and grow your business
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-20">
        <div className="container mx-auto px-6 max-w-3xl">
          <h2 className="text-3xl font-semibold tracking-[-0.035em] mb-12 text-center">
            Frequently Asked Questions
          </h2>

          <div className="space-y-6">
            <div className="p-6 bg-surface border border-line rounded-xl">
              <h3 className="font-semibold text-lg mb-2">
                Can I cancel anytime?
              </h3>
              <p className="text-ink-3">
                Yes! Cancel your subscription at any time from your dashboard. No questions asked.
              </p>
            </div>

            <div className="p-6 bg-surface border border-line rounded-xl">
              <h3 className="font-semibold text-lg mb-2">
                Do I get updates?
              </h3>
              <p className="text-ink-3">
                Yes! All apps receive automatic updates with new features and improvements.
              </p>
            </div>

            <div className="p-6 bg-surface border border-line rounded-xl">
              <h3 className="font-semibold text-lg mb-2">
                Can I customize the app?
              </h3>
              <p className="text-ink-3">
                Absolutely! Add your branding, customize features, and make it yours.
              </p>
            </div>

            <div className="p-6 bg-surface border border-line rounded-xl">
              <h3 className="font-semibold text-lg mb-2">
                What if I need help?
              </h3>
              <p className="text-ink-3">
                Our support team is available 24/7 to help you get the most out of your app.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      {!userOwnsApp && (
        <section className="border-t border-line bg-transparent">
          <div className="container mx-auto px-6 max-w-4xl py-20 text-center">
            <h2 className="text-4xl font-semibold tracking-[-0.035em] mb-6">
              Ready to get started?
            </h2>
            <p className="text-xl text-ink-3 mb-10">
              Join {app.totalCustomers} others using {app.name}
            </p>

            <PurchaseButton
              appId={app.id}
              appName={app.name}
              price={app.pricingModel === 'SUBSCRIPTION' ? app.monthlyPrice : app.oneTimePrice}
              pricingModel={app.pricingModel}
              isAuthenticated={!!session}
              size="lg"
            />

            <p className="text-sm text-ink-4 mt-6">
              30-day money-back guarantee • Secure checkout • Instant access
            </p>
          </div>
        </section>
      )}
    </div>
  );
}

// ============================================================================
// DATA FETCHING
// ============================================================================

async function getAppBySlug(slug: string) {
  const app = await prisma.publishedApp.findFirst({
    where: {
      slug,
      status: 'PUBLISHED',
    },
    include: {
      user: {
        select: {
          name: true,
          image: true,
          email: true,
        },
      },
    },
  });

  if (!app) {
    return null;
  }

  // PublishedApp has no per-app feature list yet; show the platform defaults
  const features = [
        'Full source code access',
        'Regular updates included',
        'Priority support',
        'Customizable branding',
        'No hidden fees',
        'Cancel anytime',
      ];

  return {
    id: app.id,
    name: app.name,
    slug: app.slug,
    description: app.description,
    logoUrl: app.logoUrl,
    previewImageUrl: app.logoUrl,
    deploymentUrl: app.deploymentUrl,
    pricingModel: app.pricingModel,
    monthlyPrice: app.monthlyPrice || 0,
    oneTimePrice: app.oneTimePrice || 0,
    totalCustomers: app.totalCustomers,
    features,
    creator: {
      name: app.user.name || 'Anonymous',
      image: app.user.image,
      email: app.user.email,
    },
  };
}

async function checkUserOwnsApp(email: string, appId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) return false;

  const subscription = await prisma.appSubscription.findFirst({
    where: {
      userId: user.id,
      publishedAppId: appId,
      status: 'ACTIVE',
    },
  });

  return !!subscription;
}
