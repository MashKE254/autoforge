'use client';

/**
 * The sketch board on the build screen: an impression of an app that draws
 * itself while the real one is generated. Outlines appear while planning,
 * blocks fill in while code is written, reviewers leave notes, and the
 * sketch "develops" into colour when the build is done.
 *
 * It is an illustration, labelled as such on screen. It never claims to be
 * the user's actual app or shows invented file names or results.
 */

import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

export type BoardPhase = 'read' | 'plan' | 'write' | 'review' | 'pack' | 'done' | 'failed';

type Kind =
  | 'nav' | 'title' | 'tile' | 'chart' | 'list' | 'table'
  | 'hero' | 'card' | 'bubble' | 'bubbleMe' | 'input';

interface Block {
  kind: Kind;
  x: number; y: number; w: number; h: number; // % of the window body
}

type Layout = 'dashboard' | 'grid' | 'chat';

const LAYOUTS: Record<Layout, Block[]> = {
  dashboard: [
    { kind: 'nav', x: 0, y: 0, w: 19, h: 100 },
    { kind: 'title', x: 23, y: 5, w: 73, h: 8 },
    { kind: 'tile', x: 23, y: 18, w: 23, h: 17 },
    { kind: 'tile', x: 48, y: 18, w: 23, h: 17 },
    { kind: 'tile', x: 73, y: 18, w: 23, h: 17 },
    { kind: 'chart', x: 23, y: 39, w: 48, h: 30 },
    { kind: 'list', x: 73, y: 39, w: 23, h: 30 },
    { kind: 'table', x: 23, y: 73, w: 73, h: 22 },
  ],
  grid: [
    { kind: 'title', x: 4, y: 5, w: 92, h: 8 },
    { kind: 'hero', x: 4, y: 17, w: 92, h: 23 },
    { kind: 'card', x: 4, y: 44, w: 29, h: 24 },
    { kind: 'card', x: 35.5, y: 44, w: 29, h: 24 },
    { kind: 'card', x: 67, y: 44, w: 29, h: 24 },
    { kind: 'card', x: 4, y: 71, w: 29, h: 24 },
    { kind: 'card', x: 35.5, y: 71, w: 29, h: 24 },
    { kind: 'card', x: 67, y: 71, w: 29, h: 24 },
  ],
  chat: [
    { kind: 'nav', x: 0, y: 0, w: 25, h: 100 },
    { kind: 'title', x: 29, y: 5, w: 67, h: 8 },
    { kind: 'bubble', x: 29, y: 18, w: 42, h: 11 },
    { kind: 'bubbleMe', x: 51, y: 33, w: 45, h: 13 },
    { kind: 'bubble', x: 29, y: 50, w: 50, h: 14 },
    { kind: 'bubbleMe', x: 61, y: 68, w: 35, h: 9 },
    { kind: 'input', x: 29, y: 84, w: 67, h: 11 },
  ],
};

/** Pick a layout that roughly suits the idea. */
export function layoutFor(prompt: string): Layout {
  const p = prompt.toLowerCase();
  if (/\b(chat|bot|assistant|messag|support|inbox|conversation)/.test(p)) return 'chat';
  if (/\b(store|shop|market|catalog|gallery|portfolio|recipe|blog|listing|course|menu|e-?commerce|directory)/.test(p)) return 'grid';
  return 'dashboard';
}

/** "A habit tracker with streaks" -> "Habit tracker". */
export function appNameFrom(prompt: string): string {
  const cleaned = prompt
    .trim()
    .replace(/^(please\s+)?((build|create|make|generate|design)\s+(me\s+)?)?/i, '')
    .replace(/^(an?|the|my)\s+/i, '');
  const head = cleaned.split(/\s+(with|for|that|which|where|to|so|using)\s+|[,.;:!?\n]/i)[0] ?? '';
  const words = head.split(/\s+/).filter(Boolean).slice(0, 4).join(' ');
  if (!words) return 'Your app';
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** "A habit tracker with streaks, reminders and email" -> its parts. */
export function ideaPartsFrom(prompt: string): string[] {
  return prompt
    .replace(/^(please\s+)?((build|create|make|generate|design)\s+(me\s+)?)?((an?|the|my)\s+)?/i, '')
    .split(/,|;|\.|\n|\s+(?:with|and|plus|including|that|which|where|for|so)\s+/i)
    .map((part) => part.trim())
    .filter((part) => part.length > 1 && part.length <= 40)
    .slice(0, 6);
}

const PHASE_ORDER: BoardPhase[] = ['read', 'plan', 'write', 'review', 'pack', 'done'];

type BlockState = 'hidden' | 'outline' | 'filled' | 'done';

function blockState(i: number, total: number, phase: BoardPhase, phaseProgress: number): BlockState {
  if (phase === 'done') return 'done';
  const idx = PHASE_ORDER.indexOf(phase === 'failed' ? 'write' : phase);
  if (idx <= 0) return 'hidden';
  if (idx === 1) return phaseProgress * total > i ? 'outline' : 'hidden';
  if (idx === 2) return phaseProgress * total > i ? 'filled' : 'outline';
  return 'filled';
}

const NOTES = [
  { text: 'Checking every input has a label', who: 'Reviewer', at: 2 },
  { text: 'Looking for secrets in client code', who: 'Security', at: 5 },
  { text: 'Hunting TODOs and placeholders', who: 'Tester', at: 7 },
];

const AGENTS = [
  { name: 'Architect', color: 'var(--sky)', cls: 'cursor-a', active: ['read', 'plan', 'write'] },
  { name: 'Reviewer', color: 'var(--ember)', cls: 'cursor-b', active: ['write', 'review'] },
  { name: 'Tester', color: 'var(--mint)', cls: 'cursor-c', active: ['review', 'pack'] },
] as const;

export function AgentCursor({ name, color, className, style }: {
  name: string; color: string; className?: string; style?: React.CSSProperties;
}) {
  return (
    <div className={cn('pointer-events-none absolute left-0 top-0 z-20', className)} style={style}>
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
        <path d="M1 1L6.8 15L8.9 8.9L15 6.8L1 1Z" fill={color} stroke="white" strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
      <span
        className="ml-3 inline-block whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-medium text-white"
        style={{ backgroundColor: color }}
      >
        {name}
      </span>
    </div>
  );
}

export function SketchBoard({
  prompt,
  phase,
  phaseProgress,
  elapsedLabel,
}: {
  prompt: string;
  phase: BoardPhase;
  /** 0..1 through the current phase. */
  phaseProgress: number;
  elapsedLabel: string;
}) {
  const layout = layoutFor(prompt);
  const blocks = LAYOUTS[layout];
  const name = appNameFrom(prompt);
  const done = phase === 'done';
  const failed = phase === 'failed';

  // The visitor gets a cursor of their own, like a multiplayer canvas.
  const boardRef = useRef<HTMLDivElement>(null);
  const youRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const board = boardRef.current;
    const you = youRef.current;
    if (!board || !you) return;
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const r = board.getBoundingClientRect();
      you.style.transform = `translate(${e.clientX - r.left}px, ${e.clientY - r.top}px)`;
      you.style.opacity = '1';
    };
    const leave = () => { you.style.opacity = '0'; };
    board.addEventListener('pointermove', move);
    board.addEventListener('pointerleave', leave);
    return () => {
      board.removeEventListener('pointermove', move);
      board.removeEventListener('pointerleave', leave);
    };
  }, []);

  return (
    <div
      ref={boardRef}
      className="relative flex h-full min-h-[260px] w-full items-center justify-center overflow-hidden bg-sunken bg-grid-faint px-5 pb-5 pt-10 md:p-10 lg:min-h-[420px]"
    >
      <p className="absolute left-5 top-4 font-mono text-[11px] text-ink-4">
        sketch · an impression while your app is built
      </p>

      <div
        className={cn(
          'relative w-full max-w-[760px] overflow-hidden rounded-xl border bg-surface transition-all duration-700',
          done ? 'border-line-strong shadow-[var(--shadow-lift)]' : 'border-line shadow-[var(--shadow-soft)]',
          failed && 'opacity-60 grayscale',
        )}
      >
        {/* Window bar */}
        <div className="flex h-9 items-center justify-between border-b border-line px-3.5">
          <span className="truncate text-xs font-medium text-ink-2">{name}</span>
          <span className="font-mono text-[11px] text-ink-4">
            {done ? `ready · ${elapsedLabel}` : 'localhost:3000'}
          </span>
        </div>

        {/* Window body */}
        <div className="relative aspect-[16/10]">
          {/* While the idea is read, its parts land on the board. */}
          <div
            className={cn(
              'absolute inset-0 z-10 flex flex-wrap content-center items-center justify-center gap-2.5 p-10 transition-all duration-700',
              phase === 'read' ? 'opacity-100' : 'pointer-events-none scale-95 opacity-0',
            )}
          >
            {ideaPartsFrom(prompt).map((part, i) => (
              <span
                key={part}
                className="animate-fade-in rounded-full border border-line-strong bg-canvas px-3.5 py-1.5 text-sm text-ink-2 shadow-[var(--shadow-soft)]"
                style={{ animationDelay: `${300 + i * 450}ms`, rotate: `${[-2, 1.5, -1, 2, -1.5, 1][i % 6]}deg` }}
              >
                {part}
              </span>
            ))}
          </div>

          {blocks.map((b, i) => (
            <BlockView
              key={`${layout}-${i}`}
              block={b}
              index={i}
              state={blockState(i, blocks.length, phase, phaseProgress)}
              name={name}
            />
          ))}

          {NOTES.map((n, i) => {
            const show = phase === 'review' && phaseProgress * 10 >= n.at;
            const anchor = blocks[Math.min(blocks.length - 1, 2 + i * 2)];
            return (
              <div
                key={n.text}
                className={cn(
                  'absolute z-10 w-40 rounded-md bg-[#fde68a] p-2.5 text-[11px] leading-snug text-[#3b2f00] shadow-[var(--shadow-soft)] transition-all duration-500',
                  show ? 'opacity-100' : 'pointer-events-none -translate-y-1 opacity-0',
                )}
                style={{
                  left: `${Math.min(anchor.x + anchor.w * 0.35, 70)}%`,
                  top: `${Math.min(anchor.y + anchor.h * 0.4, 78)}%`,
                  rotate: `${i % 2 ? -2 : 1.5}deg`,
                }}
              >
                <span className="font-semibold">{n.who}</span> · {n.text}
              </div>
            );
          })}

          {AGENTS.map((a) => (
            <AgentCursor
              key={a.name}
              name={a.name}
              color={a.color}
              className={cn(
                a.cls,
                'transition-opacity duration-700',
                (a.active as readonly string[]).includes(phase) ? 'opacity-100' : 'opacity-0',
              )}
            />
          ))}
        </div>
      </div>

      <div
        ref={youRef}
        className="pointer-events-none absolute left-0 top-0 z-30 opacity-0 transition-opacity duration-200"
        aria-hidden
      >
        <span className="ml-4 mt-4 inline-block rounded-md bg-ink px-1.5 py-0.5 text-[11px] font-medium text-canvas">
          You
        </span>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function Line({ w, className }: { w: string; className?: string }) {
  return (
    <span
      className={cn('block h-1.5 rounded-full bg-ink/10 transition-[width,background-color] duration-700', className)}
      style={{ width: w }}
    />
  );
}

const TINTS = ['bg-sky/15', 'bg-mint/15', 'bg-sun/20', 'bg-ember/15', 'bg-sky/10', 'bg-mint/10'];

function BlockView({ block, index, state, name }: { block: Block; index: number; state: BlockState; name: string }) {
  const { kind } = block;
  const show = state === 'filled' || state === 'done';
  const done = state === 'done';
  const w = (pct: number) => (show ? `${pct}%` : '0%');

  let inner: React.ReactNode = null;
  switch (kind) {
    case 'nav':
      inner = (
        <div className="flex h-full flex-col gap-3 p-3">
          <span className={cn('block h-2 w-2/3 rounded-full transition-colors duration-700', done ? 'bg-ink' : 'bg-ink/15')} />
          <div className="mt-2 space-y-2.5">
            {[70, 55, 62, 48, 58].map((p, i) => (
              <Line key={i} w={w(p)} className={done && i === 0 ? 'bg-ember' : undefined} />
            ))}
          </div>
        </div>
      );
      break;
    case 'title':
      inner = (
        <div className="flex h-full items-center justify-between px-3">
          <span
            className={cn('truncate text-[11px] font-semibold transition-opacity duration-700', show ? 'opacity-100' : 'opacity-0')}
          >
            {name}
          </span>
          <span className={cn('h-3 w-10 rounded-full transition-colors duration-700', done ? 'bg-ink' : 'bg-ink/10')} />
        </div>
      );
      break;
    case 'tile':
      inner = (
        <div
          className={cn(
            'flex h-full flex-col justify-between rounded-[inherit] p-3 transition-colors duration-700',
            done && index === 2 && 'bg-ink',
          )}
        >
          <Line w={w(45)} className={done && index === 2 ? 'bg-canvas/30' : undefined} />
          <span
            className={cn(
              'block h-3 rounded-full transition-all duration-700',
              done ? (index === 2 ? 'bg-canvas' : 'bg-ink') : 'bg-ink/15',
            )}
            style={{ width: w(60) }}
          />
        </div>
      );
      break;
    case 'chart': {
      const bars = [35, 52, 44, 68, 58, 80, 72, 90];
      inner = (
        <div className="flex h-full items-end gap-[6%] px-4 pb-3 pt-6">
          {bars.map((h, i) => (
            <span
              key={i}
              className={cn(
                'block flex-1 rounded-sm transition-all duration-700',
                done ? (i === bars.length - 1 ? 'bg-ember' : 'bg-ink/80') : 'bg-ink/10',
              )}
              style={{ height: show ? `${h}%` : '0%', transitionDelay: `${i * 60}ms` }}
            />
          ))}
        </div>
      );
      break;
    }
    case 'list':
      inner = (
        <div className="space-y-3 p-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-2">
              <span
                className={cn(
                  'size-2.5 shrink-0 rounded-full transition-colors duration-700',
                  done ? ['bg-mint', 'bg-sky', 'bg-sun', 'bg-ember'][i] : 'bg-ink/10',
                )}
              />
              <Line w={w([70, 55, 80, 50][i])} />
            </div>
          ))}
        </div>
      );
      break;
    case 'table':
      inner = (
        <div className="divide-y divide-line px-3">
          {[0, 1, 2].map((r) => (
            <div key={r} className="grid grid-cols-[2fr_1fr_1fr] gap-3 py-2.5">
              <Line w={w([60, 75, 50][r])} />
              <Line w={w(55)} />
              <Line w={w(40)} className={done && r === 0 ? 'bg-mint/60' : undefined} />
            </div>
          ))}
        </div>
      );
      break;
    case 'hero':
      inner = (
        <div className="flex h-full flex-col justify-center gap-2.5 px-5">
          <span
            className={cn('block h-3.5 rounded-full transition-all duration-700', done ? 'bg-ink' : 'bg-ink/15')}
            style={{ width: w(48) }}
          />
          <Line w={w(62)} />
          <span
            className={cn('mt-1.5 block h-4 w-20 rounded-md transition-all duration-700', done ? 'bg-ember' : 'bg-ink/10', !show && 'opacity-0')}
          />
        </div>
      );
      break;
    case 'card':
      inner = (
        <div className="flex h-full flex-col">
          <div className={cn('m-1.5 flex-1 rounded-md transition-colors duration-700', done ? TINTS[index % TINTS.length] : 'bg-ink/[0.04]')} />
          <div className="space-y-1.5 px-2.5 pb-2.5 pt-1">
            <Line w={w(70)} />
            <Line w={w(40)} className={done ? 'bg-ink/25' : undefined} />
          </div>
        </div>
      );
      break;
    case 'bubble':
    case 'bubbleMe': {
      const me = kind === 'bubbleMe';
      inner = (
        <div className={cn('flex h-full flex-col justify-center gap-1.5 rounded-[inherit] px-3 transition-colors duration-700', done && me && 'bg-ink')}>
          <Line w={w(85)} className={done && me ? 'bg-canvas/40' : undefined} />
          <Line w={w(55)} className={done && me ? 'bg-canvas/40' : undefined} />
        </div>
      );
      break;
    }
    case 'input':
      inner = (
        <div className="flex h-full items-center justify-between gap-3 px-3">
          <Line w={w(40)} />
          <span className={cn('h-4 w-12 shrink-0 rounded-md transition-colors duration-700', done ? 'bg-ember' : 'bg-ink/10')} />
        </div>
      );
      break;
  }

  return (
    <div
      className={cn(
        'absolute overflow-hidden transition-all duration-500',
        kind === 'nav' ? 'rounded-none border-r' : 'rounded-lg border',
        state === 'hidden' && 'scale-[0.98] opacity-0',
        state === 'outline' && 'border-dashed border-ink/25 bg-transparent',
        (state === 'filled' || state === 'done') && 'border-line bg-surface',
        kind === 'nav' && (state === 'filled' || state === 'done') && 'bg-surface-2',
      )}
      style={{
        left: `${block.x}%`,
        top: `${block.y}%`,
        width: `${block.w}%`,
        height: `${block.h}%`,
        transitionDelay: state === 'outline' ? `${(index % 4) * 80}ms` : undefined,
      }}
    >
      {inner}
    </div>
  );
}

/**
 * A finished sketch at thumbnail size, for cards. Drawn at a fixed width and
 * scaled to fit, so it looks the same at any size.
 */
export function MiniSketch({
  prompt,
  className,
  state = 'done',
}: {
  prompt: string;
  className?: string;
  /** 'filled' shows an unfinished sketch, for builds still running. */
  state?: 'done' | 'filled';
}) {
  const layout = layoutFor(prompt);
  const blocks = LAYOUTS[layout];
  const name = appNameFrom(prompt);
  const wrapRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const WIDTH = 560;

  useEffect(() => {
    const wrap = wrapRef.current;
    const inner = innerRef.current;
    if (!wrap || !inner) return;
    const fit = () => { inner.style.transform = `scale(${wrap.clientWidth / WIDTH})`; };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={wrapRef} className={cn('relative aspect-[16/10] overflow-hidden', className)} aria-hidden>
      <div ref={innerRef} className="absolute left-0 top-0 origin-top-left" style={{ width: WIDTH, height: WIDTH * 0.625 }}>
        {blocks.map((b, i) => (
          <BlockView key={i} block={b} index={i} state={state} name={name} />
        ))}
      </div>
    </div>
  );
}
