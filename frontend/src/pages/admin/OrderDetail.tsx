import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ShieldAlert } from 'lucide-react';
import { Seo } from '@/lib/seo';
import { api, getErrorMessage, unwrap } from '@/lib/api';
import { formatCurrency, formatDateTime, titleCase } from '@/lib/format';
import { Button, ErrorState, FormField, Input, Select, Skeleton, Table, Tbody, Td, Textarea, Th, Thead, Tr, useToast } from '@/components/ui';
import { orderStatusTone, PageHeader, Panel, paymentTone, StatusBadge } from '@/components/admin/common';
import { ORDER_STATUSES, PAYMENT_STATUSES } from './Orders';
import type { Order, OrderStatus } from '@/types/api';

const statusSchema = z.object({ status: z.enum(ORDER_STATUSES), note: z.string().trim().max(300, 'Max 300 characters') });
type StatusValues = z.infer<typeof statusSchema>;

const paymentSchema = z
  .object({
    status: z.enum(PAYMENT_STATUSES),
    method: z.string().max(40),
    reference: z.string().trim().max(120, 'Max 120 characters'),
  })
  .superRefine((v, ctx) => {
    if (v.status === 'paid' && v.reference.length < 3) {
      ctx.addIssue({ code: 'custom', path: ['reference'], message: 'A payment reference (at least 3 characters) is required to mark an order as paid' });
    }
  });
type PaymentValues = z.infer<typeof paymentSchema>;

const METHODS = [
  { value: '', label: 'Not specified' },
  { value: 'mtn_momo', label: 'MTN Mobile Money' },
  { value: 'airtel_money', label: 'Airtel Money' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'other', label: 'Other' },
];

function nameOf(x: unknown): string {
  return x && typeof x === 'object' && 'name' in x ? String((x as { name?: string }).name ?? '') : '';
}

export default function AdminOrderDetail() {
  const { id } = useParams();
  const toast = useToast();
  const qc = useQueryClient();
  const order = useQuery({ queryKey: ['admin', 'order', id], queryFn: () => unwrap<Order>(api.get(`/admin/orders/${id}`)), enabled: !!id });
  const o = order.data;

  const sf = useForm<StatusValues>({ resolver: zodResolver(statusSchema), defaultValues: { status: 'pending', note: '' } });
  const pf = useForm<PaymentValues>({ resolver: zodResolver(paymentSchema), defaultValues: { status: 'unpaid', method: '', reference: '' } });

  useEffect(() => {
    if (!o) return;
    sf.reset({ status: o.status, note: '' });
    pf.reset({ status: o.payment?.status ?? 'unpaid', method: o.payment?.method ?? '', reference: o.payment?.reference ?? '' });
  }, [o, sf, pf]);

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['admin', 'order', id] });
    void qc.invalidateQueries({ queryKey: ['admin', 'orders'] });
    void qc.invalidateQueries({ queryKey: ['admin', 'overview'] });
  };

  const changeStatus = useMutation({
    mutationFn: (v: StatusValues) => api.patch(`/admin/orders/${id}/status`, { status: v.status, note: v.note || undefined }),
    onSuccess: () => {
      toast.success('Order status updated');
      refresh();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const changePayment = useMutation({
    mutationFn: (v: PaymentValues) => api.patch(`/admin/orders/${id}/payment`, { status: v.status, method: v.method || undefined, reference: v.reference || undefined }),
    onSuccess: () => {
      toast.success('Payment details updated');
      refresh();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  if (order.isLoading) return (<><PageHeader title="Order" /><Skeleton className="h-96" /></>);
  if (order.isError || !o) return <ErrorState message={getErrorMessage(order.error)} onRetry={() => void order.refetch()} />;

  const payStatus = pf.watch('status');
  const cd = o.customerDetails;
  const confirmedBy = nameOf(o.payment?.confirmedBy);
  const locked = o.status === 'cancelled';

  return (
    <>
      <Seo title={`${o.orderNumber} | Admin`} noindex />
      <PageHeader
        title={o.orderNumber}
        description={`Placed ${formatDateTime(o.createdAt)}`}
        actions={
          <>
            <StatusBadge value={o.status} tones={orderStatusTone} />
            <StatusBadge value={o.payment?.status ?? 'unpaid'} tones={paymentTone} />
            <Button to="/admin/orders" variant="ghost">Back to orders</Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Items">
            <div className="-m-5">
              <Table caption="Order items">
                <Thead><Tr><Th>Item</Th><Th>Unit price</Th><Th>Qty</Th><Th className="text-right">Line total</Th></Tr></Thead>
                <Tbody>
                  {o.items.map((i, idx) => (
                    <Tr key={idx}>
                      <Td>
                        <div className="flex min-w-[12rem] items-center gap-3">
                          {i.image ? <img src={i.image} alt="" className="h-10 w-10 bg-ivory object-cover" /> : <div className="h-10 w-10 bg-ivory" aria-hidden="true" />}
                          <span>{i.name}</span>
                        </div>
                      </Td>
                      <Td className="whitespace-nowrap">{formatCurrency(i.unitPrice, o.currency)}</Td>
                      <Td>{i.quantity}</Td>
                      <Td className="whitespace-nowrap text-right">{formatCurrency(i.lineTotal, o.currency)}</Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </div>
            <dl className="mt-6 ml-auto max-w-xs space-y-1.5 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{formatCurrency(o.subtotal, o.currency)}</dd></div>
              <div className="flex justify-between border-t border-muted-border pt-2 font-semibold text-navy"><dt>Total</dt><dd>{formatCurrency(o.total, o.currency)}</dd></div>
            </dl>
          </Panel>

          <Panel title="Status history">
            {o.statusHistory?.length ? (
              <ol className="space-y-4 border-l border-muted-border pl-5">
                {[...o.statusHistory].reverse().map((h, i) => (
                  <li key={i} className="relative">
                    <span className="absolute -left-[1.6rem] top-1.5 h-2 w-2 bg-navy" aria-hidden="true" />
                    <p className="text-sm"><span className="font-medium text-navy">{titleCase(h.status)}</span>{nameOf((h as { by?: unknown }).by) ? <span className="text-muted"> by {nameOf((h as { by?: unknown }).by)}</span> : null}</p>
                    <p className="text-xs text-muted">{formatDateTime(h.at)}</p>
                    {h.note && <p className="mt-1 text-sm text-charcoal">{h.note}</p>}
                  </li>
                ))}
              </ol>
            ) : <p className="text-sm text-muted">No status changes recorded.</p>}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Customer">
            <dl className="space-y-3 text-sm">
              <div><dt className="eyebrow">Name</dt><dd className="mt-0.5">{cd?.name}</dd></div>
              <div><dt className="eyebrow">Email</dt><dd className="mt-0.5"><a className="text-navy underline underline-offset-4" href={`mailto:${cd?.email}`}>{cd?.email}</a></dd></div>
              <div><dt className="eyebrow">Phone</dt><dd className="mt-0.5">{cd?.phone ? <a className="text-navy underline underline-offset-4" href={`tel:${cd.phone}`}>{cd.phone}</a> : '—'}</dd></div>
              {cd?.address && <div><dt className="eyebrow">Address</dt><dd className="mt-0.5 whitespace-pre-line">{cd.address}</dd></div>}
              {cd?.notes && <div><dt className="eyebrow">Customer notes</dt><dd className="mt-0.5 whitespace-pre-line">{cd.notes}</dd></div>}
            </dl>
          </Panel>

          <Panel title="Update status">
            {locked ? (
              <p className="text-sm text-muted">This order is cancelled and cannot be reopened.</p>
            ) : (
              <form onSubmit={sf.handleSubmit((v) => changeStatus.mutate(v))} noValidate className="space-y-4">
                <FormField label="Order status" error={sf.formState.errors.status?.message}>
                  <Select {...sf.register('status')}>
                    {ORDER_STATUSES.map((s: OrderStatus) => <option key={s} value={s}>{titleCase(s)}</option>)}
                  </Select>
                </FormField>
                <FormField label="Note" hint="Optional. Recorded in the status history." error={sf.formState.errors.note?.message}>
                  <Textarea rows={2} {...sf.register('note')} />
                </FormField>
                <p className="text-xs text-muted">Cancelling an order returns its items to stock.</p>
                <Button type="submit" size="sm" loading={changeStatus.isPending}>Update status</Button>
              </form>
            )}
          </Panel>

          <Panel title="Payment">
            <form onSubmit={pf.handleSubmit((v) => changePayment.mutate(v))} noValidate className="space-y-4">
              <div className="flex gap-2 bg-amber-50 p-3 text-xs text-amber-900">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <p>Verify the payment (MoMo, Airtel, bank or cash receipt) before marking an order as paid. A payment reference is required.</p>
              </div>
              <FormField label="Payment status" error={pf.formState.errors.status?.message}>
                <Select {...pf.register('status')}>
                  {PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
                </Select>
              </FormField>
              <FormField label="Method">
                <Select {...pf.register('method')}>
                  {METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                </Select>
              </FormField>
              <FormField label="Reference" required={payStatus === 'paid'} hint="MoMo transaction ID, receipt or bank reference" error={pf.formState.errors.reference?.message}>
                <Input {...pf.register('reference')} />
              </FormField>
              {o.payment?.confirmedAt && <p className="text-xs text-muted">Confirmed {formatDateTime(o.payment.confirmedAt)}{confirmedBy ? ` by ${confirmedBy}` : ''}</p>}
              <Button type="submit" size="sm" loading={changePayment.isPending}>Update payment</Button>
            </form>
          </Panel>
        </div>
      </div>
    </>
  );
}
