/**
 * Marketplace Grid Component
 * Displays apps in a responsive grid - Minimalistic Design
 */

'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';

import Image from 'next/image';

interface MarketplaceApp {
  id: string;
  name: string;
  slug: string;
  description: string;
  logoUrl: string | null;
  pricingModel: string;
  price: number;
  totalCustomers: number;
  creator: {
    name: string;
    image: string | null;
  };
  deploymentUrl: string | null;
  createdAt: Date;
}

interface MarketplaceGridProps {
  apps: MarketplaceApp[];
}

export function MarketplaceGrid({ apps }: MarketplaceGridProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {apps.map((app) => (
        <AppCard key={app.id} app={app} />
      ))}
    </div>
  );
}

function AppCard({ app }: { app: MarketplaceApp }) {
  const formattedPrice = app.pricingModel === 'FREE'
    ? 'Free'
    : `$${(app.price / 100).toFixed(0)}${app.pricingModel === 'SUBSCRIPTION' ? '/mo' : ''}`;

  return (
    <Link
      href={`/marketplace/${app.slug}`}
      className="group block border border-line rounded-xl overflow-hidden hover:border-ember/50 transition-all duration-200 bg-surface"
    >
      {/* App Preview */}
      <div className="relative h-48 bg-surface overflow-hidden">
        {app.logoUrl ? (
          <Image
            src={app.logoUrl}
            alt={app.name}
            fill
            className="object-cover"
          />
        ) : (
          <div className="flex items-center justify-center h-full">
            <div className="text-5xl font-semibold tracking-[-0.035em] text-ink-4">
              {app.name.charAt(0).toUpperCase()}
            </div>
          </div>
        )}

        {/* Hover Overlay */}
        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200" />

        {/* Preview Icon */}
      </div>

      {/* Content */}
      <div className="p-6">
        {/* Header */}
        <div className="flex items-start justify-between mb-3">
          <h3 className="text-lg font-semibold text-ink group-hover:text-ember/85 transition-colors">
            {app.name}
          </h3>
          <div className="text-sm font-medium text-ink shrink-0 ml-3">
            {formattedPrice}
          </div>
        </div>

        {/* Description */}
        <p className="text-sm text-ink-3 line-clamp-2 mb-4 min-h-[2.5rem]">
          {app.description}
        </p>

        {/* Footer */}
        <div className="flex items-center justify-between pt-4 border-t border-line">
          {/* Creator */}
          <div className="flex items-center gap-2">
            {app.creator.image ? (
              <Image
                src={app.creator.image}
                alt={app.creator.name}
                width={20}
                height={20}
                className="rounded-full"
              />
            ) : (
              <div className="w-5 h-5 rounded-full bg-surface-2 flex items-center justify-center text-[10px] font-medium text-ink-3">
                {app.creator.name.charAt(0).toUpperCase()}
              </div>
            )}
            <span className="text-xs text-ink-4">{app.creator.name}</span>
          </div>

          {/* Users Count */}
          <div className="text-xs text-ink-4">
            {app.totalCustomers > 0 && `${app.totalCustomers} ${app.totalCustomers === 1 ? 'user' : 'users'}`}
          </div>
        </div>
      </div>
    </Link>
  );
}
