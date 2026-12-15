/**
 * CUSTOMER PORTAL - My Apps
 *
 * File: src/app/portal/page.tsx
 *
 * Where end-users manage their purchased apps
 * NO JARGON. Simple interface: "My Apps" → Click → Use
 */

import { Suspense } from 'react';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import { Settings, Check, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import Image from 'next/image';

export const metadata = {
  title: 'My Apps - Customer Portal | AutoForge',
  description: 'Manage your purchased applications',
};

export default async function CustomerPortal() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.email) {
    redirect('/login?from=/portal');
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
  });

  if (!user) {
    redirect('/login');
  }

  // Get user's subscriptions
  const subscriptions = await prisma.appSubscription.findMany({
    where: {
      userId: user.id,
    },
    include: {
      publishedApp: {
        include: {
          user: {
            select: {
              name: true,
              image: true,
            },
          },
        },
      },
    },
    orderBy: {
      startedAt: 'desc',
    },
  });

  const activeSubscriptions = subscriptions.filter(s => s.status === 'ACTIVE');
  const cancelledSubscriptions = subscriptions.filter(s => s.status === 'CANCELLED');

  return (
    <div className="min-h-screen text-ink">
      {/* Header */}
      <section className="border-b border-line">
        <div className="container mx-auto px-6 max-w-6xl py-12">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl md:text-5xl font-semibold tracking-[-0.035em] mb-2">My Apps</h1>
              <p className="text-xl text-ink-3">
                {activeSubscriptions.length} {activeSubscriptions.length === 1 ? 'app' : 'apps'} ready to use
              </p>
            </div>

            {/* Account */}
            <div className="flex items-center gap-4">
              {user.image ? (
                <Image
                  src={user.image}
                  alt={user.name || 'User'}
                  width={48}
                  height={48}
                  className="rounded-full"
                />
              ) : (
                null
              )}
              <div className="text-right">
                <p className="font-semibold">{user.name || 'User'}</p>
                <p className="text-sm text-ink-4">{user.email}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Purchase success banner */}
      <Suspense>
        <PurchaseSuccessBanner />
      </Suspense>

      {/* Main Content */}
      <section className="py-12">
        <div className="container mx-auto px-6 max-w-6xl">
          {/* Active Apps */}
          {activeSubscriptions.length > 0 ? (
            <div className="mb-16">
              <h2 className="text-2xl font-bold mb-8">Your Apps</h2>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {activeSubscriptions.map((subscription) => {
                  const app = subscription.publishedApp;

                  return (
                    <div
                      key={subscription.id}
                      className="group relative bg-surface border border-line rounded-2xl overflow-hidden hover:bg-surface-2 hover:border-line-strong transition-all"
                    >
                      {/* App preview */}
                      {app.logoUrl ? (
                        <div className="h-48 bg-ember/10 overflow-hidden">
                          <img
                            src={app.logoUrl}
                            alt={app.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ) : (
                        null
                      )}

                      {/* Content */}
                      <div className="p-6">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex-1">
                            <h3 className="text-lg font-semibold mb-1">{app.name}</h3>
                            <p className="text-sm text-ink-3 line-clamp-2 mb-3">
                              {app.description}
                            </p>
                          </div>

                          {/* Status badge */}
                          <div className="flex items-center gap-1 px-2 py-1 bg-mint/10 border border-mint/20 rounded-lg text-xs text-mint ml-3">
                            Active
                          </div>
                        </div>

                        {/* Pricing info */}
                        <div className="flex items-center gap-2 text-sm text-ink-4 mb-4 pb-4 border-b border-line">
                          {app.pricingModel === 'FREE' ? (
                            'Free'
                          ) : app.pricingModel === 'SUBSCRIPTION' ? (
                            `$${app.monthlyPrice}/mo`
                          ) : (
                            `$${app.oneTimePrice} one-time`
                          )}
                          <span className="mx-2">•</span>
                          Since {new Date(subscription.startedAt).toLocaleDateString()}
                        </div>

                        {/* Actions */}
                        <div className="flex gap-2">
                          {app.deploymentUrl && (
                            <a
                              href={app.deploymentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-ember text-white rounded-xl font-semibold transition-all"
                            >
                              Open App
                            </a>
                          )}

                          <Link
                            href={`/portal/app/${app.id}`}
                            className="px-4 py-3 bg-surface border border-line rounded-xl hover:bg-surface-2 hover:border-line-strong transition-all"
                          >Open</Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Empty state */
            <div className="text-center py-20">
              <h3 className="text-2xl font-bold mb-3">No apps yet</h3>
              <p className="text-ink-3 mb-8 max-w-md mx-auto">
                Browse the marketplace to find apps that help you work faster
              </p>
              <Link href="/marketplace">
                <Button className="bg-ember">
                  Browse Marketplace
                </Button>
              </Link>
            </div>
          )}

          {/* Account Management */}
          {activeSubscriptions.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-16">
              <div className="p-6 bg-surface border border-line rounded-2xl">
                <h3 className="font-semibold mb-2">Billing</h3>
                <p className="text-sm text-ink-3 mb-4">
                  Manage your payment methods and invoices
                </p>
                <Link href="/portal/billing">
                  <Button variant="outline" size="sm" className="w-full border-line hover:bg-surface-2">
                    View Billing
                  </Button>
                </Link>
              </div>

              <div className="p-6 bg-surface border border-line rounded-2xl">
                <h3 className="font-semibold mb-2">Account Settings</h3>
                <p className="text-sm text-ink-3 mb-4">
                  Update your profile and preferences
                </p>
                <Link href="/settings">
                  <Button variant="outline" size="sm" className="w-full border-line hover:bg-surface-2">
                    Settings
                  </Button>
                </Link>
              </div>

              <div className="p-6 bg-surface border border-line rounded-2xl">
                <h3 className="font-semibold mb-2">Get More Apps</h3>
                <p className="text-sm text-ink-3 mb-4">
                  Discover new tools in the marketplace
                </p>
                <Link href="/marketplace">
                  <Button variant="outline" size="sm" className="w-full border-line hover:bg-surface-2">
                    Browse Apps
                  </Button>
                </Link>
              </div>
            </div>
          )}

          {/* Cancelled subscriptions */}
          {cancelledSubscriptions.length > 0 && (
            <div>
              <h2 className="text-xl font-bold mb-6 text-ink-3">Cancelled</h2>

              <div className="space-y-4">
                {cancelledSubscriptions.map((subscription) => {
                  const app = subscription.publishedApp;

                  return (
                    <div
                      key={subscription.id}
                      className="flex items-center justify-between p-6 bg-surface border border-line rounded-xl"
                    >
                      <div className="flex items-center gap-4">
                        {app.logoUrl ? (
                          <img
                            src={app.logoUrl}
                            alt={app.name}
                            className="w-12 h-12 rounded-lg object-cover"
                          />
                        ) : (
                          null
                        )}

                        <div>
                          <h3 className="font-semibold text-ink-2">{app.name}</h3>
                          <p className="text-sm text-ink-4">
                            Cancelled on{' '}
                            {subscription.cancelledAt
                              ? new Date(subscription.cancelledAt).toLocaleDateString()
                              : 'Unknown'}
                          </p>
                        </div>
                      </div>

                      <Link href={`/marketplace/${app.slug}`}>
                        <Button variant="outline" size="sm" className="border-line">
                          Reactivate
                        </Button>
                      </Link>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

// Success banner component
function PurchaseSuccessBanner() {
  // Check for success query param
  if (typeof window === 'undefined') return null;

  const searchParams = new URLSearchParams(window.location.search);
  const purchaseStatus = searchParams.get('purchase');

  if (purchaseStatus !== 'success') return null;

  return (
    <div className="bg-mint/10 border-y border-mint/20">
      <div className="container mx-auto px-6 max-w-6xl py-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-mint/20 flex items-center justify-center">
          </div>
          <div>
            <h3 className="font-semibold text-mint">Purchase successful!</h3>
            <p className="text-sm text-ink-3">Your new app is ready to use</p>
          </div>
        </div>
      </div>
    </div>
  );
}
