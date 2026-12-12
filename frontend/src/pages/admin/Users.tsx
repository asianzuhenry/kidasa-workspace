import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Users as UsersIcon } from 'lucide-react';
import { Seo } from '@/lib/seo';
import { api, getErrorMessage, unwrap, unwrapWithMeta } from '@/lib/api';
import { formatDate, titleCase } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  Modal,
  Pagination,
  Table,
  Tabs,
  Tbody,
  Td,
  Th,
  Thead,
  Tr,
  useToast,
} from '@/components/ui';
import { ListSkeleton, PageHeader, SearchBox, Toolbar, toolbarSelectClass } from '@/components/admin/common';
import { useDebouncedValue } from '@/hooks/admin/useDebouncedValue';
import type { Role, User } from '@/types/api';

const createSchema = z.object({
  name: z.string().trim().min(2, 'Enter a name'),
  email: z.string().trim().email('Enter a valid email'),
  phone: z.string().trim().max(30).optional(),
  password: z.string().min(8, 'Use at least 8 characters').regex(/[A-Za-z]/, 'Include a letter').regex(/[0-9]/, 'Include a number'),
});
type CreateValues = z.infer<typeof createSchema>;

const editSchema = z.object({ name: z.string().trim().min(2, 'Enter a name'), phone: z.string().trim().max(30).optional() });
type EditValues = z.infer<typeof editSchema>;

const ROLE_TONE = { super_admin: 'navy', editor: 'lime', user: 'neutral' } as const;

export default function AdminUsers() {
  const { user: me } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const [tab, setTab] = useState<'users' | 'editors'>('users');
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebouncedValue(search);
  const effectiveRole = tab === 'editors' ? 'editor' : role;
  useEffect(() => setPage(1), [q, role, status, tab]);

  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [toggle, setToggle] = useState<User | null>(null);
  const [removing, setRemoving] = useState<User | null>(null);

  const list = useQuery({
    queryKey: ['admin', 'users', { q, effectiveRole, status, page }],
    queryFn: () =>
      unwrapWithMeta<User[]>(api.get('/admin/users', { params: { q: q || undefined, role: effectiveRole || undefined, status: status || undefined, page, limit: 15 } })),
    placeholderData: keepPreviousData,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'users'] });

  const create = useForm<CreateValues>({ resolver: zodResolver(createSchema) });
  const createMut = useMutation({
    mutationFn: (v: CreateValues) => unwrap<User>(api.post('/admin/editors', v)),
    onSuccess: () => {
      toast.success('Editor account created');
      create.reset();
      setCreating(false);
      void refresh();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const edit = useForm<EditValues>({ resolver: zodResolver(editSchema) });
  useEffect(() => {
    if (editing) edit.reset({ name: editing.name, phone: editing.phone ?? '' });
  }, [editing, edit]);
  const editMut = useMutation({
    mutationFn: (v: EditValues) => unwrap<User>(api.patch(`/admin/users/${editing?._id}`, v)),
    onSuccess: () => {
      toast.success('User updated');
      setEditing(null);
      void refresh();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const toggleMut = useMutation({
    mutationFn: (u: User) => api.post(`/admin/users/${u._id}/${u.status === 'active' ? 'suspend' : 'reactivate'}`),
    onSuccess: (_d, u) => {
      toast.success(u.status === 'active' ? 'Account suspended' : 'Account reactivated');
      setToggle(null);
      void refresh();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const removeMut = useMutation({
    mutationFn: (u: User) => api.delete(`/admin/editors/${u._id}`),
    onSuccess: () => {
      toast.success('Editor deleted');
      setRemoving(null);
      void refresh();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const items = list.data?.data ?? [];
  const filtered = !!(q || role || status);
  const manageable = (u: User) => u.role !== 'super_admin' && u._id !== me?._id;

  return (
    <>
      <Seo title="Users | Admin" noindex />
      <PageHeader
        title="Users"
        description="Manage customer accounts and editor access. Super administrator accounts cannot be changed from here."
        actions={<Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreating(true)}>New editor</Button>}
      />

      <Tabs
        ariaLabel="User groups"
        idPrefix="users"
        value={tab}
        onChange={(id) => setTab(id as 'users' | 'editors')}
        tabs={[{ id: 'users', label: 'All users' }, { id: 'editors', label: 'Editors' }]}
      />

      <div className="mt-5">
        <Toolbar>
          <SearchBox value={search} onChange={setSearch} label="Search users" placeholder="Name or email" className="w-full sm:w-72" />
          {tab === 'users' && (
            <select aria-label="Filter by role" value={role} onChange={(e) => setRole(e.target.value)} className={toolbarSelectClass}>
              <option value="">All roles</option>
              {(['user', 'editor', 'super_admin'] as Role[]).map((r) => <option key={r} value={r}>{titleCase(r)}</option>)}
            </select>
          )}
          <select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className={toolbarSelectClass}>
            <option value="">Any status</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
          {filtered && <Button variant="ghost" size="sm" onClick={() => { setSearch(''); setRole(''); setStatus(''); }}>Clear filters</Button>}
        </Toolbar>

        {list.isLoading ? (
          <ListSkeleton rows={8} />
        ) : list.isError ? (
          <ErrorState message={getErrorMessage(list.error)} onRetry={() => void list.refetch()} />
        ) : !items.length ? (
          <EmptyState
            icon={<UsersIcon className="h-8 w-8" />}
            title={filtered ? 'No users match' : tab === 'editors' ? 'No editors yet' : 'No users yet'}
            description={tab === 'editors' && !filtered ? 'Create an editor account for the artist to manage the workspace.' : undefined}
            action={tab === 'editors' && !filtered ? <Button onClick={() => setCreating(true)}>New editor</Button> : undefined}
          />
        ) : (
          <Table caption="Users">
            <Thead><Tr><Th>Name</Th><Th>Role</Th><Th>Status</Th><Th>Joined</Th><Th>Last sign-in</Th><Th><span className="sr-only">Actions</span></Th></Tr></Thead>
            <Tbody>
              {items.map((u) => (
                <Tr key={u._id}>
                  <Td><p className="font-medium text-navy">{u.name}{u._id === me?._id && <span className="ml-2 text-xs text-muted">(you)</span>}</p><p className="text-xs text-muted">{u.email}</p></Td>
                  <Td><Badge tone={ROLE_TONE[u.role]}>{titleCase(u.role)}</Badge></Td>
                  <Td><Badge tone={u.status === 'active' ? 'success' : 'danger'}>{titleCase(u.status)}</Badge></Td>
                  <Td className="whitespace-nowrap text-muted">{u.createdAt ? formatDate(u.createdAt) : '—'}</Td>
                  <Td className="whitespace-nowrap text-muted">{u.lastLoginAt ? formatDate(u.lastLoginAt) : 'Never'}</Td>
                  <Td>
                    {manageable(u) ? (
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="ghost" onClick={() => setEditing(u)}>Edit</Button>
                        <Button size="sm" variant="outline" onClick={() => setToggle(u)}>{u.status === 'active' ? 'Suspend' : 'Reactivate'}</Button>
                        {u.role === 'editor' && <Button size="sm" variant="danger" onClick={() => setRemoving(u)}>Delete</Button>}
                      </div>
                    ) : (
                      <span className="text-xs text-muted">Protected</span>
                    )}
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        )}
        {list.data && <Pagination className="mt-6" page={list.data.meta.page} totalPages={list.data.meta.totalPages} onPageChange={setPage} />}
      </div>

      <Modal open={creating} onClose={() => setCreating(false)} title="New editor account" description="Editors manage artwork, products, orders and website content, but cannot manage users or sensitive settings.">
        <form onSubmit={create.handleSubmit((v) => createMut.mutate(v))} noValidate className="space-y-4">
          <FormField label="Full name" required error={create.formState.errors.name?.message}><Input {...create.register('name')} /></FormField>
          <FormField label="Email" required error={create.formState.errors.email?.message}><Input type="email" {...create.register('email')} /></FormField>
          <FormField label="Phone" error={create.formState.errors.phone?.message}><Input type="tel" {...create.register('phone')} /></FormField>
          <FormField label="Temporary password" required error={create.formState.errors.password?.message} hint="Share this securely. The editor can change it after signing in."><Input type="password" autoComplete="new-password" {...create.register('password')} /></FormField>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCreating(false)}>Cancel</Button>
            <Button type="submit" loading={createMut.isPending}>Create editor</Button>
          </div>
        </form>
      </Modal>

      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit user" description={editing?.email}>
        <form onSubmit={edit.handleSubmit((v) => editMut.mutate(v))} noValidate className="space-y-4">
          <FormField label="Full name" required error={edit.formState.errors.name?.message}><Input {...edit.register('name')} /></FormField>
          <FormField label="Phone" error={edit.formState.errors.phone?.message}><Input type="tel" {...edit.register('phone')} /></FormField>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="submit" loading={editMut.isPending}>Save</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!toggle}
        onClose={() => setToggle(null)}
        onConfirm={() => { if (toggle) toggleMut.mutate(toggle); }}
        title={toggle?.status === 'active' ? 'Suspend this account?' : 'Reactivate this account?'}
        message={toggle?.status === 'active' ? `${toggle?.name} will be signed out and unable to sign in until reactivated.` : `${toggle?.name} will be able to sign in again.`}
        confirmLabel={toggle?.status === 'active' ? 'Suspend' : 'Reactivate'}
        tone={toggle?.status === 'active' ? 'danger' : 'default'}
        loading={toggleMut.isPending}
      />
      <ConfirmDialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        onConfirm={() => { if (removing) removeMut.mutate(removing); }}
        title="Delete this editor?"
        message={`${removing?.name}'s account will be permanently deleted. This cannot be undone.`}
        confirmLabel="Delete editor"
        tone="danger"
        loading={removeMut.isPending}
      />
    </>
  );
}
