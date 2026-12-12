import { useState } from 'react';
import clsx from 'clsx';

interface LogoProps {
  className?: string;
  /** Height utility for the image, default h-7 */
  heightClass?: string;
}

/** Renders /brand/logo.svg; falls back to a text wordmark if the image fails to load. */
export function Logo({ className, heightClass = 'h-7' }: LogoProps) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className={clsx('inline-flex items-baseline font-display text-lg font-medium tracking-[0.14em] text-navy', className)}>
        KIDASA WORKSPACE
        <span aria-hidden="true" className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-lime" />
      </span>
    );
  }
  return (
    <img
      src="/brand/logo.svg"
      alt="KIDASA WORKSPACE"
      className={clsx('w-auto', heightClass, className)}
      onError={() => setFailed(true)}
      draggable={false}
    />
  );
}
