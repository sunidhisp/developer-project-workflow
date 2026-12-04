import { useCallback, useEffect, useState } from 'react';
import { tasksApi } from '../../api/tasks';
import { useApi } from '../../hooks/useApi';
import { useDebounce } from '../../hooks/useDebounce';
import KanbanBoard from '../board/KanbanBoard';
import { ApiError, Skeleton } from '../ui/Feedback';
import TaskFilters, { EMPTY_FILTERS } from './TaskFilters';

export default function BoardTab({ project, refreshKey }) {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const q = useDebounce(filters.q, 300);
  const { assigneeId, priority, labelId, type } = filters;

  const fetcher = useCallback(
    () => tasksApi.board(project.id, { q, assigneeId, priority, labelId, type }),
    [project.id, q, assigneeId, priority, labelId, type],
  );
  const { data, loading, error, reload } = useApi(fetcher);
  const [columns, setColumns] = useState(null);

  useEffect(() => { if (data) setColumns(data.columns); }, [data]);
  useEffect(() => { if (refreshKey) reload(); }, [refreshKey, reload]);

  return (
    <div>
      <TaskFilters project={project} value={filters} onChange={setFilters} />
      {error && <ApiError error={error} onRetry={reload} />}
      {loading && !columns ? (
        <div className="grid gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-64" />)}</div>
      ) : columns && (
        <KanbanBoard columns={columns} setColumns={setColumns} onReload={reload}
          readOnly={project.archived || !project.myRole} />
      )}
      {project.archived && <p className="mt-2 text-sm text-ink-soft">This project is archived, so the board is read-only.</p>}
    </div>
  );
}
