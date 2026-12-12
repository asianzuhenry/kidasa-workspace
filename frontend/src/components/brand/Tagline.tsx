import clsx from 'clsx';

export function Tagline({ className }: { className?: string }) {
  return <p className={clsx('font-display italic text-navy-700', className)}>Your Story, Painted.</p>;
}
