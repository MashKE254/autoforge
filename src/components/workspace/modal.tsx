'use client';

import { useEffect } from 'react';
import { cn } from '@/lib/utils';

/** The dialog shell the workspace uses: quiet overlay, one panel, Esc to close. */
export function Modal({
  title,
  subtitle,
  onClose,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-ink/30" onClick={onClose} />
      <div
        className={cn(
          'relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-line-strong bg-surface text-ink shadow-[var(--shadow-lift)] animate-scale-in',
          className,
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-[-0.01em]">{title}</h2>
            {subtitle && <p className="mt-0.5 truncate text-sm text-ink-3">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="text-sm text-ink-3 transition-colors hover:text-ink">
            Close
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

/** A numbered step with the same markers as the build screen. */
export function StepRow({
  n,
  label,
  detail,
  state,
}: {
  n: number;
  label: string;
  detail?: string;
  state: 'todo' | 'active' | 'done';
}) {
  return (
    <li className="flex gap-4 py-2.5">
      <span className="w-6 shrink-0 pt-0.5 font-mono text-xs text-ink-4">{String(n).padStart(2, '0')}</span>
      <span
        className={cn(
          'relative mt-1.5 size-[9px] shrink-0 rounded-full border',
          state === 'done' && 'border-ink bg-ink',
          state === 'active' && 'border-ember bg-ember ring-4 ring-ember/15',
          state === 'todo' && 'border-line-strong',
        )}
      >
        {state === 'active' && <span className="absolute inset-0 animate-ping rounded-full bg-ember/40" />}
      </span>
      <div className="min-w-0">
        <p className={cn('text-sm', state === 'todo' ? 'text-ink-3' : 'text-ink', state === 'active' && 'font-medium')}>{label}</p>
        {detail && <p className="mt-0.5 text-xs text-ink-4">{detail}</p>}
      </div>
    </li>
  );
}
