'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';


export default function ConnectCompletePage() {
  const router = useRouter();

  useEffect(() => {
    // Check for pending monetization
    const pending = sessionStorage.getItem('monetize_pending');
    if (pending) {
      sessionStorage.removeItem('monetize_pending');
      // Resume monetization flow
      router.push('/dashboard');
    }
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-ink mb-2">
          Stripe Connected!
        </h1>
        <p className="text-ink-3 mb-6">
          Your account is now set up to receive payments.
        </p>
        <button
          onClick={() => router.push('/dashboard/billing')}
          className="px-6 py-3 bg-ember rounded-lg text-white font-medium"
        >
          Continue to Dashboard
        </button>
      </div>
    </div>
  );
}