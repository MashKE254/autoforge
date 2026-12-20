'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';


interface TrendingApp {
  id: string;
  shareId: string;
  title: string;
  description: string;
  creatorName: string;
  thumbnailUrl?: string;
  viewCount: number;
  remixCount: number;
  createdAt: string;
}

type SortBy = 'views' | 'remixes' | 'recent';

export default function TrendingPage() {
  const [apps, setApps] = useState<TrendingApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<SortBy>('views');

  useEffect(() => {
    fetchTrendingApps();
  }, [sortBy]);

  const fetchTrendingApps = async () => {
    try {
      const res = await fetch(`/api/share/trending?sortBy=${sortBy}`);
      const data = await res.json();

      if (data.success) {
        setApps(data.apps);
      }
    } catch (error) {
      console.error('Failed to fetch trending apps:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen text-ink">
      {/* Header */}
      <header className="border-b border-line">
        <div className="max-w-7xl mx-auto px-4 py-8">
          <div className="flex items-center gap-3 mb-4">
            <h1 className="text-4xl md:text-5xl font-semibold tracking-[-0.04em]">
              Trending Apps
            </h1>
          </div>
          <p className="text-ink-3 text-lg">
            Discover the most popular apps built with AutoForge
          </p>
        </div>
      </header>

      {/* Filters */}
      <div className="border-b border-line">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex gap-2">
            <button
              onClick={() => setSortBy('views')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                sortBy === 'views'
                  ? 'bg-ember text-white'
                  : 'bg-surface text-ink-3 hover:bg-surface-2 hover:text-ink'
              }`}
            >
              Most Viewed
            </button>
            <button
              onClick={() => setSortBy('remixes')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                sortBy === 'remixes'
                  ? 'bg-ember text-white'
                  : 'bg-surface text-ink-3 hover:bg-surface-2 hover:text-ink'
              }`}
            >
              Most Remixed
            </button>
            <button
              onClick={() => setSortBy('recent')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                sortBy === 'recent'
                  ? 'bg-ember text-white'
                  : 'bg-surface text-ink-3 hover:bg-surface-2 hover:text-ink'
              }`}
            >
              Recently Shared
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="text-ink-3">Loading trending apps...</div>
          </div>
        ) : apps.length === 0 ? (
          <div className="text-center py-20">
            <h2 className="text-2xl font-bold text-ink-3 mb-2">No trending apps yet</h2>
            <p className="text-ink-4">Be the first to share your creation!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {apps.map((app, index) => (
              <Link
                key={app.id}
                href={`/share/${app.shareId}`}
                className="group bg-surface border border-line rounded-2xl overflow-hidden hover:border-ember/50 transition-all"
              >
                {/* Rank Badge */}
                {index < 3 && (
                  <div className="absolute top-4 left-4 z-10">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg ${
                      index === 0 ? 'bg-sun text-ink' :
                      index === 1 ? 'bg-ink-4 text-ink' :
                      'bg-ember text-white'
                    }`}>
                      #{index + 1}
                    </div>
                  </div>
                )}

                {/* Thumbnail */}
                <div className="aspect-video bg-ember/20 relative overflow-hidden">
                  {app.thumbnailUrl ? (
                    <img
                      src={app.thumbnailUrl}
                      alt={app.title}
                      className="w-full h-full object-cover transition-transform duration-300"
                    />
                  ) : (
                    null
                  )}
                </div>

                {/* Content */}
                <div className="p-6">
                  <h3 className="text-xl font-bold mb-2 text-ink group-hover:text-ember/85 transition-colors line-clamp-2">
                    {app.title}
                  </h3>
                  <p className="text-ink-3 text-sm mb-4 line-clamp-2">
                    {app.description}
                  </p>

                  {/* Creator */}
                  <div className="flex items-center gap-2 mb-4 text-sm text-ink-4">
                    <div className="w-6 h-6 rounded-full bg-ember flex items-center justify-center text-xs font-bold text-white">
                      {app.creatorName?.charAt(0) || '?'}
                    </div>
                    <span>{app.creatorName}</span>
                  </div>

                  {/* Stats */}
                  <div className="flex items-center gap-4 text-sm">
                    <div className="flex items-center gap-1 text-ink-3">
                      <span>{app.viewCount.toLocaleString()}</span>
                    </div>
                    <div className="flex items-center gap-1 text-ink-3">
                      <span>{app.remixCount.toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>

      {/* CTA */}
      <div className="border-t border-line py-12">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <h2 className="text-3xl font-semibold tracking-[-0.035em] mb-4">Ready to Build?</h2>
          <p className="text-ink-3 mb-6">
            Create your own app in seconds and join the trending list
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-8 py-4 bg-ember text-white font-semibold rounded-lg transition-all"
          >
            Start Building
          </Link>
        </div>
      </div>
    </div>
  );
}
