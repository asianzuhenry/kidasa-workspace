import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

export function SectionHeading({ eyebrow, title, to, linkLabel, children }: { eyebrow?: string; title: string; to?: string; linkLabel?: string; children?: ReactNode }) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2 className="mt-2">{title}</h2>
        {children}
      </div>
      {to && (
        <Link to={to} className="inline-flex items-center gap-2 text-sm font-medium text-navy link-underline">
          {linkLabel ?? 'View all'} <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
