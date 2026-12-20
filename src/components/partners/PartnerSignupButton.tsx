'use client';

/**
 * PARTNER SIGNUP BUTTON
 *
 * File: src/components/partners/PartnerSignupButton.tsx
 *
 * Handles partner program signup
 */

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { Button } from '../ui/button';

interface PartnerSignupButtonProps {
  tier: 'affiliate' | 'agency' | 'reseller';
  tierName: string;
  isAuthenticated: boolean;
}

export default function PartnerSignupButton({
  tier,
  tierName,
  isAuthenticated,
}: PartnerSignupButtonProps) {
  const router = useRouter();
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignup = async () => {
    // Not authenticated → redirect to login
    if (!isAuthenticated) {
      router.push(`/login?from=/partners/signup?tier=${tier}`);
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      // Call partner signup API
      const response = await fetch('/api/partners/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tier }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to join partner program');
      }

      const data = await response.json();

      // Redirect to partner dashboard
      router.push('/partners/dashboard');
    } catch (err) {
      console.error('Partner signup error:', err);
      setError(err instanceof Error ? err.message : 'Something went wrong');
      setIsProcessing(false);
    }
  };

  return (
    <div>
      <Button
        onClick={handleSignup}
        disabled={isProcessing}
        className="w-full bg-ember text-white font-semibold"
      >
        {isProcessing ? (
          <>
            <Loader2 className="w-5 h-5 mr-2 animate-spin" />
            Processing...
          </>
        ) : (
          <>
            Join as {tierName}
          </>
        )}
      </Button>

      {!isAuthenticated && (
        <p className="text-xs text-ink-4 mt-3 text-center">
          You'll be asked to sign in first
        </p>
      )}

      {error && (
        <div className="mt-4 p-3 bg-danger/10 border border-danger/20 rounded-lg">
          <p className="text-sm text-danger text-center">{error}</p>
        </div>
      )}
    </div>
  );
}
