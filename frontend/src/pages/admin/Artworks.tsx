import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, Eye, EyeOff, Grid3x3, Image as ImageIcon, List, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { Seo } from '@/lib/seo';
import { api, getErrorMessage, unwrapWithMeta } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { Button, ConfirmDialog, EmptyState, ErrorState, Pagination, Table, Tabs, Tbody, Td, Th, Thead, Tr, useToast } from '@/components/ui';
import { artworkStatusTone, IconButton, ListSkeleton, PageHeader, refName, SearchBox, StatusBadge, Toolbar } from '@/components/admin/common';
import { useDebouncedValue } from '@/hooks/admin/useDebouncedValue';
import type { Artwork } from '@/types/api';

const STATUS_TABS = [
  { id: 'all', label: 'All' },
  { id: 'draft', label: 'Drafts' },
  { id: 'published', label: 'Published' },
  { id: 'archived', label: 'Archived' },
];

type Action = 'publish' | 'unpublish' | 'archive' | 'feature' | 'delete';

export default function AdminArtworks() {
  const toast = useToast();
  const qc = useQueryClient();
  const [view, setView] = useState<'table' | 'grid'>('table');
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [toDelete, setToDelete] = useState<Artwork | null>(null);
  const q = useDebouncedValue(search);

  useEffect(() => setPage(1), [q, status]);

  const list = useQuery({
    queryKey: ['admin', 'artworks', { q, status, page }],
    queryFn: () =>
      unwrapWithMeta<Artwork[]>(api.get('/admin/artworks', { params: { q: q || undefined, status: status === 'all' ? undefined : status, page, limit: 12 } })),
    placeholderData: keepPreviousData,
  });

  const act = useMutation({
    mutationFn: async ({ artwork, action }: { artwork: Artwork; action: Action }) => {
      if (action === 'delete') return api.delete(`/admin/artworks/${artwork._id}`);
      if (action === 'feature') return api.post(`/admin/artworks/${artwork._id}/feature`, { featured: !artwork.featured });
      return api.post(`/admin/artworks/${artwork._id}/${action}`);
    },
    onSuccess: (_r, { action, artwork }) => {
      const msg: Record<Action, string> = {
        publish: 'Artwork published',
        unpublish: 'Artwork moved to drafts',
        archive: 'Artwork archived',
        feature: artwork.featured ? 'Removed from featured' : 'Marked as featured',
        delete: 'Artwork deleted',
      };
      toast.success(msg[action]);
      setToDelete(null);
      void qc.invalidateQueries({ queryKey: ['admin', 'artworks'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const run = (artwork: Artwork, action: Action) => act.mutate({ artwork, action });

  const Actions = ({ a }: { a: Artwork }) => (
    <div className="flex items-center justify-end gap-0.5">
      <IconButton label={`Edit ${a.title}`} to={`/admin/artworks/${a._id}/edit`}><Pencil className="h-4 w-4" /></IconButton>
      {a.status === 'published' ? (
        <IconButton label={`Unpublish ${a.title}`} onClick={() => run(a, 'unpublish')} disabled={act.isPending}><EyeOff className="h-4 w-4" /></IconButton>
      ) : (
        <IconButton label={`Publish ${a.title}`} onClick={() => run(a, 'publish')} disabled={act.isPending}><Eye className="h-4 w-4" /></IconButton>
      )}
      {a.status !== 'archived' && (
        <IconButton label={`Archive ${a.title}`} onClick={() => run(a, 'archive')} disabled={act.isPending}><Archive className="h-4 w-4" /></IconButton>
      )}
      <IconButton label={a.featured ? `Remove ${a.title} from featured` : `Feature ${a.title}`} pressed={a.featured} onClick={() => run(a, 'feature')} disabled={act.isPending}>
        <Star className={a.featured ? 'h-4 w-4 fill-lime stroke-navy' : 'h-4 w-4'} />
      </IconButton>
      <IconButton label={`Delete ${a.title}`} danger onClick={() => setToDelete(a)}><Trash2 className="h-4 w-4" /></IconButton>
    </div>
  );

  const items = list.data?.data ?? [];

  return (
    <>
      <Seo title="Artworks | Admin" noindex />
      <PageHeader
        title="Artworks"
        description="Upload, organise and publish the gallery."
        actions={<Button to="/admin/artworks/new" leftIcon={<Plus className="h-4 w-4" />}>New artwork</Button>}
      />
      <Tabs tabs={STATUS_TABS} value={status} onChange={setStatus} idPrefix="artwork-status" ariaLabel="Filter by status" className="mb-5" />
      <Toolbar>
        <SearchBox value={search} onChange={setSearch} label="Search artworks" placeholder="Search by title" className="w-full sm:w-72" />
        <div className="ml-auto flex border border-muted-border" role="group" aria-label="View">
          <button type="button" onClick={() => setView('table')} aria-pressed={view === 'table'} aria-label="Table view" className={`p-2 ${view === 'table' ? 'bg-navy text-warm' : 'bg-white text-navy'}`}><List className="h-4 w-4" /></button>
          <button type="button" onClick={() => setView('grid')} aria-pressed={view === 'grid'} aria-label="Grid view" className={`p-2 ${view === 'grid' ? 'bg-navy text-warm' : 'bg-white text-navy'}`}><Grid3x3 className="h-4 w-4" /></button>
        </div>
      </Toolbar>

      {list.isLoading ? (
        <ListSkeleton rows={8} />
      ) : list.isError ? (
        <ErrorState message={getErrorMessage(list.error)} onRetry={() => void list.refetch()} />
      ) : !items.length ? (
        <EmptyState
          title={q || status !== 'all' ? 'No artworks match' : 'No artworks yet'}
          description={q || status !== 'all' ? 'Try a different search or status.' : 'Upload your first piece to start the gallery.'}
          icon={<ImageIcon className="h-8 w-8" />}
          action={!q && status === 'all' ? <Button to="/admin/artworks/new">Upload artwork</Button> : undefined}
        />
      ) : view === 'table' ? (
        <Table caption="Artworks">
          <Thead>
            <Tr>
              <Th>Artwork</Th>
              <Th>Category</Th>
              <Th>Status</Th>
              <Th>Upvotes</Th>
              <Th>Updated</Th>
              <Th className="text-right"><span className="sr-only">Actions</span></Th>
            </Tr>
          </Thead>
          <Tbody>
            {items.map((a) => (
              <Tr key={a._id}>
                <Td>
                  <div className="flex min-w-[14rem] items-center gap-3">
                    <img src={a.image?.thumbUrl} alt="" draggable={false} className="h-12 w-12 bg-ivory object-cover" />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-navy">{a.title}</p>
                      {a.featured && <p className="text-xs text-muted">Featured</p>}
                    </div>
                  </div>
                </Td>
                <Td className="text-muted">{refName(a.category as never) || '—'}</Td>
                <Td><StatusBadge value={a.status} tones={artworkStatusTone} /></Td>
                <Td>{a.upvoteCount}</Td>
                <Td className="whitespace-nowrap text-muted">{formatDate(a.updatedAt)}</Td>
                <Td><Actions a={a} /></Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((a) => (
            <li key={a._id} className="border border-muted-border bg-white">
              <img src={a.image?.thumbUrl} alt={a.title} draggable={false} className="aspect-[4/3] w-full bg-ivory object-cover" />
              <div className="space-y-2 p-3">
                <p className="truncate font-medium text-navy">{a.title}</p>
                <div className="flex items-center justify-between">
                  <StatusBadge value={a.status} tones={artworkStatusTone} />
                  <span className="text-xs text-muted">{a.upvoteCount} upvotes</span>
                </div>
                <Actions a={a} />
              </div>
            </li>
          ))}
        </ul>
      )}

      {list.data && <Pagination className="mt-6" page={list.data.meta.page} totalPages={list.data.meta.totalPages} onPageChange={setPage} />}

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={() => { if (toDelete) run(toDelete, 'delete'); }}
        loading={act.isPending}
        tone="danger"
        title="Delete artwork permanently?"
        message={<>"{toDelete?.title}" will be removed along with its upvotes and stored images. This cannot be undone. Consider archiving instead.</>}
        confirmLabel="Delete"
      />
    </>
  );
}
