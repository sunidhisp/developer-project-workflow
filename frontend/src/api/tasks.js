import { api } from './client';

// Drops empty filter values so we don't send "?priority=" to the server.
export function cleanParams(params) {
  return Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined && v !== false),
  );
}

export const tasksApi = {
  list: (projectId, params) =>
    api.get(`/projects/${projectId}/tasks`, { params: cleanParams(params) }).then((r) => r.data),
  board: (projectId, params) =>
    api.get(`/projects/${projectId}/board`, { params: cleanParams(params) }).then((r) => r.data),
  my: (status) => api.get('/tasks/my', { params: cleanParams({ status }) }).then((r) => r.data),

  createTask: (body) => api.post('/tasks', body).then((r) => r.data),
  createIssue: (body) => api.post('/issues', body).then((r) => r.data),

  get: (id) => api.get(`/tasks/${id}`).then((r) => r.data),
  update: (id, body) => api.put(`/tasks/${id}`, body).then((r) => r.data),
  move: (id, body) => api.patch(`/tasks/${id}/move`, body).then((r) => r.data),
  remove: (id) => api.delete(`/tasks/${id}`),

  activity: (id) => api.get(`/tasks/${id}/activity`).then((r) => r.data),
  similar: (id) => api.get(`/tasks/${id}/similar`).then((r) => r.data),
};
