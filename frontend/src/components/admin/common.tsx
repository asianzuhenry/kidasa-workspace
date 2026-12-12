import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import clsx from 'clsx';
import { Badge, Skeleton, type BadgeTone } from '@/components/ui';
import { titleCase } from '@/lib/format';
import type { ArtworkStatus, OrderStatus, PaymentStatus, User } from '@/types/api';

export function PageHeader({
  title,
  description,
  actions,
  eyebrow = 'Admin',
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-2 text-3xl md:text-4xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </div>
  );
}

export function Panel({
  title,
  action,
  children,
  className,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={clsx('border border-muted-border bg-white', className)}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-muted-border px-5 py-3.5">
          {title && <h2 className="font-body text-sm font-semibold text-navy">{title}</h2>}
          {action}
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function ListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-12 w-full" />
      ))}
    </div>
  );
}

export function SearchBox({
  value,
  onChange,
  placeholder,
  label,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  label: string;
  className?: string;
}) {
  return (
    <div className={clsx('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="block h-10 w-full rounded border-muted-border bg-white pl-9 pr-3 text-sm text-charcoal placeholder:text-muted/80 focus:border-navy focus:ring-1 focus:ring-navy"
      />
    </div>
  );
}

export function IconButton({
  label,
  onClick,
  to,
  children,
  danger,
  disabled,
  pressed,
}: {
  label: string;
  onClick?: () => void;
  to?: string;
  children: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  pressed?: boolean;
}) {
  const cls = clsx(
    'inline-flex h-8 w-8 items-center justify-center border border-transparent text-navy transition-colors hover:border-muted-border hover:bg-ivory disabled:pointer-events-none disabled:opacity-40',
    danger && 'text-red-700 hover:border-red-200 hover:bg-red-50',
    pressed && 'bg-lime-tint',
  );
  if (to) {
    return (
      <Link to={to} className={cls} aria-label={label} title={label}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" className={cls} aria-label={label} title={label} onClick={onClick} disabled={disabled} aria-pressed={pressed}>
      {children}
    </button>
  );
}

export const artworkStatusTone: Record<ArtworkStatus, BadgeTone> = {
  published: 'success',
  draft: 'warning',
  archived: 'neutral',
};

export const orderStatusTone: Record<OrderStatus, BadgeTone> = {
  pending: 'warning',
  confirmed: 'info',
  processing: 'info',
  ready: 'lime',
  completed: 'success',
  cancelled: 'danger',
};

export const paymentTone: Record<PaymentStatus, BadgeTone> = {
  unpaid: 'neutral',
  pending: 'warning',
  paid: 'success',
  refunded: 'danger',
};

export function StatusBadge({ value, tones }: { value: string; tones: Record<string, BadgeTone> }) {
  return <Badge tone={tones[value] ?? 'neutral'}>{titleCase(value)}</Badge>;
}

export function actorName(actor: User | string | null | undefined): string {
  if (!actor) return 'System';
  if (typeof actor === 'string') return 'User';
  return actor.name || actor.email || 'User';
}

export function refName(ref: { name?: string; title?: string } | string | null | undefined): string {
  if (!ref || typeof ref === 'string') return '';
  return ref.name ?? ref.title ?? '';
}

export function refId(ref: { _id: string } | string | null | undefined): string {
  if (!ref) return '';
  return typeof ref === 'string' ? ref : ref._id;
}

export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="mb-4 flex flex-wrap items-center gap-3">{children}</div>;
}

export const toolbarSelectClass =
  'h-10 rounded border-muted-border bg-white py-0 pl-3 pr-9 text-sm text-charcoal focus:border-navy focus:ring-1 focus:ring-navy';
