import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Package, Pencil, Plus, Trash2, Warehouse } from 'lucide-react';
import { Seo } from '@/lib/seo';
import { api, getErrorMessage, unwrapWithMeta } from '@/lib/api';
import { formatCurrency, titleCase } from '@/lib/format';
import { Badge, Button, Checkbox, ConfirmDialog, EmptyState, ErrorState, FormField, Input, Modal, Pagination, Select, Table, Tbody, Td, Th, Thead, Tr, useToast } from '@/components/ui';
import { IconButton, ListSkeleton, PageHeader, refName, SearchBox, Toolbar, toolbarSelectClass } from '@/components/admin/common';
import { useDebouncedValue } from '@/hooks/admin/useDebouncedValue';
import type { Product, ProductAvailability } from '@/types/api';

const availabilityTone = { available: 'success', sold_out: 'danger', made_to_order: 'info', hidden: 'neutral' } as const;

const invSchema = z.object({
  tracked: z.boolean(),
  quantity: z.string().regex(/^\d{1,6}$/, 'Enter a whole number, 0 or more'),
  availability: z.enum(['available', 'sold_out', 'made_to_order', 'hidden']),
});
type InvValues = z.infer<typeof invSchema>;

export default function AdminProducts() {
  const toast = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [availability, setAvailability] = useState('');
  const [page, setPage] = useState(1);
  const [inv, setInv] = useState<Product | null>(null);
  const [del, setDel] = useState<Product | null>(null);
  const q = useDebouncedValue(search);
  useEffect(() => setPage(1), [q, status, availability]);

  const list = useQuery({
    queryKey: ['admin', 'products', { q, status, availability, page }],
    queryFn: () =>
      unwrapWithMeta<Product[]>(api.get('/admin/products', { params: { q: q || undefined, status: status || undefined, availability: availability || undefined, page, limit: 12 } })),
    placeholderData: keepPreviousData,
  });

  const { register, handleSubmit, reset, formState: { errors } } = useForm<InvValues>({
    resolver: zodResolver(invSchema),
    defaultValues: { tracked: true, quantity: '0', availability: 'available' },
  });
  useEffect(() => {
    if (inv) reset({ tracked: inv.inventory?.tracked ?? true, quantity: String(inv.inventory?.quantity ?? 0), availability: inv.availability });
  }, [inv, reset]);

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['admin', 'products'] });
    void qc.invalidateQueries({ queryKey: ['admin', 'overview'] });
  };

  const saveInv = useMutation({
    mutationFn: (v: InvValues) => api.patch(`/admin/products/${inv!._id}/inventory`, { tracked: v.tracked, quantity: Number(v.quantity), availability: v.availability }),
    onSuccess: () => {
      toast.success('Inventory updated');
      setInv(null);
      refresh();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: (p: Product) => api.delete(`/admin/products/${p._id}`),
    onSuccess: () => {
      toast.success('Product deleted');
      setDel(null);
      refresh();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const items = list.data?.data ?? [];
  const filtered = !!(q || status || availability);

  return (
    <>
      <Seo title="Products | Admin" noindex />
      <PageHeader
        title="Products"
        description="Manage the shop: pricing, stock and availability."
        actions={<Button to="/admin/products/new" leftIcon={<Plus className="h-4 w-4" />}>New product</Button>}
      />
      <Toolbar>
        <SearchBox value={search} onChange={setSearch} label="Search products" placeholder="Search by name" className="w-full sm:w-72" />
        <select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className={toolbarSelectClass}>
          <option value="">All statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
        </select>
        <select aria-label="Filter by availability" value={availability} onChange={(e) => setAvailability(e.target.value)} className={toolbarSelectClass}>
          <option value="">All availability</option>
          <option value="available">Available</option>
          <option value="sold_out">Sold out</option>
          <option value="made_to_order">Made to order</option>
          <option value="hidden">Hidden</option>
        </select>
      </Toolbar>

      {list.isLoading ? (
        <ListSkeleton rows={8} />
      ) : list.isError ? (
        <ErrorState message={getErrorMessage(list.error)} onRetry={() => void list.refetch()} />
      ) : !items.length ? (
        <EmptyState
          title={filtered ? 'No products match' : 'No products yet'}
          description={filtered ? 'Try different filters.' : 'Add your first product to open the shop.'}
          icon={<Package className="h-8 w-8" />}
          action={!filtered ? <Button to="/admin/products/new">New product</Button> : undefined}
        />
      ) : (
        <Table caption="Products">
          <Thead>
            <Tr><Th>Product</Th><Th>Type</Th><Th>Price</Th><Th>Stock</Th><Th>Availability</Th><Th>Status</Th><Th className="text-right"><span className="sr-only">Actions</span></Th></Tr>
          </Thead>
          <Tbody>
            {items.map((p) => (
              <Tr key={p._id}>
                <Td>
                  <div className="flex min-w-[14rem] items-center gap-3">
                    {p.images?.[0] ? <img src={p.images[0].thumbUrl} alt="" draggable={false} className="h-12 w-12 bg-ivory object-cover" /> : <div className="h-12 w-12 bg-ivory" aria-hidden="true" />}
                    <div className="min-w-0">
                      <p className="truncate font-medium text-navy">{p.name}</p>
                      <p className="text-xs text-muted">{refName(p.category as never) || 'Uncategorised'}{p.featured ? ' · Featured' : ''}</p>
                    </div>
                  </div>
                </Td>
                <Td>{titleCase(p.type)}</Td>
                <Td className="whitespace-nowrap">{formatCurrency(p.price, p.currency)}</Td>
                <Td>{p.inventory?.tracked ? p.inventory.quantity : <span className="text-muted">Untracked</span>}</Td>
                <Td><Badge tone={availabilityTone[p.availability as ProductAvailability] ?? 'neutral'}>{titleCase(p.availability)}</Badge></Td>
                <Td><Badge tone={p.status === 'published' ? 'success' : 'warning'}>{titleCase(p.status)}</Badge></Td>
                <Td>
                  <div className="flex justify-end gap-0.5">
                    <IconButton label={`Edit inventory for ${p.name}`} onClick={() => setInv(p)}><Warehouse className="h-4 w-4" /></IconButton>
                    <IconButton label={`Edit ${p.name}`} to={`/admin/products/${p._id}/edit`}><Pencil className="h-4 w-4" /></IconButton>
                    <IconButton label={`Delete ${p.name}`} danger onClick={() => setDel(p)}><Trash2 className="h-4 w-4" /></IconButton>
                  </div>
                </Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      )}
      {list.data && <Pagination className="mt-6" page={list.data.meta.page} totalPages={list.data.meta.totalPages} onPageChange={setPage} />}

      <Modal
        open={!!inv}
        onClose={() => !saveInv.isPending && setInv(null)}
        title="Quick inventory edit"
        description={inv?.name}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setInv(null)} disabled={saveInv.isPending}>Cancel</Button>
            <Button type="submit" form="inv-form" loading={saveInv.isPending}>Save</Button>
          </>
        }
      >
        <form id="inv-form" onSubmit={handleSubmit((v) => saveInv.mutate(v))} noValidate className="space-y-4">
          <Checkbox label="Track inventory for this product" {...register('tracked')} />
          <FormField label="Quantity in stock" error={errors.quantity?.message}><Input inputMode="numeric" {...register('quantity')} /></FormField>
          <FormField label="Availability" hint="Tracked products at zero stock are marked sold out automatically.">
            <Select {...register('availability')}>
              <option value="available">Available</option>
              <option value="sold_out">Sold out</option>
              <option value="made_to_order">Made to order</option>
              <option value="hidden">Hidden</option>
            </Select>
          </FormField>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!del}
        onClose={() => setDel(null)}
        onConfirm={() => { if (del) remove.mutate(del); }}
        loading={remove.isPending}
        tone="danger"
        title="Delete product?"
        message={<>"{del?.name}" and its images will be permanently deleted. Existing orders keep their own copy of the item details.</>}
        confirmLabel="Delete"
      />
    </>
  );
}
