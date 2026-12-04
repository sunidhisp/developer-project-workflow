import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { tasksApi } from '../api/tasks';
import PageHeader from '../components/PageHeader';
import { PriorityBadge, SeverityBadge, StatusBadge, TypeIcon } from '../components/ui/Badges';
import { ApiError, EmptyState, SkeletonRows } from '../components/ui/Feedback';
import { useApi } from '../hooks/useApi';
import { STATUS_LABELS, TASK_STATUSES } from '../utils/constants';
import { formatDate } from '../utils/format';

export default function MyTasksPage() {
  const [status, setStatus] = useState('');
  const fetcher = useCallback(() => tasksApi.my(status || undefined), [status]);
  const { data, loading, error, reload } = useApi(fetcher);

  return (
    <div>
      <PageHeader title="My tasks" description="Everything assigned to you across active projects." />
      <div className="mb-4 flex flex-wrap gap-1" role="group" aria-label="Filter by status">
        {['', ...TASK_STATUSES].map((s) => (
          <button key={s || 'all'} type="button" aria-pressed={status === s}
            className={`btn-sm ${status === s ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setStatus(s)}>
            {s ? STATUS_LABELS[s] : 'All'}
          </button>
        ))}
      </div>
      {error && <ApiError error={error} onRetry={reload} />}
      {loading && !data ? <SkeletonRows /> : data && (
        data.length === 0 ? <EmptyState title="Nothing here">No tasks assigned to you{status && ` with status ${STATUS_LABELS[status]}`}.</EmptyState> : (
          <ul className="panel divide-y divide-rule">
            {data.map((t) => (
              <li key={t.id}>
                <Link to={`/tasks/${t.id}`} className="flex flex-col gap-2 px-4 py-3 hover:bg-paper sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <TypeIcon type={t.type} />
                    <span className="truncate font-medium">{t.title}</span>
                  </div>
                  <span className="text-xs text-ink-soft">{t.projectName}</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={t.status} />
                    <PriorityBadge priority={t.priority} />
                    <SeverityBadge severity={t.severity} />
                    {t.dueDate && <span className={`text-xs tabular-nums ${t.overdue ? 'font-semibold text-bug' : 'text-ink-soft'}`}>{formatDate(t.dueDate)}</span>}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )
      )}
    </div>
  );
}
