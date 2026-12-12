export function formatCurrency(amount: number, currency = 'UGX'): string {
  const n = Number.isFinite(amount) ? amount : 0;
  return `${currency} ${Math.round(n).toLocaleString('en-US')}`;
}

export function formatDate(
  value?: string | Date | null,
  opts: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' },
): string {
  if (!value) return '';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', opts);
}

export function formatDateTime(value?: string | Date | null): string {
  return formatDate(value, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function truncate(text: string | undefined | null, max = 140): string {
  if (!text) return '';
  if (text.length <= max) return text;
  return `${text.slice(0, max).trimEnd()}…`;
}

export function titleCase(s: string): string {
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}
