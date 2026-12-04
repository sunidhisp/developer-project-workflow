import { useCallback, useState } from 'react';
import { projectsApi } from '../../api/projects';
import { useApi } from '../../hooks/useApi';
import { DEFAULT_PAGE_SIZE } from '../../utils/constants';
import ActivityFeed from '../ActivityFeed';
import { ApiError, SkeletonRows } from '../ui/Feedback';
import Pagination from '../ui/Pagination';

export default function ActivityTab({ project }) {
  const [page, setPage] = useState(0);
  const fetcher = useCallback(() => projectsApi.activity(project.id, { page, size: DEFAULT_PAGE_SIZE }), [project.id, page]);
  const { data, loading, error, reload } = useApi(fetcher);
  return (
    <div className="panel px-4">
      {error && <div className="py-4"><ApiError error={error} onRetry={reload} /></div>}
      {loading && !data ? <div className="py-4"><SkeletonRows /></div> : data && (
        <>
          <ActivityFeed items={data.content} />
          <div className="pb-4">
            <Pagination page={data.page} totalPages={data.totalPages} totalElements={data.totalElements} onChange={setPage} />
          </div>
        </>
      )}
    </div>
  );
}
