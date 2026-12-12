import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Package } from 'lucide-react';
import { Seo } from '@/lib/seo';
import { api, getErrorMessage, unwrap } from '@/lib/api';
import { formatCurrency, formatDate, titleCase } from '@/lib/format';
import { Badge, Button, EmptyState, ErrorState, Skeleton, type BadgeTone } from '@/components/ui';
import type { Order, OrderStatus, PaymentStatus } from '@/types/api';

const ORDER_TONE: Record<OrderStatus, BadgeTone> = {
  pending: 'warning',
  confirmed: 'info',
  processing: 'info',
  ready: 'lime',
  completed: 'success',
  cancelled: 'danger',
};
const PAY_TONE: Record<PaymentStatus, BadgeTone> = { unpaid: 'warning', pending: 'info', paid: 'success', refunded: 'neutral' };

export default function AccountOrders() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['orders', 'mine'],
    queryFn: () => unwrap<Order[]>(api.get('/orders/mine')),
  });

  return (
    <>
      <Seo title="My orders" noindex />
      <section className="container py-12 md:py-16">
        <p className="eyebrow">My account</p>
        <h1 className="mt-3">Order history</h1>
        <p className="mt-2 text-sm"><Link to="/account" className="text-navy underline underline-offset-4">Back to account</Link></p>

        <div className="mt-10">
          {isLoading ? (
            <div className="space-y-3" aria-busy="true"><Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" /></div>
          ) : isError ? (
            <ErrorState message={getErrorMessage(error)} onRetry={() => void refetch()} />
          ) : !data || data.length === 0 ? (
            <EmptyState icon={<Package className="h-8 w-8" />} title="No orders yet" description="When you place an order it will appear here." action={<Button to="/shop">Explore the shop</Button>} />
          ) : (
            <ul className="divide-y divide-muted-border border-y border-muted-border">
              {data.map((o) => (
                <li key={o._id} className="flex flex-wrap items-center justify-between gap-4 py-5">
                  <div>
                    <Link to={`/orders/${o.orderNumber}/confirmation`} className="font-medium text-navy underline underline-offset-4">{o.orderNumber}</Link>
                    <p className="mt-1 text-sm text-muted">{formatDate(o.createdAt)} · {o.items.reduce((n, i) => n + i.quantity, 0)} item(s)</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={ORDER_TONE[o.status]}>{titleCase(o.status)}</Badge>
                    <Badge tone={PAY_TONE[o.payment?.status ?? 'unpaid']}>Payment: {titleCase(o.payment?.status ?? 'unpaid')}</Badge>
                  </div>
                  <p className="font-medium text-navy">{formatCurrency(o.total, o.currency)}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
