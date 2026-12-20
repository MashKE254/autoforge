'use client';

/**
 * The workspace assistant: the original brief, measured facts about the
 * build, and a chat that edits the project through
 * POST /api/creations/[id]/update.
 */

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export interface ChangedFile {
  path: string;
  action: 'updated' | 'created';
  reason?: string;
}

export interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  files?: ChangedFile[];
  error?: boolean;
}

const SUGGESTIONS = [
  'Make the header stick to the top when scrolling',
  'Add an empty state for when there is no data yet',
  'Use a green accent colour instead',
  'Add a short FAQ section to the landing page',
];

export function AssistantPanel({
  prompt,
  facts,
  messages,
  working,
  onSend,
  onOpenFile,
  onOpenQuality,
  onHide,
}: {
  prompt: string;
  facts: { label: string; tone?: 'good' | 'warn' }[];
  messages: ChatMessage[];
  working: boolean;
  onSend: (text: string) => void;
  onOpenFile: (path: string) => void;
  onOpenQuality: () => void;
  onHide: () => void;
}) {
  const [draft, setDraft] = useState('');
  const [briefOpen, setBriefOpen] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages.length, working]);

  useEffect(() => {
    if (!working) return;
    const started = Date.now();
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 500);
    return () => {
      clearInterval(id);
      setElapsed(0);
    };
  }, [working]);

  // Grow the composer with its text, up to a limit.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [draft]);

  const send = (text = draft) => {
    const value = text.trim();
    if (!value || working) return;
    onSend(value);
    setDraft('');
  };

  const hasUserMessages = messages.some((m) => m.role === 'user');

  return (
    <div className="flex h-full min-h-0 flex-col bg-surface">
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-line px-4">
        <span className="text-sm font-medium">Assistant</span>
        <button onClick={onHide} className="text-xs text-ink-3 hover:text-ink">Hide</button>
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
        {/* Brief */}
        {prompt && (
          <div className="rounded-xl border border-line bg-canvas p-4">
            <p className="font-mono text-[11px] text-ink-4">your brief</p>
            <p className={cn('mt-2 font-display text-xl italic leading-snug', !briefOpen && 'line-clamp-4')}>
              &ldquo;{prompt}&rdquo;
            </p>
            {prompt.length > 160 && (
              <button onClick={() => setBriefOpen((o) => !o)} className="mt-1 text-xs text-ink-3 hover:text-ink">
                {briefOpen ? 'Show less' : 'Show all'}
              </button>
            )}
            {facts.length > 0 && (
              <button onClick={onOpenQuality} className="mt-3 flex flex-wrap gap-x-3 gap-y-1 border-t border-line pt-3 text-left text-xs text-ink-3 hover:text-ink">
                {facts.map((f) => (
                  <span key={f.label} className="inline-flex items-center gap-1.5">
                    <span className={cn('size-1.5 rounded-full', f.tone === 'warn' ? 'bg-sun' : f.tone === 'good' ? 'bg-mint' : 'bg-ink-4')} />
                    {f.label}
                  </span>
                ))}
              </button>
            )}
          </div>
        )}

        {/* Conversation */}
        <div className="mt-5 space-y-5">
          {messages.map((m) =>
            m.role === 'user' ? (
              <div key={m.id} className="ml-8 rounded-2xl rounded-br-md bg-ink px-3.5 py-2.5 text-sm leading-relaxed text-canvas">
                {m.content}
              </div>
            ) : (
              <div key={m.id} className="text-sm leading-relaxed">
                <p className="mb-1 font-mono text-[11px] text-ink-4">autoforge</p>
                <p className={cn('whitespace-pre-wrap', m.error ? 'text-danger' : 'text-ink-2')}>{m.content}</p>
                {m.files && m.files.length > 0 && (
                  <ul className="mt-3 overflow-hidden rounded-lg border border-line">
                    {m.files.map((f) => (
                      <li key={f.path} className="border-b border-line last:border-0">
                        <button onClick={() => onOpenFile(f.path)} className="block w-full px-3 py-2 text-left hover:bg-canvas">
                          <span className="flex items-baseline justify-between gap-3">
                            <span className="truncate font-mono text-xs">{f.path}</span>
                            <span className={cn('shrink-0 text-[11px]', f.action === 'created' ? 'text-mint' : 'text-ink-4')}>
                              {f.action === 'created' ? 'new' : 'edited'}
                            </span>
                          </span>
                          {f.reason && <span className="mt-0.5 line-clamp-2 block text-xs text-ink-3">{f.reason}</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ),
          )}

          {working && (
            <div className="text-sm">
              <p className="mb-1 font-mono text-[11px] text-ink-4">autoforge</p>
              <p className="flex items-center gap-2 text-ink-3">
                <span className="flex gap-1" aria-hidden>
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="size-1.5 animate-pulse rounded-full bg-ember" style={{ animationDelay: `${i * 200}ms` }} />
                  ))}
                </span>
                Reading your code and writing the change
                <span className="font-mono text-xs text-ink-4">{elapsed}s</span>
              </p>
            </div>
          )}
        </div>

        {!hasUserMessages && !working && (
          <div className="mt-6">
            <p className="font-mono text-[11px] text-ink-4">try asking</p>
            <div className="mt-2 flex flex-col items-start gap-1.5">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => { setDraft(s); inputRef.current?.focus(); }}
                  className="rounded-lg border border-line px-3 py-1.5 text-left text-xs text-ink-2 transition-colors hover:border-line-strong hover:text-ink"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Composer */}
      <div className="shrink-0 border-t border-line p-3">
        <div className="rounded-xl border border-line-strong bg-canvas transition-colors focus-within:border-ink-4">
          <label htmlFor="assistant-input" className="sr-only">Ask for a change</label>
          <textarea
            id="assistant-input"
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={2}
            disabled={working}
            placeholder="Describe a change…"
            className="block w-full resize-none bg-transparent px-3 pt-2.5 text-sm text-ink placeholder:text-ink-4 focus:outline-none disabled:opacity-60"
          />
          <div className="flex items-center justify-between px-2 pb-2">
            <span className="pl-1 text-[11px] text-ink-4">Changes are saved to your project</span>
            <button
              onClick={() => send()}
              disabled={!draft.trim() || working}
              className="h-7 rounded-md bg-ember px-3 text-xs font-medium text-white hover:opacity-90 disabled:bg-ink/10 disabled:text-ink-4"
            >
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
