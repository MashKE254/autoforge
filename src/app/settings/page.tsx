'use client';

import { signOut, useSession } from 'next-auth/react';
import { useEffect, useState } from 'react';
import { Facts, Panel, Pill } from '@/components/account/billing-panels';
import { ThemeToggle } from '@/components/brand/theme-toggle';

interface KeyStatus {
  hasKey: boolean;
  last4: string | null;
}

export default function AccountSettings() {
  const { data: session } = useSession();

  // null until the saved-key status has loaded
  const [keyStatus, setKeyStatus] = useState<KeyStatus | null>(null);
  const [anthropicKey, setAnthropicKey] = useState('');
  const [busy, setBusy] = useState<'save' | 'remove' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/user/anthropic-key')
      .then((res) => (res.ok ? res.json() : { hasKey: false, last4: null }))
      .then(setKeyStatus)
      .catch(() => setKeyStatus({ hasKey: false, last4: null }));
  }, []);

  const saveKey = async () => {
    setBusy('save');
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/user/anthropic-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: anthropicKey }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not save the key.');
        return;
      }
      setKeyStatus(data);
      setAnthropicKey('');
      setNotice('Key saved. Your next generations use it.');
    } catch {
      setError('Could not save the key. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const removeKey = async () => {
    setBusy('remove');
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/user/anthropic-key', { method: 'DELETE' });
      if (!res.ok) {
        setError('Could not remove the key. Please try again.');
        return;
      }
      setKeyStatus({ hasKey: false, last4: null });
      setNotice('Key removed. Generations use AutoForge’s key again.');
    } catch {
      setError('Could not remove the key. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <Panel title="Profile" description="From the Google or GitHub account you sign in with">
        <div className="flex items-center gap-4">
          {session?.user?.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={session.user.image} alt="" className="size-12 rounded-full border border-line" />
          ) : (
            <span className="grid size-12 place-items-center rounded-full bg-surface-2 font-display text-xl italic">
              {(session?.user?.name || session?.user?.email || '?').charAt(0).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate font-medium">{session?.user?.name || 'No name'}</p>
            <p className="truncate text-sm text-ink-3">{session?.user?.email}</p>
          </div>
        </div>
        <p className="mt-4 text-xs text-ink-4">To change these, change them on that account and sign in again.</p>
      </Panel>

      <Panel
        title="Your Anthropic API key"
        description="Optional"
        aside={keyStatus?.hasKey ? <Pill tone="good">In use</Pill> : null}
      >
        <p className="max-w-xl text-sm text-ink-2">
          With your own key, your generations and edits run on it and are billed to your Anthropic account
          instead of AutoForge&apos;s. Get one in the{' '}
          <a
            href="https://console.anthropic.com/settings/keys"
            target="_blank"
            rel="noopener noreferrer"
            className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
          >
            Anthropic Console
          </a>
          . It&apos;s stored encrypted and never shown again.
        </p>

        {keyStatus === null ? (
          <div className="skeleton mt-5 h-10 w-full rounded-lg" aria-hidden />
        ) : (
          <div className="mt-5 space-y-4">
            {keyStatus.hasKey && (
              <Facts
                rows={[
                  {
                    label: 'Saved key',
                    value: (
                      <span className="flex items-center gap-3">
                        <span className="font-mono">sk-ant-…{keyStatus.last4}</span>
                        <button onClick={removeKey} disabled={busy !== null} className="text-sm text-ink-3 hover:text-danger disabled:opacity-50">
                          {busy === 'remove' ? 'Removing…' : 'Remove'}
                        </button>
                      </span>
                    ),
                  },
                ]}
              />
            )}

            <div>
              <label htmlFor="anthropic-key" className="text-sm text-ink-2">
                {keyStatus.hasKey ? 'Replace it' : 'API key'}
              </label>
              <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                <input
                  id="anthropic-key"
                  type="password"
                  placeholder="sk-ant-..."
                  autoComplete="off"
                  value={anthropicKey}
                  onChange={(e) => setAnthropicKey(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && anthropicKey.trim() && saveKey()}
                  className="h-10 min-w-0 flex-1 rounded-lg border border-line-strong bg-canvas px-3 font-mono text-sm text-ink placeholder:text-ink-4 focus:border-ink-4 focus:outline-none"
                />
                <button
                  onClick={saveKey}
                  disabled={busy !== null || !anthropicKey.trim()}
                  className="h-10 shrink-0 rounded-lg bg-ink px-5 text-sm font-medium text-canvas transition-opacity hover:opacity-85 disabled:opacity-40"
                >
                  {busy === 'save' ? 'Checking key…' : 'Save key'}
                </button>
              </div>
            </div>

            {error && <p className="text-sm text-danger">{error}</p>}
            {notice && <p className="text-sm text-ink-2">{notice}</p>}
          </div>
        )}
      </Panel>

      <Panel title="Appearance" description="Follow your system, or pick one" aside={<ThemeToggle />}>
        <p className="text-sm text-ink-3">Saved in this browser.</p>
      </Panel>

      <div className="flex justify-end pt-2">
        <button onClick={() => signOut({ callbackUrl: '/' })} className="h-9 rounded-lg px-3 text-sm text-ink-3 hover:bg-surface-2 hover:text-ink">
          Sign out
        </button>
      </div>
    </div>
  );
}
