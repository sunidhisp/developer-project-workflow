import { api } from './client';

export const dashboardApi = {
  summary: (projectId) =>
    api.get('/dashboard/summary', { params: projectId ? { projectId } : {} }).then((r) => r.data),
};
