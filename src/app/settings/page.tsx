'use client';

import { useSession } from 'next-auth/react';
import { useEffect, useState } from 'react';
import { Save, Loader2, Key, Trash2, CheckCircle2 } from 'lucide-react';

interface KeyStatus {
  hasKey: boolean;
  last4: string | null;
}

export default function ProfileSettings() {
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
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-bold mb-1">Profile Information</h2>
        <p className="text-sm text-gray-400">From the Google or GitHub account you sign in with</p>
      </div>

      <div className="grid gap-6">
        <div className="grid gap-2">
          <label className="text-sm font-medium text-gray-300">Display Name</label>
          <input
            type="text"
            value={session?.user?.name || ''}
            disabled
            className="bg-[#0A0A0B] border border-white/10 rounded-lg px-4 py-2.5 opacity-50 cursor-not-allowed"
          />
        </div>
        <div className="grid gap-2">
          <label className="text-sm font-medium text-gray-300">Email Address</label>
          <input
            type="email"
            value={session?.user?.email || ''}
            disabled
            className="bg-[#0A0A0B] border border-white/10 rounded-lg px-4 py-2.5 opacity-50 cursor-not-allowed"
          />
        </div>
      </div>

      <hr className="border-white/10" />

      <div>
        <h2 className="text-xl font-bold mb-1">Your Anthropic API Key</h2>
        <p className="text-sm text-gray-400">
          Optional. With your own key, your generations and edits run on it and are billed to
          your Anthropic account instead of AutoForge&apos;s. Get a key in the{' '}
          <a
            href="https://console.anthropic.com/settings/keys"
            target="_blank"
            rel="noopener noreferrer"
            className="text-violet-400 hover:text-violet-300 underline underline-offset-2"
          >
            Anthropic Console
          </a>
          . It is stored encrypted and never shown again.
        </p>
      </div>

      {keyStatus === null ? (
        <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
      ) : (
        <div className="grid gap-4">
          {keyStatus.hasKey && (
            <div className="flex items-center justify-between gap-4 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-4 py-3">
              <span className="flex items-center gap-2 text-sm text-emerald-300">
                <CheckCircle2 className="w-4 h-4" />
                Using your key <span className="font-mono">sk-ant-…{keyStatus.last4}</span>
              </span>
              <button
                onClick={removeKey}
                disabled={busy !== null}
                className="flex items-center gap-1.5 text-sm text-gray-300 hover:text-red-300 disabled:opacity-50"
              >
                {busy === 'remove' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                Remove
              </button>
            </div>
          )}

          <div className="grid gap-2">
            <label className="text-sm font-medium text-gray-300 flex items-center gap-2">
              <Key className="w-4 h-4" /> {keyStatus.hasKey ? 'Replace key' : 'Anthropic API Key'}
            </label>
            <input
              type="password"
              placeholder="sk-ant-..."
              autoComplete="off"
              value={anthropicKey}
              onChange={(e) => setAnthropicKey(e.target.value)}
              className="bg-[#0A0A0B] border border-white/10 rounded-lg px-4 py-2.5 focus:outline-none focus:border-violet-500 font-mono"
            />
          </div>

          {error && <p className="text-sm text-red-400">{error}</p>}
          {notice && <p className="text-sm text-emerald-400">{notice}</p>}

          <div className="flex justify-end">
            <button
              onClick={saveKey}
              disabled={busy !== null || !anthropicKey.trim()}
              className="flex items-center gap-2 bg-white text-black px-6 py-2.5 rounded-lg font-medium hover:bg-gray-100 transition-colors disabled:opacity-50"
            >
              {busy === 'save' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {busy === 'save' ? 'Checking key…' : 'Save Key'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
