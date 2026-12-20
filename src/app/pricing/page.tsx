/**
 * Platform Pricing Page
 * 
 * File: src/app/pricing/page.tsx
 * 
 * Shows AutoForge subscription plans for creators.
 */

'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Check, Loader2 } from 'lucide-react';

// Plan data
const plans = [
  {
    id: 'STARTER',
    name: 'Starter',
    description: 'Perfect for getting started with your first SaaS',
    monthlyPrice: 49,
    yearlyPrice: 470,
    platformFee: 8,
    features: [
      'Up to 5 published apps',
      'Unlimited generations',
      'Live preview & code editor',
      'One-click Vercel deployment',
      'Stripe payment integration',
      '8% platform fee on revenue',
      'Email support',
    ],
  },
  {
    id: 'PRO',
    name: 'Pro',
    description: 'For creators scaling their SaaS portfolio',
    monthlyPrice: 99,
    yearlyPrice: 950,
    platformFee: 6,
    popular: true,
    features: [
      'Up to 20 published apps',
      'Everything in Starter',
      'Custom domains',
      'Priority code generation',
      'Advanced analytics',
      '6% platform fee on revenue',
      'Priority support',
    ],
  },
  {
    id: 'BUSINESS',
    name: 'Business',
    description: 'For agencies and power users',
    monthlyPrice: 249,
    yearlyPrice: 2390,
    platformFee: 4,
    features: [
      'Unlimited published apps',
      'Everything in Pro',
      'White-label options',
      'Team collaboration (coming soon)',
      'API access',
      '4% platform fee on revenue',
      'Dedicated support',
    ],
  },
];

export default function PricingPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const [isYearly, setIsYearly] = useState(false);
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);

  const handleSubscribe = async (planId: string) => {
    if (!session) {
      // Redirect to login with return URL
      router.push(`/login?callbackUrl=${encodeURIComponent(`/pricing?plan=${planId}`)}`);
      return;
    }

    setLoadingPlan(planId);

    try {
      const response = await fetch('/api/stripe/create-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId,
          billingInterval: isYearly ? 'yearly' : 'monthly',
        }),
      });

      const data = await response.json();

      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error(data.error || 'Failed to create checkout');
      }
    } catch (error) {
      console.error('Checkout error:', error);
      alert('Failed to start checkout. Please try again.');
    } finally {
      setLoadingPlan(null);
    }
  };

  return (
    <div className="min-h-screen text-ink">
      {/* Header */}
      <div className="pt-24 pb-16 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-5xl sm:text-6xl font-semibold tracking-[-0.045em] mb-5">
            Pricing
          </h1>
          <p className="text-lg text-ink-3 max-w-xl mx-auto">
            14-day free trial on every plan. Cancel anytime.
          </p>

          {/* Billing toggle */}
          <div className="flex items-center justify-center gap-4 mt-8">
            <span className={isYearly ? 'text-ink-3' : 'text-ink font-medium'}>
              Monthly
            </span>
            <button
              onClick={() => setIsYearly(!isYearly)}
              className={`relative w-14 h-8 rounded-full transition-colors ${
                isYearly ? 'bg-ember' : 'bg-ink/15'
              }`}
            >
              <span
                className={`absolute top-1 left-0 w-6 h-6 rounded-full bg-white shadow-md transition-transform duration-300 ${
                  isYearly ? 'translate-x-7' : 'translate-x-1'
                }`}
              />
            </button>
            <span className={!isYearly ? 'text-ink-3' : 'text-ink font-medium'}>
              Yearly
              <span className="ml-2 text-xs text-mint">Save 20%</span>
            </span>
          </div>
        </div>
      </div>

      {/* Pricing cards */}
      <div className="max-w-7xl mx-auto px-4 pb-24">
        <div className="grid md:grid-cols-3 gap-4">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className={`relative rounded-xl bg-surface p-8 border ${
                plan.popular ? 'border-ink' : 'border-line'
              }`}
            >
              {plan.popular && (
                <span className="absolute top-8 right-8 text-xs font-medium text-ember">
                  Most popular
                </span>
              )}

              <div className="mb-6">
                <h3 className="text-lg font-semibold mb-1">{plan.name}</h3>
                <p className="text-ink-3 text-sm">{plan.description}</p>
              </div>

              <div className="mb-6">
                <div className="flex items-baseline gap-1">
                  <span className="text-5xl font-semibold tracking-tight">
                    ${isYearly ? Math.round(plan.yearlyPrice / 12) : plan.monthlyPrice}
                  </span>
                  <span className="text-ink-3">/month</span>
                </div>
                {isYearly && (
                  <p className="text-sm text-ink-3 mt-1">
                    ${plan.yearlyPrice} billed annually
                  </p>
                )}
                <div className="mt-2 text-sm text-ink-3">
                  <span>{plan.platformFee}% platform fee</span>
                </div>
              </div>

              <button
                onClick={() => handleSubscribe(plan.id)}
                disabled={loadingPlan !== null}
                className={`w-full h-10 px-4 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-2 ${
                  plan.popular
                    ? 'bg-ink hover:bg-ink/85 text-canvas'
                    : 'bg-surface-2 hover:bg-ink/10 text-ink'
                } disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                {loadingPlan === plan.id ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  'Get started'
                )}
              </button>

              <ul className="mt-8 space-y-2.5 border-t border-line pt-6">
                {plan.features.map((feature, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm">
                    <span className="text-ink-2">{feature}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Enterprise */}
        <div className="mt-12 text-center">
          <p className="text-ink-3 mb-4">
            Need more? Looking for custom solutions?
          </p>
          <Link
            href="/contact"
            className="inline-flex items-center gap-2 text-ember hover:text-ember/85"
          >
            Contact us for Enterprise pricing
          </Link>
        </div>

        {/* FAQ teaser */}
        <div className="mt-24 text-center">
          <h2 className="text-2xl font-bold mb-4">Questions?</h2>
          <p className="text-ink-3 mb-6">
            Check out our FAQ or reach out to our support team.
          </p>
          <div className="flex items-center justify-center gap-4">
            <Link
              href="/faq"
              className="px-6 py-3 rounded-lg bg-surface-2 hover:bg-ink/10 transition-colors"
            >
              View FAQ
            </Link>
            <Link
              href="/contact"
              className="px-6 py-3 rounded-lg bg-surface-2 hover:bg-ink/10 transition-colors"
            >
              Contact Support
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
