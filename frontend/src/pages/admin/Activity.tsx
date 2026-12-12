import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Activity as ActivityIcon } from 'lucide-react';
import { Seo } from '@/lib/seo';
import { api, getErrorMessage, unwrapWithMeta } from '@/lib/api';
import { formatDateTime, titleCase } from '@/lib/format';
import { Badge, EmptyState, ErrorState, Pagination, Table, Tbody, Td, Th, Thead, Tr } from '@/components/ui';
import { actorName, ListSkeleton, PageHeader } from '@/components/admin/common';
import type { ActivityLog } from '@/types/api';

export default function AdminActivity() {
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ['admin', 'activity', 'list', page],
    queryFn: () => unwrapWithMeta<ActivityLog[]>(api.get('/admin/activity', { params: { page, limit: 20 } })),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <Seo title="Activity | Admin" noindex />
      <PageHeader title="Activity" description="An audit trail of changes made in the dashboard. Editors see their own actions; super admins see everyone's." />
      {q.isLoading ? (
        <ListSkeleton rows={10} />
      ) : q.isError ? (
        <ErrorState message={getErrorMessage(q.error)} onRetry={() => void q.refetch()} />
      ) : !q.data?.data.length ? (
        <EmptyState title="No activity yet" description="Actions taken in the dashboard will appear here." icon={<ActivityIcon className="h-8 w-8" />} />
      ) : (
        <>
          <Table caption="Activity log">
            <Thead>
              <Tr>
                <Th>Actor</Th>
                <Th>Action</Th>
                <Th>Summary</Th>
                <Th>Date</Th>
              </Tr>
            </Thead>
            <Tbody>
              {q.data.data.map((a) => (
                <Tr key={a._id}>
                  <Td className="whitespace-nowrap font-medium text-navy">{actorName(a.actor)}</Td>
                  <Td><Badge>{titleCase(a.action.replace('.', ' '))}</Badge></Td>
                  <Td className="min-w-[18rem]">{a.summary}</Td>
                  <Td className="whitespace-nowrap text-muted">{formatDateTime(a.createdAt)}</Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
          <Pagination className="mt-6" page={q.data.meta.page} totalPages={q.data.meta.totalPages} onPageChange={setPage} />
        </>
      )}
    </>
  );
}
