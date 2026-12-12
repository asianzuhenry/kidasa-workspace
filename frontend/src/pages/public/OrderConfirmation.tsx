import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { Seo } from '@/lib/seo';
import { api, getErrorMessage, unwrap } from '@/lib/api';
import { formatCurrency, formatDateTime, titleCase } from '@/lib/format';
import { usePublicSettings } from '@/hooks/usePublicSettings';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import { WhatsAppButton } from '@/components/art/WhatsAppButton';
import { Badge, Button, ErrorState, Skeleton } from '@/components/ui';
import type { Order } from '@/types/api';

export default function OrderConfirmation() {
  const { orderNumber } = useParams();
  const { settings } = usePublicSettings();
  const { data: order, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['orders', 'mine', orderNumber],
    queryFn: () => unwrap<Order>(api.get(`/orders/mine/${orderNumber}`)),
    enabled: !!orderNumber,
    retry: false,
  });

  if (isLoading) return <div className="container py-16" aria-busy="true"><Skeleton className="h-64 w-full" /></div>;
  if (isError || !order) return <div className="container py-16"><ErrorState message={getErrorMessage(error)} onRetry={() => void refetch()} /></div>;

  const whatsapp = settings.contact.whatsappNumber
    ? buildWhatsAppUrl(settings.contact.whatsappNumber, `Hello KIDASA WORKSPACE, I've just placed order ${order.orderNumber}.`)
    : undefined;

  return (
    <>
      <Seo title={`Order ${order.orderNumber}`} noindex />
      <section className="container max-w-3xl py-12 md:py-16">
        <CheckCircle2 className="h-10 w-10 text-navy" aria-hidden="true" />
        <p className="eyebrow mt-4">Order received</p>
        <h1 className="mt-2">Thank you, {order.customerDetails.name.split(' ')[0]}</h1>
        <p className="mt-4 text-charcoal/80">
          Your order <strong className="text-navy">{order.orderNumber}</strong> has been placed. The artist will be in touch on <strong>{order.customerDetails.phone}</strong> or <strong>{order.customerDetails.email}</strong> to confirm availability and arrange payment and delivery.
        </p>

        <div className="mt-8 flex flex-wrap gap-3 text-sm">
          <Badge tone="info">Order: {titleCase(order.status)}</Badge>
          <Badge tone={order.payment?.status === 'paid' ? 'success' : 'warning'}>Payment: {titleCase(order.payment?.status ?? 'unpaid')}</Badge>
          <span className="text-muted">Placed {formatDateTime(order.createdAt)}</span>
        </div>

        <div className="mt-8 border border-muted-border bg-white">
          <ul className="divide-y divide-muted-border">
            {order.items.map((i) => (
              <li key={`${typeof i.product === 'string' ? i.product : i.product._id}`} className="flex items-center gap-4 p-4 text-sm">
                {i.image && <img src={i.image} alt="" draggable={false} className="protected-img h-16 w-14 object-cover" />}
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-navy">{i.name}</p>
                  <p className="text-muted">{formatCurrency(i.unitPrice, order.currency)} × {i.quantity}</p>
                </div>
                <p>{formatCurrency(i.lineTotal, order.currency)}</p>
              </li>
            ))}
          </ul>
          <div className="flex justify-between border-t border-muted-border p-4 text-base font-medium text-navy">
            <span>Total</span>
            <span>{formatCurrency(order.total, order.currency)}</span>
          </div>
        </div>

        <div className="mt-8 border border-muted-border bg-ivory p-6 text-sm leading-relaxed">
          <h2 className="font-body text-base font-semibold text-navy">What happens next</h2>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-charcoal/80">
            <li>The artist confirms your order and agrees payment with you.</li>
            <li>Once your payment is verified, your order is marked as paid.</li>
            <li>Your piece is prepared and delivered or made ready for collection.</li>
          </ol>
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <Button to="/account/orders">View my orders</Button>
          <Button to="/shop" variant="outline">Continue shopping</Button>
          {whatsapp && <WhatsAppButton href={whatsapp} label="Message the artist" />}
        </div>
        <p className="mt-6 text-sm text-muted">Need to change something? <Link to="/contact" className="text-navy underline underline-offset-4">Contact us</Link> and quote your order number.</p>
      </section>
    </>
  );
}
