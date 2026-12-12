import type { ReactNode } from 'react';
import clsx from 'clsx';

/** Subtle fade-up wrapper (CSS animation, respects prefers-reduced-motion globally). */
export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <div className={clsx('animate-fade-up', className)} style={delay ? { animationDelay: `${delay}ms` } : undefined}>
      {children}
    </div>
  );
}
