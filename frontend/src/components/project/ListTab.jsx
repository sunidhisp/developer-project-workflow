import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { tasksApi } from '../../api/tasks';
import { useApi } from '../../hooks/useApi';
import { useDebounce } from '../../hooks/useDebounce';
import { DEFAULT_PAGE_SIZE } from '../../utils/constants';
import { formatDate } from '../../utils/format';
import Avatar from '../ui/Avatar';
import { PriorityBadge, SeverityBadge, StatusBadge, TypeIcon } from '../ui/Badges';
import { ApiError, EmptyState, SkeletonRows } from '../ui/Feedback';
import Pagination from '../ui/Pagination';
import TaskFilters, { EMPTY_FILTERS } from './TaskFilters';

export default function ListTab({ project, refreshKey }) {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(0);
  const q = useDebounce(filters.q, 300);
  const { assigneeId, priority, labelId, type, status, overdue } = filters;

  useEffect(() => setPage(0), [q, assigneeId, priority, labelId, type, status, overdue]);

  const fetcher = useCallback(
    () => tasksApi.list(project.id, { q, assigneeId, priority, labelId, type, status, overdue, page, size: DEFAULT_PAGE_SIZE }),
    [project.id, q, assigneeId, priority, labelId, type, status, overdue, page],
  );
  const { data, loading, error, reload } = useApi(fetcher);
  useEffect(() => { if (refreshKey) reload(); }, [refreshKey, reload]);

  return (
    <div>
      <TaskFilters project={project} value={filters} onChange={setFilters} showStatus />
      {error && <ApiError error={error} onRetry={reload} />}
      {loading && !data ? <SkeletonRows rows={6} /> : data && (
        data.content.length === 0 ? <EmptyState title="No tasks match">Try clearing some filters.</EmptyState> : (
          <>
            <div className="panel overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="border-b border-rule text-left text-xs uppercase tracking-wide text-ink-soft">
                  <tr>
                    <th className="px-4 py-2 font-medium">Task</th>
                    <th className="px-2 py-2 font-medium">Status</th>
                    <th className="px-2 py-2 font-medium">Priority</th>
                    <th className="px-2 py-2 font-medium">Assignee</th>
                    <th className="px-4 py-2 font-medium">Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {data.content.map((t) => (
                    <tr key={t.id} className="hover:bg-paper">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <TypeIcon type={t.type} />
                          <Link to={`/tasks/${t.id}`} className="font-medium hover:text-cobalt">{t.title}</Link>
                        </div>
                      </td>
                      <td className="px-2 py-2.5"><StatusBadge status={t.status} /></td>
                      <td className="px-2 py-2.5"><div className="flex gap-1"><PriorityBadge priority={t.priority} /><SeverityBadge severity={t.severity} /></div></td>
                      <td className="px-2 py-2.5"><Avatar user={t.assignee} /></td>
                      <td className={`px-4 py-2.5 tabular-nums ${t.overdue ? 'font-semibold text-bug' : 'text-ink-soft'}`}>
                        {t.dueDate ? formatDate(t.dueDate) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} totalPages={data.totalPages} totalElements={data.totalElements} onChange={setPage} />
          </>
        )
      )}
    </div>
  );
}
