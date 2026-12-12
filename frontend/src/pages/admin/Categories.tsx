import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Pencil, Plus, Tags as TagsIcon, Trash2 } from 'lucide-react';
import { Seo } from '@/lib/seo';
import { api, getErrorMessage, unwrap } from '@/lib/api';
import { Button, ConfirmDialog, EmptyState, ErrorState, FormField, Input, Modal, Table, Tabs, Tbody, Td, Textarea, Th, Thead, Tr, useToast } from '@/components/ui';
import { IconButton, ListSkeleton, PageHeader, SearchBox } from '@/components/admin/common';
import type { ArtworkTag } from '@/types/api';

type Kind = 'artwork' | 'product';
interface Cat {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  order?: number;
  count?: number;
}

const schema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80, 'Max 80 characters'),
  description: z.string().trim().max(400, 'Max 400 characters'),
  order: z.string().regex(/^\d{0,4}$/, 'Use a whole number from 0 to 9999'),
});
type Values = z.infer<typeof schema>;

function CategoryManager({ kind }: { kind: Kind }) {
  const toast = useToast();
  const qc = useQueryClient();
  const listUrl = `/${kind}-categories`;
  const adminUrl = `/admin/${kind}-categories`;
  const key = ['admin', 'categories', kind];
  const [editing, setEditing] = useState<Cat | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Cat | null>(null);

  const list = useQuery({ queryKey: key, queryFn: () => unwrap<Cat[]>(api.get(listUrl)) });

  const { register, handleSubmit, reset, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', description: '', order: '' },
  });

  useEffect(() => {
    if (editing === 'new') reset({ name: '', description: '', order: '' });
    else if (editing) reset({ name: editing.name, description: editing.description ?? '', order: editing.order !== undefined ? String(editing.order) : '' });
  }, [editing, reset]);

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: key });
    void qc.invalidateQueries({ queryKey: [`${kind}-categories`] });
  };

  const save = useMutation({
    mutationFn: (v: Values) => {
      const body: Record<string, unknown> = { name: v.name, description: v.description };
      if (v.order !== '') body.order = Number(v.order);
      return editing && editing !== 'new' ? api.patch(`${adminUrl}/${editing._id}`, body) : api.post(adminUrl, body);
    },
    onSuccess: () => {
      toast.success(editing === 'new' ? 'Category created' : 'Category updated');
      setEditing(null);
      invalidate();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const del = useMutation({
    mutationFn: (c: Cat) => api.delete(`${adminUrl}/${c._id}`),
    onSuccess: () => {
      toast.success('Category deleted');
      setDeleting(null);
      invalidate();
    },
    onError: (e) => {
      setDeleting(null);
      toast.error(getErrorMessage(e));
    },
  });

  const label = kind === 'artwork' ? 'artwork' : 'product';

  return (
    <div className="mt-6">
      <div className="mb-4 flex justify-end">
        <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>New {label} category</Button>
      </div>
      {list.isLoading ? (
        <ListSkeleton rows={4} />
      ) : list.isError ? (
        <ErrorState message={getErrorMessage(list.error)} onRetry={() => void list.refetch()} />
      ) : !list.data?.length ? (
        <EmptyState title={`No ${label} categories`} description="Create a category to organise your catalogue." icon={<TagsIcon className="h-8 w-8" />} />
      ) : (
        <Table caption={`${label} categories`}>
          <Thead>
            <Tr><Th>Name</Th><Th>Slug</Th><Th>Description</Th><Th>Order</Th><Th>Published items</Th><Th className="text-right"><span className="sr-only">Actions</span></Th></Tr>
          </Thead>
          <Tbody>
            {list.data.map((c) => (
              <Tr key={c._id}>
                <Td className="font-medium text-navy">{c.name}</Td>
                <Td className="text-muted">{c.slug}</Td>
                <Td className="max-w-xs truncate text-muted">{c.description || '—'}</Td>
                <Td>{c.order ?? 0}</Td>
                <Td>{c.count ?? 0}</Td>
                <Td>
                  <div className="flex justify-end gap-0.5">
                    <IconButton label={`Edit ${c.name}`} onClick={() => setEditing(c)}><Pencil className="h-4 w-4" /></IconButton>
                    <IconButton label={`Delete ${c.name}`} danger onClick={() => setDeleting(c)}><Trash2 className="h-4 w-4" /></IconButton>
                  </div>
                </Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      )}

      <Modal
        open={!!editing}
        onClose={() => !save.isPending && setEditing(null)}
        title={editing === 'new' ? `New ${label} category` : `Edit ${label} category`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(null)} disabled={save.isPending}>Cancel</Button>
            <Button type="submit" form={`cat-form-${kind}`} loading={save.isPending}>Save</Button>
          </>
        }
      >
        <form id={`cat-form-${kind}`} onSubmit={handleSubmit((v) => save.mutate(v))} noValidate className="space-y-4">
          <FormField label="Name" required error={errors.name?.message}><Input {...register('name')} /></FormField>
          <FormField label="Description" error={errors.description?.message}><Textarea rows={3} {...register('description')} /></FormField>
          <FormField label="Display order" hint="Lower numbers appear first." error={errors.order?.message}><Input inputMode="numeric" {...register('order')} /></FormField>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => { if (deleting) del.mutate(deleting); }}
        loading={del.isPending}
        tone="danger"
        title="Delete category?"
        message={<>"{deleting?.name}" will be deleted. Categories that are still in use cannot be removed.</>}
        confirmLabel="Delete"
      />
    </div>
  );
}

function TagsView() {
  const [search, setSearch] = useState('');
  const list = useQuery({ queryKey: ['artwork-tags'], queryFn: () => unwrap<ArtworkTag[]>(api.get('/artwork-tags')) });
  const rows = (list.data ?? []).filter((t) => t.tag.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <div className="mt-6">
      <p className="mb-4 max-w-xl text-sm text-muted">Tags are created by typing them on an artwork. This is a read-only overview of the tags in use on published artwork.</p>
      <SearchBox value={search} onChange={setSearch} label="Search tags" placeholder="Search tags" className="mb-4 w-full sm:w-72" />
      {list.isLoading ? (
        <ListSkeleton rows={4} />
      ) : list.isError ? (
        <ErrorState message={getErrorMessage(list.error)} onRetry={() => void list.refetch()} />
      ) : !rows.length ? (
        <EmptyState title="No tags" description={search ? 'No tags match your search.' : 'Add tags when editing an artwork.'} icon={<TagsIcon className="h-8 w-8" />} />
      ) : (
        <Table caption="Artwork tags">
          <Thead><Tr><Th>Tag</Th><Th>Artworks</Th></Tr></Thead>
          <Tbody>{rows.map((t) => <Tr key={t.tag}><Td className="font-medium text-navy">{t.tag}</Td><Td>{t.count}</Td></Tr>)}</Tbody>
        </Table>
      )}
    </div>
  );
}

export default function AdminCategories() {
  const [tab, setTab] = useState('artwork');
  return (
    <>
      <Seo title="Categories | Admin" noindex />
      <PageHeader title="Categories" description="Organise artwork and shop products." />
      <Tabs
        idPrefix="cat"
        ariaLabel="Category type"
        value={tab}
        onChange={setTab}
        tabs={[{ id: 'artwork', label: 'Artwork categories' }, { id: 'product', label: 'Product categories' }, { id: 'tags', label: 'Tags' }]}
      />
      <div role="tabpanel" id={`cat-panel-${tab}`} aria-labelledby={`cat-tab-${tab}`}>
        {tab === 'tags' ? <TagsView /> : <CategoryManager key={tab} kind={tab as Kind} />}
      </div>
    </>
  );
}
