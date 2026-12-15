import Link from 'next/link';
import { cn } from '@/lib/utils';

/**
 * The AutoForge mark, drawn from /BASED IN.png as a mask so it takes the
 * current text colour.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('inline-block shrink-0 bg-current', className)}
      style={{
        WebkitMaskImage: "url('/BASED%20IN.png')",
        maskImage: "url('/BASED%20IN.png')",
        WebkitMaskSize: 'contain',
        maskSize: 'contain',
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
        WebkitMaskPosition: 'center',
        maskPosition: 'center',
      }}
    />
  );
}

export function Logo({ className, href = '/' }: { className?: string; href?: string }) {
  return (
    <Link href={href} aria-label="AutoForge home" className={cn('inline-flex items-center gap-2 text-ink', className)}>
      <span className="grid size-7 place-items-center rounded-lg bg-ink text-canvas">
        <LogoMark className="size-[18px]" />
      </span>
      <span className="text-[15px] font-semibold tracking-tight">AutoForge</span>
    </Link>
  );
}
