'use client';

import { useState } from 'react';
import { Check, Twitter, Copy } from 'lucide-react';

interface ShareButtonProps {
  generationJobId: string;
  title?: string;
  description?: string;
}

export default function ShareButton({ generationJobId, title, description }: ShareButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [shareLink, setShareLink] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const createShareLink = async () => {
    if (shareLink) {
      setIsOpen(true);
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/share/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          generationJobId,
          title,
          description,
          showCode: false
        })
      });

      const data = await res.json();

      if (data.success) {
        setShareLink(data.shareLink.url);
        setIsOpen(true);
      }
    } catch (error) {
      console.error('Failed to create share link:', error);
    } finally {
      setLoading(false);
    }
  };

  const copyLink = () => {
    if (shareLink) {
      navigator.clipboard.writeText(shareLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const shareOnTwitter = () => {
    if (!shareLink) return;
    const text = `Check out what I just built with AutoForge! ${title || ''} `;
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(shareLink)}`, '_blank');
  };

  const shareOnLinkedIn = () => {
    if (!shareLink) return;
    window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareLink)}`, '_blank');
  };

  return (
    <>
      {/* Share Button */}
      <button
        onClick={createShareLink}
        disabled={loading}
        className="flex items-center gap-2 px-4 py-2 bg-ember text-white font-semibold rounded-lg disabled:opacity-50 transition-all"
      >
        {loading ? 'Creating...' : 'Share'}
      </button>

      {/* Share Modal */}
      {isOpen && shareLink && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80" onClick={() => setIsOpen(false)}>
          <div className="bg-surface border border-line-strong rounded-2xl p-6 max-w-md w-full shadow-[var(--shadow-lift)]" onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl font-bold text-ink flex items-center gap-2">
                Share Your App
              </h3>
              <button
                onClick={() => setIsOpen(false)}
                className="text-ink-3 hover:text-ink transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Share Link */}
            <div className="mb-6">
              <label className="text-sm text-ink-3 mb-2 block">Share Link</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={shareLink}
                  readOnly
                  className="flex-1 px-4 py-3 bg-surface border border-line rounded-lg text-ink focus:outline-none focus:border-ember transition-colors"
                />
                <button
                  onClick={copyLink}
                  className="px-4 py-3 bg-ember hover:bg-ember/85 text-white rounded-lg transition-colors flex items-center gap-2"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Social Share Buttons */}
            <div className="mb-6">
              <label className="text-sm text-ink-3 mb-2 block">Share on Social Media</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={shareOnTwitter}
                  className="flex items-center justify-center gap-2 px-4 py-3 bg-[#1DA1F2] hover:bg-[#1a8cd8] text-white rounded-lg transition-colors"
                >
                  Twitter
                </button>
                <button
                  onClick={shareOnLinkedIn}
                  className="flex items-center justify-center gap-2 px-4 py-3 bg-[#0A66C2] hover:bg-[#004182] text-white rounded-lg transition-colors"
                >
                  LinkedIn
                </button>
              </div>
            </div>

            {/* View Share Page */}
            <a
              href={shareLink}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 w-full px-4 py-3 bg-surface hover:bg-surface-2 text-ink border border-line rounded-lg transition-colors"
            >
              View Share Page
            </a>

            {/* Info */}
            <div className="mt-6 p-4 bg-ember/10 border border-ember/20 rounded-lg">
              <p className="text-sm text-ink-2">
                <strong>Pro tip:</strong> Share your creation on social media to inspire others and grow your audience!
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
