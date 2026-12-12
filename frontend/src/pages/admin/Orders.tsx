import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ShoppingCart } from 'lucide-react';
import { Seo } from '@/lib/seo';
import { api, getErrorMessage, unwrapWithMeta } from '@/lib/api';
import { formatCurrency, formatDate, titleCase } from '@/lib/format';
import { Button, EmptyState, ErrorState, Pagination, Table, Tbody, Td, Th, Thead, Tr } from '@/components/ui';
import { ListSkeleton, orderStatusTone, PageHeader, paymentTone, SearchBox, StatusBadge, Toolbar, toolbarSelectClass } from '@/components/admin/common';
import { useDebouncedValue } from '@/hooks/admin/useDebouncedValue';
import type { Order } from '@/types/api';

export const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'ready', 'completed', 'cancelled'] as const;
export const PAYMENT_STATUSES = ['unpaid', 'pending', 'paid', 'refunded'] as const;

export default function AdminOrders() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [payment, setPayment] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebouncedValue(search);
  useEffect(() => setPage(1), [q, status, payment, from, to]);

  const list = useQuery({
    queryKey: ['admin', 'orders', { q, status, payment, from, to, page }],
    queryFn: () =>
      unwrapWithMeta<Order[]>(
        api.get('/admin/orders', { params: { q: q || undefined, status: status || undefined, paymentStatus: payment || undefined, from: from || undefined, to: to || undefined, page, limit: 15 } }),
      ),
    placeholderData: keepPreviousData,
  });

  const filtered = !!(q || status || payment || from || to);
  const clear = () => {
    setSearch('');
    setStatus('');
    setPayment('');
    setFrom('');
    setTo('');
  };
  const dateCls = `${toolbarSelectClass} pr-3`;
  const items = list.data?.data ?? [];

  return (
    <>
      <Seo title="Orders | Admin" noindex />
      <PageHeader title="Orders" description="Review customer orders, update fulfilment and verify payments." />
      <Toolbar>
        <SearchBox value={search} onChange={setSearch} label="Search orders" placeholder="Order number, name or email" className="w-full sm:w-72" />
        <select aria-label="Filter by order status" value={status} onChange={(e) => setStatus(e.target.value)} className={toolbarSelectClass}>
          <option value="">All order statuses</option>
          {ORDER_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
        </select>
        <select aria-label="Filter by payment status" value={payment} onChange={(e) => setPayment(e.target.value)} className={toolbarSelectClass}>
          <option value="">All payment statuses</option>
          {PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
        </select>
        <label className="flex items-center gap-2 text-xs text-muted">From <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={dateCls} /></label>
        <label className="flex items-center gap-2 text-xs text-muted">To <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={dateCls} /></label>
        {filtered && <Button variant="ghost" size="sm" onClick={clear}>Clear filters</Button>}
      </Toolbar>

      {list.isLoading ? (
        <ListSkeleton rows={10} />
      ) : list.isError ? (
        <ErrorState message={getErrorMessage(list.error)} onRetry={() => void list.refetch()} />
      ) : !items.length ? (
        <EmptyState title={filtered ? 'No orders match' : 'No orders yet'} description={filtered ? 'Try different filters.' : 'Orders placed in the shop will appear here.'} icon={<ShoppingCart className="h-8 w-8" />} />
      ) : (
        <Table caption="Orders">
          <Thead>
            <Tr><Th>Order</Th><Th>Customer</Th><Th>Date</Th><Th>Items</Th><Th>Total</Th><Th>Status</Th><Th>Payment</Th></Tr>
          </Thead>
          <Tbody>
            {items.map((o) => (
              <Tr key={o._id}>
                <Td><Link to={`/admin/orders/${o._id}`} className="font-medium text-navy underline underline-offset-4">{o.orderNumber}</Link></Td>
                <Td>
                  <p className="whitespace-nowrap">{o.customerDetails?.name}</p>
                  <p className="text-xs text-muted">{o.customerDetails?.email}</p>
                </Td>
                <Td className="whitespace-nowrap text-muted">{formatDate(o.createdAt)}</Td>
                <Td>{o.items?.reduce((n, i) => n + i.quantity, 0)}</Td>
                <Td className="whitespace-nowrap">{formatCurrency(o.total, o.currency)}</Td>
                <Td><StatusBadge value={o.status} tones={orderStatusTone} /></Td>
                <Td><StatusBadge value={o.payment?.status ?? 'unpaid'} tones={paymentTone} /></Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      )}
      {list.data && <Pagination className="mt-6" page={list.data.meta.page} totalPages={list.data.meta.totalPages} onPageChange={setPage} />}
    </>
  );
}
