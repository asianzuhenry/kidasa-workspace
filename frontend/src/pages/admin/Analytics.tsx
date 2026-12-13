import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Seo } from '@/lib/seo';
import { api, getErrorMessage, unwrap, unwrapWithMeta } from '@/lib/api';
import { formatCurrency, formatDateTime } from '@/lib/format';
import { ErrorState, Skeleton, StatCard } from '@/components/ui';
import { actorName, PageHeader, Panel } from '@/components/admin/common';
import type { ActivityLog, Artwork } from '@/types/api';
import type { OverviewData } from './Overview';

interface SalesDay {
  date: string;
  revenue: number;
  orders: number;
}

function SalesChart({ data }: { data: SalesDay[] }) {
  const W = 720;
  const H = 220;
  const pad = { l: 8, r: 8, t: 12, b: 28 };
  const max = Math.max(1, ...data.map((d) => d.revenue));
  const bw = (W - pad.l - pad.r) / data.length;
  const total = data.reduce((s, d) => s + d.revenue, 0);
  const orders = data.reduce((s, d) => s + d.orders, 0);

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Paid sales over the last 30 days: ${formatCurrency(total)} from ${orders} orders`} className="h-auto w-full">
        <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} className="stroke-muted-border" />
        {data.map((d, i) => {
          const h = ((H - pad.t - pad.b) * d.revenue) / max;
          const x = pad.l + i * bw + bw * 0.15;
          return (
            <g key={d.date}>
              <rect x={x} y={H - pad.b - h} width={bw * 0.7} height={Math.max(h, d.revenue > 0 ? 2 : 0)} className="fill-navy">
                <title>{`${d.date}: ${formatCurrency(d.revenue)} (${d.orders} order${d.orders === 1 ? '' : 's'})`}</title>
              </rect>
              {i % 5 === 0 && (
                <text x={x + bw * 0.35} y={H - 8} textAnchor="middle" fontSize="10" className="fill-muted">{d.date.slice(5)}</text>
              )}
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2 text-xs text-muted">Revenue from orders with verified payment, last 30 days. Total {formatCurrency(total)} from {orders} order{orders === 1 ? '' : 's'}.</figcaption>
    </figure>
  );
}

export default function AdminAnalytics() {
  const overview = useQuery({ queryKey: ['admin', 'overview'], queryFn: () => unwrap<OverviewData>(api.get('/admin/analytics/overview')) });
  const sales = useQuery({ queryKey: ['admin', 'sales'], queryFn: () => unwrap<SalesDay[]>(api.get('/admin/analytics/sales')) });
  const popular = useQuery({ queryKey: ['admin', 'popular', 10], queryFn: () => unwrap<Artwork[]>(api.get('/admin/analytics/popular-artworks', { params: { limit: 10 } })) });
  const activity = useQuery({ queryKey: ['admin', 'activity', 'recent'], queryFn: () => unwrapWithMeta<ActivityLog[]>(api.get('/admin/activity', { params: { limit: 8 } })) });

  const topVotes = useMemo(() => Math.max(1, ...(popular.data ?? []).map((a) => a.upvoteCount)), [popular.data]);
  const o = overview.data;

  return (
    <>
      <Seo title="Analytics | Admin" noindex />
      <PageHeader title="Analytics" description="Artwork engagement, orders and sales at a glance." />

      {overview.isError ? (
        <ErrorState message={getErrorMessage(overview.error)} onRetry={() => void overview.refetch()} />
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {!o
            ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-24 w-full" />)
            : [
                { label: 'Registered users', value: o.registeredUsers },
                { label: 'Total upvotes', value: o.totalUpvotes },
                { label: 'Orders', value: o.totalOrders ?? o.pendingOrders + o.completedOrders, hint: `${o.pendingOrders} pending · ${o.completedOrders} completed` },
                { label: 'Verified revenue', value: formatCurrency(o.revenue, o.currency) },
              ].map((s) => <StatCard key={s.label} label={s.label} value={s.value} hint={s.hint} />)}
        </div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Panel title="Sales, last 30 days">
          {sales.isLoading ? <Skeleton className="h-56 w-full" /> : sales.isError ? <ErrorState message={getErrorMessage(sales.error)} onRetry={() => void sales.refetch()} /> : <SalesChart data={sales.data ?? []} />}
        </Panel>

        <Panel title="Most upvoted artwork">
          {popular.isLoading ? (
            <Skeleton className="h-56 w-full" />
          ) : popular.isError ? (
            <ErrorState message={getErrorMessage(popular.error)} onRetry={() => void popular.refetch()} />
          ) : !popular.data?.length ? (
            <p className="text-sm text-muted">No published artwork yet.</p>
          ) : (
            <ol className="space-y-3">
              {popular.data.map((a, i) => (
                <li key={a._id}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate"><span className="mr-2 text-muted">{i + 1}.</span><Link to={`/gallery/${a.slug}`} className="text-navy hover:underline">{a.title}</Link></span>
                    <span className="tabular-nums text-muted">{a.upvoteCount}</span>
                  </div>
                  <div className="mt-1 h-1.5 bg-ivory" aria-hidden="true"><div className="h-full bg-lime" style={{ width: `${(a.upvoteCount / topVotes) * 100}%` }} /></div>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>

      <Panel title="Recent activity" className="mt-6">
        {activity.isLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : activity.isError ? (
          <ErrorState message={getErrorMessage(activity.error)} onRetry={() => void activity.refetch()} />
        ) : !activity.data?.data.length ? (
          <p className="text-sm text-muted">No activity recorded yet.</p>
        ) : (
          <ul className="divide-y divide-muted-border text-sm">
            {activity.data.data.map((l) => (
              <li key={l._id} className="flex flex-wrap items-baseline justify-between gap-2 py-2.5">
                <span>{l.summary} <span className="text-muted">· {actorName(l.actor)}</span></span>
                <time className="text-xs text-muted" dateTime={l.createdAt}>{formatDateTime(l.createdAt)}</time>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
