import { useCallback } from 'react';
import { projectsApi } from '../api/projects';
import { useApi } from './useApi';

/** Loads a ProjectDetail (members, labels, myRole). */
export function useProject(projectId) {
  const fetcher = useCallback(
    () => (projectId ? projectsApi.get(projectId) : Promise.resolve(null)),
    [projectId],
  );
  const { data, setData, loading, error, reload } = useApi(fetcher);
  return { project: data, setProject: setData, loading, error, reload };
}
