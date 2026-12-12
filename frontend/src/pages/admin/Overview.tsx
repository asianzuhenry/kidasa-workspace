import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Activity, Clock, Heart, Image as ImageIcon, Package, PenLine, Plus, ShoppingCart, Users, Wallet, CheckCircle2, FileEdit } from 'lucide-react';
import { Seo } from '@/lib/seo';
import { api, getErrorMessage, unwrap, unwrapWithMeta } from '@/lib/api';
import { formatCurrency, formatDateTime } from '@/lib/format';
import { Button, EmptyState, ErrorState, Skeleton, StatCard } from '@/components/ui';
import { actorName, PageHeader, Panel } from '@/components/admin/common';
import type { ActivityLog, Artwork } from '@/types/api';

export interface OverviewData {
  totalArtworks: number;
  publishedArtworks: number;
  draftArtworks: number;
  totalUpvotes: number;
  registeredUsers: number;
  totalProducts: number;
  pendingOrders: number;
  completedOrders: number;
  totalOrders?: number;
  revenue: number;
  currency?: string;
}

export default function AdminOverview() {
  const overview = useQuery({ queryKey: ['admin', 'overview'], queryFn: () => unwrap<OverviewData>(api.get('/admin/analytics/overview')) });
  const activity = useQuery({
    queryKey: ['admin', 'activity', 'recent'],
    queryFn: () => unwrapWithMeta<ActivityLog[]>(api.get('/admin/activity', { params: { limit: 8 } })),
  });
  const popular = useQuery({
    queryKey: ['admin', 'popular', 5],
    queryFn: () => unwrap<Artwork[]>(api.get('/admin/analytics/popular-artworks', { params: { limit: 5 } })),
  });

  const o = overview.data;
  const stats = o
    ? [
        { label: 'Total artworks', value: o.totalArtworks, icon: <ImageIcon className="h-4 w-4" /> },
        { label: 'Published', value: o.publishedArtworks, icon: <CheckCircle2 className="h-4 w-4" /> },
        { label: 'Drafts', value: o.draftArtworks, icon: <FileEdit className="h-4 w-4" /> },
        { label: 'Total upvotes', value: o.totalUpvotes, icon: <Heart className="h-4 w-4" /> },
        { label: 'Registered users', value: o.registeredUsers, icon: <Users className="h-4 w-4" /> },
        { label: 'Products', value: o.totalProducts, icon: <Package className="h-4 w-4" /> },
        { label: 'Pending orders', value: o.pendingOrders, icon: <Clock className="h-4 w-4" /> },
        { label: 'Completed orders', value: o.completedOrders, icon: <ShoppingCart className="h-4 w-4" /> },
        { label: 'Revenue', value: formatCurrency(o.revenue, o.currency), hint: 'Paid orders only', icon: <Wallet className="h-4 w-4" /> },
      ]
    : [];

  return (
    <>
      <Seo title="Overview | Admin" noindex />
      <PageHeader
        title="Overview"
        description="A snapshot of the studio: artwork, shop and recent activity."
        actions={
          <>
            <Button to="/admin/artworks/new" leftIcon={<Plus className="h-4 w-4" />}>
              New artwork
            </Button>
            <Button to="/admin/products/new" variant="outline" leftIcon={<Plus className="h-4 w-4" />}>
              New product
            </Button>
          </>
        }
      />

      {overview.isError ? (
        <ErrorState message={getErrorMessage(overview.error)} onRetry={() => void overview.refetch()} />
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
          {overview.isLoading
            ? Array.from({ length: 9 }, (_, i) => <Skeleton key={i} className="h-28" />)
            : stats.map((s) => <StatCard key={s.label} {...s} />)}
        </div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <Panel title="Recent activity" className="lg:col-span-2" action={<Link to="/admin/activity" className="text-xs text-navy underline underline-offset-4">View all</Link>}>
          {activity.isLoading ? (
            <div className="space-y-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-9" />)}</div>
          ) : activity.isError ? (
            <ErrorState title="Could not load activity" message={getErrorMessage(activity.error)} onRetry={() => void activity.refetch()} className="py-8" />
          ) : !activity.data?.data.length ? (
            <EmptyState title="No activity yet" icon={<Activity className="h-6 w-6" />} className="py-8" />
          ) : (
            <ul className="divide-y divide-muted-border">
              {activity.data.data.map((a) => (
                <li key={a._id} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5 text-sm">
                  <span className="text-charcoal">
                    <span className="font-medium text-navy">{actorName(a.actor)}</span> {a.summary}
                  </span>
                  <time dateTime={a.createdAt} className="text-xs text-muted">{formatDateTime(a.createdAt)}</time>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="space-y-6">
          <Panel title="Top artworks" action={<Link to="/admin/analytics" className="text-xs text-navy underline underline-offset-4">Analytics</Link>}>
            {popular.isLoading ? (
              <div className="space-y-2">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-12" />)}</div>
            ) : popular.isError ? (
              <ErrorState title="Could not load" message={getErrorMessage(popular.error)} onRetry={() => void popular.refetch()} className="py-6" />
            ) : !popular.data?.length ? (
              <p className="text-sm text-muted">No published artwork yet.</p>
            ) : (
              <ol className="space-y-3">
                {popular.data.map((a, i) => (
                  <li key={a._id} className="flex items-center gap-3">
                    <span className="w-4 text-xs text-muted">{i + 1}</span>
                    <img src={a.image?.thumbUrl} alt="" draggable={false} className="h-10 w-10 bg-ivory object-cover" />
                    <Link to={`/admin/artworks/${a._id}/edit`} className="min-w-0 flex-1 truncate text-sm text-navy hover:underline">{a.title}</Link>
                    <span className="inline-flex items-center gap-1 text-xs text-muted"><Heart className="h-3 w-3" aria-hidden="true" />{a.upvoteCount}</span>
                  </li>
                ))}
              </ol>
            )}
          </Panel>

          <Panel title="Quick actions">
            <div className="grid gap-2">
              <Button to="/admin/artworks/new" variant="outline" size="sm" leftIcon={<Plus className="h-4 w-4" />}>Upload artwork</Button>
              <Button to="/admin/orders" variant="outline" size="sm" leftIcon={<ShoppingCart className="h-4 w-4" />}>Review orders</Button>
              <Button to="/admin/content" variant="outline" size="sm" leftIcon={<PenLine className="h-4 w-4" />}>Edit website content</Button>
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
